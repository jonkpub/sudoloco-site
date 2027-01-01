"""Bake Rowan's standing rig and the entrance choreography. Run with bpy 4.5.4."""
import bpy,sys,json,base64
import numpy as np
from math import pi,sin,cos,sqrt,exp
from mathutils import Matrix,Vector as V
from pathlib import Path
bpy.ops.wm.open_mainfile(filepath=str(Path(sys.argv[1] if len(sys.argv)>1 else '../ink-man/Rowan-Swag/Rowan-Studio-Swag.blend').resolve()),use_scripts=False)
a=bpy.data.objects['Rowan'];pb=a.pose.bones
if a.animation_data:a.animation_data.action=None
a.data.pose_position='REST'
for o in bpy.context.scene.objects:
 for m in o.modifiers:
  if m.type in ('CLOTH','SMOOTH'):m.show_viewport=False
  if m.type=='SUBSURF':m.levels=1
bpy.context.view_layer.update()
bones=[b.name for b in a.data.bones if b.use_deform]
def pack(data,dtype):
 return base64.b64encode(np.asarray(data,dtype).tobytes()).decode()
palette=dict(cloth=0xf7f0de,coat=0xe1d7c4,denim=0xbabbb8,skin=0xffefd9,nail=0xfff6e8,leather=0xeee6d7,sole=0xcebea6,knit=0xdbcdb6,white=0xfffdf5,ink=0x121114,seam=0x453e36)
pos=[];idx=[];colors=[];weights=[];joints=[]
dg=bpy.context.evaluated_depsgraph_get()
for obj in bpy.context.scene.objects:
 if obj.type!='MESH' or obj.hide_render or not obj.vertex_groups:continue
 o=obj.evaluated_get(dg);m=o.data;m.calc_loop_triangles()
 mapping={g.index:bones.index(g.name) for g in o.vertex_groups if g.name in bones}
 if not mapping:continue
 lookup={}
 for tri in m.loop_triangles:
  color=palette.get(m.materials[tri.material_index].name,0xfffaec)
  for i in tri.vertices:
   key=(i,color)
   if key not in lookup:
    lookup[key]=len(pos)
    v=m.vertices[i];pos.append(tuple(o.matrix_world@v.co))
    colors.append((color>>16,(color>>8)&255,color&255))
    g=sorted([(w.weight,mapping[w.group]) for w in v.groups if w.group in mapping and w.weight>0],reverse=True)[:4] or [(1,0)]
    g+=[(0,0)]*(4-len(g));joints.append([j for w,j in g])
    total=sum(w for w,j in g);weights.append([round(255*w/total) for w,j in g])
   idx.append(lookup[key])
 obj.hide_viewport=True
model=dict(xyz=pack(np.rint(np.array(pos)*16000),'<i2'),rgb=pack(colors,'u1'),idx=pack(idx,'<u4'),weights=pack(weights,'u1'),bones=pack(joints,'u1'),count=len(bones))
print(len(pos),len(idx),len(bones),np.min(pos,axis=0),np.max(pos,axis=0))
a.data.pose_position='POSE'
for p in pb:p.matrix_basis=Matrix.Identity(4)
pb['wrist.L']['sleeve']=1.
def rz(t):return Matrix.Rotation(t,3,'Z')

def rx(t):return Matrix.Rotation(t,3,'X')
def move(n,v):
 p=pb[n];p.location=p.bone.matrix_local.to_3x3().transposed()@(V(v)-p.bone.head_local)
def orient(n,q):
 p=pb[n];r=p.bone.matrix_local.to_quaternion();p.rotation_mode='QUATERNION'
 p.rotation_quaternion=r.inverted()@q.to_quaternion()@r
def S(t,l,h):
 u=max(0,min(1,(t-l)/(h-l)));return u*u*(3-2*u)
def door(t):return 1.49*(S(t,4.32,5.65)-S(t,8.35,10.35))
# Fixed ankle contacts in apartment coordinates, alternating right then left.
# Lead with the inside foot on the turn away from the door.
steps=[(-4.79,11.36,1.57),(-4.10,11.07,1.65),(-3.35,11.28,1.68),(-2.72,10.89,1.78),
 (-1.96,10.97,1.89),(-1.54,10.405,2.14),(-.686,10.013,3.12),(-.994,10.007,3.12)]
cross=[(-.686,10.013,3.12),steps[-1],(-.869,9.47,3.76),(-1.57,9.11,3.62),
 (-1.40,8.51,3.14),(-1.72,7.87,3.14),(-1.42,7.26,3.14),(-1.74,6.90,3.41),
 (-1.51,6.52,4.52),(-2.007,6.800,4.93),(-2.073,6.500,4.93)]
close=[cross[-1],cross[-2],(-1.97,6.38,5.46),(-1.61,7.055,6.06),
 (-1.91,7.595,6.47),(-1.409,8.000,6.48),(-1.711,8.060,6.48)]
