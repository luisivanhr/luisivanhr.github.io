import {chalkCloud} from './chalk.js';

const $ = (s) => document.querySelector(s);
const wrap = $('#desk-wrap'), stage = $('.stage'), scene = $('.desk-bg'), plane = $('.desk-plane');
const board = $('#board-math'), frame = $('.screen-frame'), monitor = $('#screen-models');
const glass = $('#portrait-glass'), processing = $('#processing'), lamp = $('#desk-lamp');
const clock=$('#wall-clock'), atlas=$('#atlas-panel');
const paths=$('#brownian-paths'), payoff=$('#call-payoff');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width:690px) and (orientation:portrait), (max-width:1024px) and (pointer:coarse) and (orientation:portrait)');
const nav = $('.site-nav'), menu = $('#nav-list');
const roomArt = $('.studio-dusk img');
let lampArt;
let hidden=false, lights=false;
try {
  lights=sessionStorage.getItem('studio.lights') === 'true';
  hidden=sessionStorage.getItem('studio.noTags') === 'true';
} catch {}
const tags = $('#tag-toggle');
function syncTags() {
  scene.classList.toggle('unlabelled',hidden);
  tags.querySelector('span').textContent = hidden ? 'Show labels' : 'Hide labels';
  tags.setAttribute('aria-label', tags.textContent.trim());
}
tags.onclick=()=>{
  hidden=!hidden;
  syncTags();
  try {sessionStorage.setItem('studio.noTags',String(hidden))}catch{}
};
syncTags();
const scale = () => {
  const bar=nav.offsetHeight;
  wrap.style.setProperty('--desk-top',bar+'px');
  const rect=stage.getBoundingClientRect();
  const k=rect.width/1672;
  plane.style.transform='scale('+k+')';
  // Aim for 9–14 CSS pixels while keeping labels clear of neighboring objects.
  const tagSize=Math.max(16,Math.min(43,14/k,Math.max(31,9/k)));
  plane.style.setProperty('--tag-size',tagSize+'px');
  if(small.matches && !menu.hidden) {
    const space = Math.max(0, (innerHeight-menu.scrollHeight-bar-22-rect.height)/2);
    const top=Math.round(bar+6+space);
    wrap.style.top=top+'px';
    menu.style.setProperty('--menu-y',Math.round(top+rect.height+10)+'px');
  } else {
    wrap.style.removeProperty('top');
    menu.style.removeProperty('--menu-y');
  }
};
// Keep independent open states when rotating between a menu below the room
// and one in the top bar. An automatic portrait menu shouldn't cover the desk.
const openMenu = {portrait:true, wide:!menu.hidden};
function switchLayout(){
  const open=openMenu[small.matches?'portrait':'wide'];
  menu.hidden=!open;
  $('#nav-toggle').setAttribute('aria-expanded',String(open));
  scale();
}
small.addEventListener('change',()=>{
  openMenu[small.matches?'wide':'portrait']=!menu.hidden;
  switchLayout();
});
let resizeFrame=0;
function requestScale(){
  if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;scale()});
}
const resize=new ResizeObserver(requestScale);
[stage,nav,menu].forEach(el=>resize.observe(el));
window.addEventListener('resize',requestScale);
window.visualViewport?.addEventListener('resize',requestScale);
switchLayout();
// Map an editable HTML rectangle onto a four-corner surface in the room.
function project(element,w,h,quad,dx=0,dy=0) {
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=quad;
  const ax=x1-x2, ay=y1-y2, bx=x3-x2, by=y3-y2;
  const sx=x0-x1+x2-x3, sy=y0-y1+y2-y3, det=ax*by-bx*ay;
  const g=(sx*by-bx*sy)/det, j=(ax*sy-sx*ay)/det;
  const a=x1-x0+g*(x1-dx), b=y1-y0+g*(y1-dy);
  const c=x3-x0+j*(x3-dx), d=y3-y0+j*(y3-dy);
  element.style.transform='matrix3d('+[a/w,b/w,0,g/w,c/h,d/h,0,j/h,0,0,1,0,x0-dx,y0-dy,0,1].join(',')+')';
}
const desk = {
  achievements:[14,90,142,137], about:[22,402,122,129],
  courses:[258,166,498,271], blog:[962,215,306,220], presentations:[1324,252,278,166],
  publications:[255,554,215,191], models:[840,459,386,189], hobbies:[1214,672,122,96],
  news:[775,745,334,85], cv:[1177,832,251,109],
  clock:[[809,242.5],[892.5,247],[892.5,346.5],[809,342]],
  atlas:[[1333,273.6],[1590.6,251.5],[1590.6,401.5],[1333,407.3]],
  paths:[[1075,253],[1141.5,247.5],[1141.5,308],[1075,311]],
  payoff:[[1162,257.5],[1234.5,253],[1234.5,312.5],[1162,315]],
  portrait:[[34.9,412],[125.7,413],[132.5,512.7],[38.8,515]],
  writing:[[285,185],[732,232],[732,401],[285,407]],
  // The signals use artwork coordinates so even the smallest nodes stay registered.
  processing:[[847,464],[1217,464],[1217,646],[847,646]],
  display:[[496,465],[827,464],[827,629],[496,657]]
};
function position(el,[x,y,w,h]){
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
}
function layout(pos){
  project(glass,100,110,pos.portrait);
  project(clock,100,100,pos.clock);
  project(atlas,1024,560,pos.atlas);
  project(paths,100,88,pos.paths);
  project(payoff,100,88,pos.payoff);
  const v=pos.display, x=Math.min(v[0][0],v[3][0]), y=Math.min(v[0][1],v[1][1]);
  position(frame,[x,y,v[1][0]-x,Math.max(v[2][1],v[3][1])-y]);
  project(monitor,332,192,v,x,y);
  project(board,455,220,pos.writing);
  project(processing,370,182,pos.processing);
}
for(const a of document.querySelectorAll('.hotspot'))position(a,desk[a.dataset.target]);
layout(desk);
// Schedule the next local minute boundary. Resync after tab changes or sleep.
let clockTimer;
function setClock(){
  clearTimeout(clockTimer);
  if(document.hidden)return;
  const now=new Date(), minutes=now.getMinutes();
  const hours=now.getHours()%12+minutes/60;
  $('#hour-hand').setAttribute('transform','rotate('+hours*30+')');
  $('#minute-hand').setAttribute('transform','rotate('+minutes*6+')');
  clock.setAttribute('aria-label','Local time '+now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}));
  clockTimer=setTimeout(setClock,60000-now.getTime()%60000);
}
document.addEventListener('visibilitychange',setClock);
window.addEventListener('pageshow',setClock);
setClock();

