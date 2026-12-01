(() => {
  'use strict';
  const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),$=id=>document.getElementById(id),TAU=Math.PI*2;
  const ROAD_WIDTH=144,SEGMENTS=900,STORAGE_PREFIX='apex-times-';
  // Recognisable, hand-laid approximations of the current Grand Prix layouts.
  // Coordinates are normalized game-world units; each card's circuit length is shown in the selector.
  const circuits={
    monaco:{name:'CIRCUIT DE MONACO',country:'— MONACO',short:'MONACO',width:112,points:[[-450,-230],[-260,-250],[-70,-250],[115,-245],[260,-225],[370,-170],[410,-90],[365,-15],[285,8],[205,-12],[115,-48],[40,-38],[10,25],[45,95],[155,132],[230,175],[265,245],[220,305],[110,312],[15,285],[-45,225],[-98,154],[-168,145],[-225,184],[-310,175],[-370,112],[-385,30],[-350,-42],[-320,-105],[-385,-140]]},
    spa:{name:'CIRCUIT DE SPA-FRANCORCHAMPS',country:'— BELGIUM',short:'SPA-FRANCORCHAMPS',width:142,points:[[-660,-210],[-515,-300],[-340,-305],[-195,-275],[-95,-220],[-58,-130],[-30,-20],[60,40],[205,65],[380,42],[535,-5],[655,30],[700,125],[665,225],[580,295],[460,335],[325,320],[205,270],[75,245],[-35,280],[-145,355],[-285,390],[-430,350],[-535,280],[-590,185],[-565,90],[-500,30],[-465,-55],[-505,-150]]},
    nurburgring:{name:'NÜRBURGRING GP-STRECKE',country:'— GERMANY',short:'NÜRBURGRING',width:132,points:[[-500,-260],[-325,-275],[-160,-260],[-35,-210],[105,-225],[245,-245],[390,-195],[475,-90],[455,30],[390,95],[285,85],[195,28],[120,45],[100,130],[170,205],[285,245],[375,305],[360,390],[265,430],[145,395],[55,330],[-45,305],[-155,350],[-285,370],[-395,310],[-445,210],[-415,115],[-325,60],[-250,12],[-215,-80],[-275,-160],[-410,-175]]},
    barcelona:{name:'CIRCUIT DE BARCELONA-CATALUNYA',country:'— SPAIN',short:'BARCELONA',width:136,points:[[-570,-260],[-390,-285],[-195,-285],[0,-275],[190,-255],[365,-205],[470,-120],[510,-15],[465,75],[390,125],[315,100],[290,25],[320,-40],[400,-70],[445,-5],[420,95],[345,185],[220,230],[85,235],[-35,200],[-145,150],[-255,135],[-370,155],[-455,115],[-475,45],[-435,-15],[-355,-42],[-300,-105],[-350,-180],[-475,-195]]}
  };
  let selected='monaco',track=[],keys={},paused=false,home=true,last=performance.now(),lap=1,lapStart=performance.now(),best=0,previousIndex=0,hasStarted=false,flagTimer=0;
  const car={x:0,y:0,angle:0,vx:0,vy:0,speed:0,steer:0,slip:0};
  const camera={x:0,y:0,angle:0,zoom:.8};
  function catmull(a,b,c,d,t){const t2=t*t,t3=t2*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);}
  function buildTrack(){const points=circuits[selected].points;track=[];for(let i=0;i<SEGMENTS;i++){const u=i/SEGMENTS*points.length,k=Math.floor(u),t=u-k,a=points[(k-1+points.length)%points.length],b=points[k%points.length],c=points[(k+1)%points.length],d=points[(k+2)%points.length];track.push({x:catmull(a[0],b[0],c[0],d[0],t),y:catmull(a[1],b[1],c[1],d[1],t)});}resetCar();draw();}
  function nearest(x,y){let bestD=Infinity,index=0;for(let i=0;i<track.length;i++){const p=track[i],dx=x-p.x,dy=y-p.y,d=dx*dx+dy*dy;if(d<bestD){bestD=d;index=i;}}const p=track[index],q=track[(index+1)%track.length];return{index,distance:Math.sqrt(bestD),tangent:Math.atan2(q.y-p.y,q.x-p.x)};}
  function format(ms){if(!ms||!Number.isFinite(ms))return'--:--.---';return`${String(Math.floor(ms/60000)).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(Math.floor(ms%1000)).padStart(3,'0')}`;}
  function loadTimes(){try{return JSON.parse(localStorage.getItem(STORAGE_PREFIX+selected)||'[]').filter(x=>Number.isFinite(x.time)).sort((a,b)=>a.time-b.time).slice(0,3);}catch{return[];}}
  function saveTime(time){const rows=loadTimes();rows.push({name:'YOU',time});rows.sort((a,b)=>a.time-b.time);try{localStorage.setItem(STORAGE_PREFIX+selected,JSON.stringify(rows.slice(0,3)));}catch{}renderLeaderboard();}
  function renderLeaderboard(){const rows=loadTimes();$('leaderboard-circuit').textContent=circuits[selected].short;$('leaderboard-list').innerHTML='';for(let i=0;i<3;i++){const row=rows[i],li=document.createElement('li');if(!row)li.className='empty';const rank=document.createElement('span');rank.textContent=String(i+1);const name=document.createElement('b');name.textContent=row?row.name:'—';const time=document.createElement('time');time.textContent=row?format(row.time):'--:--.---';li.append(rank,name,time);$('leaderboard-list').append(li);}}
  function setCircuit(id){if(!circuits[id])return;selected=id;document.querySelectorAll('.circuit-card').forEach(el=>el.classList.toggle('selected',el.dataset.circuit===id));$('track-name').textContent=circuits[id].name;$('track-country').textContent=' '+circuits[id].country;best=loadTimes()[0]?.time||0;$('best-time').textContent=format(best);renderLeaderboard();buildTrack();}
  function resetCar(){if(!track.length)return;const p=track[0],q=track[1];car.x=p.x;car.y=p.y;car.angle=Math.atan2(q.y-p.y,q.x-p.x);car.vx=car.vy=car.speed=car.slip=0;camera.x=car.x;camera.y=car.y;camera.angle=car.angle;camera.zoom=.78;lapStart=performance.now();previousIndex=0;hasStarted=false;}
  function setHome(show){home=show;$('home-screen').classList.toggle('hidden',!show);if(show){paused=false;$('paused').classList.add('hidden');resetCar();}}
  document.querySelectorAll('.circuit-card').forEach(el=>el.addEventListener('click',()=>setCircuit(el.dataset.circuit)));
  $('start-button').addEventListener('click',()=>{setHome(false);lap=1;$('lap').textContent='1';lapStart=performance.now();showFlag('GOOD LUCK');});
  $('home-button').addEventListener('click',()=>setHome(true));$('reset').addEventListener('click',resetCar);
  addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))e.preventDefault();keys[key]=true;if(key==='escape'&&!home){paused=!paused;$('paused').classList.toggle('hidden',!paused);last=performance.now();}if(key==='r'&&!home)resetCar();});
  addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  function held(...names){return names.some(n=>keys[n]);}
  function showFlag(text){$('flag-text').textContent=text;$('flag').classList.add('show');flagTimer=2;}
  function update(dt,now){
    const spec=circuits[selected],road=nearest(car.x,car.y),onTrack=road.distance<spec.width*.58;
    const throttle=held('w','arrowup'),braking=held('s','arrowdown'),steer=(held('d','arrowright')?1:0)-(held('a','arrowleft')?1:0);
    const forwardX=Math.cos(car.angle),forwardY=Math.sin(car.angle),current=Math.hypot(car.vx,car.vy),grip=onTrack?1:.27;
    // Strong, explicit brake force; braking cuts speed even if throttle is also held.
    if(braking){const brakeRate=onTrack?9.5:5.5,f=Math.max(0,1-brakeRate*dt);car.vx*=f;car.vy*=f;}
    else if(throttle){const accel=onTrack?390:170;car.vx+=forwardX*accel*dt;car.vy+=forwardY*accel*dt;}
    const forward=car.vx*forwardX+car.vy*forwardY,downforce=Math.min(current*current*.0028,2.4);
    const steerRate=(.55+Math.min(Math.abs(forward)/34,1.9))*(.5+grip*.55+downforce*.25);
    if(Math.abs(forward)>1)car.angle+=steer*steerRate*dt*Math.sign(forward);
    const fx=Math.cos(car.angle),fy=Math.sin(car.angle),rx=-fy,ry=fx;
    let longitudinal=car.vx*fx+car.vy*fy,lateral=car.vx*rx+car.vy*ry;
    // Lateral tyre grip builds with speed/downforce; excessive corner speed produces visible drift.
    const cornering=steer*steerRate*Math.abs(forward),safeSpeed=Math.sqrt((onTrack?760:240)/(Math.abs(cornering)+.45));
    if(Math.abs(forward)>safeSpeed)lateral+=(Math.sign(steer||lateral)*Math.min(95,(Math.abs(forward)-safeSpeed)*.92))*dt;
    lateral*=1-Math.min(1,(2.7+downforce*3.2)*grip*dt);
    if(!throttle&&!braking)longitudinal*=Math.max(0,1-(onTrack?.24:.85)*dt);
    const limit=onTrack?92:27,total=Math.hypot(longitudinal,lateral);if(total>limit){longitudinal*=limit/total;lateral*=limit/total;}
    car.vx=fx*longitudinal+rx*lateral;car.vy=fy*longitudinal+ry*lateral;car.x+=car.vx*dt;car.y+=car.vy*dt;car.speed=Math.hypot(car.vx,car.vy);car.slip=lateral;car.steer=steer;
    const idx=nearest(car.x,car.y).index;if(idx>SEGMENTS*.16)hasStarted=true;
    if(hasStarted&&previousIndex>SEGMENTS*.92&&idx<SEGMENTS*.08){const elapsed=now-lapStart;saveTime(elapsed);best=loadTimes()[0]?.time||elapsed;$('best-time').textContent=format(best);showFlag(elapsed<=best?'LAP COMPLETE — BEST SAVED':'LAP COMPLETE');lap++;$('lap').textContent=String(lap);lapStart=now;hasStarted=false;}
    previousIndex=idx;camera.x+=(car.x-camera.x)*Math.min(1,dt*5.2);camera.y+=(car.y-camera.y)*Math.min(1,dt*5.2);let da=((car.angle-camera.angle+Math.PI*3)%TAU)-Math.PI;camera.angle+=da*Math.min(1,dt*5);
    camera.zoom+=(Math.max(.49,.86-Math.max(0,car.speed-24)*.004)-camera.zoom)*Math.min(1,dt*2.7);
    $('speed').textContent=String(Math.round(car.speed*3.6)).padStart(3,'0');$('speedbar').style.width=`${Math.min(100,car.speed/92*100)}%`;$('lap-time').textContent=format(now-lapStart);$('delta').textContent=best?`${(now-lapStart-best>=0?'+':'-')}${format(Math.abs(now-lapStart-best)).slice(4)}`:'—';if(flagTimer>0&&(flagTimer-=dt)<=0)$('flag').classList.remove('show');
  }
  let grassPattern;
  function makeGrass(){const tile=document.createElement('canvas');tile.width=tile.height=96;const g=tile.getContext('2d');g.fillStyle='#47713a';g.fillRect(0,0,96,96);let seed=71;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);for(let i=0;i<280;i++){g.fillStyle=rand()>.5?'rgba(26,54,30,.24)':'rgba(190,201,105,.13)';g.fillRect(rand()*96,rand()*96,1+rand()*2,1+rand()*4);}return ctx.createPattern(tile,'repeat');}grassPattern=makeGrass();
  function trace(offset=0){ctx.beginPath();for(let i=0;i<=track.length;i++){const p=track[i%track.length],a=track[(i-1+track.length)%track.length],b=track[(i+1)%track.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,x=p.x-dy/len*offset,y=p.y+dx/len*offset;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();}
  function drawKerbs(){const step=5,kerbW=13;for(const side of [-1,1])for(let i=0;i<track.length;i+=step){const p=track[i],a=track[(i-2+SEGMENTS)%SEGMENTS],b=track[(i+2)%SEGMENTS],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*side,ny=dx/len*side;ctx.save();ctx.translate(p.x+nx*(circuits[selected].width/2+kerbW/2),p.y+ny*(circuits[selected].width/2+kerbW/2));ctx.rotate(Math.atan2(dy,dx));ctx.fillStyle=(Math.floor(i/step)%2)?'#f7f3e8':'#d92f38';ctx.fillRect(-6,-kerbW/2,12,kerbW);ctx.fillStyle='rgba(0,0,0,.2)';ctx.fillRect(-6,kerbW/2-2,12,2);ctx.restore();}}
  function drawTrack(){ctx.fillStyle=grassPattern;ctx.fillRect(-1800,-1400,3600,2800);const spec=circuits[selected];trace();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#d3c8ae';ctx.lineWidth=spec.width+36;ctx.stroke();trace();ctx.strokeStyle='#27302f';ctx.lineWidth=spec.width+15;ctx.stroke();trace();ctx.strokeStyle='#363c3d';ctx.lineWidth=spec.width;ctx.stroke();trace();ctx.strokeStyle='rgba(190,196,190,.13)';ctx.lineWidth=spec.width-10;ctx.setLineDash([2,17]);ctx.stroke();ctx.setLineDash([]);trace(-spec.width/2+8);ctx.strokeStyle='rgba(255,255,255,.83)';ctx.lineWidth=2;ctx.stroke();trace(spec.width/2-8);ctx.stroke();drawKerbs();
    // Start/finish checkerboard across the racing surface.
    const p=track[0],q=track[1],ang=Math.atan2(q.y-p.y,q.x-p.x);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang);const cell=8;for(let row=0;row<2;row++)for(let col=-9;col<10;col++){ctx.fillStyle=(row+col+9)%2?'#111':'#f5f4ed';ctx.fillRect(-cell+row*cell,col*cell,cell,cell);}ctx.restore();
    // Small gravel traps placed by selected corners, scaled with circuit.
    const corners=spec.points;for(let i=0;i<corners.length;i+=Math.max(5,Math.floor(corners.length/5))){const c=corners[i],prev=corners[(i-1+corners.length)%corners.length],next=corners[(i+1)%corners.length],a=Math.atan2(next[1]-prev[1],next[0]-prev[0]);ctx.save();ctx.translate(c[0],c[1]);ctx.rotate(a+Math.PI/2);ctx.fillStyle='#a49372';ctx.beginPath();ctx.ellipse(spec.width*.94,0,spec.width*.75,spec.width*.43,0,0,TAU);ctx.fill();ctx.restore();}
  }
  function drawCar(){ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.angle+Math.PI/2);ctx.fillStyle='rgba(0,0,0,.48)';ctx.beginPath();ctx.ellipse(2,5,24,16,0,0,TAU);ctx.fill();
    // Open-wheel proportions, nose points toward the top of the screen.
    for(const x of [-10,10])for(const y of [-12,13]){ctx.save();ctx.translate(x,y);if(y<0)ctx.rotate(car.steer*.25);ctx.fillStyle='#0b0d0c';ctx.beginPath();ctx.roundRect(-4,-7,8,14,2);ctx.fill();ctx.fillStyle='#4b514c';ctx.fillRect(-3,-5,1.5,10);ctx.restore();}
    ctx.fillStyle='#252b28';ctx.fillRect(-14,17,28,4);ctx.fillStyle='#d5ff3f';ctx.beginPath();ctx.moveTo(-5,17);ctx.lineTo(-8,8);ctx.lineTo(-7,-8);ctx.lineTo(-4,-17);ctx.lineTo(0,-23);ctx.lineTo(4,-17);ctx.lineTo(7,-8);ctx.lineTo(8,8);ctx.lineTo(5,17);ctx.closePath();ctx.fill();ctx.fillStyle='#f0f3e8';ctx.beginPath();ctx.moveTo(-5,-11);ctx.lineTo(5,-11);ctx.lineTo(4,1);ctx.lineTo(0,5);ctx.lineTo(-4,1);ctx.closePath();ctx.fill();ctx.fillStyle='#294735';ctx.beginPath();ctx.moveTo(-3,-9);ctx.lineTo(3,-9);ctx.lineTo(2,-2);ctx.lineTo(0,0);ctx.lineTo(-2,-2);ctx.closePath();ctx.fill();ctx.fillStyle='#d5ff3f';ctx.fillRect(-15,19,30,4);ctx.fillStyle='#f33';ctx.fillRect(-3,15,6,2);ctx.fillStyle='#fff';ctx.fillRect(-7,-20,3,2);ctx.fillRect(4,-20,3,2);ctx.restore();}
  function draw(){const d=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.rotate(-camera.angle-Math.PI/2);ctx.scale(camera.zoom,camera.zoom);ctx.translate(-camera.x,-camera.y);drawTrack();drawCar();ctx.restore();}
  function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(innerWidth*d);canvas.height=Math.floor(innerHeight*d);draw();}addEventListener('resize',resize);
  function frame(now){const dt=Math.min((now-last)/1000,.035);last=now;if(!home&&!paused)update(dt,now);draw();requestAnimationFrame(frame);}
  setCircuit('monaco');renderLeaderboard();resize();requestAnimationFrame(frame);
})();
