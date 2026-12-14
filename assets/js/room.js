import * as T from './three.module.min.js';

// At the reference camera, one world unit at z=0 spans one design pixel.
const W=1672,H=941,F=1440;
const V=T.Vector3;
const lerp=(a,b,t)=>a.clone().lerp(b,t);
function point(x,y,z){
  const s=1-z/F;
  return new V((x-W/2)*s,(H/2-y)*s,z);
}
// Cast a camera ray to a horizontal plane.
function level(x,y,height){
  return point(x,y,F*(1-height/(H/2-y)));
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();
  g.position.set(x,y,z);parent.add(g);return g;
}
function face(parent,vertices,material,indices=[0,1,2,0,2,3]){
  const geo=new T.BufferGeometry().setFromPoints(vertices);
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m=new T.Mesh(geo,material);parent.add(m);
  return m;
}
function grid(parent,cols,rows,make,mat){
  const pts=[],idx=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=pts.length;
    pts.push(make(i/cols,j/rows));
    if(i&&j)idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
  }
  return face(parent,pts,mat,idx);
}
const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,opacity,transparent:opacity<1,depthWrite:opacity===1});
const lit=(color,map=null)=>new T.MeshPhongMaterial({color,map,side:T.DoubleSide,shininess:10,specular:0x100b08});
function uv(mesh,coords=[[0,1],[1,1],[1,0],[0,0]]){
  mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(coords.flat(),2));
  return mesh;
}

// Bake the reference lighting into each mesh at its rest pose. The third coordinate
// compensates for perspective across sloping faces. Coordinates stay fixed on the
// object as it moves, including the grain and metal pull on the CV drawer.
function surfaceProjection(){
  const lights={value:0};
  const dusk={value:null},photo={value:null};
  function finish(){
    return new T.ShaderMaterial({
      uniforms:{lights,dusk,photo,exposure:{value:1}},
      side:T.DoubleSide,clipping:true,
      vertexShader:`
        #include <clipping_planes_pars_vertex>
        attribute vec3 origin;
        varying vec3 sampleAt;
        varying vec3 n;
        void main(){
          sampleAt=origin;
          n=normalMatrix*normal;
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <clipping_planes_vertex>
        }`,
      fragmentShader:`
        #include <clipping_planes_pars_fragment>
        uniform sampler2D photo, dusk;
        uniform float lights;
        uniform float exposure;
        varying vec3 sampleAt;
        varying vec3 n;
        void main(){
          #include <clipping_planes_fragment>
          vec2 at=sampleAt.xy/sampleAt.z;
          vec3 tone=mix(texture2D(dusk,at).rgb,texture2D(photo,at).rgb,lights);
          #ifdef PAPER
            tone*=.68+.32*abs(normalize(n).z);
          #endif
          gl_FragColor=vec4(tone*exposure,1.);
          #include <colorspace_fragment>
        }`
    });
  }
  const wood=finish();
  function bind(mesh,material=wood,custom){
    mesh.updateWorldMatrix(true,false);
    const p=mesh.geometry.attributes.position;
    const coords=[];
    const v=new V();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      const s=1-v.z/F;
      // Room bitmaps use the same top-left origin as the desk artwork.
      if(custom) {
        const [x,y]=custom(i,v);
        coords.push(x/W,y/H,1);
      }else coords.push(s*.5+v.x/W,s*.5-v.y/H,s);
    }
    mesh.geometry.setAttribute('origin',new T.Float32BufferAttribute(coords,3));
    mesh.material=material;
    return mesh;
  }
  return {bind,wood,finish,lights,dusk,photo};
}

