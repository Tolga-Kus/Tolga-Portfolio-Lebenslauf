import bpy, math, random, sys
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
out=Path(args[0] if args else "studio-output").resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
rng=random.Random(31035)
def material(name,color,rough,metal=0,trans=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
 p=m.node_tree.nodes.get("Principled BSDF")
 p.inputs["Base Color"].default_value=(*color,1);p.inputs["Roughness"].default_value=rough;p.inputs["Metallic"].default_value=metal
 p.inputs["IOR"].default_value=1.31
 s=p.inputs.get("Transmission Weight") or p.inputs.get("Transmission")
 if s is not None:s.default_value=trans
 return m
ice=[material("Glacier ice "+str(i),c,r,0.05,t) for i,(c,r,t) in enumerate([((.58,.78,.88),.17,.45),((.36,.63,.79),.22,.55),((.74,.87,.94),.31,.24),((.84,.93,.97),.45,.12)])]
snow=material("Wind packed snow",(.88,.94,.98),.82)
def mesh(name,verts,faces,mat):
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
 obj=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(obj);obj.data.materials.append(mat);return obj
def block(i,row,a0,a1,b0,b1,radius):
 # Curved individual ice bricks, 3x3 sampling per face, closed manifold.
 v=[];faces=[];n=4
 for shell in range(2):
  for y in range(n):
   for x in range(n):
    a=a0+(a1-a0)*x/(n-1);b=b0+(b1-b0)*y/(n-1)
    r=radius-(.32 if shell else 0)+.017*math.sin(11*a+row)*math.sin(13*b)+rng.uniform(-.011,.011)
    v.append((r*math.cos(b)*math.cos(a),r*math.cos(b)*math.sin(a),r*math.sin(b)))
 for y in range(n-1):
  for x in range(n-1):
   k=y*n+x;faces.append((k,k+1,k+n+1,k+n));o=n*n;faces.append((o+k,o+k+n,o+k+n+1,o+k+1))
 perimeter=list(range(n))+[y*n+n-1 for y in range(1,n)]+[(n-1)*n+x for x in range(n-2,-1,-1)]+[y*n for y in range(n-2,0,-1)]
 for u,w in zip(perimeter,perimeter[1:]+perimeter[:1]):faces.append((u,u+n*n,w+n*n,w))
 obj=mesh(f"ICE_BLOCK_{i:03d}",v,faces,ice[i%4]);bpy.context.view_layer.objects.active=obj
 mod=obj.modifiers.new("Rounded glacial edges","BEVEL");mod.width=.035;mod.segments=2
 obj.select_set(True);bpy.ops.object.modifier_apply(modifier=mod.name);obj.select_set(False)
 return obj
blocks=[];radius=3.6
for row in range(8):
 b0=row*math.pi/16+.012;b1=(row+1)*math.pi/16-.012;n=max(5,round(25*math.cos((b0+b1)/2)))
 for j in range(n):
  a0=(j+(row%2)*.5)*2*math.pi/n+.012;a1=a0+2*math.pi/n-.024;a=(a0+a1)/2
  if row<3 and abs(math.atan2(math.sin(a+math.pi/2),math.cos(a+math.pi/2)))<.34:continue
  blocks.append(block(len(blocks),row,a0,a1,b0,b1,radius))
# Top cap.
bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.23,location=(0,0,3.54))
cap=bpy.context.object;cap.name="ICE_CAP";cap.data.materials.append(ice[2]);blocks.append(cap)
bpy.ops.object.select_all(action="DESELECT")
for obj in blocks:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/"ice-dome.glb"),export_format="GLB",use_selection=True)
bpy.ops.object.select_all(action="DESELECT")
# Original presentation scene, separate from export.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.045));bpy.context.object.data.materials.append(snow)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add(location=(8,-13,5.2));cam=bpy.context.object;aim(cam,(0,0,1.55));cam.data.lens=48;bpy.context.scene.camera=cam
for name,loc,power,size,col in [("Key",(-5,-4,9),2200,7,(.78,.89,1)),("Rim",(7,5,8),2700,5,(.63,.8,1)),("Fill",(0,-7,4),850,6,(1,.96,.89))]:
 bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.name=name;l.data.energy=power;l.data.shape="DISK";l.data.size=size;l.data.color=col;aim(l,(0,0,1.3))
world=bpy.context.scene.world;world.use_nodes=True;world.node_tree.nodes["Background"].inputs[0].default_value=(.42,.57,.72,1);world.node_tree.nodes["Background"].inputs[1].default_value=.65
sc=bpy.context.scene;sc.render.engine="CYCLES";sc.cycles.samples=24;sc.cycles.use_denoising=True
sc.render.resolution_x=960;sc.render.resolution_y=640;sc.render.resolution_percentage=100
sc.render.image_settings.file_format="PNG";sc.render.filepath=str(out/"ice-dome.png")
bpy.ops.wm.save_as_mainfile(filepath=str(out/"ice-dome.blend"))
bpy.ops.render.render(write_still=True)
print("MODEL_OK",len(blocks),(out/"ice-dome.glb").stat().st_size,flush=True)
