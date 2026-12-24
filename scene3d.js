// 3D stretch coach: one WebGL renderer for the whole page, moved between hosts.
import * as T from './three.min.js';

const PI = Math.PI;
const lerp = (a, b, k) => a + (b - a) * k;
// 0 -> ease in -> hold -> ease out over one cycle; u in [0,1)
function hold(u) {
  const s = x => x * x * (3 - 2 * x);
  if (u < .25) return s(u / .25);
  if (u < .7) return 1;
  if (u < .95) return 1 - s((u - .7) / .25);
  return 0;
}

let renderer, scene, camera, rig, keyLight, raf = 0, host = null, pose = 'idle', side = 1, clock;
let visible = true, last = 0, yaw = 0, yawGoal = 0, drag = null, releasedAt = 0, J, ANIM, cur = null;
const mobile = matchMedia('(pointer: coarse)').matches;
const camGoal = { pos: new T.Vector3(1.7, 1.25, 3.0), look: new T.Vector3(0, .78, 0) };
const camLook = camGoal.look.clone();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function mat(color, rough = .7, extra = {}) { return new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }); }
function cloth(color, sheenColor, map) { return new T.MeshPhysicalMaterial({ color, map, roughness: .9, sheen: .45, sheenRoughness: .7, sheenColor }); }
function part(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
function joint(parent, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; }
// Small procedural textures drawn on a canvas, so no image files are needed.
function tex(draw, rep = 1, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const grain = base => (g, n) => {
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(70,40,15,${rnd(.04, .16)})`; g.lineWidth = rnd(.5, 2.5); g.beginPath(); const y = rnd(0, n);
    g.moveTo(0, y); for (let x = 0; x <= n; x += 16) g.lineTo(x, y + Math.sin(x / rnd(18, 40) + i) * rnd(1, 4)); g.stroke(); }
};
const weave = (base, dot) => (g, n) => {
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${dot},${rnd(.04, .12)})`; g.fillRect(rnd(0, n), rnd(0, n), rnd(1, 3), 1); }
};
const planks = (g, n) => {
  const h = n / 8;
  for (let r = 0; r < 8; r++) { const off = (r % 2) * n / 3;
    for (let x = -off; x < n; x += n / 1.5) { const l = rnd(58, 70); g.fillStyle = `hsl(30 ${rnd(28, 36)}% ${l}%)`; g.fillRect(x, r * h, n / 1.5, h);
      g.strokeStyle = 'rgba(60,35,15,.25)'; g.strokeRect(x + .5, r * h + .5, n / 1.5 - 1, h - 1); } }
  grain('rgba(0,0,0,0)')(g, n);
};

function buildHand(parent, m, s) {
  const hand = joint(parent, 0, -.24, 0);
  part(new T.SphereGeometry(.045, 16, 12), m, hand, 0, -.045, 0).scale.set(.85, 1, .36); // rounded palm
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const f = joint(hand, (-.026 + i * .0175) * s, -.08, 0);
    part(new T.CapsuleGeometry(.0085, .046 - Math.abs(i - 1.5) * .007, 4, 10), m, f, 0, -.028, 0);
    fingers.push(f);
  }
  const thumb = joint(hand, .034 * s, -.03, .012);
  part(new T.CapsuleGeometry(.0105, .034, 4, 10), m, thumb, 0, -.022, 0);
  thumb.rotation.z = .6 * s;
  return { hand, fingers, thumb };
}

function buildArm(chest, s, M) {
  const shoulder = joint(chest, .19 * s, .19, 0);
  part(new T.SphereGeometry(.058, 24, 18), M.shirt, shoulder).scale.set(1, .85, 1);
  part(new T.CapsuleGeometry(.054, .17, 8, 18), M.shirt, shoulder, 0, -.1, 0); // short sleeve
  part(new T.CapsuleGeometry(.044, .2, 8, 16), M.skin, shoulder, 0, -.17, 0);
  const elbow = joint(shoulder, 0, -.27, 0);
  part(new T.SphereGeometry(.043, 16, 12), M.skin, elbow);
  part(new T.CapsuleGeometry(.04, .18, 8, 16), M.skin, elbow, 0, -.12, 0).scale.set(1, 1, .85);
  return { shoulder, elbow, ...buildHand(elbow, M.skin, s) };
}

