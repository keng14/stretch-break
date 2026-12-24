# Rebuilding assets/human.glb

Source: Quaternius "Universal Base Characters [Standard]" (CC0): `Superhero_Male_FullBody.gltf/.bin`, `T_Superhero_Male_Dark.png`, `T_Superhero_Male_Normal.png`, `T_Eye_Brown.png`, `Hair_SimpleParted.gltf/.bin`, all in one folder `SRC`.

```
python3 tools/mkhuman.py SRC work      # paints shirt/trousers/socks into body.jpg, flattens body_n.jpg under clothes
python3 tools/mkgltf.py SRC work       # strips unused data, swaps textures, writes human.gltf + hair.gltf
cd work && npx @gltf-transform/cli@4 prune human.gltf h1.glb && npx @gltf-transform/cli@4 quantize h1.glb human.glb
npx @gltf-transform/cli@4 prune hair.gltf a1.glb && npx @gltf-transform/cli@4 quantize a1.glb hair.glb
```
Clothes colours: `COL` in mkhuman.py. three.min.js must export GLTFLoader (esbuild bundle of three r187).
