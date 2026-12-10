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

function mat(color, rough = .7) { return new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }); }
function part(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
function joint(parent, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; }

function buildHand(parent, m, s) {
  const hand = joint(parent, 0, -.24, 0);
  part(new T.BoxGeometry(.075, .08, .028), m, hand, 0, -.045, 0);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const f = joint(hand, (-.027 + i * .018) * s, -.085, 0);
    part(new T.CapsuleGeometry(.008, .045 - Math.abs(i - 1.5) * .006, 4, 8), m, f, 0, -.028, 0);
    fingers.push(f);
  }
  const thumb = joint(hand, .04 * s, -.03, .01);
  part(new T.CapsuleGeometry(.009, .035, 4, 8), m, thumb, 0, -.022, 0);
  thumb.rotation.z = .6 * s;
  return { hand, fingers, thumb };
}

function buildArm(chest, s, M) {
  const shoulder = joint(chest, .2 * s, .2, 0);
  part(new T.SphereGeometry(.062, 20, 16), M.shirt, shoulder);
  part(new T.CapsuleGeometry(.052, .2, 6, 14), M.shirt, shoulder, 0, -.13, 0);
  const elbow = joint(shoulder, 0, -.27, 0);
  part(new T.CapsuleGeometry(.042, .19, 6, 14), M.skin, elbow, 0, -.12, 0);
  return { shoulder, elbow, ...buildHand(elbow, M.skin, s) };
}

function build() {
  const M = { skin: mat(0xe8c4a2, .5), shirt: mat(0x2f6f5e, .8), pants: mat(0x2b3532, .85), chair: mat(0xd8c7ad, .55), dark: mat(0x6b5a48, .5),
    hair: mat(0x2a211c, .6), eye: mat(0x1d1a18, .3), shoe: mat(0xf2efe8, .6), rug: mat(0xcfdccf, .95) };
  rig = new T.Group(); scene.add(rig);

  // chair
  const chair = joint(rig);
  part(new T.BoxGeometry(.56, .06, .52), M.chair, chair, 0, .47, 0);
  part(new T.BoxGeometry(.56, .55, .05), M.chair, chair, 0, .8, -.25);
  for (const [x, z] of [[-.24, -.22], [.24, -.22], [-.24, .22], [.24, .22]]) part(new T.CylinderGeometry(.022, .018, .45, 10), M.dark, chair, x, .225, z);

  // body
  const pelvis = joint(rig, 0, .56, 0);
  part(new T.CapsuleGeometry(.14, .1, 6, 16), M.pants, pelvis, 0, .02, 0).scale.set(1.25, 1, .85);
  const spine = joint(pelvis, 0, .08, -.02);
  const chest = joint(spine, 0, .2, 0);
  part(new T.CapsuleGeometry(.15, .26, 8, 20), M.shirt, chest, 0, 0, 0).scale.set(1.2, 1, .8);
  const neck = joint(chest, 0, .26, 0);
  part(new T.CylinderGeometry(.045, .05, .08, 14), M.skin, neck, 0, .03, 0);
  const head = joint(neck, 0, .17, 0);
  part(new T.SphereGeometry(.12, 32, 24), M.skin, head).scale.set(.92, 1.05, 1);
  part(new T.SphereGeometry(.02, 12, 10), M.skin, head, 0, -.01, .115); // nose shows facing direction
  for (const s of [-1, 1]) {
    part(new T.SphereGeometry(.013, 10, 8), M.eye, head, .038 * s, .022, .104);
    part(new T.SphereGeometry(.026, 12, 10), M.skin, head, .108 * s, 0, 0).scale.set(.5, 1, .8);
  }
  const hair = part(new T.SphereGeometry(.128, 32, 16, 0, PI * 2, 0, PI * .52), M.hair, head, 0, .012, -.008);
  hair.scale.set(.94, 1.05, 1.04); hair.rotation.x = -.6;
  part(new T.TorusGeometry(.055, .014, 8, 20), M.shirt, chest, 0, .22, 0).rotation.x = PI / 2;

  const legs = [];
  for (const s of [-1, 1]) {
    const hip = joint(pelvis, .1 * s, 0, .02);
    part(new T.CapsuleGeometry(.07, .3, 6, 14), M.pants, hip, 0, 0, .2).rotation.x = PI / 2;
    const knee = joint(hip, 0, 0, .4);
    part(new T.CapsuleGeometry(.055, .34, 6, 14), M.pants, knee, 0, -.22, 0);
    part(new T.CapsuleGeometry(.045, .12, 6, 12), M.shoe, knee, 0, -.43, .06).rotation.x = PI / 2;
    legs.push(knee);
  }
  const L = buildArm(chest, -1, M), R = buildArm(chest, 1, M);
  const rug = new T.Mesh(new T.CylinderGeometry(.95, .95, .012, 64), M.rug); rug.position.y = .006; rug.receiveShadow = true; rig.add(rug);
  return { pelvis, spine, chest, neck, head, L, R };
}