function build() {
  const M = {
    skin: new T.MeshPhysicalMaterial({ color: 0xe3b993, roughness: .5, sheen: .4, sheenColor: 0xffc4a8, sheenRoughness: .5 }),
    shirt: cloth(0x2a6656, 0x6fae98, tex(weave('#ffffff', '0,0,0'), 6)),
    pants: cloth(0x34465a, 0x6f88a3, tex(weave('#ffffff', '0,0,0'), 6)),
    chair: mat(0xffffff, .55, { map: tex(grain('#c9a274'), 1) }),
    dark: mat(0x3a3230, .35, { metalness: .6 }),
    hair: mat(0x1f1814, .55), eye: mat(0x241a14, .15), white: mat(0xf6f2ec, .2), lip: mat(0xc98676, .5),
    shoe: mat(0xf4f1ea, .55), sole: mat(0x8a8178, .8),
    rug: cloth(0xb7c9b6, 0xdde8dc, tex(weave('#ffffff', '40,60,40'), 3)),
    floor: mat(0xffffff, .5, { map: tex(planks, 2, 512), transparent: true, depthWrite: false,
      alphaMap: tex((g, n) => { const r = g.createRadialGradient(n / 2, n / 2, n * .3, n / 2, n / 2, n / 2); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, n, n); }) }), // floor fades into the page
    desk: mat(0xffffff, .45, { map: tex(grain('#b98b5e'), 1) }), white2: mat(0xeceae4, .4), screen: mat(0x1b2430, .15, { emissive: 0x2f6f5e, emissiveIntensity: .35 }),
    pot: mat(0xd9a07a, .7), leaf: mat(0x4d8a5a, .6),
  };
  rig = new T.Group(); scene.add(rig);

  // room floor + rug
  const floor = new T.Mesh(new T.CircleGeometry(1.9, 64), M.floor); floor.rotation.x = -PI / 2; floor.receiveShadow = true; rig.add(floor);
  part(new T.CylinderGeometry(.85, .85, .01, 64), M.rug, rig, 0, .006, .05).castShadow = false;

  // chair: wooden seat and back, metal legs
  const chair = joint(rig);
  part(new T.BoxGeometry(.54, .05, .5), M.chair, chair, 0, .47, 0);
  part(new T.BoxGeometry(.52, .36, .035), M.chair, chair, 0, .86, -.24).rotation.x = -.08;
  for (const x of [-.22, .22]) part(new T.CylinderGeometry(.014, .014, .42, 10), M.dark, chair, x, .68, -.27);
  for (const [x, z] of [[-.23, -.21], [.23, -.21], [-.23, .21], [.23, .21]]) part(new T.CylinderGeometry(.016, .013, .45, 12), M.dark, chair, x, .225, z);

  // desk with laptop, mug and plant, behind and to the side so it never hides a pose
  const desk = joint(rig, .9, 0, -.7); desk.rotation.y = -.4;
  part(new T.BoxGeometry(.9, .04, .5), M.desk, desk, 0, .72, 0);
  for (const [x, z] of [[-.41, -.21], [.41, -.21], [-.41, .21], [.41, .21]]) part(new T.CylinderGeometry(.016, .016, .7, 10), M.dark, desk, x, .35, z);
  part(new T.BoxGeometry(.32, .012, .22), M.white2, desk, -.08, .746, .08);
  const lid = part(new T.BoxGeometry(.32, .21, .01), M.white2, desk, -.08, .85, -.03); lid.rotation.x = -.25;
  part(new T.BoxGeometry(.29, .18, .002), M.screen, lid, 0, 0, .006);
  part(new T.CylinderGeometry(.035, .03, .09, 20), M.white2, desk, .24, .785, .08);
  part(new T.CylinderGeometry(.06, .045, .1, 20), M.pot, desk, .3, .79, -.12);
  for (let i = 0; i < 7; i++) { const l = part(new T.SphereGeometry(.05, 12, 8), M.leaf, desk, .3 + Math.cos(i) * .04, .88 + (i % 3) * .03, -.12 + Math.sin(i) * .04); l.scale.set(.5, 1.2, .35); l.rotation.set(rnd(-.6, .6), i, rnd(-.6, .6)); }

  // body
  const pelvis = joint(rig, 0, .56, 0);
  part(new T.CapsuleGeometry(.13, .1, 8, 20), M.pants, pelvis, 0, .02, 0).scale.set(1.3, 1, .9);
  const spine = joint(pelvis, 0, .08, -.02);
  part(new T.CapsuleGeometry(.125, .12, 8, 20), M.shirt, spine, 0, .07, 0).scale.set(1.15, 1, .8); // waist
  const chest = joint(spine, 0, .2, 0);
  part(new T.CapsuleGeometry(.15, .18, 10, 24), M.shirt, chest, 0, .03, 0).scale.set(1.22, 1, .78);
  part(new T.TorusGeometry(.052, .013, 10, 24), M.shirt, chest, 0, .2, 0).rotation.x = PI / 2;
  const neck = joint(chest, 0, .24, 0);
  part(new T.CylinderGeometry(.043, .05, .1, 18), M.skin, neck, 0, .03, 0);
  const head = joint(neck, 0, .17, 0);
  part(new T.SphereGeometry(.115, 40, 32), M.skin, head).scale.set(.9, 1.06, 1);
  part(new T.SphereGeometry(.085, 32, 24), M.skin, head, 0, -.05, .025).scale.set(.95, .8, .95); // jaw and chin
  part(new T.CapsuleGeometry(.013, .025, 6, 10), M.skin, head, 0, -.008, .11).rotation.x = .25; // nose
  part(new T.CapsuleGeometry(.006, .03, 4, 8), M.lip, head, 0, -.058, .095).rotation.z = PI / 2;
  const eyes = joint(head, 0, .02, 0);
  for (const s of [-1, 1]) {
    part(new T.SphereGeometry(.016, 16, 12), M.white, eyes, .036 * s, 0, .094);
    part(new T.SphereGeometry(.0095, 12, 10), M.eye, eyes, .036 * s, 0, .106);
    part(new T.CapsuleGeometry(.005, .028, 4, 8), M.hair, head, .037 * s, .05, .1).rotation.z = PI / 2 + .15 * s;
    part(new T.SphereGeometry(.026, 14, 12), M.skin, head, .104 * s, 0, -.005).scale.set(.45, 1, .75);
  }
  const hair = part(new T.SphereGeometry(.123, 40, 20, 0, PI * 2, 0, PI * .55), M.hair, head, 0, .016, -.012);
  hair.scale.set(.95, 1.05, 1.05); hair.rotation.x = -.62;
  part(new T.SphereGeometry(.07, 20, 12), M.hair, head, 0, .07, .06).scale.set(1.3, .45, .7); // fringe

  const legs = [-1, 1].map(s => {
    const hip = joint(pelvis, .095 * s, 0, .02);
    part(new T.CapsuleGeometry(.072, .3, 8, 18), M.pants, hip, 0, 0, .2).rotation.x = PI / 2;
    const knee = joint(hip, 0, 0, .4);
    part(new T.SphereGeometry(.066, 16, 12), M.pants, knee);
    part(new T.CapsuleGeometry(.056, .32, 8, 18), M.pants, knee, 0, -.21, 0);
    const ankle = joint(knee, 0, -.43, 0);
    part(new T.CapsuleGeometry(.046, .13, 8, 14), M.shoe, ankle, 0, 0, .05).rotation.x = PI / 2;
    part(new T.BoxGeometry(.09, .016, .21), M.sole, ankle, 0, -.035, .05);
    return { hip, knee, ankle };
  });
  const L = buildArm(chest, -1, M), R = buildArm(chest, 1, M);
  return { pelvis, spine, chest, neck, head, eyes, L, R, legs };
}