kitchen=[close[-2],close[-1],(-1.49,7.72,8.49),(-1.03,7.79,8.82),
 (-1.19,7.06,8.81),(-.455,6.631,8.61),(-.133,5.897,7.94),(-.107,6.203,7.94)]
cycle=[((1 if i%2 else -1)*.144,i*.7,0) for i in range(10)]
scale=1.56
def foot(path,phase,s):
 offset=1 if (s>0)!=(path is kitchen) else 0
 i=int(phase)
 j=i if i%2==offset else i+1
 k=min(j+2,len(path)-1)
 u=S(phase,j+.045,j+.955)
 x,z,h=path[j];X,Z,H=path[k]
 turn=H-h;h+=turn*u
 arc=sin(pi*u)
 side=s*arc*(.012+.055*abs(turn))
 lift=arc*min(.068,.018+.032*sqrt((X-x)**2+(Z-z)**2))
 return V((x+(X-x)*u+side*cos(h),z+(Z-z)*u-side*sin(h),h)),lift

def stride(t,loop):
 if loop:path,phase=cycle,4+2*t
 elif t<4:path,phase=steps,t/.43
 elif t<8.10:path,phase=cross,(t-4.15)/.42
 elif t<11.3:path,phase=close,(t-8.10)/.444
 else:path,phase=kitchen,(t-11.3)/.425
 phase=max(0,min(len(path)-2,phase))
 walk=1 if loop else S(phase,0,1.3)*(1-S(phase,len(path)-3.4,len(path)-2))
 if path is kitchen:walk=-walk
 return phase,walk,[foot(path,phase,s) for s in [-1,1]]

# Filter the pelvis in world time across footfalls and the pauses at the door.
# A padded range also produces a periodic one-second walk for the window shot.
def motion(count,loop=False):
 frames=[stride(f/24,loop) for f in range(-18,count+18)]
 def smooth(values,radius,width):
  kernel=np.exp(-.5*(np.arange(-radius,radius+1)/width)**2)
  return np.convolve(values,kernel/kernel.sum(),mode='same')
 center=np.array([(a[0]+b[0])*.5 for _,_,(a,b) in frames])
 for i in range(3):center[:,i]=smooth(center[:,i],10,4.7)
 limits=[]
 for (phase,walk,feet),body in zip(frames,center):
  h=body[2];sway=.037*sin(pi*phase)*walk
  body[0]+=sway*cos(h);body[1]-=sway*sin(h)
  x,z,h=body
  limit=.899
  for s,(f,lift) in zip([-1,1],feet):
   dx=((f.x-x)*cos(h)-(f.y-z)*sin(h))/scale-.106*s
   dy=((f.x-x)*sin(h)+(f.y-z)*cos(h))/scale
   limit=min(limit,.102+lift+sqrt(max(.31,.805**2-dx**2-dy**2)))
  limits.append(limit)
 # Anticipate long steps so neither knee hits the extension stop or snaps back.
 limits=np.array(limits)
 envelope=np.minimum.reduce([np.roll(limits,i)+.0017*i*i for i in range(-6,7)])
 height=smooth(envelope,6,1.9)-.006
 for f in range(18,count+18):
  phase,walk,feet=frames[f]
  yield pose((f-18)/24,phase,walk,feet,center[f],height[f],loop)

