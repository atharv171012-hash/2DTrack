(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const ROAD_WIDTH = 174;
  const CAR_LENGTH = 42;
  const CAR_WIDTH = 21;

  // A purpose-built flowing circuit. The spline's first point is the start/finish.
  const control = [
    [0,0],[230,-16],[420,-30],[590,-12],[735,70],[786,220],[750,355],
    [640,430],[545,470],[520,610],[580,760],[520,900],[385,940],
    [245,900],[170,790],[130,670],[30,615],[-115,650],[-245,590],
    [-295,450],[-250,330],[-120,275],[-95,165],[-155,58],[-100,-24]
  ];
  const segments = 1800;
  const track = [];
  function catmull(p0,p1,p2,p3,t) {
    const t2=t*t,t3=t2*t;
    return .5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);
  }
  for(let i=0;i<segments;i++) {
    const u=i/segments*control.length, k=Math.floor(u), t=u-k;
    const a=control[(k-1+control.length)%control.length], b=control[k%control.length];
    const c=control[(k+1)%control.length], d=control[(k+2)%control.length];
    track.push({x:catmull(a[0],b[0],c[0],d[0],t),y:catmull(a[1],b[1],c[1],d[1],t)});
  }
  function nearest(x,y) {
    let best=Infinity,index=0;
    for(let i=0;i<track.length;i++) {const p=track[i],dx=x-p.x,dy=y-p.y,d=dx*dx+dy*dy;if(d<best){best=d;index=i;}}
    const p=track[index],q=track[(index+1)%track.length],dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1;
    const tangent=Math.atan2(dy,dx), lateral=((x-p.x)*(-dy/len)+(y-p.y)*(dx/len));
    return {index,distance:Math.sqrt(best),lateral,tangent};
  }
  const startTangent=nearest(0,0).tangent;
  const car={x:track[0].x,y:track[0].y,angle:startTangent,speed:0,velocityX:0,velocityY:0,steer:0,slip:0};
  let keys={},paused=false,last=performance.now(),lap=1,lapStart=performance.now(),best=Number(localStorage.getItem('apex-best')||0),previousIndex=0,hasStarted=false,flagTimer=0;
  let camera={x:car.x,y:car.y,angle:car.angle,zoom:1};
  const bestNode=$('best-time');
  function format(ms){if(!ms||!Number.isFinite(ms))return '--:--.---';const m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,th=Math.floor(ms%1000);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(th).padStart(3,'0')}`;}
  bestNode.textContent=format(best);
  function resize(){const d=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.floor(innerWidth*d);canvas.height=Math.floor(innerHeight*d);ctx.setTransform(d,0,0,d,0,0);}
  addEventListener('resize',resize);resize();
  addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))e.preventDefault();keys[key]=true;if(key==='escape'){paused=!paused;$('paused').classList.toggle('hidden',!paused);last=performance.now();}if(key==='r')resetCar();});
  addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  $('reset').addEventListener('click',resetCar);
  function resetCar(){const p=track[0],q=track[1];car.x=p.x;car.y=p.y;car.angle=Math.atan2(q.y-p.y,q.x-p.x);car.speed=0;car.velocityX=0;car.velocityY=0;car.slip=0;lapStart=performance.now();previousIndex=0;hasStarted=false;}
  function held(...names){return names.some(n=>keys[n]);}
  function update(dt,now){
    const throttle=held('w','arrowup')?1:0,brake=held('s','arrowdown')?1:0;
    const left=held('a','arrowleft')?1:0,right=held('d','arrowright')?1:0;
    const road=nearest(car.x,car.y),onTrack=road.distance<ROAD_WIDTH*.51;
    const speed=Math.hypot(car.velocityX,car.velocityY),forwardX=Math.cos(car.angle),forwardY=Math.sin(car.angle);
    const grip=onTrack?1:0.36, downforce=Math.min(speed*speed*.0022,1.8);
    const accel=onTrack?470:190, maxSpeed=onTrack?112:38;
    car.velocityX+=forwardX*throttle*accel*dt;car.velocityY+=forwardY*throttle*accel*dt;
    if(brake){const factor=Math.max(0,1-(onTrack?3.5:2.4)*dt);car.velocityX*=factor;car.velocityY*=factor;}
    const forward=car.velocityX*forwardX+car.velocityY*forwardY;
    const steeringInput=right-left;
    const steerRate=(.85+Math.min(Math.abs(forward)/48,1.4))*(.45+grip*.55+downforce*.28);
    if(Math.abs(forward)>1)car.angle+=steeringInput*steerRate*dt*Math.sign(forward);
    const fX=Math.cos(car.angle),fY=Math.sin(car.angle),rX=-fY,rY=fX;
    let longitudinal=car.velocityX*fX+car.velocityY*fY;
    let lateral=car.velocityX*rX+car.velocityY*rY;
    const lateralGrip=Math.min(1,(3.4+downforce*2.7)*grip*dt);
    lateral*=1-lateralGrip;
    if(!throttle&&!brake)longitudinal*=Math.max(0,1-(onTrack?.38:1.35)*dt);
    const total=Math.hypot(longitudinal,lateral),limit=maxSpeed;
    if(total>limit){longitudinal*=limit/total;lateral*=limit/total;}
    car.velocityX=fX*longitudinal+rX*lateral;car.velocityY=fY*longitudinal+rY*lateral;
    car.x+=car.velocityX*dt;car.y+=car.velocityY*dt;
    car.speed=Math.hypot(car.velocityX,car.velocityY);car.slip=lateral;
    const idx=nearest(car.x,car.y).index;
    if(idx>segments*.18)hasStarted=true;
    if(hasStarted&&previousIndex>segments*.9&&idx<segments*.1){
      const elapsed=now-lapStart;
      if(!best||elapsed<best){best=elapsed;localStorage.setItem('apex-best',String(best));bestNode.textContent=format(best);showFlag('NEW PERSONAL BEST');}
      else showFlag('LAP COMPLETE');
      lap++;lapStart=now;$('lap').textContent=String(lap);hasStarted=false;
    }
    previousIndex=idx;
    camera.x+=(car.x-camera.x)*Math.min(1,dt*5.5);camera.y+=(car.y-camera.y)*Math.min(1,dt*5.5);
    let angleDelta=((car.angle-camera.angle+Math.PI*3)%TAU)-Math.PI;camera.angle+=angleDelta*Math.min(1,dt*4.5);
    const targetZoom=1.1-Math.min(car.speed/155,.36);camera.zoom+=(targetZoom-camera.zoom)*Math.min(1,dt*2.5);
    $('speed').textContent=String(Math.round(car.speed*3.6)).padStart(3,'0');$('speedbar').style.width=`${Math.min(100,car.speed/maxSpeed*100)}%`;
    $('lap-time').textContent=format(now-lapStart);
    const delta=best?now-lapStart-best:0;$('delta').textContent=best?(delta<=0?`-${format(Math.abs(delta)).slice(4)}`:`+${format(delta).slice(4)}`):'—';
    const flag=$('flag');if(flagTimer>0){flagTimer-=dt;if(flagTimer<=0)flag.classList.remove('show');}
  }
  function showFlag(text){$('flag-text').textContent=text;$('flag').classList.add('show');flagTimer=2.2;}
  function traceTrack(offset=0){ctx.beginPath();for(let i=0;i<=track.length;i++){const p=track[i%track.length],before=track[(i-1+track.length)%track.length],after=track[(i+1)%track.length],dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1,x=p.x-dy/len*offset,y=p.y+dx/len*offset;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();}
  let grassPattern;
  function makeGrass(){const tile=document.createElement('canvas');tile.width=tile.height=128;const g=tile.getContext('2d');g.fillStyle='#47713a';g.fillRect(0,0,128,128);let seed=731;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<450;i++){g.fillStyle=rand()>.5?'rgba(26,54,30,.23)':'rgba(190,201,105,.12)';g.fillRect(rand()*128,rand()*128,1+rand()*2,1+rand()*5);}return ctx.createPattern(tile,'repeat');}
  grassPattern=makeGrass();
  function drawGravel(x,y,rx,ry,rotation){ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.fillStyle='#a49372';ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,TAU);ctx.fill();let seed=33;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<150;i++){const a=rand()*TAU,r=Math.sqrt(rand()),px=Math.cos(a)*rx*r,py=Math.sin(a)*ry*r;ctx.fillStyle=i%2?'rgba(61,56,45,.4)':'rgba(231,216,179,.55)';ctx.fillRect(px,py,1.5,1.5);}ctx.restore();}
  function drawTrack(){
    ctx.fillStyle=grassPattern;ctx.fillRect(-2400,-2100,4800,4300);
    // Gravel run-off zones outside selected heavy braking corners.
    drawGravel(858,250,116,76,.35);drawGravel(440,1012,130,70,-.15);drawGravel(-366,442,90,120,.2);drawGravel(627,563,100,55,.8);
    // Track shoulders, asphalt, then twin painted edge lines.
    traceTrack();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#d2c8a9';ctx.lineWidth=ROAD_WIDTH+34;ctx.stroke();
    traceTrack();ctx.strokeStyle='#d52f34';ctx.lineWidth=ROAD_WIDTH+25;ctx.setLineDash([25,25]);ctx.lineDashOffset=0;ctx.stroke();
    traceTrack();ctx.strokeStyle='#f5f0df';ctx.lineWidth=ROAD_WIDTH+25;ctx.setLineDash([25,25]);ctx.lineDashOffset=25;ctx.stroke();ctx.setLineDash([]);
    traceTrack();ctx.strokeStyle='#303638';ctx.lineWidth=ROAD_WIDTH;ctx.stroke();
    // Fine asphalt grain.
    ctx.save();ctx.globalAlpha=.22;ctx.strokeStyle='#a5aaa3';ctx.lineWidth=1;for(let i=0;i<700;i++){const p=track[(i*37)%track.length];ctx.beginPath();ctx.moveTo(p.x-28,p.y+((i*19)%72)-36);ctx.lineTo(p.x+20,p.y+((i*29)%72)-36);ctx.stroke();}ctx.restore();
    // Clear white limits and intermittent inside rumble strips.
    for(const offset of [-ROAD_WIDTH/2+12,ROAD_WIDTH/2-12]){traceTrack(offset);ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=2;ctx.stroke();}
    for(const offset of [-ROAD_WIDTH/2-8,ROAD_WIDTH/2+8]){traceTrack(offset);ctx.strokeStyle='#f7f0dc';ctx.lineWidth=17;ctx.setLineDash([20,20]);ctx.strokeStyle='#e7e1d3';ctx.stroke();ctx.lineWidth=17;ctx.strokeStyle='#d52f34';ctx.lineDashOffset=20;ctx.stroke();ctx.setLineDash([]);}
    // Racing-line dashes and start/finish stripe across the track.
    traceTrack();ctx.strokeStyle='rgba(235,238,226,.21)';ctx.lineWidth=2;ctx.setLineDash([4,19]);ctx.stroke();ctx.setLineDash([]);
    const p=track[0],q=track[1],a=Math.atan2(q.y-p.y,q.x-p.x);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);const sq=9;for(let row=0;row<2;row++)for(let col=-9;col<10;col++){ctx.fillStyle=(row+col+9)%2?'#111':'#f6f5ee';ctx.fillRect(-sq+row*sq,col*sq,sq,sq);}ctx.restore();
    // Tyre stacks around the outside of the hairpins.
    drawBarrier(825,351,92,18,.55);drawBarrier(430,950,88,18,-.3);drawBarrier(-306,525,72,18,.5);drawBarrier(688,485,62,18,1.15);
    // Trackside boards.
    drawBoard(132,70,'APEX');drawBoard(682,812,'TIME TRIAL');drawBoard(-194,312,'RACE');
  }
  function drawBarrier(x,y,w,h,angle){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#1b211e';ctx.fillRect(-w/2-3,-h/2-3,w+6,h+6);for(let i=0;i<w/12;i++){ctx.fillStyle=i%2?'#eeeeea':'#d63438';ctx.beginPath();ctx.arc(-w/2+6+i*12,0,6,0,TAU);ctx.fill();}ctx.restore();}
  function drawBoard(x,y,text){ctx.save();ctx.translate(x,y);ctx.fillStyle='#f1f0e8';ctx.fillRect(-31,-8,62,16);ctx.fillStyle='#1b241d';ctx.font='bold 9px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,0,0);ctx.restore();}
  function drawCar(){
    ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.angle);
    // Ground shadow.
    ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(2,4,29,17,0,0,TAU);ctx.fill();
    // Tyres, with a slight steering angle at the front.
    for(const x of [-12,12])for(const y of [-12,12]){ctx.save();ctx.translate(x,y);if(y<0)ctx.rotate(car.steer*.28);ctx.fillStyle='#101211';ctx.beginPath();ctx.roundRect(-5,-7,10,14,2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(-4,-6,2,12);ctx.restore();}
    // Wings and sculpted monocoque.
    ctx.fillStyle='#c9f33b';ctx.beginPath();ctx.roundRect(-14,-21,28,5,1);ctx.fill();ctx.fillStyle='#252d28';ctx.fillRect(-16,-23,32,2);ctx.fillStyle='#d5ff3f';ctx.beginPath();ctx.moveTo(-5,-17);ctx.lineTo(5,-17);ctx.lineTo(9,-10);ctx.lineTo(11,7);ctx.lineTo(7,18);ctx.lineTo(0,22);ctx.lineTo(-7,18);ctx.lineTo(-11,7);ctx.lineTo(-9,-10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f0f3e8';ctx.beginPath();ctx.moveTo(-6,-12);ctx.lineTo(6,-12);ctx.lineTo(5,2);ctx.lineTo(0,7);ctx.lineTo(-5,2);ctx.closePath();ctx.fill();
    ctx.fillStyle='#314b38';ctx.beginPath();ctx.moveTo(-4,-10);ctx.lineTo(4,-10);ctx.lineTo(3,-1);ctx.lineTo(0,2);ctx.lineTo(-3,-1);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f7f4e9';ctx.fillRect(-2,-18,4,3);ctx.fillStyle='#f33338';ctx.fillRect(-3,17,6,2);
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-12,-19,5,1);ctx.fillRect(7,-19,5,1);
    ctx.restore();
  }
  function render(){const w=innerWidth,h=innerHeight;ctx.setTransform(window.devicePixelRatio||1,0,0,window.devicePixelRatio||1,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.rotate(-camera.angle-Math.PI/2);ctx.scale(camera.zoom,camera.zoom);ctx.translate(-camera.x,-camera.y);drawTrack();drawCar();ctx.restore();}
  function frame(now){const dt=Math.min((now-last)/1000,.04);last=now;if(!paused)update(dt,now);render();requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
})();