function rest() {
  J.spine.rotation.set(0, 0, 0); J.chest.rotation.set(0, 0, 0); J.chest.position.y = .2; J.chest.scale.setScalar(1);
  J.neck.rotation.set(0, 0, 0); J.neck.position.z = 0; J.head.rotation.set(0, 0, 0);
  J.pelvis.position.set(0, .56, 0); J.pelvis.rotation.set(0, 0, 0);
  for (const l of J.legs) { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); l.ankle.rotation.set(0, 0, 0); }
  for (const [a, s] of [[J.L, -1], [J.R, 1]]) {
    a.shoulder.position.set(.19 * s, .19, 0); a.shoulder.rotation.set(-.15, 0, .12 * s); a.elbow.rotation.set(-.9, 0, 0);
    a.hand.rotation.set(0, PI, 0); a.fingers.forEach(f => f.rotation.set(-.3, 0, 0)); a.thumb.rotation.set(0, 0, .6 * s); // palms down on the thighs (zero = palm forward)
  }
}

// Each pose: (k = 0..1 stretch amount, t = seconds, s = side sign). Camera preset per pose.
const FRONT = [1.7, 1.25, 3.0, .78], SIDE = [2.8, 1.2, .6, .85], ARMS = [1.2, 1.25, 1.6, 1.0];
const POSES = {
  idle: { cam: FRONT, f(k, t) { J.neck.rotation.z = Math.sin(t * .5) * .04; } },
  tilt: { cam: FRONT, f(k, t, s) { J.neck.rotation.z = -.45 * k * s; J.head.rotation.z = -.12 * k * s; } },
  tuck: { cam: SIDE, f(k) { J.neck.position.z = -.045 * k; J.head.rotation.x = .12 * k; } },
  look: { cam: FRONT, f(k, t, s) { J.neck.rotation.y = .95 * k * s; } },
  twist: { cam: [0.5, 1.5, 3.0, .8], f(k, t, s) {
    J.spine.rotation.y = .55 * k * s;
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(-.35, 0, .15 * sg); a.elbow.rotation.set(-1.45, 0, -.95 * sg); } // forearms folded across the chest
  } },
  reach: { cam: FRONT, f(k) {
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(lerp(-.15, -2.95, k), 0, lerp(.12, -.18, k) * sg); a.elbow.rotation.x = lerp(-.9, -.05, k); a.hand.rotation.y = lerp(PI, -PI / 2 * sg, k); } // palms face each other overhead
    J.chest.position.y = .2 + .03 * k;
  } },
  squeeze: { cam: [2.4, 1.4, 1.9, .85], f(k) {
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(lerp(-.4, .45, k), 0, .35 * sg); a.elbow.rotation.x = -1.5; }
    J.chest.rotation.x = -.12 * k;
  } },
  bendDown: { cam: [.75, .3, 1.05], focus: s => (s > 0 ? J.R : J.L).hand, f(k, t, s) { wrist(k, s, false); } },
  bendUp: { cam: [.75, .3, 1.05], focus: s => (s > 0 ? J.R : J.L).hand, f(k, t, s) { wrist(k, s, true); } },
  fist: { cam: ARMS, f(k, t) {
    const c = (Math.sin(t * PI) + 1) / 2; // 2 s open/close cycle
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) {
      a.shoulder.rotation.set(-1.1, 0, -.15 * sg); a.elbow.rotation.x = -.75;
      a.fingers.forEach((f, i) => f.rotation.set(-2.2 * c, 0, (1 - c) * (i - 1.5) * .22 * sg));
      a.thumb.rotation.set(.522 * c, -.563 * sg * c, lerp(.6, -.146, c) * sg); // tuck like the thumb stretch
    }
  } },
  // --- added poses ---
  roll: { cam: [2.2, 1.4, 2.2, .9], f(k, t) {
    const c = t * PI * .9; // one slow backward circle per ~2.2 s
    for (const a of [J.L, J.R]) { a.shoulder.position.y = .19 + Math.sin(c) * .035; a.shoulder.position.z = Math.cos(c) * .035; a.shoulder.rotation.x = -.15 + Math.cos(c) * .12; }
  } },
  levator: { cam: FRONT, f(k, t, s) {
    J.neck.rotation.set(.45 * k, -.55 * k * s, .2 * k * s); // nose toward the opposite armpit
    const A = s > 0 ? J.L : J.R; A.shoulder.rotation.set(-2.6, 0, -.6 * s); A.elbow.rotation.x = -2.1; A.hand.rotation.x = .6;
  } },
  chest: { cam: [2.5, 1.3, .3, .85], f(k) {
    J.pelvis.position.z = .12; // sit forward so the hands clear the backrest
    // hands clasped behind the lower back (angles fitted numerically to the body model)
    const q = [[.849, -.434, -.884, -.075, .852, 1.507, .23, .137], [.377, -.526, -.25, .161, 1.111, -.562, -.455, -.548]], v = i => lerp(q[0][i], q[1][i], k);
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) {
      a.shoulder.rotation.set(v(0), v(7) * sg, v(1) * sg); a.elbow.rotation.set(v(2), 0, v(3) * sg);
      a.hand.rotation.set(v(4), v(5) * sg, v(6) * sg); a.fingers.forEach(f => f.rotation.set(-.6, 0, 0));
    }
    J.chest.rotation.x = -.22 * k; J.neck.rotation.x = -.15 * k;
  } },
  cat: { cam: [2.6, 1.25, 1.2, .85], f(k, t) {
    const c = Math.sin(t * PI * .5); // round (+) and arch (-) every 4 s
    J.spine.rotation.x = .3 * c; J.chest.rotation.x = .25 * c; J.neck.rotation.x = .3 * c;
    for (const a of [J.L, J.R]) { a.shoulder.rotation.x = -.7; a.elbow.rotation.x = -.6; }
  } },
  sideBend: { cam: [0.6, 1.4, 3.2, .95], f(k, t, s) {
    const A = s > 0 ? J.R : J.L; // raised arm; body bends toward the other side
    A.shoulder.rotation.set(-.1, 0, lerp(.12, 2.9, Math.max(k, .5)) * s); A.elbow.rotation.x = -.15;
    J.spine.rotation.z = .3 * k * s; J.chest.rotation.z = .15 * k * s;
  } },
  standExt: { cam: [2.6, 1.35, 3.2, 1.0], f(k) {
    stand(); J.spine.rotation.x = -.3 * k; J.chest.rotation.x = -.1 * k; J.neck.rotation.x = -.1 * k;
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(.35, 0, .55 * sg); a.elbow.rotation.set(-1.4, 0, -.9 * sg); } // hands on hips
  } },
  prayer: { cam: [.7, .15, 1.2], focus: () => J.chest, f(k) {
    // palms pressed together in front of the chest, lowered as k rises (angles fitted numerically to the body model)
    const q = [[-.96, .035, -2.042, -1.998, -1.625, 2.71, -1.229], [-.93, -.186, -2.561, -2.541, -1.493, 2.314, -1.794]];
    const v = i => lerp(q[0][i], q[1][i], k);
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) {
      a.shoulder.rotation.set(v(0), 0, v(1) * sg); a.elbow.rotation.set(v(2), 0, v(3) * sg);
      a.hand.rotation.set(v(4), v(5) * sg, v(6) * sg); a.fingers.forEach(f => f.rotation.set(0, 0, 0));
    }
  } },
  wristRoll: { cam: ARMS, f(k, t) {
    const c = t * PI * (t % 8 < 4 ? 1 : -1); // switch direction every 4 s
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(-1.1, 0, -.15 * sg); a.elbow.rotation.x = -.75; a.hand.rotation.set(Math.cos(c) * .6, PI, Math.sin(c) * .6); } // palms down
  } },
  thumb: { cam: [.6, .25, .85], focus: s => (s > 0 ? J.R : J.L).hand, f(k, t, s) {
    const A = s > 0 ? J.R : J.L;
    A.shoulder.rotation.set(-1.35, 0, 0); A.elbow.rotation.x = -.2;
    A.thumb.rotation.set(.522, -.563 * s, -.146 * s); A.fingers.forEach(f => f.rotation.x = -2.3); // thumb tucked under fingers (fitted to the body model)
    A.hand.rotation.set(0, -PI / 2 * s, -.75 * k * s); // thumb up, then tilt the wrist toward the little finger
  } },
  figure4: { cam: [1.9, 1.3, 2.6, .75], f(k, t, s) {
    const l = J.legs[s > 0 ? 1 : 0];
    l.hip.rotation.set(-.35, -.75 * s, 0); l.knee.rotation.set(.9, 0, 0); l.ankle.rotation.set(-.3, 0, 0); // ankle rests on the other knee
    J.spine.rotation.x = .35 * k; J.chest.rotation.x = .1 * k;
    for (const a of [J.L, J.R]) { a.shoulder.rotation.x = -.7; a.elbow.rotation.x = -.9; }
  } },
  tiptoe: { cam: [2.6, 1.3, 3.3, 1.0], f(k, t) {
    const c = (1 - Math.cos(t * PI)) / 2; // up and down every 2 s
    stand(.06 * c);
    for (const l of J.legs) l.ankle.rotation.x = .55 * c;
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(-.1, 0, .2 * sg); a.elbow.rotation.x = -.1; a.hand.rotation.y = -PI / 2 * sg; } // palms toward the thighs
  } },
};
// Glowing spots on the body part each pose works, so the target is obvious at a glance.
const HL = {
  tilt: () => [J.neck], look: () => [J.neck], tuck: () => [J.neck], levator: () => [J.neck],
  roll: () => [J.L.shoulder, J.R.shoulder], reach: () => [J.chest], squeeze: () => [J.chest], chest: () => [J.chest],
  twist: () => [J.spine], cat: () => [J.spine], sideBend: () => [J.spine], standExt: () => [J.spine],
  bendDown: s => [(s > 0 ? J.R : J.L).hand], bendUp: s => [(s > 0 ? J.R : J.L).hand], thumb: s => [(s > 0 ? J.R : J.L).hand],
  fist: () => [J.L.hand, J.R.hand], prayer: () => [J.L.hand, J.R.hand], wristRoll: () => [J.L.hand, J.R.hand],
  figure4: s => [J.legs[s > 0 ? 1 : 0].hip], tiptoe: () => J.legs.map(l => l.ankle),
};
let glows = [];
function makeGlows() {
  const map = tex((g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); }, 1, 64);
  glows = [0, 1].map(() => { const g = new T.Sprite(new T.SpriteMaterial({ map, color: 0xff8a5c, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })); g.scale.setScalar(.24); g.renderOrder = 9; return g; });
}
function glow(t, k) {
  const targets = HL[pose]?.(side) || [];
  glows.forEach((g, i) => {
    const o = targets[i];
    if (!o) { g.visible = false; return; }
    if (!g.parent) scene.add(g);
    body(o).getWorldPosition(g.position);
    if (o === J.L.hand || o === J.R.hand) g.position.add(_v.set(0, -.05, 0).applyQuaternion(o.getWorldQuaternion(_q))); // palm, not wrist
    g.visible = true; g.material.opacity = (.35 + .25 * Math.sin(t * 4)) * (.4 + .6 * k);
  });
}
// Standing in front of the chair: thighs down, shins down, pelvis raised.
function stand(lift = 0) {
  J.pelvis.position.set(0, .93 + lift, .45);
  for (const l of J.legs) { l.hip.rotation.x = PI / 2; l.knee.rotation.x = -PI / 2; }
}
// Stretching arm straight forward, other hand pulls the fingers back.
function wrist(k, s, palmUp) {
  const A = s > 0 ? J.R : J.L, B = s > 0 ? J.L : J.R;
  // helper-hand angles fitted numerically so it reaches the stretching hand's fingers
  const q = palmUp ? [-.469, -1.189, .964, -.047, -.288, .051, .219, .507, .02, -.482] : [-.962, -.656, .239, .008, .255, -.881, -1.091, .17, .005, -.568];
  A.shoulder.rotation.set(-PI / 2, q[8] * s, q[9] * s); A.elbow.rotation.x = 0;
  A.hand.rotation.set(0, palmUp ? 0 : PI, 0); // arm forward + zero = palm up
  A.hand.rotation.x = 1.1 * k; // Y (palm) applies before X, so fingers bend floorward either way
  A.fingers.forEach(f => f.rotation.x = 0);
  B.shoulder.rotation.set(q[0], q[1] * s, q[2] * s); B.elbow.rotation.set(q[3], 0, q[4] * s); B.hand.rotation.set(q[5], q[6] * s, q[7] * s);
}

