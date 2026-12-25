/**
 * R79 original elemental VFX for the existing Three.js duel arena.
 * No third-party code, media, characters or textures.
 * Scene-only presentation: consumes resolved card events; never modifies rules.
 */
export const EFFECT_BY_CARD = Object.freeze({
  E05:'aurora', E06:'meteor', G05:'crystal', G06:'glyph',
  T05:'tidal', T06:'lightning',
});
const ELEMENT_BY_PREFIX = Object.freeze({E:'ember',G:'grove',T:'tide',M:'tide'});
const COLORS = Object.freeze({
  ember:[0xffa54e,0xff423d,0xffe8ad],
  grove:[0x79ffad,0x38cfc4,0xd8ffe4],
  tide:[0x89caff,0x547dff,0xe1f5ff],
});
const DURATIONS = Object.freeze({portal:1.90,lightning:1.32,meteor:1.60,
  crystal:1.65,aurora:1.30,glyph:1.52,tidal:1.58});
const clamp = v => Math.max(0,Math.min(1,v));
const smooth = v => {const t=clamp(v);return t*t*(3-2*t);};
const hash = (i,s) => {
  let x = (i * 1664525 + s * 1013904223 + 0x9e3779b9) >>> 0;
  x ^= x >>> 16;x=Math.imul(x,0x7feb352d)>>>0;x ^= x>>>15;
  return (x>>>0)/4294967295;
};
export function presetForCard(item) {
  if (!item || !/^[EGTM]\d\d$/.test(item.id || '') ||
    !['player','ai'].includes(item.side)) return null;
  const element=ELEMENT_BY_PREFIX[item.id[0]];
  const kind=item.kind==='unit'?'portal':EFFECT_BY_CARD[item.id]||'glyph';
  return {kind,element,side:item.side,cardId:item.id};
}
export function createElementalVfx(THREE,scene,{reducedMotion=false,flashBus=null}={}) {
  const root=new THREE.Group();root.name='R79_Original_Elemental_Cast_Events';
  scene.add(root);
  const active=[],pool=[];
  const MAX_ACTIVE=7,MAX_POOL=7;
  let poolHits=0,poolMisses=0,poolEvictions=0;
  const sharedLight=flashBus?flashBus.channel('#ffffff',3.6):new THREE.PointLight('#ffffff',0,3.6,2);
  sharedLight.position.set(0,1.33,0);if(!flashBus)root.add(sharedLight);
  let played=0,expired=0;
  const blend=THREE.AdditiveBlending;
  const makeMat=(color,opacity=1)=>new THREE.MeshBasicMaterial({
    color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,blending:blend,
    toneMapped:false
  });
  const shardGeo=new THREE.ConeGeometry(.15,.92,5,1);
  const orbGeo=new THREE.IcosahedronGeometry(.19,2);
  const sparkVertex = `
    attribute float aPhase;
    uniform float uTime;
    uniform float uSize;
    varying float vAlpha;
    void main() {
      vec3 p=position;
      p.y+=sin(uTime*2.4+aPhase*6.28318)*0.24;
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(uSize*(110.0/max(1.0,-mv.z)),1.0,42.0);
      vAlpha=0.66+0.34*sin(aPhase*6.28318+uTime*2.2);
    }`;
  const sparkFragment = `
    uniform vec3 uColor;
    uniform float uAlpha;
    varying float vAlpha;
    void main() {
      vec2 p=gl_PointCoord-0.5;
      float r=length(p);
      float glow=pow(max(0.0,1.0-r*2.0),2.4);
      gl_FragColor=vec4(uColor,glow*vAlpha*uAlpha);
    }`;
  const vortexGeo=new THREE.PlaneGeometry(2.08,2.32);
  const runeGeo=new THREE.BoxGeometry(.085,.02,.024);
  const vortexVertex=`
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
  `;
  const vortexFragment=`
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform float uTime;
    uniform float uOpacity;
    void main(){
      vec2 p=(vUv-0.5)*vec2(1.0,1.15);
      float r=length(p);
      float theta=atan(p.y,p.x);
      float spin=sin(theta*6.0-r*22.0-uTime*5.0);
      float layers=sin(theta*13.0+r*35.0+uTime*3.3);
      float lens=1.0-smoothstep(0.36,0.52,r);
      float glow=pow(max(0.0,1.0-r*1.88),2.2);
      float filaments=smoothstep(0.42,0.95,spin)*0.27+
                      smoothstep(0.62,0.98,layers)*0.13;
      float alpha=(glow*0.29+lens*filaments)*uOpacity;
      vec3 color=mix(uColor,vec3(1.0),0.25+0.32*max(0.0,spin));
      gl_FragColor=vec4(color,alpha);
    }
  `;
  function sparkCloud(col,seed) {
    const count=128,pos=new Float32Array(count*3),phase=new Float32Array(count);
    for(let i=0;i<count;i++){
      const a=hash(i,seed)*Math.PI*2,r=Math.sqrt(hash(i+200,seed))*1.15;
      pos[3*i]=r*Math.cos(a);pos[3*i+1]=hash(i+400,seed)*2.15;
      pos[3*i+2]=r*Math.sin(a);phase[i]=hash(i+600,seed);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('aPhase',new THREE.BufferAttribute(phase,1));
    const mat=new THREE.ShaderMaterial({
      vertexShader:sparkVertex,fragmentShader:sparkFragment,
      uniforms:{uTime:{value:0},uAlpha:{value:1},uSize:{value:7.8},
        uColor:{value:new THREE.Color(col)}},
      transparent:true,depthWrite:false,blending:blend,
    });
    return new THREE.Points(geo,mat);
  }
  function boltBundle(parent,col,seed){
    // Three animated branches share one LineSegments draw call.
    const branches=3,steps=9,positions=new Float32Array(branches*(steps-1)*2*3);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const line=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
      color:col,transparent:true,opacity:1,depthWrite:false,blending:blend
    }));
    parent.add(line);
    const update=(t)=>{
      let cursor=0;
      for(let branch=0;branch<branches;branch++){
        const angle=branch*Math.PI*2/branches;
        for(let i=0;i<steps-1;i++)for(let endpoint=0;endpoint<2;endpoint++){
          const k=i+endpoint,u=k/(steps-1);
          const jitter=(hash(k+Math.floor(t*21)*11,seed+branch*17)-.5)*.28;
          const x=u*1.7-.85,z=.15+Math.sin(u*11+t*4+branch)*.17;
          const c=Math.cos(angle),sn=Math.sin(angle);
          positions[cursor++]=x*c-z*sn;
          positions[cursor++]=1.8-u*1.03+(k===0||k===steps-1?0:jitter);
          positions[cursor++]=x*sn+z*c;
        }
      }
      geo.attributes.position.needsUpdate=true;
    };
    return {line,update};
  }
  const cameraCenters={player:-1.75,ai:1.75};
  function playCard(item,now=0){
    const preset=presetForCard(item);if(!preset)return false;
    const {kind,element,side,cardId}=preset;
    const palette=COLORS[element];
    const poolKey=kind+':'+cardId;
    const cachedIndex=pool.findIndex(a=>a.poolKey===poolKey);
    if(cachedIndex>=0){
      const a=pool.splice(cachedIndex,1)[0];
      a.group.traverse(o=>{
        const base=o.userData.r234BaseTransform;if(!base)return;
        o.position.copy(base.position);o.rotation.copy(base.rotation);
        o.scale.copy(base.scale);o.visible=base.visible;
        if(o.material&&Number.isFinite(base.opacity))o.material.opacity=base.opacity;
        const uniforms=o.material?.uniforms;
        if(uniforms){
          if(uniforms.uTime)uniforms.uTime.value=0;
          if(uniforms.uAlpha)uniforms.uAlpha.value=0;
          if(uniforms.uOpacity)uniforms.uOpacity.value=0;
        }
      });
      a.group.position.set(cameraCenters[side],0,0);
      a.group.visible=true;root.add(a.group);
      a.created=now;a.duration=reducedMotion?.72:DURATIONS[kind];
      active.push(a);poolHits++;played++;
      while(active.length>MAX_ACTIVE)retire(active.shift());
      return true;
    }
    poolMisses++;
    const group=new THREE.Group();group.name='R79_'+kind+'_'+cardId;
    group.position.set(cameraCenters[side],0,0);
    root.add(group);
    const core=new THREE.Mesh(orbGeo,makeMat(palette[2],.85));
    core.position.y=1.18;group.add(core);
    const burst=sparkCloud(palette[1],cardId.charCodeAt(0)*97+Number(cardId.slice(1)));
    burst.position.y=.13;group.add(burst);
    const vortex=new THREE.Mesh(vortexGeo,new THREE.ShaderMaterial({
      vertexShader:vortexVertex,fragmentShader:vortexFragment,
      uniforms:{uTime:{value:now},uOpacity:{value:0},
        uColor:{value:new THREE.Color(palette[0])}},
      transparent:true,depthWrite:false,blending:blend,side:THREE.DoubleSide
    }));
    vortex.position.set(0,1.12,-.40);
    vortex.visible=kind==='portal';
    group.add(vortex);
    // Seven independently animated/tinted crystal shards, one GPU draw.
    const shardMaterial=makeMat(0xffffff,.8);
    const shards=new THREE.InstancedMesh(shardGeo,shardMaterial,7);
    shards.name='R234_R79_Batched_Elemental_Shards';
    shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const shardDummy=new THREE.Object3D();
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      shardDummy.position.set(Math.cos(a)*.75,.42,Math.sin(a)*.75);
      shardDummy.rotation.set(0,a,0);shardDummy.scale.setScalar(1);
      shardDummy.updateMatrix();shards.setMatrixAt(i,shardDummy.matrix);
      shards.setColorAt(i,new THREE.Color(palette[i%3]));
    }
    shards.instanceMatrix.needsUpdate=true;group.add(shards);
    const bolts=boltBundle(group,palette[0],17+cardId.charCodeAt(0));
    group.traverse(o=>{
      o.userData.r234BaseTransform={position:o.position.clone(),rotation:o.rotation.clone(),
        scale:o.scale.clone(),visible:o.visible,opacity:o.material?.opacity};
    });
    active.push({kind,element,group,created:now,duration:reducedMotion?.72:DURATIONS[kind],
      core,burst,vortex,shards,shardDummy,bolts,poolKey});
    played++;
    while(active.length>MAX_ACTIVE)retire(active.shift());
    return true;
  }
  function destroy(a){
    root.remove(a.group);a.group.traverse(o=>{
      if(o.material){
        if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());
        else o.material.dispose();
      }
      if(o.isPoints||o.isLine)o.geometry.dispose();
    });
  }
  function retire(a){
    root.remove(a.group);a.group.visible=false;expired++;
    if(pool.length<MAX_POOL){pool.push(a);return;}
    poolEvictions++;destroy(a);
  }
  function update(now){
    let brightest=null,peak=0;
    for(let i=active.length-1;i>=0;i--){
      const a=active[i],age=Math.max(0,now-a.created);
      if(age>=a.duration){active.splice(i,1);retire(a);continue;}
      const t=clamp(age/a.duration),inEase=smooth(age/.24),
        fade=1-smooth((t-.70)/.30),strength=inEase*fade;
      if(strength>peak){peak=strength;brightest=a;}
      const portal=a.kind==='portal';
      const castScale=.12+inEase*.88;
      a.vortex.material.uniforms.uTime.value=now;
      a.vortex.material.uniforms.uOpacity.value=portal?strength:0;
      a.vortex.visible=portal;
      a.vortex.scale.setScalar(.4+.6*castScale);
      a.core.visible=!portal;
      a.core.scale.setScalar((a.kind==='meteor'?1.8:1)*(.5+1.3*strength));
      a.core.material.opacity=.68*strength;
      a.core.position.y=a.kind==='meteor'?3.0-2.15*smooth(t/.62):1.20+Math.sin(t*13)*.20;
      a.burst.material.uniforms.uTime.value=now;
      a.burst.material.uniforms.uAlpha.value=.9*strength;
      a.burst.rotation.y=now*.35;
      const isShard=a.kind==='crystal'||a.kind==='meteor'||a.kind==='tidal';
      a.shards.visible=isShard;
      if(isShard){
        const rise=smooth((t-.13)/.45);
        for(let k=0;k<7;k++){
          const angle=k*Math.PI*2/7,radial=.75+.12*rise;
          a.shardDummy.position.set(Math.cos(angle)*radial,
            .42+rise*(a.kind==='crystal'?.92:.46),Math.sin(angle)*radial);
          a.shardDummy.rotation.set(t*(k%2?1:-1)*1.8,angle+t*1.2,0);
          a.shardDummy.scale.setScalar((.2+.9*rise)*fade);
          a.shardDummy.updateMatrix();a.shards.setMatrixAt(k,a.shardDummy.matrix);
        }
        a.shards.instanceMatrix.needsUpdate=true;
        a.shards.material.opacity=.8*strength;
      }
      a.bolts.line.visible=a.kind==='lightning'||a.kind==='aurora';
      if(a.bolts.line.visible){
        a.bolts.update(now);
        a.bolts.line.material.opacity=(.45+.45*Math.sin(now*20))*strength;
      }
    }
    sharedLight.intensity=4.5*peak;
    if(brightest){
      sharedLight.color.setHex(COLORS[brightest.element][0]);
      sharedLight.position.set(brightest.group.position.x,1.33,brightest.group.position.z);
    }
  }
  function dispose(){
    while(active.length)retire(active.pop());
    while(pool.length)destroy(pool.pop());
    [shardGeo,orbGeo,vortexGeo,runeGeo].forEach(g=>g.dispose());
    scene.remove(root);
  }
  return {root,playCard,update,dispose,
    get stats(){return {layer:'R79_ORIGINAL_ELEMENTAL_VFX',played,expired,
      active:active.length,activeTypes:active.map(x=>x.kind),poolSize:pool.length,
      poolHits,poolMisses,poolEvictions,
      sharedDynamicLights:flashBus?0:1,usesGameRuleMutation:false};}
  };
}
