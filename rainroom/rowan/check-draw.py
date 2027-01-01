"""Check the baked right hand against the torso and hip at 24 fps.
Run from rainroom with the same bpy environment as arrival.py.
"""
import bpy,numpy as np
import json,base64
d=json.load(open('art/arrival.json'))
def read(k,dtype,n):return np.frombuffer(base64.b64decode(d[k]),dtype=dtype).reshape(-1,n)
p=read('xyz','<i2',3)/16000
j=read('bones','u1',4)
w=read('weights','u1',4)/255
m=read('poses','<f4',12).reshape(-1,d['count'],3,4)
# Rowan Swag deform order, including all fifteen finger joints.
hand=d['hand'][0]
assert hand==27 and d['count']==51
def skin(f,ids):return np.einsum('nkij,nj,nk->ni',m[f][j[ids]],np.c_[p[ids],np.ones(len(ids))],w[ids]/w[ids].sum(1)[:,None])
from mathutils.bvhtree import BVHTree
tri=read('idx','<u4',3)
def region(mask):
 ids=np.where(mask)[0]
 lookup=np.full(len(p),-1);lookup[ids]=np.arange(len(ids))
 return ids,lookup[tri[mask[tri].all(1)]].tolist()
arm=(j[:,0]>=24)&(j[:,0]<=42)
body=region((~arm)&(p[:,0]<.02)&(p[:,2]>.56)&(p[:,2]<1.45))
palm=region((j[:,0]>=27)&(j[:,0]<=42))
for f in range(370,457):
 def tree(r):return BVHTree.FromPolygons(skin(f,r[0]).tolist(),r[1],all_triangles=True)
 pairs=tree(palm).overlap(tree(body))
 if pairs:raise AssertionError(f,round(f/24,3),len(pairs),np.unique(j[palm[0][np.array(palm[1])[[i for i,k in pairs]]],0]))

print('Hand clear of torso and hip in all 87 draw and reading frames.')