// ---------- realistic body: Quaternius UBC base character (CC0), driven by the mannequin joints above ----------
// The mannequin stays as an invisible "driver". Each model bone copies its driver joint's orientation through a
// fixed offset C found at the driver's zero pose (all joint rotations 0 = seated, arms down, palms facing back).
let H = null;
const body = o => (o && H?.focus.get(o)) || o; // driver joint -> matching bone of the realistic body // { bones: [{b, d, C, curl}], pelvis, oBind, map }
const _q = new T.Quaternion(), _q2 = new T.Quaternion(), _v = new T.Vector3(), _v2 = new T.Vector3();
function rigQuat(o, out) { o.getWorldQuaternion(out); return out.premultiply(_q2.copy(rig.quaternion).invert()); }
function rigPos(o, out) { return rig.worldToLocal(o.getWorldPosition(out)); }
function swing(from, to) { return new T.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()); }
function basis(a1, a2) { // orthonormal frame from a primary and a rough secondary direction
  const x = a1.clone().normalize(), y = a2.clone().addScaledVector(x, -a2.dot(x)).normalize();
  return new T.Matrix4().makeBasis(x, y, new T.Vector3().crossVectors(x, y));
}
async function loadHuman() {
  const L = new T.GLTFLoader();
  const [g, h] = await Promise.all(['assets/human.glb', 'assets/hair.glb'].map(u => L.loadAsync(new URL(u, import.meta.url).href)));
  const model = g.scene, B = {};
  model.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  h.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  rig.add(model); model.add(h.scene); rig.updateMatrixWorld(true);
  // scale: leg length matches the driver (thigh .4 + shin .43)
  const P = n => rigPos(B[n], new T.Vector3());
  const leg = P('thigh_l').distanceTo(P('calf_l')) + P('calf_l').distanceTo(P('foot_l'));
  model.scale.setScalar(.83 / leg); rig.updateMatrixWorld(true);
  const hair = h.scene.children[0]; B.Head.attach(hair);
  rig.updateMatrixWorld(true);
  const bindQ = n => rigQuat(B[n], new T.Quaternion());
  const dir = (a, b) => P(b).sub(P(a));
  const bones = [], TZ = {};
  const add = (n, d, tz, extra) => { TZ[n] = tz; bones.push({ b: B[n], d, C: tz.clone(), ...extra }); };
  const DOWN = new T.Vector3(0, -1, 0), FWD = new T.Vector3(0, 0, 1);
  add('pelvis', J.pelvis, bindQ('pelvis'));
  add('spine_01', J.spine, bindQ('spine_01'));
  add('spine_02', J.spine, bindQ('spine_02'), { mid: J.chest });
  add('spine_03', J.chest, bindQ('spine_03'));
  add('neck_01', J.neck, bindQ('neck_01'));
  add('Head', J.head, bindQ('Head'));
  for (const x of ['l', 'r']) {
    // driver arm on the same screen side as this model arm
    const side = Math.sign(P('upperarm_' + x).x), D = side < 0 ? J.L : J.R, leg = J.legs[side < 0 ? 0 : 1];
    add('upperarm_' + x, D.shoulder, swing(dir('upperarm_' + x, 'lowerarm_' + x), DOWN).multiply(bindQ('upperarm_' + x)));
    add('lowerarm_' + x, D.elbow, swing(dir('lowerarm_' + x, 'hand_' + x), DOWN).multiply(bindQ('lowerarm_' + x)));
    // hand: fingers point down, index->pinky runs along -x on the driver's right (+x) side
    const Fa = basis(dir('hand_' + x, 'middle_01_' + x), dir('index_01_' + x, 'pinky_01_' + x));
    const Fb = basis(DOWN, new T.Vector3(-side, 0, 0));
    const hq = new T.Quaternion().setFromRotationMatrix(Fb.multiply(Fa.transpose())).multiply(bindQ('hand_' + x));
    add('hand_' + x, D.hand, hq);
    const rel = n => hq.clone().multiply(bindQ('hand_' + x).invert()).multiply(bindQ(n)); // rigid with the hand at zero
    ['index', 'middle', 'ring', 'pinky'].forEach((f, i) => {
      const df = D.fingers[3 - i]; // driver finger 3 sits on the thumb side
      for (let k = 1; k <= 3; k++) add(`${f}_0${k}_${x}`, df, rel(`${f}_0${k}_${x}`), { curl: k - 1 });
    });
    const tz0 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), .6 * side).invert();
    for (let k = 1; k <= 3; k++) add(`thumb_0${k}_${x}`, D.thumb, tz0.clone().multiply(rel(`thumb_0${k}_${x}`)));
    add('thigh_' + x, leg.hip, swing(dir('thigh_' + x, 'calf_' + x), FWD).multiply(bindQ('thigh_' + x)));
    add('calf_' + x, leg.knee, swing(dir('calf_' + x, 'foot_' + x), DOWN).multiply(bindQ('calf_' + x)));
    add('foot_' + x, leg.ankle, bindQ('foot_' + x));
  }
  // walk order: parents first; unmapped bones (clavicles, toes, leaf ends) keep their bind rotation
  const order = []; B.pelvis.parent.traverse(o => o.isBone && order.push(o));
  const map = new Map(bones.map(x => [x.b, x]));
  const hip = P('thigh_l').add(P('thigh_r')).multiplyScalar(.5);
  H = { order, map, model, B, oBind: P('pelvis').sub(hip), hide: [], twist: ['l', 'r'].map(x => [B['lowerarm_' + x], B['hand_' + x]]) };
  J.pelvis.traverse(o => { if (o.isMesh) { o.visible = false; H.hide.push(o); } }); // procedural body off
  H.focus = new Map([[J.chest, B.spine_03], [J.neck, B.neck_01], [J.spine, B.spine_01], [J.L.hand, B[Math.sign(P('hand_l').x) < 0 ? 'hand_l' : 'hand_r']], [J.R.hand, B[Math.sign(P('hand_l').x) < 0 ? 'hand_r' : 'hand_l']],
    [J.L.shoulder, B[Math.sign(P('hand_l').x) < 0 ? 'upperarm_l' : 'upperarm_r']], [J.R.shoulder, B[Math.sign(P('hand_l').x) < 0 ? 'upperarm_r' : 'upperarm_l']],
    ...J.legs.map((l, i) => [l.hip, B[(i === 0) === (Math.sign(P('thigh_l').x) < 0) ? 'thigh_l' : 'thigh_r']]), ...J.legs.map((l, i) => [l.ankle, B[(i === 0) === (Math.sign(P('foot_l').x) < 0) ? 'foot_l' : 'foot_r']])]);
}
const _pw = new T.Quaternion(), _wq = new T.Quaternion(), _dq = new T.Quaternion(), _cq = new T.Quaternion(), WQ = new Map();
function drive() {
  if (!H) return;
  rig.updateMatrixWorld(true);
  WQ.clear();
  for (const b of H.order) {
    const m = H.map.get(b), pw = WQ.get(b.parent) || b.parent.getWorldQuaternion(new T.Quaternion());
    let w;
    if (m) { // world = driver world * extra finger curl * C   (C was measured rig-relative at the zero pose)
      m.d.getWorldQuaternion(_dq);
      if (m.mid) _dq.slerp(m.mid.getWorldQuaternion(_cq), .5);
      for (let i = 0; i < (m.curl || 0); i++) _dq.multiply(m.d.quaternion);
      w = _dq.clone().multiply(m.C);
      b.quaternion.copy(pw).invert().multiply(w);
    } else w = pw.clone().multiply(b.quaternion);
    WQ.set(b, w);
  }
  // share wrist twist with the forearm, as real forearms rotate (avoids a "candy wrapper" wrist)
  for (const [lo, hd] of H.twist) {
    const ax = _v.copy(hd.position).normalize(), r = hd.quaternion;
    const tw = _q.set(r.x, r.y, r.z, r.w), d = ax.x * r.x + ax.y * r.y + ax.z * r.z;
    tw.set(ax.x * d, ax.y * d, ax.z * d, r.w).normalize(); // twist part of the wrist rotation about the forearm
    const half = _q2.identity().slerp(tw, .6);
    lo.quaternion.multiply(half); hd.quaternion.premultiply(half.invert());
  }
  // pelvis follows the driver's hip centre
  J.pelvis.localToWorld(_v.set(0, 0, .02));
  _v.add(_v2.copy(H.oBind).applyQuaternion(J.pelvis.getWorldQuaternion(_q)));
  H.B.pelvis.parent.updateWorldMatrix(true, false);
  H.B.pelvis.position.copy(H.B.pelvis.parent.worldToLocal(_v));
}

