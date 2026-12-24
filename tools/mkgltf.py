import json,sys,shutil
SRC,OUT=sys.argv[1],sys.argv[2]
g=json.load(open(f'{SRC}/Superhero_Male_FullBody.gltf'))
for m in g['meshes']:
    for p in m['primitives']:
        for k in ['TEXCOORD_1','TEXCOORD_2','TEXCOORD_3','COLOR_0','COLOR_1']: p['attributes'].pop(k,None)
g['buffers'][0]['uri']='src.bin'; shutil.copy(f'{SRC}/Superhero_Male_FullBody.bin',f'{OUT}/src.bin')
shutil.copy(f'{SRC}/T_Eye_Brown.png',f'{OUT}/eye.png')
g['images']=[{'uri':'body.jpg'},{'uri':'body_n.jpg'},{'uri':'eye.png'}]
g['textures']=[{'source':i} for i in range(3)]; g.pop('samplers',None)
g['materials']=[
 {'name':'brow','pbrMetallicRoughness':{'baseColorFactor':[.09,.07,.06,1],'metallicFactor':0,'roughnessFactor':.8}},
 {'name':'eyes','pbrMetallicRoughness':{'baseColorTexture':{'index':2},'metallicFactor':0,'roughnessFactor':.25}},
 {'name':'body','normalTexture':{'index':1},'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.62}}]
json.dump(g,open(f'{OUT}/human.gltf','w'))
h=json.load(open(f'{SRC}/Hair_SimpleParted.gltf'))
h['buffers'][0]['uri']='hair.bin'; shutil.copy(f'{SRC}/Hair_SimpleParted.bin',f'{OUT}/hair.bin')
for k in ['images','textures','samplers']: h.pop(k,None)
h['materials']=[{'name':'hair','doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[.06,.045,.035,1],'metallicFactor':0,'roughnessFactor':.55}}]
for m in h['meshes']:
    for p in m['primitives']:
        for k in list(p['attributes']):
            if k not in ('POSITION','NORMAL'): p['attributes'].pop(k)
json.dump(h,open(f'{OUT}/hair.gltf','w'))
print([ (m['name'],[p.get('material') for p in m['primitives']]) for m in g['meshes']])
