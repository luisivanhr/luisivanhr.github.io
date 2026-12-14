// A few scales of blurred noise give the dust soft, irregular edges. Reuse the
// same tiny patches across puffs instead of generating noise every frame.
function powder(){
  const patch=document.createElement('canvas'), size=128;
  patch.width=patch.height=size;
  const c=patch.getContext('2d');
  const noise=document.createElement('canvas');
  const grain=noise.getContext('2d');
  for(const n of [8,16,32,128]){
    noise.width=noise.height=n;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      grain.fillStyle='rgba(237,235,224,'+Math.pow(Math.random(),3)+')';
      grain.fillRect(i,j,1,1);
    }
    c.globalAlpha=n===8?1:n===16?.58:.3;
    c.drawImage(noise,0,0,size,size);
  }
  const fade=c.createRadialGradient(64,64,4,64,64,63);
  fade.addColorStop(0,'#fff');
  fade.addColorStop(.55,'#ffffff85');
  fade.addColorStop(1,'#fff0');
  c.globalAlpha=1;
  c.globalCompositeOperation='destination-in';
  c.fillStyle=fade;c.fillRect(0,0,size,size);
  return patch;
}

let patches;
export function chalkCloud(layer){
  const canvas=document.createElement('canvas');
  const w=canvas.width=layer.offsetWidth, h=canvas.height=layer.offsetHeight;
  const ctx=canvas.getContext('2d');
  layer.append(canvas);
  patches??=Array.from({length:4},powder);
  // A sweep along the chalk ledge. The powder spreads, curls and settles
  // at different speeds, with the densest plume beside the eraser.
  const puffs=Array.from({length:62},(_,i)=>{
    const u=Math.random(), fine=i%3===0;
    return {
      texture:patches[i%patches.length],
      x:w*(.10+.72*u), delay:(1-u)*375+Math.random()*110,
      life:1450+Math.random()*770,
      rise:(fine?17:42)+Math.random()*(fine?22:64),
      spread:(fine?38:77)+Math.random()*48,
      drift:-18+Math.random()*58, spin:Math.random()*1.6-.8,
      alpha:(.24+.16*u)*(fine?.68:1)
    };
  });
  const start=performance.now();
  function draw(time){
    if(!canvas.isConnected)return;
    ctx.clearRect(0,0,w,h);
    let busy=false;
    for(const p of puffs){
      const t=(time-start-p.delay)/p.life;
      if(t>=1)continue;
      busy=true;
      if(t<=0)continue;
      const lift=1-(1-t)**3;
      const size=22+p.spread*Math.sqrt(t);
      const x=p.x-p.drift*t+Math.sin(6*t)*p.spin*11;
      const y=h-14-p.rise*lift+29*t*t;
      ctx.save();
      ctx.globalAlpha=p.alpha*Math.min(1,7*t)*(1-t)**1.5;
      ctx.translate(x,y);
      ctx.rotate(p.spin*t);
      ctx.scale(size,size*(.42+.6*lift));
      ctx.drawImage(p.texture,-.5,-.5,1,1);
      ctx.restore();
    }
    if(busy)requestAnimationFrame(draw);
    else layer.remove();
  }
  requestAnimationFrame(draw);
}