function drawer(scene,bake,ink){
  // The drawer rails are perpendicular to the front, which recedes to the left.
  // Its upper corners sit immediately below the existing lip, at the same height.
  const a=level(1180.1,821.8,-222),b=level(1425.6,871.4,-222);
  const down=new V(0,-46.4,0);
  const upper=lerp(a,b,.5),normal=new V().crossVectors(down,b.clone().sub(a)).normalize();
  const offset=(p,d,h=0)=>p.clone().addScaledVector(normal,d).add(new V(0,h,0));
  const shell=group(scene);
  const slider=group(shell);
  const frontMaterial=bake.finish();
  const front=grid(slider,52,22,(u,v)=>{
    const grip=Math.max(0,Math.min(1,(.182-Math.abs(u-.47))*43));
    const edge=Math.max(0,Math.min(1,(.139-Math.abs(v-.603))*18));
    return offset(lerp(a,b,u),grip*edge*4,-46.4*v);
  },frontMaterial);
  bake.bind(front,frontMaterial);
  // A recessed back masks the closed position. The box, lip and contents
  // stay behind the cabinet until the rails bring them into view.
  const back=flat(0x100704);
  face(shell,[a,b,b.clone().add(down),a.clone().add(down)].map(p=>offset(p,-.45)),back);
  const inside=group(slider);
  inside.position.copy(upper);
  inside.rotation.y=Math.atan2(normal.x,normal.z);
  const width=a.distanceTo(b),depth=90;
  const lining=lit(0x43251a);
  const rim=bake.finish();
  function slab(x,y,z,w,h,d,color){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),color);
    m.position.set(x,y,z);inside.add(m);
    return m;
  }
  for(const sign of [-1,1]){
    const x=sign*(width*.5-3.3);
    const wall=slab(x,-24,-depth/2,5.6,40,depth,lining);
    // Sample the uninterrupted cut of walnut to the left of the metal pull.
    bake.bind(wall,rim,i=>{
      const u=i%2,v=Math.floor(i/2)%2;
      return [1185+u*59,834+u*12+v*54];
    });
  }
  slab(0,-40,-depth/2,width-5,6,depth,lining);
  const lip=slab(0,-4.2,-2.15,width,8,4,lining);
  bake.bind(lip,rim,i=>[1189+(i%2)*207,805+(i%2)*40+(Math.floor(i/2)%2)*6]);
  const sheets=group(inside,0,-12,-44);
  sheets.rotation.y=.025;
  const paper=lit(0xcbb394);
  slab(0,-21,-44,width-21,17,72,paper);
  const document=uv(face(sheets,[new V(-61,0,-36),new V(61,0,-36),new V(61,0,36),new V(-61,0,36)],lit(0xffe7be,ink)));
  // An actual clipping plane keeps the rear part of the moving drawer in its recess.
  const opening=new T.Plane().setFromNormalAndCoplanarPoint(normal,offset(upper,.3));
  inside.traverse(m=>{if(m.isMesh)m.material.clippingPlanes=[opening]});
  const shade=flat(0x170a04,.9);
  const shadeFace=face(shell,[a,b,offset(b,22,-9),offset(a,22,-9)],shade);
  return t=>{
    shell.visible=t>0;
    slider.position.copy(normal).multiplyScalar(t*66);
    frontMaterial.uniforms.exposure.value=1+t*.065;
    shade.opacity=.58*Math.min(1,t*3);
    shadeFace.visible=t>.05;
    document.material.color.setScalar(.57+.43*t);
  };
}

function pinnedChart(scene,bake){
  const root=group(scene), z=-289, cols=24, rows=22;
  const rest=(u,v)=>point(1152+88*u,335.5-2.1*u+(72.4+2.1*u)*v,z);
  const chartMat=bake.finish();
  chartMat.defines.PAPER=1;
  const chart=grid(root,cols,rows,rest,chartMat);
  bake.bind(chart,chartMat);
  const original=chart.geometry.attributes.position.clone();
  // Expose a clean patch of the same board under the lifted graph.
  const under=face(root,[[1150,341],[1244,340],[1244,415],[1150,414]].map(([x,y])=>point(x,y,z-2)),bake.wood);
  bake.bind(under,bake.wood,i=>[[1030,358],[979,358],[979,418],[1030,418]][i]);
  // Overlapping projections soften the shadow as the paper leaves the cork.
  const shadows=[.19,.31,.42,.53,.64].map((reach,i)=>{
    const shade=flat(0x190f0a,.15-i*.022);
    const shadow=grid(root,cols,rows,rest,shade);
    return {reach,points:shadow.geometry.attributes.position};
  });
  // Roll the free edge around a diagonal cylinder. Its arc length is the
  // original sheet length so the ink follows the paper without stretching.
  const tilt=.29, down=Math.sqrt(1-tilt*tilt);
  const anchor=rest(1,.095);
  const v=new V();
  return t=>{
    root.visible=t>0;
    if(!t)return;
    const p=chart.geometry.attributes.position;
    const radius=50/t;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(original,i);
      const length=Math.max(0,(v.x-anchor.x)*tilt+(anchor.y-v.y)*down);
      const angle=length/radius;
      const lift=radius*(1-Math.cos(angle));
      const curl=length-radius*Math.sin(angle);
      const x=v.x-tilt*curl, y=v.y+down*curl;
      p.setXYZ(i,x,y,z+lift);
      for(const {reach,points} of shadows){
        points.setXYZ(i,x+lift*reach*.48,y-lift*reach,z-.6);
      }
    }
    p.needsUpdate=true;
    for(const {points} of shadows)points.needsUpdate=true;
    chart.geometry.computeVertexNormals();
    chartMat.uniforms.exposure.value=1+.1*t;
  };
}

