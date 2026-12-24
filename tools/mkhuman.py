# Build assets/human.glb from Quaternius UBC Superhero_Male (CC0): paint office clothes into the
# base-color texture by skin-weight regions, flatten normals under clothes, strip unused data, pack GLB.
import json, struct, sys, os
import numpy as np
from PIL import Image, ImageFilter
SRC = sys.argv[1]; OUT = sys.argv[2]; TEX = 1024
g = json.load(open(f'{SRC}/Superhero_Male_FullBody.gltf'))
binb = open(f'{SRC}/Superhero_Male_FullBody.bin', 'rb').read()
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0) or dt.itemsize * n
    raw = np.frombuffer(binb, np.uint8, count=stride * (a['count'] - 1) + dt.itemsize * n, offset=off)
    out = np.lib.stride_tricks.as_strided(raw, (a['count'], dt.itemsize * n), (stride, 1)).copy().view(dt).reshape(a['count'], n)
    if a.get('normalized'): out = out.astype(np.float32) / np.iinfo(dt).max
    return out
names = [n['name'] for n in g['nodes']]
joints = g['skins'][0]['joints']; jname = [names[j] for j in joints]
body = next(m for m in g['meshes'] if m['name'].startswith('Sphere'))
pr = body['primitives'][0]; A = pr['attributes']
P = acc(A['POSITION']); UV = acc(A['TEXCOORD_0']); JO = acc(A['JOINTS_0']); W = acc(A['WEIGHTS_0']); IDX = acc(pr['indices']).ravel()
# Blender export: mesh is Y-up already in glTF space? figure height axis from extent
ext = P.max(0) - P.min(0); print('extent', ext, 'min', P.min(0), 'max', P.max(0))
up = 1; H0, H1 = P[:, up].min(), P[:, up].max(); h = (P[:, up] - H0) / (H1 - H0)
def wsum(pred):
    s = np.zeros(len(P))
    for k in range(4):
        m = np.array([pred(jname[j]) for j in JO[:, k]]); s += W[:, k] * m
    return s
arm_up = wsum(lambda n: n.startswith('upperarm'))
arm_lo = wsum(lambda n: n.startswith(('lowerarm', 'hand')) or any(n.startswith(f) for f in ('index', 'middle', 'ring', 'pinky', 'thumb')))
leg = wsum(lambda n: n.startswith(('thigh', 'calf')))
foot = wsum(lambda n: n.startswith(('foot', 'ball')))
head = wsum(lambda n: n in ('Head', 'neck_01'))
# regions: 0 skin, 1 shirt, 2 pants, 3 shoe
WAIST = .565; NECK = .835
reg = np.zeros(len(P), np.int32)
clav = wsum(lambda n: n.startswith('clavicle'))
torso = (h > WAIST) & (((h < NECK) & (head < .6)) | (h < .8) | ((clav > .25) & (h < .87))) & (arm_lo < .5)
reg[torso] = 1
reg[(arm_up > .5) & (h > .62)] = 1  # short sleeves
reg[(h <= WAIST) & (h > .06)] = 2
reg[(arm_lo > .5)] = 0
reg[foot > .4] = 3; reg[h <= .06] = 3
print('counts', np.bincount(reg, minlength=4))
# rasterize region one-hot into UV space
S = 2048
lab = np.zeros((S, S, 4), np.float32); cov = np.zeros((S, S), np.float32)
uvp = UV.copy(); uvp[:, 1] = uvp[:, 1]  # glTF uv: origin top-left, matches image rows
onehot = np.eye(4, dtype=np.float32)[reg]
tri = IDX.reshape(-1, 3)
for a, b, c in tri:
    pa, pb, pc = uvp[a] * S, uvp[b] * S, uvp[c] * S
    x0, x1 = int(max(0, np.floor(min(pa[0], pb[0], pc[0])))), int(min(S - 1, np.ceil(max(pa[0], pb[0], pc[0]))))
    y0, y1 = int(max(0, np.floor(min(pa[1], pb[1], pc[1])))), int(min(S - 1, np.ceil(max(pa[1], pb[1], pc[1]))))
    if x1 < x0 or y1 < y0: continue
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
    d = (pb[1] - pc[1]) * (pa[0] - pc[0]) + (pc[0] - pb[0]) * (pa[1] - pc[1])
    if abs(d) < 1e-9: continue
    l1 = ((pb[1] - pc[1]) * (xs - pc[0]) + (pc[0] - pb[0]) * (ys - pc[1])) / d
    l2 = ((pc[1] - pa[1]) * (xs - pc[0]) + (pa[0] - pc[0]) * (ys - pc[1])) / d
    l3 = 1 - l1 - l2; m = (l1 >= -.02) & (l2 >= -.02) & (l3 >= -.02)
    v = l1[..., None] * onehot[a] + l2[..., None] * onehot[b] + l3[..., None] * onehot[c]
    sub = lab[y0:y1 + 1, x0:x1 + 1]; sub[m] = v[m]; cov[y0:y1 + 1, x0:x1 + 1][m] = 1
# dilate labels into gutters so seams don't bleed skin
labi = Image.fromarray((lab.argmax(-1) * 60 + cov * 1).astype(np.uint8))
L = lab.argmax(-1); L[cov == 0] = 255
for _ in range(6):
    Li = Image.fromarray(L.astype(np.uint8)); mx = np.array(Li.filter(ImageFilter.MinFilter(3)))
    L = np.where(L == 255, mx, L)
L[L == 255] = 0
base = np.array(Image.open(f'{SRC}/T_Superhero_Male_Dark.png').convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32) / 255
nrm = np.array(Image.open(f'{SRC}/T_Superhero_Male_Normal.png').convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32) / 255
lum = base.mean(-1, keepdims=True); lum_s = np.array(Image.fromarray((lum[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)[..., None] / 255
detail = np.clip(1 + (lum - lum_s) * .18, .9, 1.1)  # keep a hint of folds, drop the muscle map
rng = np.random.default_rng(1); noise = 1 + (rng.random((S, S, 1)) - .5) * .05
COL = {1: np.array([0x2f, 0x6b, 0x5b]) / 255, 2: np.array([0x3a, 0x4a, 0x5e]) / 255, 3: np.array([0x4b, 0x4a, 0x48]) / 255}
out = base.copy(); flat = np.array([.5, .5, 1.0])
soft = {k: np.array(Image.fromarray(((L == k) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))).astype(np.float32)[..., None] / 255 for k in COL}
for k, c in COL.items():
    paint = np.clip(c * detail * noise, 0, 1)
    out = out * (1 - soft[k]) + paint * soft[k]
    nrm = nrm * (1 - soft[k] * .93) + flat * soft[k] * .93
os.makedirs(OUT, exist_ok=True)
Image.fromarray((out * 255).astype(np.uint8)).resize((TEX, TEX), Image.LANCZOS).save(f'{OUT}/body.jpg', quality=84)
Image.fromarray((nrm * 255).astype(np.uint8)).resize((TEX, TEX), Image.LANCZOS).save(f'{OUT}/body_n.jpg', quality=88)
Image.fromarray((L * 70).astype(np.uint8)).resize((512, 512)).save(f'{OUT}/_regions.png')
print('done')