function size() {
  if (!host) return;
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// Ease every joint toward its target so pose changes glide instead of snapping.
function blend(dt) {
  const a = cur ? 1 - Math.exp(-dt * 7) : 1;
  cur = cur || ANIM.map(o => [o.rotation.x, o.rotation.y, o.rotation.z, o.position.z, o.position.y]);
  ANIM.forEach((o, i) => {
    const c = cur[i], r = o.rotation;
    c[0] = lerp(c[0], r.x, a); c[1] = lerp(c[1], r.y, a); c[2] = lerp(c[2], r.z, a); c[3] = lerp(c[3], o.position.z, a); c[4] = lerp(c[4], o.position.y, a);
    r.set(c[0], c[1], c[2]); o.position.z = c[3]; o.position.y = c[4];
  });
}

// Drop resolution, then shadow detail, when frames come in slow (older phones).
let ema = 16, slow = 0, tier = 0;
function adapt(dt) {
  if (dt <= 0 || dt > 500) return;
  ema = ema * .95 + dt * .05;
  const budget = mobile ? (pose === 'idle' ? 90 : 45) : 30;
  slow = ema > budget ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40 && tier < 2) {
    tier++; slow = 0;
    if (tier === 1) renderer.setPixelRatio(1);
    if (tier === 2) { keyLight.shadow.mapSize.setScalar(256); keyLight.shadow.map?.dispose(); keyLight.shadow.map = null; keyLight.shadow.blurSamples = 6; }
    size();
  }
}
function frame(now = performance.now()) {
  raf = requestAnimationFrame(frame);
  if (document.hidden || !visible || !host || !host.isConnected || !host.offsetParent) { last = now; return; }
  if (mobile && now - last < (pose === 'idle' ? 66 : 31)) return; // phones: 30 fps in a routine, 15 fps while idle
  adapt(now - last);
  const t = clock.getElapsedTime();
  rest();
  const P = POSES[pose] || POSES.idle;
  const k = reduced.matches ? 1 : hold((t % 4) / 4);
  P.f(pose === 'idle' ? 0 : k, reduced.matches ? 0 : t, side);
  if (!reduced.matches) J.chest.scale.y *= 1 + Math.sin(t * 1.7) * .01;
  J.eyes.scale.y = (performance.now() / 1000) % 4.3 < .13 ? .1 : 1; // blink
  blend(Math.min(.1, (now - last) / 1000));
  drive();
  glow(t, k);
  const [x, y, z, ly] = P.cam;
  if (!drag && now - releasedAt > 2500) yawGoal *= .96; // drift back to the coach's best angle
  yaw = lerp(yaw, yawGoal, .15);
  const fit = Math.max(1, Math.pow(.95 / camera.aspect, .7)); // back off on tall phone screens
  const gx = x * (pose === 'tuck' ? 1 : side >= 0 ? 1 : -1) * fit, gz = z * fit, c = Math.cos(yaw), sn = Math.sin(yaw);
  if (P.focus) { // close-up: camera offset from the joint that matters (hands, chest)
    body(P.focus(side)).getWorldPosition(camGoal.look);
    camGoal.pos.set(camGoal.look.x + gx * c + gz * sn, camGoal.look.y + y * fit, camGoal.look.z + gz * c - gx * sn);
  } else { camGoal.pos.set(gx * c + gz * sn, y + (fit - 1) * .3, gz * c - gx * sn); camGoal.look.set(0, ly, 0); }
  camera.position.lerp(camGoal.pos, .08); camLook.lerp(camGoal.look, .08); camera.lookAt(camLook);
  renderer.render(scene, camera);
  last = now;
}