function fitMath(){
  const blocks=Array.from(board.children);
  if(!blocks.length)return;
  let n = Math.min(22, 124/blocks.length);
  do {
    board.style.fontSize=n+'px';
    if(board.scrollHeight<=board.clientHeight+1 && blocks.every(el=>el.scrollWidth<=456)) break;
    n-=.5;
  } while(n>=5);
}
new MutationObserver(fitMath).observe(board,{childList:true});
document.fonts.addEventListener('loadingdone',fitMath);
fitMath();

let active='', model=null;
function updateLighting(){
  const on=lights && !!lampArt?.complete && !!lampArt.naturalWidth;
  scene.classList.toggle('lights-on',on);
  model?.setLights(on,reduce.matches);
}
function syncArtwork(){
  model?.setArtwork(roomArt,lampArt);
  updateLighting();
}
roomArt.addEventListener('load',syncArtwork);
function setLights(on){
  lights=on;
  lamp.setAttribute('aria-checked',String(on));
  lamp.title=on?'Turn lights off':'Turn lights on';
  if(on && !lampArt){
    const template=$('#lit-room');
    const fragment=template.content.cloneNode(true);
    lampArt=fragment.querySelector('img');
    lampArt.addEventListener('load',syncArtwork);
    lampArt.addEventListener('error',()=>{
      lampArt.closest('picture').remove();
      lampArt=null;
      setLights(false);
    });
    template.after(fragment);
  }
  updateLighting();
}
lamp.addEventListener('click',()=>{
  setLights(!lights);
  try {sessionStorage.setItem('studio.lights',String(lights))} catch {}
});
setLights(lights);

