(() => {
'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const $=id=>document.getElementById(id);
const TAU=Math.PI*2,ROAD=108,CAR=14;
const circuits={
 monaco:[[-430,-220],[-240,-250],[-70,-250],[120,-245],[280,-210],[390,-130],[400,-35],[330,35],[210,20],[120,-25],[35,-15],[10,60],[60,145],[180,185],[250,260],[220,320],[100,330],[5,290],[-70,220],[-150,155],[-235,190],[-315,150],[-365,60],[-340,-50],[-305,-145],[-375,-170]],
 spa:[[-620,-210],[-470,-290],[-300,-290],[-150,-220],[-70,-120],[-20,-20],[100,35],[230,55],[390,20],[560,-20],[650,80],[610,220],[500,300],[340,330],[180,280],[50,250],[-80,300],[-210,370],[-360,360],[-500,290],[-580,170],[-550,40],[-500,-70],[-520,-150]],
 nurburgring:[[-500,-260],[-310,-280],[-120,-260],[50,-220],[220,-250],[390,-180],[470,-80],[450,40],[350,110],[220,60],[120,80],[100,180],[220,250],[330,300],[300,390],[180,420],[40,350],[-90,300],[-220,350],[-380,330],[-450,210],[-400,80],[-300,20],[-230,-80],[-300,-170],[-420,-190]],
 barcelona:[[-540,-260],[-350,-290],[-150,-280],[40,-270],[230,-250],[390,-170],[470,-70],[500,40],[430,140],[320,160],[250,90],[280,20],[370,-30],[430,40],[390,130],[300,220],[150,250],[10,220],[-130,150],[-260,140],[-400,160],[-470,90],[-460,-10],[-380,-70],[-300,-150],[-380,-210],[-480,-210]]
};
let selected='monaco',pts=trackPoints(circuits.monaco),car={x:pts[0].x,y:pts[0].y,a:0,v:0},keys={},running=false,last=performance.now(),lapStart=0,bestLap=0;
function cat(a,b,c,d,t){const t2=t*t,t3=t2*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)}
function trackPoints(arr){const out=[],count=1400;for(let i=0;i<count;i++){const u=i/count*arr.length,k=Math.floor(u),t=u-k,a=arr[(k-1+arr.length)%arr.length],b=arr[k%arr.length],c=arr[(k+1)%arr.length],d=arr[(k+2)%arr.length];out.push({x:cat(a[0],b[0],c[0],d[0],t),y:cat(a[1],b[1],c[1],d[1],t)});}return out}
function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=innerWidth*d;canvas.height=innerHeight*d;draw()}addEventListener('resize',resize);
function format(ms){if(!ms)return'--:--.---';const m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,n=Math.floor(ms%1000);return`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(n).padStart(3,'0')}`}
function choose(){selected=$('circuit').value;pts=trackPoints(circuits[selected]);reset();bestLap=Number(localStorage.getItem('apex-'+selected)||0);$('best').textContent=format(bestLap);draw()}
function reset(){const p=pts[0],q=pts[1];car.x=p.x;car.y=p.y;car.a=Math.atan2(q.y-p.y,q.x-p.x);car.v=0;lapStart=performance.now();$('timer').textContent='00:00.000'}
function nearest(x,y){let best={d:Infinity,i:0,x:pts[0].x,y:pts[0].y,tx:1,ty:0};for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length],dx=q.x-p.x,dy=q.y-p.y,ln=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-p.x)*dx+(y-p.y)*dy)/ln)),xx=p.x+t*dx,yy=p.y+t*dy,d=Math.hypot(x-xx,y-yy);if(d<best.d)best={d,i,x:xx,y:yy,tx:dx,ty:dy};}return best}
function trace(offset=0){ctx.beginPath();for(let i=0;i<=pts.length;i++){const p=pts[i%pts.length],a=pts[(i-1+pts.length)%pts.length],b=pts[(i+1)%pts.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,x=p.x-dy/len*offset,y=p.y+dx/len*offset;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath()}
function grass(c){const tile=document.createElement('canvas');tile.width=tile.height=96;const g=tile.getContext('2d');g.fillStyle='#47713a';g.fillRect(0,0,96,96);for(let i=0;i<240;i++){g.fillStyle=i%2?'rgba(30,70,35,.28)':'rgba(190,205,105,.12)';g.fillRect((i*47)%96,(i*71)%96,1+(i%3),1+(i%5));}return c.createPattern(tile,'repeat')}
let grassPattern;
function draw(){if(!ctx)return;const d=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 ctx.save();ctx.translate(w/2,h/2);ctx.scale(.72,.72);ctx.translate(-car.x,-car.y);if(!grassPattern)grassPattern=grass(ctx);ctx.fillStyle=grassPattern;ctx.fillRect(-1500,-1200,3000,2400);
 // Road shoulder and red-white textured curbs.
 trace();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#d2c8ad';ctx.lineWidth=ROAD+34;ctx.stroke();trace();ctx.strokeStyle='#343a3b';ctx.lineWidth=ROAD;ctx.stroke();for(const side of [-1,1])for(let i=0;i<pts.length;i+=8){const p=pts[i],a=pts[(i-3+pts.length)%pts.length],b=pts[(i+3)%pts.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,ang=Math.atan2(dy,dx);ctx.save();ctx.translate(p.x-dy/len*side*(ROAD/2+10),p.y+dx/len*side*(ROAD/2+10));ctx.rotate(ang);ctx.fillStyle=(Math.floor(i/8)%2)?'#f4efe1':'#d82f38';ctx.fillRect(-6,-7,12,14);ctx.restore();}trace();ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=2;ctx.stroke();
 // Gravel traps outside select corners.
 for(let i=120;i<pts.length;i+=pts.length/5|0){const p=pts[i],a=pts[(i-4+pts.length)%pts.length],b=pts[(i+4)%pts.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;ctx.save();ctx.translate(p.x+nx*(ROAD/2+48),p.y+ny*(ROAD/2+48));ctx.rotate(Math.atan2(dy,dx));ctx.fillStyle='#9e8d69';ctx.beginPath();ctx.ellipse(0,0,65,30,0,0,TAU);ctx.fill();ctx.fillStyle='rgba(58,48,35,.35)';for(let j=0;j<35;j++)ctx.fillRect(((j*29)%120)-60,((j*17)%55)-27,2,2);ctx.restore();}
 // Start/finish.
 const p=pts[0],q=pts[1],ang=Math.atan2(q.y-p.y,q.x-p.x);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang);for(let r=0;r<2;r++)for(let c=-8;c<9;c++){ctx.fillStyle=(r+c)%2?'#111':'#fff';ctx.fillRect(r*8,c*8,8,8)}ctx.restore();
 // Solid tyre barrier segments around outside of every 18th point.
 for(let i=0;i<pts.length;i+=180){const p=pts[i],n=nearest(p.x,p.y);const len=Math.hypot(n.tx,n.ty)||1,nx=-n.ty/len,ny=n.tx/len;ctx.save();ctx.translate(p.x+nx*(ROAD/2+42),p.y+ny*(ROAD/2+42));ctx.rotate(Math.atan2(n.ty,n.tx));for(let x=-42;x<=42;x+=10){ctx.fillStyle=(x/10&1)?'#d82f38':'#eeeae0';ctx.beginPath();ctx.arc(x,0,7,0,TAU);ctx.fill();ctx.strokeStyle='#262c28';ctx.stroke()}ctx.restore();}
 // F1-style car facing along its own heading.
 ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.a);ctx.fillStyle='rgba(0,0,0,.42)';ctx.beginPath();ctx.ellipse(2,3,16,23,0,0,TAU);ctx.fill();ctx.fillStyle='#111';ctx.fillRect(-14,-11,6,10);ctx.fillRect(8,-11,6,10);ctx.fillRect(-14,7,6,10);ctx.fillRect(8,7,6,10);ctx.fillStyle='#d5ff3f';ctx.beginPath();ctx.moveTo(-6,18);ctx.lineTo(-9,7);ctx.lineTo(-7,-11);ctx.lineTo(0,-24);ctx.lineTo(7,-11);ctx.lineTo(9,7);ctx.lineTo(6,18);ctx.closePath();ctx.fill();ctx.fillStyle='#edf1e8';ctx.fillRect(-5,-9,10,8);ctx.fillStyle='#263d31';ctx.fillRect(-3,-7,6,5);ctx.fillStyle='#d5ff3f';ctx.fillRect(-15,16,30,4);ctx.restore();ctx.restore();}
function frame(now){const dt=Math.min((now-last)/1000,.033);last=now;if(running){const gas=keys.w||keys.arrowup,brake=keys.s||keys.arrowdown,steer=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);if(gas)car.v=Math.min(72,car.v+36*dt);if(brake)car.v=Math.max(0,car.v-95*dt);if(!gas&&!brake)car.v=Math.max(0,car.v-10*dt);if(car.v>1)car.a+=steer*(.38+car.v/240)*dt;car.x+=Math.cos(car.a)*car.v*dt;car.y+=Math.sin(car.a)*car.v*dt;
 // Stay inside road and repel from tyre barriers.
 const r=nearest(car.x,car.y),limit=ROAD/2-12;if(r.d>limit){const nx=(car.x-r.x)/(r.d||1),ny=(car.y-r.y)/(r.d||1);car.x=r.x+nx*limit;car.y=r.y+ny*limit;car.v=Math.max(0,car.v*.45)}for(let i=0;i<pts.length;i+=180){const p=pts[i],n=nearest(p.x,p.y),len=Math.hypot(n.tx,n.ty)||1,nx=-n.ty/len,ny=n.tx/len,x=p.x+nx*(ROAD/2+42),y=p.y+ny*(ROAD/2+42),dx=car.x-x,dy=car.y-y,d=Math.hypot(dx,dy);if(d<18){car.x=x+(dx/(d||1))*18;car.y=y+(dy/(d||1))*18;car.v*=.35}}
 $('speed').textContent=String(Math.round(car.v*1.4)).padStart(3,'0')+' KM/H';$('timer').textContent=format(now-lapStart)}draw();requestAnimationFrame(frame)}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(k.startsWith('arrow'))e.preventDefault();if(k==='r')reset();if(k==='escape'){$('menu').classList.remove('off');running=false}});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
$('circuit').addEventListener('change',choose);$('start').addEventListener('click',()=>{$('menu').classList.add('off');choose();running=true;lapStart=performance.now();last=lapStart});
choose();resize();requestAnimationFrame(frame);
})();