export function init() {
  if (renderer) return true;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.VSMShadowMap; // blurred, soft-edged shadows
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(32, 1, .1, 20); camera.position.copy(camGoal.pos);

  // Soft three-point light: warm key with soft shadows, cool sky fill, rim from behind.
  const pm = new T.PMREMGenerator(renderer); // room reflections give skin, fabric and wood believable light
  scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .32; pm.dispose();
  scene.add(new T.HemisphereLight(0xeaf4ff, 0x8a7a66, .35));
  keyLight = new T.DirectionalLight(0xffeedd, 3.2);
  keyLight.position.set(2.2, 3.6, 2.4); keyLight.castShadow = true;
  Object.assign(keyLight.shadow.camera, { left: -1.6, right: 1.6, top: 1.8, bottom: -1, near: .5, far: 8 });
  keyLight.shadow.mapSize.setScalar(mobile ? 512 : 1024); keyLight.shadow.radius = 10; keyLight.shadow.blurSamples = 12; keyLight.shadow.bias = -.002;
  scene.add(keyLight);
  const rim = new T.DirectionalLight(0xbfe6d8, 1.4); rim.position.set(-2.5, 2.2, -2.5); scene.add(rim);


  J = build();
  makeGlows();
  if (!navigator.connection?.saveData) loadHuman().catch(e => console.warn('3D body: using mannequin', e)); // ~0.55 MB; data saver keeps the light mannequin
  ANIM = [J.pelvis, ...J.legs.flatMap(l => [l.hip, l.knee, l.ankle]), J.spine, J.chest, J.neck, J.head, ...[J.L, J.R].flatMap(a => [a.shoulder, a.elbow, a.hand, a.thumb, ...a.fingers])];

  // Drag sideways to turn the view; vertical swipes still scroll the page (touch-action: pan-y).
  const cv = renderer.domElement;
  cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y0: yawGoal }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', e => { if (drag) yawGoal = Math.max(-1.2, Math.min(1.2, drag.y0 - (e.clientX - drag.x) / 160)); });
  const up = () => { drag = null; releasedAt = performance.now(); cv.style.cursor = 'grab'; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);
  clock = { t0: performance.now(), start() { this.t0 = performance.now(); }, getElapsedTime() { return (performance.now() - this.t0) / 1000; } };
  new ResizeObserver(size).observe(document.body);
  addEventListener('resize', size);
  frame();
  return true;
}

// The coach faces the user like a mirror: "left side" is done with the coach's right arm, so it shows on the user's left.
// Move the single canvas into a host element and show a pose.
export function show(el, name = 'idle', s = 1) {
  if (!init()) return false;
  if (host !== el) { host = el; el.appendChild(renderer.domElement); size(); }
  if (name !== pose) clock.start();
  pose = name; side = s === 'right' ? 1 : -1;
  return true;
}
export function setPose(name, s) { pose = name; side = s === 'right' ? 1 : -1; clock.start(); }