function book(scene,bake,leatherTex,diagrams){
  // The cover pivots along the upper edge of the rounded spine.
  const edges=[[271,565.4],[374,559.7],[445.3,568.6],[338,577]];
  const corners=edges.map(([x,y])=>level(x,y,-90));
  const axis=corners[3].clone().sub(corners[0]).normalize(),anchor=corners[0];
  const root=group(scene);
  const vertices=corners.map(p=>p.clone().sub(anchor));
  root.position.copy(anchor);

  // Bind the leaves behind a fixed leather hinge. Its grain and shadows come
  // from the closed volume in the current room lighting.
  const outward=new V(-axis.z,0,axis.x);
  function binding(u,v){
    const angle=v*Math.PI/2;
    return vertices[3].clone().multiplyScalar(u)
      .addScaledVector(outward,4*Math.sin(angle)).setY(-6*(1-Math.cos(angle)));
  }
  bake.bind(grid(root,1,8,binding,bake.wood));
  // Fold the binding around the near corner to meet the page block.
  const lip=vertices[3].clone().addScaledVector(outward,-1.6);
  bake.bind(grid(root,1,8,(u,v)=>{
    const edge=binding(1,v);
    return lerp(edge,lip,u).setY(edge.y);
  },bake.wood));

  const cover=group(root);
  uv(face(cover,vertices,lit(0xffd2ae,leatherTex)));
  const leather=lit(0x542a18);
  const low=vertices.map(p=>p.clone().add(new V(0,-2,0)));
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(cover,[vertices[i],vertices[j],low[j],low[i]],leather);
  }
  uv(face(cover,low,lit(0xead3a7,diagrams[0])));
  const leaves=[];
  const center=lerp(vertices[0],vertices[2],.5);
  const card=vertices.map(p=>lerp(p,center,.04));
  const pages=diagrams.map(texture=>lit(0xfff1d3,texture));
  for(let i=0;i<5;i++){
    const pivot=group(root,0,-3+i*.12,0);
    uv(face(pivot,card,pages[i%2]));
    leaves.push(pivot);
  }
  return t=>{
    root.visible=t>0;
    if(!t)return;
    // The cover shades the exposed page edges until it clears them.
    const light=.14+.86*T.MathUtils.smoothstep(t,0,.32);
    for(const page of pages)page.color.setHex(0xfff1d3).multiplyScalar(light);
    cover.quaternion.setFromAxisAngle(axis,1.43*t);
    leaves.forEach((o,i)=>o.quaternion.setFromAxisAngle(axis,Math.max(0,t-(4-i)*.085)*(i*.289)));
  };
}

function papers(scene,print){
  const root=group(scene);
  const corners=[[774,772],[965,739],[1114,788],[912,831]].map(([x,y])=>level(x,y,-212));
  const pivot=group(root);
  const centre=corners[3],axis=corners[2].clone().sub(centre).normalize();
  pivot.position.copy(centre);
  uv(face(pivot,corners.map(p=>p.clone().sub(centre)),lit(0xfff8eb,print)));
  // The printed top sheet is part of the static room. As it lifts, reveal
  // blank stock with a deeper shadow at the hinge instead of a second print.
  const stock=lit(0xd9ccb1);
  stock.vertexColors=true;
  const under=face(root,corners.map(p=>p.clone().add(new V(0,-.3,0))),stock);
  under.geometry.setAttribute('color',new T.Float32BufferAttribute([
    1,1,1, 1,1,1, .48,.48,.48, .48,.48,.48
  ],3));
  return t=>{
    root.visible=t>0;
    pivot.quaternion.setFromAxisAngle(axis,.24*t);
  };
}