function rest() {
  J.spine.rotation.set(0, 0, 0); J.chest.rotation.set(0, 0, 0); J.chest.position.y = .2; J.chest.scale.setScalar(1);
  J.neck.rotation.set(0, 0, 0); J.neck.position.z = 0; J.head.rotation.set(0, 0, 0);
  for (const [a, s] of [[J.L, -1], [J.R, 1]]) {
    a.shoulder.rotation.set(-.15, 0, .12 * s); a.elbow.rotation.set(-.9, 0, 0);
    a.hand.rotation.set(0, PI / 2 * s, 0); a.fingers.forEach(f => f.rotation.set(-.3, 0, 0));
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
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(lerp(-.15, -2.95, k), 0, lerp(.12, -.18, k) * sg); a.elbow.rotation.x = lerp(-.9, -.05, k); a.hand.rotation.y = PI / 2 * sg * k; }
    J.chest.position.y = .2 + .03 * k;
  } },
  squeeze: { cam: [2.4, 1.4, 1.9, .85], f(k) {
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) { a.shoulder.rotation.set(lerp(-.4, .45, k), 0, .35 * sg); a.elbow.rotation.x = -1.5; }
    J.chest.rotation.x = -.12 * k;
  } },
  bendDown: { cam: ARMS, f(k, t, s) { wrist(k, s, false); } },
  bendUp: { cam: ARMS, f(k, t, s) { wrist(k, s, true); } },
  fist: { cam: ARMS, f(k, t) {
    const c = (Math.sin(t * PI) + 1) / 2; // 2 s open/close cycle
    for (const [a, sg] of [[J.L, -1], [J.R, 1]]) {
      a.shoulder.rotation.set(-1.1, 0, -.15 * sg); a.elbow.rotation.x = -.75;
      a.fingers.forEach((f, i) => f.rotation.set(-2.2 * c, 0, (1 - c) * (i - 1.5) * .22 * sg));
      a.thumb.rotation.x = -1.2 * c;
    }
  } },
};
// Stretching arm straight forward, other hand pulls the fingers back.
function wrist(k, s, palmUp) {
  const A = s > 0 ? J.R : J.L, B = s > 0 ? J.L : J.R;
  A.shoulder.rotation.set(-PI / 2, 0, 0); A.elbow.rotation.x = 0;
  A.hand.rotation.set(0, palmUp ? PI : 0, 0);
  A.hand.rotation.x = 1.1 * k; // Y (palm) applies before X, so fingers bend floorward either way
  A.fingers.forEach(f => f.rotation.x = 0);
  B.shoulder.rotation.set(-1.25, 0, .45 * s); B.elbow.rotation.x = -.7; B.hand.rotation.x = .9 * k;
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
  cur = cur || ANIM.map(o => [o.rotation.x, o.rotation.y, o.rotation.z, o.position.z]);
  ANIM.forEach((o, i) => {
    const c = cur[i], r = o.rotation;
    c[0] = lerp(c[0], r.x, a); c[1] = lerp(c[1], r.y, a); c[2] = lerp(c[2], r.z, a); c[3] = lerp(c[3], o.position.z, a);
    r.set(c[0], c[1], c[2]); o.position.z = c[3];
  });
}

function frame(now = performance.now()) {
  raf = requestAnimationFrame(frame);
  if (document.hidden || !visible || !host || !host.isConnected || !host.offsetParent) { last = now; return; }
  if (mobile && now - last < 31) return; // ~30 fps on phones saves battery
  const t = clock.getElapsedTime();
  rest();
  const P = POSES[pose] || POSES.idle;
  const k = reduced.matches ? 1 : hold((t % 4) / 4);
  P.f(pose === 'idle' ? 0 : k, reduced.matches ? 0 : t, side);
  if (!reduced.matches) J.chest.scale.y *= 1 + Math.sin(t * 1.7) * .01;
  blend(Math.min(.1, (now - last) / 1000));
  const [x, y, z, ly] = P.cam;
  if (!drag && now - releasedAt > 2500) yawGoal *= .96; // drift back to the coach's best angle
  yaw = lerp(yaw, yawGoal, .15);
  const fit = Math.max(1, Math.pow(.95 / camera.aspect, .7)); // back off on tall phone screens
  const gx = x * (pose === 'tuck' ? 1 : side >= 0 ? 1 : -1) * fit, gz = z * fit, c = Math.cos(yaw), sn = Math.sin(yaw);
  camGoal.pos.set(gx * c + gz * sn, y + (fit - 1) * .3, gz * c - gx * sn); camGoal.look.set(0, ly, 0);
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
  scene.add(new T.HemisphereLight(0xeaf4ff, 0x8a7a66, 1.1));
  keyLight = new T.DirectionalLight(0xfff1de, 2.6);
  keyLight.position.set(2.2, 3.6, 2.4); keyLight.castShadow = true;
  Object.assign(keyLight.shadow.camera, { left: -1.2, right: 1.2, top: 1.8, bottom: -.4, near: .5, far: 8 });
  keyLight.shadow.mapSize.setScalar(mobile ? 512 : 1024); keyLight.shadow.radius = 10; keyLight.shadow.blurSamples = 12; keyLight.shadow.bias = -.002;
  scene.add(keyLight);
  const rim = new T.DirectionalLight(0xbfe6d8, 1.4); rim.position.set(-2.5, 2.2, -2.5); scene.add(rim);

  const floor = new T.Mesh(new T.CircleGeometry(2.2, 48), new T.ShadowMaterial({ opacity: .18 }));
  floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);

  J = build();
  ANIM = [J.spine, J.chest, J.neck, J.head, ...[J.L, J.R].flatMap(a => [a.shoulder, a.elbow, a.hand, a.thumb, ...a.fingers])];
  scene.traverse(o => { if (o.isMesh && o.material.isShadowMaterial) o.castShadow = false; });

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

// Move the single canvas into a host element and show a pose.
export function show(el, name = 'idle', s = 1) {
  if (!init()) return false;
  if (host !== el) { host = el; el.appendChild(renderer.domElement); size(); }
  if (name !== pose) clock.start();
  pose = name; side = s === 'right' ? -1 : 1;
  return true;
}
export function setPose(name, s) { pose = name; side = s === 'right' ? -1 : 1; clock.start(); }