def pose(t,phase,walk,feet,center,hip,loop):
 x,z,h=center
 def local(X,Y,Z):
  return V(((X-x)*cos(h)-(Z-z)*sin(h),-(X-x)*sin(h)-(Z-z)*cos(h),Y+1.18))/scale
 for s,suf,(f,lift) in zip([-1,1],['.R','.L'],feet):
  v=local(f.x,-1.18,f.y);v.z=.102+lift
  # The rest foot points out by .469 rad. Leave only five degrees of turnout.
  move('ankle'+suf,v);orient('ankle'+suf,rz(f.z-h-s*.385)@rx(lift*2.5))
  move('knee'+suf,(s*.115,-.45,.46))
 move('hips',(0,0,hip))
 scan=S(t,2.24,3.02)*(1-S(t,3.39,3.98))
 push=S(t,3.92,4.34)*(1-S(t,4.53,5.26))
 pull=S(t,7.42,8.29)*(1-S(t,10.29,11.03))
 wind=S(t,13.57,14.27)*(1-S(t,14.27,14.63))
 toss=S(t,14.23,14.76)*(1-S(t,14.9,15.49))
 pocket=S(t,15.49,16.18)*(1-S(t,16.37,17.04))
 draw=S(t,16.37,17.04)*(1-S(t,17.04,17.81))
 read=S(t,17.04,17.81)
 hold=0 if loop else 1-S(t,14.625,14.82)
 reach=scan+push+pull+toss

 # Counter-rotate the shoulders with the advancing leg; follow a relaxed
 # wrist arc about the shoulder instead of driving a straight IK target.
 swing=cos(phase*pi-.13)*walk
 chest=rz(.074*swing+.16*(scan-push-pull+toss)-.1*wind)@rx(.04+.115*reach)
 orient('chest',chest)
 orient('head',rz(-.19*scan+.28*pull+.38*S(t,10.55,11.6)*(1-S(t,11.7,12.84))-.2*pocket-.09*read)@rx(.18*reach+.36*pocket+.29*read+.16*draw+(.012*sin(phase*pi) if loop else .035*sin(3*t))))
 for s,suf in [(-1,'.R'),(1,'.L')]:
  shoulder=V((0,0,hip+.28))+chest@V((s*.195,0,.198))
  v=V((s*(.283+(.027*hold if s<0 else 0)),-.069+s*.135*swing,0))
  v.z=shoulder.z-sqrt(.545**2-(v.x-shoulder.x)**2-(v.y-shoulder.y)**2)
  angle=-.15
  if s>0:
   a=door(t)
   # Wrist follows the handle's rotating arc, stopping a palm length short.
   for weight,dx,dz,dy in [(push,-1.16,9.21,.57),(pull,-1.031,8.765,.54)]:
    X=-2.62+(dx+2.62)*cos(a)+(dz-8.94)*sin(a)
    Z=8.94-(dx+2.62)*sin(a)+(dz-8.94)*cos(a)
    dest=local(X,dy,Z)
    direction=(dest-V((.21,0,hip+.48))).normalized()
    v=v.lerp(dest-direction*.108,weight)
   angle-=(push+pull)*1.43
   twist=-.49-.65*(push+pull)
   pb['hand.L']['grip']=.18+.56*pull
  else:
   v=v.lerp(local(-.48,.585,9.265),scan)
   v=v.lerp(V((-.345,.119,1.046)),wind)
   v=v.lerp(V((-.30,-.492,1.16)),toss)
   angle=-.1+wind*.36-toss*1.58
   twist=.43+scan*1.09+toss*.77
   # Move around the hip, lift clear of the pocket, then turn the palm up.
   closeGrip=S(t,16.02,16.23)
   curl=S(t,17.23,17.69)
   thumbTurn=S(t,16.65,17.14)
   hand=pb['hand.R']
   hand['grip']=.16+.21*hold-.04*closeGrip+.28*curl
   hand['index']=-.345*hold-.12*curl
   hand['middle']=-.24*hold-.06*curl
   hand['ring']=-.04*curl
   hand['pinky']=-.08*curl
   hand['thumb']=-.37*hold-.11*closeGrip+.44*thumbTurn
   hand['oppose']=.33*hold+.32*closeGrip+.37*thumbTurn
  rotation=(rx(angle)@rz(twist)).to_quaternion()
  if s<0:
   for start,end,point,r in [
    (15.42,15.92,(-.301,.214,.98),rz(-.85)),
    (15.92,16.19,(-.116,.243,.969),rx(-.31)@rz(-pi/2)),
    (16.32,16.68,(-.145,.235,1.114),rz(-pi/2)),
    (16.68,17.03,(-.383,.035,1.081),rz(-.20)),
    (17.03,17.74,(-.228,-.35,1.28),rx(-2.34)@rz(-pi/2)@rx(1.40))]:
    u=S(t,start,end)
    v=v.lerp(V(point),u)
    rotation=rotation.slerp(r.to_quaternion(),u)
  # Ease into maximum arm reach before the IK pole becomes singular.
  delta=v-shoulder
  if delta.length>.525:
   v=shoulder+delta.normalized()*(.525+.027*(1-exp(-((delta.length-.525)/.027))))
  move('wrist'+suf,v)
  orient('wrist'+suf,rotation.to_matrix())
  move('elbow'+suf,(s*.407,.445,hip+.32))
 bpy.data.objects['Rowan'].update_tag()
 bpy.context.view_layer.update()
 return [x,z,h,door(t)]
poses=[];roots=[]
for root in motion(457):
 roots.append(root)
 poses.append([np.array(pb[n].matrix@a.data.bones[n].matrix_local.inverted())[:3] for n in bones])
loop=[]
for root in motion(24,True):
 loop.append([np.array(pb[n].matrix@a.data.bones[n].matrix_local.inverted())[:3] for n in bones])
model.update(poses=pack(poses,'<f4'),roots=roots,walk=pack(loop,'<f4'))
for key,n in [('hand','hand.R'),('watch','forearm.L')]:
 b=a.data.bones[n];model[key]=[bones.index(n),list(b.head_local),list(b.tail_local)]
model['feet']=[[bones.index(n),list(a.data.bones[n].head_local),list(a.data.bones[n].tail_local)] for n in ['foot.L','foot.R']]
Path('art/arrival.json').write_text(json.dumps(model,separators=(',',':')))