export async function makeStudy(host,base,roomArt){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context)return null;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true});
  renderer.localClippingEnabled=true;
  renderer.setSize(W,H,false);
  renderer.domElement.setAttribute('aria-hidden','true');
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(2*Math.atan(H/(2*F))*180/Math.PI,W/H,8,5000);
  camera.position.z=F;camera.updateMatrixWorld();
  const loader=new T.TextureLoader();
  const [prints,cover]=await Promise.all([
    loader.loadAsync(base+'prints.webp'),
    loader.loadAsync(base+'bindings.webp')
  ]);
  cover.repeat.set(.49,.56);cover.offset.set(.005,.01);
  function configure(tex){
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate=true;
    return tex;
  }
  configure(prints);
  configure(cover);
  const diagrams=[0,1].map(i=>{
    const t=prints.clone();
    t.repeat.set(.49,.49);t.offset.set(.005+.5*i,.005);t.needsUpdate=true;
    return t;
  });
  // A <picture> can have three different sizes: layout, density-corrected
  // intrinsic size and decoded pixels. Three must use one size for both the
  // mip chain and the upload. A bitmap also stays stable across srcset changes.
  const bake=surfaceProjection();
  async function roomTexture(img){
    const src=img.currentSrc;
    let texture;
    try {
      const pixels=await createImageBitmap(img);
      texture=new T.Texture(pixels);
      texture.addEventListener('dispose',()=>pixels.close());
    } catch {
      // Some browsers can draw a responsive image but cannot snapshot it.
      if(img.currentSrc!==src || !img.complete || !img.naturalWidth)return null;
      const copy=document.createElement('canvas');
      copy.width=W;copy.height=H;
      copy.getContext('2d').drawImage(img,0,0,W,H);
      texture=new T.CanvasTexture(copy);
    }
    texture.flipY=false;
    texture.name=src;
    return configure(texture);
  }
  let revision=0;
  async function setArtwork(dark,lit){
    const request=++revision;
    if(!dark.complete || !dark.naturalWidth)return;
    const previous=new Set([bake.dusk.value,bake.photo.value]);
    const resolve=img=>[...previous].find(t=>t?.name===img.currentSrc) || roomTexture(img);
    const [dusk,photo]=await Promise.all([
      resolve(dark),lit?.complete && lit.naturalWidth ? resolve(lit) : null
    ]);
    if(request!==revision || !dusk){
      // A newer resize won. Discard only bitmaps owned by this request.
      if(dusk && !previous.has(dusk))dusk.dispose();
      if(photo && !previous.has(photo))photo.dispose();
      return;
    }
    bake.dusk.value=dusk;
    bake.photo.value=photo || dusk;
    previous.delete(dusk);
    previous.delete(photo);
    for(const texture of previous)texture?.dispose();
    if(active)wake();
  }
  const fill=new T.HemisphereLight(0xffffff,0xb99f8c);
  const key=new T.DirectionalLight();
  key.position.set(-150,630,360);scene.add(fill,key);
  // Match the separate book, papers and drawer interior to the projected scene.
  const monitorLight=new T.Color(0x92dfff), lampLight=new T.Color(0xffe8cd);
  const coolFill=new T.Color(0xebf7ff), warmFill=new T.Color(0xfff6ec);
  let lighting=0, targetLight=0;
  function relight(){
    const on=lighting*lighting*(3-2*lighting);
    bake.lights.value=on;
    fill.color.lerpColors(coolFill,warmFill,on);
    fill.intensity=.94+.34*on;
    key.intensity=1.28+.17*on;
    key.color.lerpColors(monitorLight,lampLight,on);
  }
  relight();
  const actions={
    publications:book(scene,bake,cover,diagrams),
    cv:drawer(scene,bake,diagrams[0]),
    blog:pinnedChart(scene,bake),
    news:papers(scene,diagrams[0])
  };
  const values=Object.fromEntries(Object.keys(actions).map(k=>[k,0]));
  host.append(renderer.domElement);
  let pending=0,last=0,active='';

  function draw(time){
    const dt=Math.min(80,Math.max(0,time-last));
    last=time;
    let show=false,busy=false;
    if(lighting!==targetLight){
      lighting=T.MathUtils.clamp(lighting+Math.sign(targetLight-lighting)*dt/320,0,1);
      relight();
      busy=lighting!==targetLight;
    }
    for(const [k,apply] of Object.entries(actions)){
      const open=k===active;
      const span=k==='publications'?525:k==='blog'?620:390;
      const t=values[k]=T.MathUtils.clamp(values[k]+(open?dt:-dt)/span,0,1);
      apply(t*t*(3-2*t));
      busy||=open?t<1:t>0;
      show||=t>0;
    }
    const visible=show && bake.dusk.value;
    host.style.visibility=visible?'visible':'hidden';
    if(visible)renderer.render(scene,camera);
    pending=busy?requestAnimationFrame(draw):0;
  }
  function wake(){
    if(pending)return;
    last=performance.now();
    pending=requestAnimationFrame(draw);
  }
  await setArtwork(roomArt);
  draw(performance.now());
  return {
    setArtwork,
    setLights(on,instant){
      targetLight=on?1:0;
      if(lighting===targetLight)return;
      if(instant || (!pending && !active)){
        lighting=targetLight;
        relight();
        if(!active)return;
      }
      wake();
    },
    select(k){
      const next=Object.hasOwn(actions,k)?k:'';
      if(active===next)return;
      active=next;wake();
    }
  };
}
