/* TechTrendi Digital Ghana 07, Switchable V2: the owner's supplied hero.js (31 Dec 2026).
   Changed for ordinary phones, marked "lighter": the same picture is drawn with less work (paths and
   gradients made once), and about 30 times a second, less often on a slow phone, so taps stay quick.
   Marked "fits the screen": on short phones the map rests a little higher.
   Marked "still map" (owner, 31 Dec 2026): opening the phone panel no longer moves the map.
   Marked "change style" (owner, 31 Dec 2026): a small button beside the closing tab asks the page for the next panel;
   the old panel stays until the next one's picture is ready, then fades into it.
   Marked "motion policy" (2 Jan 2027): the site's motion setting (data-motion on <html>) and the page decide when it rests;
   the cars' large picture is fetched after the scene is already on show. */
(()=>{
const ART_ROOT=new URL('assets/',document.currentScript.src)
function createScene(v,m,loaded,fail){
const c=v.getContext('2d',{alpha:m}),{sin,cos,PI,abs}=Math,T=PI*2
let running=false,disposed=false,request=0,gap=32,drawn=0,watch=0
let fleet=new Image(),cars0=0,w,h,bg,land,sat,clip,ready=false,time=0,last=0
function layer(W=w,H=h){let a=document.createElement('canvas');a.width=W;a.height=H;return a}
function path(s){return new Path2D(s)}
function line(x,y,X,Y,col,r=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=r;c.strokeStyle=col;c.stroke()}
function oval(x,y,a,b,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,T);c.fill()}
const lights=new Map()
function glow(x,y,r,col,p=1){if(!lights.has(col)){let g=layer(64,64),q=g.getContext('2d'),f=q.createRadialGradient(32,32,0,32,32,32);f.addColorStop(0,col);f.addColorStop(1,col+'00');q.fillStyle=f;q.fillRect(0,0,64,64);lights.set(col,g)}
 c.globalAlpha=p;c.globalCompositeOperation='lighter';c.drawImage(lights.get(col),x-r,y-r,r*2,r*2);c.globalAlpha=1;c.globalCompositeOperation='source-over'}
function poly(q,color){c.fillStyle=color;c.beginPath();q.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill()}
// lighter: same points along the line, worked out here once instead of asking the browser 80 times a picture
function curve(s){
 let q=[],x=0,y=0
 for(const [,k,v] of s.matchAll(/([MLCQ])([^MLCQ]*)/g)){
  const p=v.match(/-?[\d.]+/g).map(Number),step=k==='C'?6:k==='Q'?4:2
  for(let i=0;i<p.length;i+=step){
   const X=p[i+step-2],Y=p[i+step-1],N=step>2?80:1
   for(let j=1;j<=N;j++){let u=j/N,v=1-u
    q.push(k==='C'?[v*v*v*x+3*v*v*u*p[i]+3*v*u*u*p[i+2]+u*u*u*X,v*v*v*y+3*v*v*u*p[i+1]+3*v*u*u*p[i+3]+u*u*u*Y]:k==='Q'?[v*v*x+2*v*u*p[i]+u*u*X,v*v*y+2*v*u*p[i+1]+u*u*Y]:[X,Y])}
   x=X;y=Y}}
 const at=[0];for(let i=1;i<q.length;i++)at[i]=at[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1])
 return t=>{const d=Math.min(1,Math.max(0,t))*at[at.length-1];let a=1,b=q.length-1
  while(a<b){const m=a+b>>1;if(at[m]<d)a=m+1;else b=m}
  const u=(d-at[a-1])/(at[a]-at[a-1]||1),A=q[a-1],B=q[a];return {x:A[0]+(B[0]-A[0])*u,y:A[1]+(B[1]-A[1])*u}}}
const road=m?'M316 703 C365 731 179 767 238 818 Q277 860 388 885 C480 918 618 882 635 852 L658 829':'M941 393 C1006 421 817 476 889 516 Q939 552 1006 572 C1083 599 1190 567 1207 545 L1234 522'
const route=curve(road)
const outline=m?'M231 652 L243 614 230 586 242 556 231 516 242 493 233 469 243 424 234 396 270 382 438 389 483 380 540 383 593 365 632 370 629 409 673 451 658 512 684 552 674 607 694 640 679 687 706 736 686 783 738 832 774 847 748 899 652 933 592 934 470 965 413 966 341 1014 165 972 165 923 132 835 150 773 220 708 Z':'M870 77 L1100 81 1162 61 1199 72 1189 118 1228 155 1218 218 1245 234 1232 297 1256 329 1241 366 1257 409 1244 471 1283 519 1322 542 1302 588 1248 621 1163 639 1136 635 916 708 805 679 815 631 796 529 827 422 883 345 867 282 875 225 860 149 Z'
const sx=m?729:1460,sy=m?197:116,rx=m?616:1198,ry=m?511:185,tx=m?340:956,ty=m?451:126
let lane=[]
function point(u,rev){
 let key=(u*1200+0.5)|0,idx=key+(rev?1300:0)
 if(lane[idx])return lane[idx]
 let f=key/1200,p=route(f),a=route(Math.max(0,f-.009)),b=route(Math.min(1,f+.009)),h=Math.atan2((b.y-a.y)*2,b.x-a.x)+(rev?PI:0)
 let s=(m?1:.83),r=s*9.55*Math.min(1,.4+f*4,.58+(1-f)*4.2)/Math.hypot(sin(h),.5*cos(h))
 return lane[idx]=[p.x-r*sin(h),p.y+r*.5*cos(h),h]}
function vehicle(u,bus,rev){
 let f=rev?1-u:u,idx0=Math.floor(f*1200),p=point(idx0/1200,rev),q=point(Math.min(1,(idx0+1)/1200),rev),k0=f*1200-idx0,x=p[0]*(1-k0)+q[0]*k0,y=p[1]*(1-k0)+q[1]*k0,h=p[2]+k0*Math.atan2(sin(q[2]-p[2]),cos(q[2]-p[2]))
 let k=(m?1:.83)*(.74+.26*Math.min(1,f*2.15))*Math.min(1,.53+(1-f)*5),scale=k*(bus?11.9:12.36)*(1-.45*abs(sin(h)))
 let ang=(h/T*128+128)%128,ix=Math.round(ang)%128+(bus?128:0)
 return {y,paint(){c.globalAlpha=Math.min(1,u*17,(1-u)*17)*Math.min(1,running?(performance.now()-cars0)/600:1);c.drawImage(fleet,(ix%16)*160,Math.floor(ix/16)*128,160,128,x-4*scale,y-4.45*scale,8*scale,6.4*scale);c.globalAlpha=1}}}
function flag(x,y,W,t){
 let H=W*.64,point=(u,v)=>[x+W*u*(.94+.06*cos(5*u-3*t)),y+v*H+u*(4+3*sin(7*u-4*t))+sin(6*u-3*t)*1.6]
 for(let i=0;i<26;i++)for(let k=0;k<3;k++){let a=i/26,b=(i+1.55)/26,r=k/3,l=(k+1.08)/3,j=.81+.18*sin(7*a-3*t);poly([point(a,r),point(b,r),point(b,l),point(a,l)],'rgb('+[[244,18,25],[255,209,4],[5,130,53]][k].map(v=>v*j).join(',')+')')}
 poly(Array.from({length:10},(_,i)=>{let a=i*PI/5,r=i%2?.078:.18;return point(.51+sin(a)*r*.7,.5-cos(a)*r)}),'#080810')
}
const blade=path('M14 -8 Q52 -55 88 -38 Q99 -22 98 5 Q57 -14 13 12Z')
let metal,hub // lighter: made once, turned with the fan
function fan(x,y,R,t){
 if(!metal){metal=c.createLinearGradient(0,-32,7,24);['#01020b','#252533','#606072','#161627','#04040b'].forEach((col,j)=>metal.addColorStop(j/4,col))
 hub=c.createConicGradient(0,0,0);for(let i=0;i<=12;i++)hub.addColorStop(i/12,i%2?'#fff3a2':'#b75c05')}
 c.save();c.translate(x,y);c.scale(R/100,R/195);oval(0,0,100,100,'#070711');c.clip()
 for(let i=0;i<8;i++){c.save();c.rotate(i*T/8+t*2.75)
 c.fillStyle=metal;c.fill(blade);c.restore()}
 c.rotate(t*1.6);oval(0,0,27,27,hub);c.restore()
}
const tracks=(m?['M0 1025L60 996 122 1016','M0 1060L86 1029 125 1046','M852 1080L775 1059 727 1079','M852 1134L720 1095 653 1115','M313 1238L359 1210 366 1164 393 1143']:['M548 743L636 709 662 689 711 672','M625 784L715 751 743 755 795 733','M1671 816L1558 775 1510 783 1427 754','M1671 676L1579 639 1517 666 1450 641','M1113 863L1171 834 1257 856 1280 843']).map(curve)
let opened=0,moving=0,plate
let rest=0,resting=0 // fits the screen: how far up the map sits (short phones)
const root=v.parentElement.parentElement
function makePlate(){
 // One rigid scene. The sky and the lower traces never scroll independently.
 const a=layer(w,1800),g=a.getContext('2d')
 g.drawImage(bg,0,0,w,1242,0,0,w,1242)
 g.save();g.translate(115,150);g.scale(1,.74)
 const sky=g.createRadialGradient(0,0,0,0,0,505)
 sky.addColorStop(0,'#00091d');sky.addColorStop(.59,'#02122b');sky.addColorStop(.79,'#041632');sky.addColorStop(1,'#04163200')
 g.fillStyle=sky;g.fillRect(-120,-215,650,740);g.restore()
 const base=g.createLinearGradient(0,1150,0,1580)
 base.addColorStop(0,'#061929');base.addColorStop(.7,'#03152c');base.addColorStop(1,'#01091a')
 g.fillStyle=base;g.fillRect(0,1241,w,559)
 // Continue the existing copper and light paths along the plane of the board.
 g.save()
 g.translate(0,1240);g.transform(1,0,-1.34,1,0,0)
 g.drawImage(bg,0,1239,w,1,-1,-1,w+2,300)
 g.restore()
 const fade=g.createLinearGradient(0,1212,0,1380)
 fade.addColorStop(0,'#04152700');fade.addColorStop(.36,'#03152c9a');fade.addColorStop(1,'#010918fb')
 g.fillStyle=fade;g.fillRect(0,1212,w,588)
 function trace(x,y,z,bright){
   g.beginPath();g.moveTo(x,y);g.lineTo(x-z*1.34,y+z);g.lineTo(x-z*1.34,y+z+47)
   g.strokeStyle=bright?'#00ceff':'#587494';g.lineWidth=bright?5:1.6
   g.shadowBlur=bright?13:0;g.shadowColor='#008dff';g.stroke()
   g.beginPath();g.arc(x-z*1.34,y+z+47,bright?4:3,0,T);g.fillStyle=bright?'#50e5ff':'#de9d4b';g.fill()
 }
 for(let i=0;i<32;i++)trace(i*31+50,1249+i%3*9,52+(i*29)%65,i%7===0)
 trace(276,1242,68,true)
 return a
}
function settle(r){rest=r;if(!running){resting=r;if(ready&&!disposed)draw(time)}}
function reveal(open,instant){
 cancelAnimationFrame(moving)
 const from=opened,to=+open,start=performance.now()
 function animate(n){
 const u=instant||from===to?1:Math.min(1,Math.max(0,(n-start)/760))
 opened=from+(to-from)*u*u*u*(10+u*(6*u-15))
 root.style.setProperty('--lift',opened) // still map: only the panel moves
 moving=u<1&&!disposed?requestAnimationFrame(animate):0
 }
 animate(start)
}
function draw(t){
 const progress=resting // still map
 const s=m?1.235-.215*progress:1, mapTop=m?390-progress*153:365
 const liftMobile=(1-Math.exp(-t*2.7))*(8+sin(t*1.5)*3)
 const boardScale=1.083-.063*progress,center=410+16*progress
 const mount=mapTop-s*liftMobile
 c.save()
 if(m){
 if(!plate)plate=makePlate()
 c.translate(center,mount);c.scale(boardScale,s);c.translate(-426,-365)
 c.drawImage(plate,0,0)
 }else
 c.drawImage(bg,0,0)
 for(let j=0;j<120;j+=6){let x=m?712:1440,y=(m?478:333)+j;let dx=sin(t*1.85+j*.64)*2.6;c.drawImage(bg,x,y,w-x,6,x+dx,y,w-x,6)}
 for(let i=0;i<65;i++){
 let X=m?775:1575,Y=m?475:322,y=Y+(i*37%200),x=X+sin(i*72.3)*(.25*(y-Y)+9)+sin(i+t*2)*9
 line(x-9,y,x+10+sin(i+t)*9,y+.65*sin(t+i),'rgba(255,230,138,'+(.24+.23*sin(t*2+i))+')',1.4)}
 for(let r of tracks){let u=(t*.63+tracks.indexOf(r)*.26)%1;for(let i=0;i<13;i++){let p=r(Math.max(0,u-i*.012));glow(p.x,p.y,6,'#00cbff',(13-i)/18)}let p=r(u);glow(p.x,p.y,12,'#33cbff',.75)}
 if(m){
  fan(139,1141,99,t)

 }
 glow(m?463:1107,m?1026:705,68,'#00caff',.4+.36*sin(t*3))
 c.restore()
 let lift=(1-Math.exp(-t*2.7))*(8+sin(t*1.5)*3)
 let X=sx-(m?40:0)+(m?35:58)*sin(t*.46),Y=sy+(m?0:13)+(m?23:12)*cos(t*.46)
 c.save();c.translate(X,Y);c.rotate(.09*sin(t*.98));if(m)c.scale(.91,.91);c.drawImage(sat,sat.X-sx,sat.Y-sy);c.restore()
 for(let i=-2;i<3;i++){let x=X-22,y=Y+16,a=X-(m?164:122)+i*26,b=Y+(m?123:90)+i*14;line(x,y,a,b,'#5beaff88',1.2);let u=(t*.75+.09*i+1)%1;glow(x+(a-x)*u,y+(b-y)*u,5,'#00efff',.68)}
 c.save();if(m){c.translate(center,mapTop);c.scale(s,s);c.translate(-426,-365)}
 c.translate(0,-lift);c.drawImage(land,land.X,land.Y)
 c.save();c.clip(clip)
 for(let [x,y,cols,rows] of (m?[[306,590,5,5],[390,607,7,4],[522,599,4,5],[420,500,3,5],[324,525,3,4]]:[[931,275,5,4],[1001,295,9,4],[1100,281,5,4],[1030,167,3,6],[1141,310,6,3]])){
 for(let i=0;i<cols*rows;i++){let a=sin(i*43+x+t*(.9+i%4*.27));c.fillStyle='rgba(255,201,85,'+(.26+.26*a)+')';c.fillRect(x+i%cols*8,y+Math.floor(i/cols)*10,3,4)}}
 let cars=[]
 if(cars0)for(let i=0;i<3;i++)cars.push(vehicle((t/15+i/3+.48)%1,i===0,false))
 if(cars0)for(let i=0;i<2;i++)cars.push(vehicle((t/15+i/2+.21)%1,i===1,true))
 cars.sort((a,b)=>a.y-b.y).forEach(item=>item.paint())
 if(m){flag(363,736,37,t);flag(589,740,38,t+.6)}else{flag(980,424,30,t);flag(1168,424,31,t+.6)}
 c.restore()
 for(let i=0;i<3;i++){let u=(t*.48+i/3)%1;c.strokeStyle='rgba(69,255,255,'+(1-u)+')';c.lineWidth=2.6;c.beginPath();c.ellipse(tx,ty,10+u*102,5+u*44,0,0,T);c.stroke()}
 glow(tx,ty,20,'#00efff',.6)
 c.save();c.translate(rx,ry);c.scale(1,.75);c.rotate(2.66+.84*sin(t*1.31));let g=c.createLinearGradient(0,0,126,0);g.addColorStop(0,'#ff2121ce');g.addColorStop(1,'#ff111100');c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,125,-.32,.32);c.fill();line(0,0,111,0,'#ff7777aa',2);c.restore()
 glow(rx,ry,24,'#ff2311',.65+.35*sin(t*4))
 glow(m?390:1012,m?547:240,32,'#00bfff',.4+.36*sin(t*3));c.restore()
 if(!m)fan(530,813,114,t)
 }

