// A stable single real light, four detached request records. No light-count
// shader variants during spell casts and no four-way fragment lighting cost.
export function createFlashBus(THREE,scene){
 const light=new THREE.PointLight('#ffffff',0,3,2);
 light.name='R207_Shared_Spell_Flash';scene.add(light);
 const channels=[];
 function channel(color,distance){
  const request={intensity:0,color:new THREE.Color(color),position:new THREE.Vector3(),distance};
  channels.push(request);return request;
 }
 function update(){
  let best=null;
  for(const request of channels)if(request.intensity>0&&(!best||request.intensity>best.intensity))best=request;
  light.intensity=best?.intensity||0;
  if(best){light.color.copy(best.color);light.position.copy(best.position);light.distance=best.distance;}
 }
 return {channel,update,dispose(){light.removeFromParent();channels.length=0;},
  get stats(){return {physicalLights:1,channels:channels.length,activeIntensity:light.intensity};}};
}
