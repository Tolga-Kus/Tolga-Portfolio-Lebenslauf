// Load the original Blender-produced asset while retaining its independent animated bricks.
export async function loadIceDome(T,url,dome,random){
 const {GLTFLoader}=await import('./vendor/GLTFLoader.mjs');
 const gltf=await new GLTFLoader().loadAsync(url);
 gltf.scene.updateMatrixWorld(true);
 const result=[],group=new T.Group();
 gltf.scene.traverse(node=>{
  if(!node.isMesh)return;
  const g=node.geometry.clone().applyMatrix4(node.matrixWorld);
  g.computeBoundingBox();const center=g.boundingBox.getCenter(new T.Vector3());
  g.translate(-center.x,-center.y,-center.z);g.computeBoundingSphere();
  const mat=node.material;
  const mesh=new T.Mesh(g,mat);mesh.name=node.name;mesh.position.copy(center);group.add(mesh);
  const dir=center.clone().normalize();dir.y+=.08;dir.normalize();
  result.push({mesh,origin:center,dir,phase:random()});
 });
 if(result.length<100)throw Error('Incomplete Blender dome: '+result.length+' meshes');
 dome.add(group);return result;
}