function fit(){
 if(!ready||disposed)return
 const f=Math.min(m?1.35:1,v.clientWidth*(window.devicePixelRatio||1)/w)
 if(!f)return
 v.width=Math.round(f*w);v.height=Math.round(f*h)
 c.setTransform(v.width/w,0,0,v.height/h,0,0);draw(time)
}
function tick(n){
 if(!running||disposed||!ready)return
 // lighter: about 30 pictures a second; when the phone is struggling, down to 15 so it can keep up
 if(watch){const took=n-watch;watch=0;gap+=((took>40?66:32)-gap)*.1}
 if(n-drawn<gap-6){request=requestAnimationFrame(tick);return}
 if(last)time+=Math.min(.25,(n-last)/1000)
 resting+=(rest-resting)*.12
 last=n;draw(time);drawn=watch=n;request=requestAnimationFrame(tick)
}
function start(on){
 running=on;last=0;watch=0;cancelAnimationFrame(request)
 if(ready&&running&&!disposed)request=requestAnimationFrame(tick)
}
let observer=new ResizeObserver(fit)
observer.observe(v)
bg=new Image();land=new Image();sat=new Image()
const prefix=m?'Mobile-':'Desktop-'
for(let [el,key] of [[bg,prefix+'bg'],[land,prefix+'land'],[sat,prefix+'sat']])el.src=new URL(key+'.webp',ART_ROOT)
Promise.all([bg,land,sat].map(a=>a.decode())).then(()=>{
 if(disposed)return
 w=bg.width;h=bg.height;land.X=m?110:770;land.Y=m?340:40;sat.X=m?610:1370;sat.Y=m?126:65;clip=path(outline)
 ready=true;if(!running)time=3;fit();start(running);loaded()
 const later=window.requestIdleCallback||(f=>setTimeout(f,300)) // motion policy: the cars come last and fade in
 later(()=>{if(disposed||navigator.connection?.saveData)return
 fleet.src=new URL('vehicles.webp',ART_ROOT)
 fleet.decode().then(()=>{if(disposed)return;cars0=performance.now();if(!running)draw(time)}).catch(()=>{})},{timeout:2500})
}).catch(()=>{if(!disposed)fail()})
return {start,reveal,settle,dispose(){cancelAnimationFrame(moving);disposed=true;start(false);observer.disconnect()}}
}
const names={cockpit:'Cockpit',cassette:'Cassette deck',camera:'Camera controls',leather:'Leather folio'}
const items=[['data','Data prices','#ffba00','<path d="M4 21v-3m5 3v-8m5 8V8m5 13V3" stroke-width="3.2"/>'],['scam','Is it a scam?','#44ed2d','<path d="M12 2Q16 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q8 5 12 2Z"/>'],['tax','Tax calculator','#cb6bff','<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M4 8H20M8 12h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1m4 0h.1"/>'],['ecg','ECG estimator','#12defa','<path d="M14 1L3 14h8l-2 9 12-14h-9z"/>']]
function icon(path){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>'}
// change style: each panel is one picture; load it before it is needed (kept here so it stays ready)
const photos={},photoUrl=mode=>new URL('../references/'+mode+'.webp',ART_ROOT).href
function photo(mode){
 if(!photos[mode]){const img=new Image();img.src=photoUrl(mode)
 photos[mode]={img,ready:img.decode().catch(()=>{delete photos[mode]})}}
 return photos[mode].ready
}
const nextOf=mode=>{const all=Object.keys(names);return all[(all.indexOf(mode)+1)%all.length]}
class GhanaHero extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this.mode='camera';this.visible=true;this.paused=false}
 get calm(){return document.documentElement.dataset.motion!=='full'} // motion policy
 connectedCallback(){
 const root=this.shadowRoot
 this.mode=Object.hasOwn(names,this.getAttribute('panel'))?this.getAttribute('panel'):'camera'
 const css=new URL('../hero.css?v=6',ART_ROOT)
 root.innerHTML=`<link rel="stylesheet" href="${css.href}">
 <section aria-label="TechTrendi tools" class="hero">
 <div class="art"><canvas aria-hidden="true"></canvas></div>
 <div class="veil"></div>
 <div class="copy"><h1>What's <span>trending</span> <em>in tech.</em></h1>
 <p>Ghana’s data deals, scam checks, free tools and tech guides.</p></div>
 
 <div class="base" aria-hidden="true"><div class="rods"></div><div class="foot"></div></div>
 <div class="carriage">
 <button class="handle" aria-expanded="false" aria-controls="tools" ><b></b><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round"><circle cx="10" cy="10" r="7.5"/><path d="M15.5 15.5L22 22"/></svg><span>Search &amp; tools</span><i></i></button>
 <button type="button" class="restyle" inert>${icon('<path d="M20 11A8 8 0 0 0 6 6L3 9M3 4v5h5M4 13a8 8 0 0 0 14 5l3-3M21 20v-5h-5"/>')}Change style</button>
 <div id="tools" class="panel">
 <form role="search">${icon('<circle cx="10" cy="10" r="7.6"/><path d="m16 16 6 6"/>')}<input type="search" aria-label="Search tools and guides" autocomplete="off" placeholder="Search tools and guides…"></form>
 <div class="keys">${items.map(([id,title,col,glyph])=>`<button type="button" aria-label="${title}" data-action="${id}" style="--color:${col}"><i class="hardware"><i class="led"></i><i class="lever"></i><i class="knob"></i>${icon(glyph)}</i><span>${title}</span></button>`).join('')}</div>
 <button type="button" aria-label="Latest scam alerts" data-action="alerts" class="alert">${icon('<path d="M12 2Q16 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q8 5 12 2Z"/><path d="M12 8v4m0 4h.1"/>')}<span>Latest scam alerts</span> →</button>
 </div>
 </div><button type="button" class="motion"></button>
 </section>`
 const $=s=>root.querySelector(s),wrap=$('section'),input=$('input')
 this.wrap=wrap;this.input=input;this.setPanel(this.mode)
 this.events=new AbortController();let options={signal:this.events.signal}
 const emit=(type,detail)=>this.dispatchEvent(new CustomEvent(type,{detail,bubbles:true,composed:true}))
 $('form').onsubmit=e=>{e.preventDefault();if(input.value.trim())emit('tt-action',{action:'search',query:input.value.trim()});else input.focus()}
 $('form').onclick=()=>input.focus();input.oninput=()=>emit('tt-input',{query:input.value})
 for(let b of root.querySelectorAll('[data-action]'))b.onclick=()=>{
 b.classList.remove('fired');void b.offsetWidth;b.classList.add('fired')
 clearTimeout(b.timer);b.timer=setTimeout(()=>b.classList.remove('fired'),520)
 emit('tt-action',{action:b.dataset.action})}
 $('.restyle').onclick=()=>emit('tt-action',{action:'style'}) // change style
 $('.motion').onclick=()=>{if(this.calm)emit('tt-action',{action:'motion'});else this.setPaused(!this.paused)}
 this.sync=()=>{const active=!this.paused&&!this.calm&&this.visible;this.scene?.start(active)
 wrap.classList.toggle('still',!active)
 wrap.classList.toggle('calm',this.calm)
 const off=this.paused||this.calm
 let b=$('.motion');b.textContent=off?'▶':'Ⅱ';b.setAttribute('aria-label',this.calm?'Play animation: opens motion preferences':off?'Play animation':'Pause animation')}
 this.observer=new MutationObserver(this.sync);this.observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']})
 let old,expanded=false
 const handle=$('.handle'),panel=$('.panel')
 this.showTools=(on,instant=false)=>{
 expanded=!!on
 wrap.classList.toggle('expanded',expanded)
 handle.setAttribute('aria-expanded',String(expanded))
 if(expanded)handle.setAttribute('aria-label','Close tools');else handle.removeAttribute('aria-label')
 if(!expanded&&(panel.contains(root.activeElement)||$('.restyle')===root.activeElement))handle.focus({preventScroll:true})
 panel.inert=old&&!expanded
 if(old&&expanded)this.readyNext()
 $('.restyle').inert=!expanded
 if(old)this.scene?.reveal(expanded,instant||this.paused||this.calm)
 }
 let touch,ignore=0
 handle.onclick=e=>{if(!e.detail||performance.now()>ignore)this.showTools(!expanded)}
 handle.onpointerdown=e=>{touch=e.clientY;handle.setPointerCapture(e.pointerId)}
 handle.onpointerup=e=>{if(touch!=null&&Math.abs(e.clientY-touch)>16){ignore=performance.now()+400;this.showTools(touch>e.clientY)}touch=null}
 handle.onpointercancel=()=>touch=null
 wrap.onkeydown=e=>{if(e.key==='Escape'&&expanded)this.showTools(false)}
 this.layout=new ResizeObserver(()=>{let mobile=this.clientWidth<900
 // fits the screen: the more of the empty board is tucked away, the higher the map sits (0 to 1)
 const settle=()=>{if(mobile){const cut=198-100*wrap.clientHeight/this.clientWidth;this.scene?.settle(Math.min(1,Math.max(0,(cut-41)/40)))}}
 if(this.clientWidth===0||mobile===old)return settle()
 old=mobile;wrap.classList.toggle('mobile',mobile);wrap.classList.remove('loaded');this.scene?.dispose()
 this.scene=createScene($('canvas'),mobile,()=>wrap.classList.add('loaded'),()=>wrap.classList.add('fallback'))
 this.showTools(false,true);this.sync();settle()})
 this.layout.observe(this);this.layout.observe(wrap)
 this.sync()
 }
 setPanel(mode){if(!Object.hasOwn(names,mode))return;this.mode=mode;if(!this.wrap)return
 const wrap=this.wrap,button=wrap.querySelector('.restyle'),before=wrap.dataset.mode
 button.setAttribute('aria-label','Change style, now '+names[mode])
 if(!this.scene||!wrap.classList.contains('mobile')||before===mode){wrap.dataset.mode=mode;button.classList.remove('busy');return}
 button.classList.add('busy')
 photo(mode).then(()=>{
 if(this.mode!==mode||!this.isConnected)return // another one was picked meanwhile
 button.classList.remove('busy')
 const panel=wrap.querySelector('.panel'),was=document.createElement('div')
 panel.querySelectorAll('.was').forEach(x=>x.remove())
 was.className='was';was.style.setProperty('--was','url("'+photoUrl(before)+'")');panel.append(was)
 wrap.dataset.mode=mode
 was.animate([{opacity:1},{opacity:0}],{delay:50,duration:this.paused||this.calm?1:280,easing:'ease-in-out',fill:'both'}).onfinish=()=>was.remove()
 if(wrap.classList.contains('expanded'))this.readyNext()
 })}
 readyNext(){if(!navigator.connection?.saveData)photo(nextOf(this.mode))}
 setPaused(paused){this.paused=paused;this.sync?.()}
 rest(on){this.visible=!on;this.sync?.()} // motion policy: off the screen, hidden tab or behind a pop-up
 disconnectedCallback(){this.scene?.dispose();this.observer?.disconnect();this.layout?.disconnect();this.events?.abort()}
}
if(!customElements.get('tt-ghana-hero'))customElements.define('tt-ghana-hero',GhanaHero)

})()