const motion = $('#motion');
const effects = {
  courses:['dust',0],hobbies:['steam',6],
  achievements:['confetti',32]
};
function runEffect(k,box){
  motion.replaceChildren();
  processing.classList.toggle('running',k==='models');
  atlas.classList.toggle('show-pins',k==='presentations');
  glass.classList.toggle('reflecting',k==='about'&&!reduce.matches);
  if(!effects[k]||reduce.matches) return;
  const [type,num]=effects[k];
  const layer=document.createElement('div');
  layer.className='effect '+type;position(layer,box);motion.append(layer);
  if(type==='dust')return chalkCloud(layer);
  for(let i=0;i<num;i++){
    const f=document.createElement('i');layer.append(f);
    if(type==='confetti'){
      // A short ballistic burst starts at the rim of the cup, below its label.
      const rand=Math.random, duration=1270+rand()*535;
      const x=(rand()-.5)*146, y=54+rand()*42, tilt=rand()*280, turn=rand()*490;
      Object.assign(f.style,{
        left:(32+rand()*37)+'%',top:'11%',
        width:(3.5+rand()*3)+'px',height:(4+rand()*5)+'px',
        background:['#f5b744','#ffe9a3','#f08158','#59bdac','#91c8f4'][i%5]
      });
      const keys=Array.from({length:25},(_,j)=>{
        const t=j/24, dx=x*Math.sin(t*1.55)+Math.sin(t*9+i)*t*8, dy=(y*4+62)*t*t-y*4*t;
        return {offset:t,opacity:Math.min(t*12,1,(1-t)*4),transform:
          'translate('+dx+'px,'+dy+'px) rotate('+(tilt+t*turn)+'deg) scaleX('+(0.18+.82*Math.abs(Math.cos(t*8+i)))+')'};
      });
      f.animate(keys,{duration,delay:rand()*165,easing:'linear'});
    } else if(type==='steam'){
      f.style.left=(18+Math.random()*35)+'%';
      f.animate([{opacity:0,transform:'translate(0,0) scale(.5)'},{opacity:.45,offset:.33},{opacity:0,transform:'translate('+(i%2?14:-15)+'px,-95px) scale(1.5) rotate(-22deg)'}],{duration:1700,delay:i*290,iterations:Infinity});
    }
  }
}
function animate(link,enter) {
  const k=link.dataset.target;
  if(!enter && active!==k) return;
  if(!enter && link.matches(':focus-visible'))return;
  active=enter?k:'';
  model?.select(reduce.matches?'':active);
  runEffect(active,active && [link.offsetLeft,link.offsetTop,link.offsetWidth,link.offsetHeight]);
}
document.querySelectorAll('.hotspot').forEach(a=>{
  const animated=['publications','cv','blog','news'].includes(a.dataset.target);
  a.addEventListener('pointerenter',e=>{
    if(e.pointerType==='touch')return;
    if(animated)loadEffects();
    animate(a,true);
  });
  a.addEventListener('pointerleave',()=>animate(a,false));
  a.addEventListener('focus',()=>{
    if(animated && a.matches(':focus-visible'))loadEffects();
    animate(a,true);
  });
  a.addEventListener('blur',()=>animate(a,false));
});
reduce.addEventListener('change',()=>{
  motion.replaceChildren();glass.classList.remove('reflecting');model?.select('');
  if(reduce.matches)updateLighting();
  else warmEffects();
});
// The links, lamp and feeds work without WebGL. Skip the extra textures on
// touch-only devices unless a visitor uses a keyboard or connects a pointer.
const hover=matchMedia('(hover:hover) and (pointer:fine)');
scene.dataset.ready='static';
async function loadEffects(){
  if(reduce.matches || scene.dataset.ready!=='static')return;
  scene.dataset.ready='loading';
  try {
    const moduleUrl=new URL('./room.js',import.meta.url);
    moduleUrl.search=new URL(import.meta.url).search;
    const {makeStudy}=await import(moduleUrl.href);
    model=await makeStudy($('#render'),scene.dataset.art,roomArt);
    if(!model){
      scene.dataset.ready='fallback';
      return;
    }
    model.setArtwork(roomArt,lampArt);
    model.setLights(scene.classList.contains('lights-on'),true);
    if(active && !reduce.matches)model.select(active);
    scene.dataset.ready='hybrid';
  } catch(err){
    console.warn('Desk animations unavailable',err);
    scene.dataset.ready='fallback';
  }
}
function warmEffects(){
  const network=navigator.connection;
  if(!hover.matches || network?.saveData || /2g|3g/.test(network?.effectiveType))return;
  if(roomArt.complete)loadEffects();
  else roomArt.addEventListener('load',loadEffects,{once:true});
}
hover.addEventListener('change',warmEffects);
warmEffects();
