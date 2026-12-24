import * as THREE from 'three';
import { createRenderer, createPostFX, applyQuality, renderFrame, isMobile } from './engine.js';
import { loadPBRSet, loadHDR } from './assets.js';
/* Canvas textures are authored in sRGB and must be tagged so the renderer decodes them correctly. */
const CT=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
const P=1,B=248,$=id=>document.getElementById(id),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const PL=[['Vidhana Soudha',-690,-343],['Cubbon Park Gate',-478,-230],['MG Road Metro',-330,-32],['Brigade Road Shops',-20,110],['UB City',-390,140],['Commercial Street',10,-350],['Shivajinagar Bus Stand',-10,-440],['Ulsoor Lake',600,-190],['Trinity Metro',570,95],['Richmond Circle',-300,560],['Church Street',100,-130],['Hosur Road',560,565],['Majestic Bus Stand',-1900,-95],['KR Market',-1620,560],['Indiranagar 100 Ft Rd',1790,188],['Koramangala',1010,2224],['Silk Board',900,3050],['Kempegowda Airport',1120,-3480],['Anand Rao Circle',-1180,-295],['Baiyappanahalli',2030,172],['Hebbal Flyover',140,-1400],['Yelahanka',520,-2600]];
const FU=[[-210,200],[300,700],[1600,195],[900,1700],[950,2218],[-1937,-77],[1120,-3340]];
/* ---------- audio ---------- */
const pref=(k,d)=>{try{const v=parseInt(localStorage.getItem(k));return isNaN(v)?d:v}catch(e){return d}};
let AC,MASTER=null,NB=null,SCR=null,VOL=Math.max(0,Math.min(100,pref('bts_vol',80))),MUTE=pref('bts_mute',0)?1:0;
function au(){if(!AC)try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}
 if(AC&&!MASTER)try{MASTER=AC.createGain();MASTER.gain.value=MUTE?0:VOL/100;MASTER.connect(AC.destination)}catch(e){}
 if(AC&&AC.state==='suspended'&&!MUTE)AC.resume()}
const AOUT=()=>MASTER||AC.destination;
function noiseBuf(){if(!NB){NB=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}return NB}
function tone(f,d,ty,v,f2){if(!AC)return;try{const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.type=ty;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.linearRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(AOUT());o.start();o.stop(t+d)}catch(e){}}
function setVol(v){VOL=Math.max(0,Math.min(100,Math.round(+v||0)));try{localStorage.setItem('bts_vol',VOL)}catch(e){}if(AC&&MASTER)MASTER.gain.setTargetAtTime(MUTE?0:VOL/100,AC.currentTime,.05);const e=$('volVal');if(e)e.textContent=VOL;const r=$('vol');if(r&&+r.value!==VOL)r.value=VOL}
/* tyre screech while sliding: filtered noise, gain follows the slip amount */
function screech(lvl){if(!AC||!MASTER)return;try{if(!SCR){const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noiseBuf();s.loop=true;f.type='bandpass';f.frequency.value=2100;f.Q.value=3.2;g.gain.value=0;s.connect(f);f.connect(g);g.connect(AOUT());s.start();SCR={g}}SCR.g.gain.setTargetAtTime(Math.min(.05,lvl),AC.currentTime,.06)}catch(e){}}
function updateProfileUI(){const u=curUser||'Guest';$('pname').textContent=u;$('rat2').textContent=tN?(tSum/tN).toFixed(1):'–';$('trn2').textContent=tN;$('wal2').textContent=Math.round(wallet);const a=tN?tSum/tN:0;const ti=tN>=15&&a>=4.7?3:tN>=8&&a>=4.5?2:tN>=3&&a>=4.2?1:0;$('ptier').textContent=['Rookie driver','Trusted driver','Pro driver','Elite driver'][ti];const av=['👤',' ',' ',' '];$('avatar').textContent=av[ti]||' '}
addEventListener('pagehide',save);

/* ---------- scene ---------- */
const R=createRenderer($('v'));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.15;
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(62,1,.1,2500);
const hemi=new THREE.HemisphereLight(0xffffff,0x666677,.95),sun=new THREE.DirectionalLight(0xfff2d0,.8);sun.position.set(80,75,40);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const SC=sun.shadow.camera;SC.left=SC.bottom=-95;SC.right=SC.top=95;SC.near=10;SC.far=420;sun.shadow.bias=-.0004;sun.shadow.normalBias=.4;sc.add(hemi,sun,sun.target);
function size(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}addEventListener('resize',size);size();
const M=c=>new THREE.MeshLambertMaterial({color:c}),Bm=c=>new THREE.MeshBasicMaterial({color:c});
const bx=(w,h,l,m,x,y,z,par)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;(par||sc).add(o);return o};
/* ---------- sky dome and environment reflections ---------- */
const SKY={top:{value:new THREE.Color('#2f6dc9')},hor:{value:new THREE.Color('#a9cde9')},sunD:{value:new THREE.Vector3(80,75,40).normalize()},night:{value:0},cloud:{value:0}};
const skyMat=new THREE.ShaderMaterial({uniforms:SKY,side:THREE.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 top,hor,sunD;uniform float night,cloud;varying vec3 vP;void main(){vec3 d=normalize(vP);float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(d,sunD),0.);c+=vec3(1.,.85,.6)*(pow(s,600.)*2.+pow(s,12.)*.25)*(1.-night)*(1.-cloud);float h=fract(sin(dot(floor(d*220.),vec3(12.9898,78.233,37.719)))*43758.5453);c+=vec3(step(.9985,h))*night*(1.-cloud)*smoothstep(.05,.4,d.y);gl_FragColor=vec4(c,1.);}'});
const sky=new THREE.Mesh(new THREE.SphereGeometry(1500,24,16),skyMat);sky.renderOrder=-1;sky.frustumCulled=false;sc.add(sky);
const pmrem=new THREE.PMREMGenerator(R),envS=new THREE.Scene();envS.add(new THREE.Mesh(new THREE.SphereGeometry(50,16,12),skyMat));let envRT=null;
let HDRI_ENV=null;/* set once the HDR environment finishes loading */
function envUpd(){if(HDRI_ENV){sc.environment=HDRI_ENV;return}const rt=pmrem.fromScene(envS,0,.1,200);if(envRT)envRT.dispose();envRT=rt;sc.environment=rt.texture}
/* ---------- road network: stylised central Bengaluru (half scale, x east, z south, origin = MG Road / Brigade Road) ---------- */
let clk=0;const SM=[],roofM=M('#7d7f85');
const J={AK:[-435,-45],LAV:[-205,-14],SMG:[-100,-6],BRG:[0,0],CH:[120,12],HAL:[420,60],TRI:[720,127],QN:[-520,-320],Q2:[-220,-330],Q3:[-100,-300],CANT:[40,-270],KS:[-470,150],RK:[-330,405],R0:[-430,470],RM:[-115,350],RESB:[-65,330],RE:[200,340],ASH:[520,450],H3:[600,680],LV1:[-215,110],LV3:[-170,370],ULS:[700,-200],SHV:[-10,-440],VS:[-760,-340],MAJ:[-1937,-77],KRM:[-1600,570],ANR:[-1250,-300],IND:[1855,188],KOR:[950,2218],SILK:[880,3185],AIR:[1150,-3500],BAI:[2100,170],BEL:[-30,-560],HEB:[140,-1400],YEL:[520,-2600]};
const RD=[
['MG Road',16,['AK',[-330,-32],'LAV','SMG','BRG',[60,8],'CH',[260,28],'HAL',[570,95],'TRI']],
['Old Madras Road',16,['TRI',[900,165],[1100,195],[1350,205],[1600,195],'IND','BAI']],
['Kasturba Road',11,['QN',[-478,-230],[-450,-135],'AK',[-455,55],'KS',[-440,270],'RK']],
['Queens Road',12,['QN',[-380,-345],'Q2','Q3','CANT']],
['Ambedkar Veedhi',12,['QN',[-620,-345],'VS']],
['Cubbon Road',10,['LAV',[-195,-110],[-195,-220],'Q2']],
['St Marks Road',10,['Q3',[-88,-200],[-78,-110],'SMG',[-85,115],[-82,225],'RM']],
['Brigade Road',12,['BRG',[-20,110],[-40,230],'RESB']],
['Church Street',9,['CANT',[75,-225],[100,-130],'CH',[135,115],[150,235],[172,300],'RE']],
['Residency Road',14,['R0','RK','LV3','RM','RESB',[60,320],'RE',[330,390],'ASH']],
['Lavelle Road',10,['LAV',[-212,50],'LV1',[-210,200],[-190,290],'LV3']],
['Vittal Mallya Road',9,['KS',[-390,140],[-300,125],'LV1']],
['Richmond Road',12,['R0',[-300,560],[-150,640],[50,680],[300,700],'H3']],
['Hosur Road',16,['ASH',[560,565],'H3',[660,800],[700,850],[760,1100],[840,1400],[900,1700],[940,2000],'KOR',[925,2600],'SILK'],.8],
['Infantry Road',11,['CANT',[10,-350],'SHV','BEL']],
['Halasuru Road',10,['HAL',[440,-60],[500,-150],[600,-190],'ULS']],
['Trinity Road',10,['TRI',[705,20],[690,-90],'ULS',[700,-380]]],
['Kempegowda Road',14,['VS',[-1000,-335],'ANR',[-1600,-210],'MAJ'],.9],
['Avenue Road',12,['MAJ',[-1930,50],[-1860,300],'KRM']],
['JC Road',12,['KRM',[-1300,560],[-900,545],[-650,510],'R0']],
['100 Feet Road',12,[[1832,-160],[1842,0],'IND',[1862,330],[1872,520]]],
['80 Feet Road',12,[[620,2170],[780,2195],'KOR',[1130,2230],[1300,2255]]],
['Bellary Road',16,['BEL',[40,-900],'HEB',[300,-2000],'YEL',[800,-3100],'AIR'],.85],
['Bellary Road South',14,['MAJ',[-1560,-380],[-1120,-720],[-640,-1050],[-200,-1280],'HEB'],.8],
['Outer Ring Road',16,['HEB',[420,-1350],[780,-1230],[1160,-1070],[1500,-850],[1760,-560],[1940,-200],'BAI'],.9]];
const NODES={},EDG=[],SG={},CS=60;
const GN=p=>{const k=p[0]+','+p[1];return NODES[k]||(NODES[k]={x:p[0],z:p[1],eds:[],R:0})};
const nrm=d=>{const m=Math.hypot(d[0],d[1])||1;return[d[0]/m,d[1]/m]};
function crs(p0,p1,p2,p3,n){const o=[];for(let i=0;i<n;i++){const t=i/n,t2=t*t,t3=t2*t;o.push([0,1].map(k=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t3)))}return o}
RD.forEach(r=>{const Q=r[2].map(p=>typeof p==='string'?J[p]:p);
 for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1],pts=crs(Q[Math.max(i-1,0)],a,b,Q[Math.min(i+2,Q.length-1)],Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/10)));pts.push(b);
  const cl=[0];let L=0;for(let k=1;k<pts.length;k++){L+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);cl.push(L)}
  const e={name:r[0],w:r[1],dens:r[3]===undefined?1:r[3],pts,cl,len:L,na:GN(a),nb:GN(b)},n=pts.length;EDG.push(e);
  e.na.eds.push({e,dir:1,out:nrm([pts[1][0]-a[0],pts[1][1]-a[1]]),w:e.w});e.nb.eds.push({e,dir:-1,out:nrm([pts[n-2][0]-b[0],pts[n-2][1]-b[1]]),w:e.w})}});
/* spatial index + helpers */
EDG.forEach(e=>{for(let i=0;i<e.pts.length-1;i++){const a=e.pts[i],b=e.pts[i+1],s=[a[0],a[1],b[0],b[1],e.w/2,e];
 for(let cx=Math.floor((Math.min(a[0],b[0])-26)/CS);cx<=Math.floor((Math.max(a[0],b[0])+26)/CS);cx++)for(let cz=Math.floor((Math.min(a[1],b[1])-26)/CS);cz<=Math.floor((Math.max(a[1],b[1])+26)/CS);cz++)(SG[cx+','+cz]=SG[cx+','+cz]||[]).push(s)}});
function near(x,z){const c=SG[Math.floor(x/CS)+','+Math.floor(z/CS)];let best=1e9,bs=null;if(c)for(const s of c){const dx=s[2]-s[0],dz=s[3]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*dx+(z-s[1])*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(x-s[0]-dx*t,z-s[1]-dz*t)-s[4];if(d<best){best=d;bs=s}}return[best,bs]}
function at(e,s){const c=e.cl,p=e.pts,n=c.length-1;let i=0;s=Math.max(0,Math.min(e.len,s));while(i<n-1&&c[i+1]<s)i++;const l=(c[i+1]-c[i])||1,t=(s-c[i])/l,a=p[i],b=p[i+1];return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(b[0]-a[0])/l,(b[1]-a[1])/l]}
/* signals */
const SIGS=[],CYC=30;
Object.values(NODES).forEach(nd=>{nd.R=Math.max(...nd.eds.map(o=>o.w))/2+(nd.eds.length>=3?8:3.5);if(nd.eds.length>=3){const d0=nd.eds[0].out;nd.eds.forEach(o=>o.ph=Math.abs(o.out[0]*d0[0]+o.out[1]*d0[1])>.6?0:1);nd.off=rnd(0,CYC);SIGS.push(nd)}});
const sg=(nd,ph)=>{const t=(clk+nd.off)%CYC;if(ph===0)return t<11?'g':t<13?'y':'r';return t<15?'r':t<26?'g':t<28?'y':'r'};
const redLeft=(nd,ph)=>{const t=(clk+nd.off)%CYC;if(sg(nd,ph)!=='r')return 0;return ph===0?CYC-t:(t<15?15-t:CYC-t+15)};
/* ground, park, lake */
bx(16000,.1,16000,M('#5d6b4a'),0,-.2,0);bx(4400,.1,7600,M('#77746a'),100,-.1,-150);
{const f=(r,x,z,c)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(r,40),M(c));m.rotation.x=-Math.PI/2;m.position.set(x,.05,z);sc.add(m)};f(200,-720,-120,'#4f8a3f');f(150,800,-300,'#3a6ea5');f(70,330,-1470,'#3a6ea5');f(72,700,-2720,'#3a6ea5')}
/* road surfaces */
const ROADM=[],NMAT=[],NMX=(c,k)=>{const m=M(c);m.userData.k=k;NMAT.push(m);return m};
function ctex(draw,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=CT(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
const asTex=ctex((g,w,h)=>{g.fillStyle='#3a3c41';g.fillRect(0,0,w,h);for(let i=0;i<2800;i++){const v=38+Math.random()*36|0;g.fillStyle='rgba('+v+','+v+','+(v+4)+',.55)';g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}
 g.fillStyle='rgba(20,20,22,.18)';g.fillRect(w*.3,0,w*.1,h);g.fillRect(w*.6,0,w*.1,h);
 g.fillStyle='rgba(16,16,18,.4)';g.fillRect(0,h*.63,w,2);g.fillRect(w*.52,0,2,h)},128,256);
const swTex=ctex((g,w,h)=>{g.fillStyle='#a9a59a';g.fillRect(0,0,w,h);g.strokeStyle='#8f8b80';g.lineWidth=2;for(let y=0;y<h;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}for(let i=0;i<500;i++){g.fillStyle='rgba(0,0,0,.05)';g.fillRect(Math.random()*w,Math.random()*h,2,2)}},64,128);
const rib=(off,y,tm)=>{const pos=[],uv=[],idx=[];let vi=0;EDG.forEach(e=>{const n=e.pts.length,W=e.w+off;for(let i=0;i<n;i++){const a=e.pts[Math.max(i-1,0)],b=e.pts[Math.min(i+1,n-1)];let tx=b[0]-a[0],tz=b[1]-a[1];const m=Math.hypot(tx,tz)||1;tx/=m;tz/=m;const p=e.pts[i],h=W/2;pos.push(p[0]+tz*h,y,p[1]-tx*h,p[0]-tz*h,y,p[1]+tx*h);uv.push(0,e.cl[i]/(W*2),1,e.cl[i]/(W*2));if(i>0)idx.push(vi-2,vi-1,vi,vi-1,vi+1,vi);vi+=2}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tm,emissiveMap:tm,emissive:0x000000,roughness:.88,metalness:0,side:THREE.DoubleSide}));m.receiveShadow=true;m.material.userData.k=off>0?'#7a7a84':'#2c2c34';ROADM.push(m.material);NMAT.push(m.material);sc.add(m)};
rib(0,.06,asTex);const MAT_RD=ROADM[0];
const MAT_SW=new THREE.MeshStandardMaterial({map:swTex,emissiveMap:swTex,emissive:0x000000,roughness:.92,metalness:0,side:THREE.DoubleSide});
MAT_SW.userData.k='#7a7a84';ROADM.push(MAT_SW);NMAT.push(MAT_SW);
/* raised footpaths: 14 cm kerb above the road. Each strip is held back only as
   far as the asphalt of a road that actually crosses it at that node (a fixed
   junction radius used to cut 30 m+ out of every footpath and left the corner
   fills bridging straight across the junction). */
function endClip(nd,o,sd,eLen){
 const d=o.out,n=[-d[1]*sd,d[0]*sd],t0=o.w/2+.02,t1=o.w/2+3.4;
 let best=1.5;
 for(const q of nd.eds){
  if(q===o||q.e===o.e||q.e.name===o.e.name)continue;
  const A=d[0]*q.out[1]-d[1]*q.out[0];
  if(Math.abs(A)<.12)continue;
  const B=n[0]*q.out[1]-n[1]*q.out[0],h=q.w/2+.4;
  const u1=A>0?(h-B*t0)/A:(-h-B*t0)/A;
  const u2=A>0?(h-B*t1)/A:(-h-B*t1)/A;
  const u=Math.max(u1,u2);
  if(u>best)best=u;
 }
 return Math.min(best,eLen*.5);
}
{const pos=[],uv=[],idx=[];let vi=0;const KY=.2,KB=.05,KO=-.05;
 const quad=(a,b,c,d)=>{pos.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2]);uv.push(a[3],a[4],b[3],b[4],c[3],c[4],d[3],d[4]);idx.push(vi,vi+1,vi+2,vi+1,vi+3,vi+2);vi+=4};
 EDG.forEach(e=>{const ea=e.na.eds.find(o=>o.e===e),eb=e.nb.eds.find(o=>o.e===e);
  [1,-1].forEach(sd=>{
   /* the edge tangent points into the edge at na but out of it at nb, so the
      same sd is the opposite kerb at the far end */
   const c0=endClip(e.na,ea,sd,e.len),c1=endClip(e.nb,eb,-sd,e.len),s0=c0,s1=e.len-c1;
   ea[sd===1?'clipP':'clipN']=c0;eb[sd===1?'clipN':'clipP']=c1;
   if(s1-s0<1.2)return;
   let pT=null,pO=null;
   for(let s=s0;;s+=3){const ss=Math.min(s,s1),q=at(e,ss),tx=q[2],tz=q[3];
    const nx=-tz*sd,nz=tx*sd,p=[q[0],q[1]],a=e.w/2+.02,b=e.w/2+3.4,v=ss/7;
    const A=[p[0]+nx*a,KY,p[1]+nz*a,0,v],B=[p[0]+nx*b,KY,p[1]+nz*b,1,v];
    const O0=[p[0]+nx*b,KO,p[1]+nz*b,.22,v],O1=[p[0]+nx*b,KY,p[1]+nz*b,.22,v];
    if(pT)quad(pT[0],pT[1],A,B);
    if(pO)quad(pO[0],pO[1],O0,O1);
    pT=[A,B];pO=[O0,O1];
    if(ss>=s1)break}})});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const mm=new THREE.Mesh(g,MAT_SW);mm.receiveShadow=true;mm.castShadow=true;mm.frustumCulled=false;sc.add(mm)}
/* corner fills: wrap the footpath around every corner. Each fill follows both
   kerbs from a band end to the point where they meet, so it tiles the corner
   exactly: it cannot cross asphalt and it cannot leave a gap. The previous
   single quad did both whenever two roads met at a shallow angle. */
{const pos=[],uv=[],idx=[];let vi=0;
 const tri=(a,b,c)=>{let u=b,v=c;const cr=(u[0]-a[0])*(v[1]-a[1])-(u[1]-a[1])*(v[0]-a[0]);if(cr<0){const t=u;u=v;v=t}
  const A=[a[0],.2005,a[1],a[0]*.294,a[1]*.143],B=[u[0],.2005,u[1],u[0]*.294,u[1]*.143],C=[v[0],.2005,v[1],v[0]*.294,v[1]*.143];
  pos.push(A[0],A[1],A[2],B[0],B[1],B[2],C[0],C[1],C[2]);uv.push(A[3],A[4],B[3],B[4],C[3],C[4]);idx.push(vi,vi+1,vi+2);vi+=3};
 const poly=P=>{const V=P.map(p=>new THREE.Vector2(p[0],p[1]));THREE.ShapeUtils.triangulateShape(V,[]).forEach(f=>{
  const a=P[f[0]],b=P[f[1]],c=P[f[2]];
  /* a shallow-angled pair can meet far from the node and drag the corner fill
     across the carriageway; never lay footpath over asphalt */
  if(near((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3)[0]<.15)return;
  tri(a,b,c)})};
 Object.values(NODES).forEach(nd=>{
  if(nd.eds.length<2)return;
  const E=nd.eds.map(o=>{const d=o.out;return{o,d,L:[-d[1],d[0]],w:o.w,a:Math.atan2(d[0],d[1])}}).sort((p,q)=>p.a-q.a);
  for(let i=0;i<E.length;i++){
   const A=E[i],B=E[(i+1)%E.length],a2=(i+1<E.length)?B.a:B.a+Math.PI*2,mid=(A.a+a2)/2,bx=Math.sin(mid),bz=Math.cos(mid);
   const sa=Math.sign(A.L[0]*bx+A.L[1]*bz)||1,sb=Math.sign(B.L[0]*bx+B.L[1]*bz)||1;
   const clOf=(o,sd)=>(sd===1?o.clipP:o.clipN)||1.5;
   const pt=(o,sd,off)=>{const c=clOf(o.o,sd);return[nd.x+o.d[0]*c+o.L[0]*sd*off,nd.z+o.d[1]*c+o.L[1]*sd*off]};
   const i1=pt(A,sa,A.w/2+.02),o1=pt(A,sa,A.w/2+3.4),i2=pt(B,sb,B.w/2+.02),o2=pt(B,sb,B.w/2+3.4);
   const P=[i1,o1,o2,i2];
   if(nd.eds.length>=2){ /* close the wedge at the point where the two kerbs meet */
    const den=A.d[0]*B.d[1]-A.d[1]*B.d[0];
    if(Math.abs(den)>.25){
     const a0=nd.x+A.L[0]*sa*(A.w/2+.02),a1=nd.z+A.L[1]*sa*(A.w/2+.02);
     const b0=nd.x+B.L[0]*sb*(B.w/2+.02),b1=nd.z+B.L[1]*sb*(B.w/2+.02);
     const t=((b0-a0)*B.d[1]-(b1-a1)*B.d[0])/den;
     /* a negative t means the kerbs diverge rather than meet: there is no
        apex, so leave the quad open instead of dragging a point back across
        the carriageway */
     if(t>0&&t<70)P.push([a0+A.d[0]*t,a1+A.d[1]*t]);
    }
   }
   const Q=[];for(const p of P){const l=Q[Q.length-1];if(!l||Math.hypot(l[0]-p[0],l[1]-p[1])>.05)Q.push(p)}
   if(Q.length>2&&Math.hypot(Q[0][0]-Q[Q.length-1][0],Q[0][1]-Q[Q.length-1][1])<.05)Q.pop();
   if(Q.length<3)continue;
   poly(Q);
  }
 });
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const mm=new THREE.Mesh(g,MAT_SW);mm.receiveShadow=true;mm.castShadow=true;mm.frustumCulled=false;mm.name='cfill';sc.add(mm)}
/* centre lane dashes - matte road paint, not an unlit glow */
const PAINTm=()=>new THREE.MeshLambertMaterial({color:'#cfd2c9',emissive:0x0b0b0a});
{const dm=new THREE.InstancedMesh(new THREE.BoxGeometry(.4,.03,3),PAINTm(),4000),d=new THREE.Object3D();let c=0;dm.frustumCulled=false;
 EDG.forEach(e=>{for(let s=10;s<e.len-4;s+=9){if(s<(e.na.eds.length>=3?e.na.R+3:3)||e.len-s<(e.nb.eds.length>=3?e.nb.R+3:3))continue;const q=at(e,s);d.position.set(q[0],.09,q[1]);d.rotation.y=Math.atan2(q[2],q[3]);d.updateMatrix();dm.setMatrixAt(c++,d.matrix)}});dm.count=c;sc.add(dm)}
/* ---------- articulated pedestrians (pooled) ---------- */
const GP={torso:new THREE.CylinderGeometry(.2,.17,.55,8),hip:new THREE.CylinderGeometry(.17,.15,.28,8),neck:new THREE.CylinderGeometry(.05,.06,.1,6),head:new THREE.SphereGeometry(.115,10,8),hair:new THREE.SphereGeometry(.122,10,8,0,6.283,0,1.5),leg:new THREE.CylinderGeometry(.075,.055,.85,7),shoe:new THREE.BoxGeometry(.11,.07,.25),arm1:new THREE.CylinderGeometry(.055,.05,.3,6),arm2:new THREE.CylinderGeometry(.05,.04,.3,6),hand:new THREE.SphereGeometry(.045,6,5),skirt:new THREE.CylinderGeometry(.19,.27,.6,10),sh:new THREE.SphereGeometry(.07,6,5)};
const SK=['#f0c8a0','#d9a77a','#b98562','#8d5a3b','#6b4430'],TOPS=['#e07a3f','#3b82f6','#9b59b6','#f1c40f','#2ecc71','#e84393','#ecf0f1','#c0392b','#16a085','#7f8c8d'],BOTS=['#2c3e50','#34495e','#1f2937','#5d4037','#3a3a3a','#6b7280'],HAIRS=['#111111','#1a1209','#2b1b0e','#3d2a1a','#777777'];
const randLook=()=>({skin:pick(SK),top:pick(TOPS),bot:pick(BOTS),hair:pick(HAIRS),long:Math.random()<.3,h:rnd(.93,1.05)});
function mkPerson(){const g=new THREE.Group(),M2=()=>new THREE.MeshStandardMaterial({color:'#888888',roughness:.85}),mk={skin:M2(),top:M2(),bot:M2(),hair:M2()},shoeM=new THREE.MeshStandardMaterial({color:'#1c1c1c',roughness:.9});
 const add=(geo,mat,x,y,z,par)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;(par||g).add(o);return o};
 add(GP.hip,mk.bot,0,.95,0);add(GP.torso,mk.top,0,1.32,0);add(GP.neck,mk.skin,0,1.64,0);add(GP.head,mk.skin,0,1.76,0);add(GP.hair,mk.hair,0,1.775,-.01);
 const skirt=add(GP.skirt,mk.top,0,.72,0);
 const legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.09,.92,0);g.add(p);add(GP.leg,mk.bot,0,-.42,0,p);add(GP.shoe,shoeM,0,-.85,.06,p);return p});
 const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.25,1.52,0);g.add(p);add(GP.sh,mk.top,0,0,0,p);add(GP.arm1,mk.top,0,-.16,0,p);add(GP.arm2,mk.skin,0,-.46,0,p);add(GP.hand,mk.skin,0,-.63,0,p);return p});
 g.visible=false;sc.add(g);return{g,mk,legs,arms,skirt}}
function dress(q,l){q.mk.skin.color.set(l.skin);q.mk.top.color.set(l.top);q.mk.bot.color.set(l.bot);q.mk.hair.color.set(l.hair);q.skirt.visible=l.long;q.g.scale.setScalar(l.h)}
function walkAnim(q,mv,t){const a=mv?Math.sin(t*6)*.7:0;q.legs[0].rotation.x=a;q.legs[1].rotation.x=-a;q.arms[0].rotation.x=-a*.8;q.arms[1].rotation.x=a*.8}
/* signal heads, zebra crossings, pedestrians */
const MG=Bm('#22d36a'),MY=Bm('#ffb020'),MR=Bm('#ff2a2a'),HD=[],PD=[];
let LI=null,PI=null;const LON=['#ff2a2a','#ffb020','#22d36a'],LOF=['#3a0d0d','#3a2a08','#0c3a1f'],PHD=[],_lc=new THREE.Color();
function addSeg(x0,z0,x1,z1,hw,e){const s=[x0,z0,x1,z1,hw,e];for(let cx=Math.floor((Math.min(x0,x1)-hw-26)/CS);cx<=Math.floor((Math.max(x0,x1)+hw+26)/CS);cx++)for(let cz=Math.floor((Math.min(z0,z1)-hw-26)/CS);cz<=Math.floor((Math.max(z0,z1)+hw+26)/CS);cz++)(SG[cx+','+cz]=SG[cx+','+cz]||[]).push(s)}
function sigLeft(nd,ph){const t=(clk+nd.off)%CYC;if(ph===0)return t<11?11-t:t<13?13-t:CYC-t;return t<15?15-t:t<26?26-t:t<28?28-t:CYC-t+15}
SIGS.forEach(nd=>addSeg(nd.x,nd.z,nd.x,nd.z,nd.R-1,nd.eds[0].e));
/* Junction apron: a convex patch through the road corners of every approach.
   This runs for every joint, including two-road corners (BEL, BAI, VS, H3) and
   width changes, so the asphalt never leaves a wedge of bare ground between
   ribbons. */
{const pos=[],uv=[],idx=[];let vi=0;
 const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 Object.values(NODES).forEach(nd=>{
  if(nd.eds.length<2)return;
  const pts=[];
  nd.eds.forEach(o=>{const px=-o.out[1]*(o.w/2),pz=o.out[0]*(o.w/2);pts.push([nd.x+px,nd.z+pz],[nd.x-px,nd.z-pz])});
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const lo=[];for(const p of pts){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
  const up=[];for(let i=pts.length-1;i>=0;i--){const p=pts[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
  const h=lo.slice(0,-1).concat(up.slice(0,-1));
  if(h.length<3)return;
  let ar=0;for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length];ar+=a[0]*b[1]-b[0]*a[1]}
  if(ar<0)h.reverse();
  const b0=vi;
  h.forEach(p=>{pos.push(p[0],.045,p[1]);uv.push(p[0]*.18,p[1]*.18);vi++});
  for(let i=1;i<h.length-1;i++)idx.push(b0,b0+i,b0+i+1);
 });
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,MAT_RD);m.receiveShadow=true;m.castShadow=false;sc.add(m)}
{const zm=new THREE.InstancedMesh(new THREE.BoxGeometry(.55,.03,3),PAINTm(),3000),sb=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.03,.45),PAINTm(),500),d=new THREE.Object3D(),PO=[],AR=[],HS=[],BP=[],PHS=[],LMP=[],PLP=[];
 let zi=0,si=0;zm.frustumCulled=sb.frustumCulled=false;
 const put=(arr,x,y,z,th,sx,sy,sz)=>{d.position.set(x,y,z);d.rotation.set(0,th,0);d.scale.set(sx||1,sy||1,sz||1);d.updateMatrix();arr.push(d.matrix.clone())};
 SIGS.forEach(nd=>nd.eds.forEach(o=>{const ox=o.out[0],oz=o.out[1],th=Math.atan2(ox,oz),Lx=-oz,Lz=ox,w=o.w,R=nd.R,ids=[];
  /* widened approach lane (copy for the driving surface, no visible slab) */
  addSeg(nd.x+ox*(R-1)+Lx*(w/2+1.6),nd.z+oz*(R-1)+Lz*(w/2+1.6),nd.x+ox*(R+36)+Lx*(w/2+1.6),nd.z+oz*(R+36)+Lz*(w/2+1.6),1.6,o.e);
  d.position.set(nd.x+ox*(R+3.8)+Lx*1.6,.1,nd.z+oz*(R+3.8)+Lz*1.6);d.rotation.set(0,th,0);d.scale.set(w+3.2,1,1);d.updateMatrix();sb.setMatrixAt(si++,d.matrix);d.scale.set(1,1,1);
  /* mast-arm signal: pole at the kerb, head on the pole, head hanging over the lane */
  const pxp=nd.x+ox*(R+1.5)+Lx*(w/2+3.9),pzp=nd.z+oz*(R+1.5)+Lz*(w/2+3.9),al=w/2+3.9;
  put(PO,pxp,3.3,pzp,0);put(AR,pxp-Lx*al/2,6.1,pzp-Lz*al/2,th,al,1,1);
  [[pxp-Lx*.4,3.5,pzp-Lz*.4],[nd.x+ox*(R+1.5)+Lx*(w*.25),5.4,nd.z+oz*(R+1.5)+Lz*(w*.25)]].forEach(h=>{put(HS,h[0],h[1],h[2],th);put(BP,h[0]-ox*.2,h[1],h[2]-oz*.2,th,.75,1.45,1);
   [.36,0,-.36].forEach(dy=>{LMP.push({p:[h[0]+ox*.17,h[1]+dy,h[2]+oz*.17],th});ids.push(LMP.length-1)})});
  HD.push({nd,ph:o.ph,ids,s:''});
  /* zebra crossing, pedestrian signals, waiting pedestrian */
  const zc=[nd.x+ox*R,nd.z+oz*R];
  for(let k=-w/2+.9;k<=w/2-.9;k+=1.3){d.position.set(zc[0]+Lx*k,.1,zc[1]+Lz*k);d.rotation.set(0,th,0);d.scale.set(1,1,1);d.updateMatrix();zm.setMatrixAt(zi++,d.matrix)}
  const pa=[zc[0]+Lx*(w/2+5.4),zc[1]+Lz*(w/2+5.4)],pb=[zc[0]-Lx*(w/2+1.8),zc[1]-Lz*(w/2+1.8)],pids=[];
  [[pa,Math.atan2(oz,-ox),1],[pb,Math.atan2(-oz,ox),-1]].forEach(([pt,t2,sd])=>{const hx=pt[0]+Lx*sd*.9,hz=pt[1]+Lz*sd*.9,fx2=Math.sin(t2)*.11,fz2=Math.cos(t2)*.11;put(PHS,hx,2.3,hz,t2);PLP.push({p:[hx+fx2,2.44,hz+fz2],th:t2});pids.push(PLP.length-1);PLP.push({p:[hx+fx2,2.16,hz+fz2],th:t2});pids.push(PLP.length-1)});
  PHD.push({nd,ph:o.ph,cw:w+7.2,ids:pids,s:''});
  PD.push({x:pa[0],z:pa[1],a:pa,b:pb,ti:1,mv:0,w:rnd(0,8),nd,ph:o.ph,cw:w+7.2,r:.6,hc:0,id:PD.length,look:randLook(),an:rnd(0,6)})}));
 const mkI=(geo,mat,list)=>{const m=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length));m.frustumCulled=false;list.forEach((mx,i)=>m.setMatrixAt(i,mx));m.count=list.length;sc.add(m);return m},DK2=M('#222427');
 mkI(new THREE.CylinderGeometry(.11,.13,6.6,8),DK2,PO);mkI(new THREE.BoxGeometry(1,.14,.14),DK2,AR);mkI(new THREE.BoxGeometry(.38,1.1,.3),DK2,HS);mkI(new THREE.BoxGeometry(1,1,.05),M('#111214'),BP);mkI(new THREE.BoxGeometry(.3,.6,.2),DK2,PHS);
 const lamp=(geo,list)=>{const m=new THREE.InstancedMesh(geo,Bm('#ffffff'),Math.max(1,list.length));m.frustumCulled=false;d.rotation.order='YXZ';list.forEach((l,i)=>{d.position.set(l.p[0],l.p[1],l.p[2]);d.rotation.set(Math.PI/2,l.th,0);d.scale.set(1,1,1);d.updateMatrix();m.setMatrixAt(i,d.matrix);m.setColorAt(i,_lc.set('#222222'))});d.rotation.order='XYZ';m.count=list.length;sc.add(m);return m};
 LI=lamp(new THREE.CylinderGeometry(.12,.12,.06,12),LMP);PI=lamp(new THREE.CylinderGeometry(.09,.09,.05,10),PLP);
 zm.count=zi;sb.count=si;sc.add(zm,sb)}
function sigLamps(){
 HD.forEach(h=>{const s=sg(h.nd,h.ph);if(h.s!==s){h.s=s;const on=s==='r'?0:s==='y'?1:2;h.ids.forEach((id,k)=>LI.setColorAt(id,_lc.set((k%3)===on?LON[k%3]:LOF[k%3])));LI.instanceColor.needsUpdate=true}});
 const bl=Math.floor(clk*3)%2;let ch=false;
 PHD.forEach(h=>{const rl=redLeft(h.nd,h.ph),st=rl>h.cw/1.3+2?'w':rl>0?(bl?'f1':'f0'):'x';if(h.s!==st){h.s=st;const r=st==='x'||st==='f1',g=st==='w';[0,2].forEach(i=>{PI.setColorAt(h.ids[i],_lc.set(r?'#ff2a2a':'#3a0d0d'));PI.setColorAt(h.ids[i+1],_lc.set(g?'#22d36a':'#0c3a1f'))});ch=true}});
 if(ch)PI.instanceColor.needsUpdate=true}
const PP=[];for(let i=0;i<40;i++){const q=mkPerson();q.id=-1;PP.push(q)}
/* buildings along the roads (3 height classes, window textures) */
function tex(lit,ry){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 g.fillStyle=lit?'#000':'#e9e4d8';g.fillRect(0,0,128,128);
 if(!lit){for(let i=0;i<500;i++){g.fillStyle='rgba(0,0,0,'+(Math.random()*.05)+')';g.fillRect(Math.random()*128,Math.random()*128,3,3)}g.fillStyle='rgba(0,0,0,.14)';for(let y=0;y<4;y++)g.fillRect(0,y*32+29,128,3)}
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){const px=x*32+4,py=y*32+5;
  if(lit){if(Math.random()<.55){g.fillStyle=pick(['#ffd98a','#ffe9b0','#ffc86b','#cfe6ff']);g.fillRect(px+2,py+2,20,17)}}
  else{g.fillStyle='#f4f1ea';g.fillRect(px-2,py-2,28,23);const gr=g.createLinearGradient(0,py,0,py+19);gr.addColorStop(0,'#5d7898');gr.addColorStop(1,'#26344a');g.fillStyle=gr;g.fillRect(px+1,py+1,22,17);g.fillStyle='rgba(255,255,255,.22)';g.fillRect(px+1,py+1,8,17)}}
 const t=CT(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(2,ry);return t}
const BL=[[],[],[]],BT=[],bk={},TINT=['#d9cdb8','#b8c4d6','#e3b7a0','#c9d3c0','#d8c0c0'],ZN=[[-720,-120,200],[800,-300,150],[-760,-405,82],[-640,-272,30],[-340,80,58],[1150,-3560,170],[-1990,-140,45],[330,-1470,100],[700,-2720,80]],inZ=(x,z,m)=>ZN.some(q=>Math.hypot(x-q[0],z-q[1])<q[2]+m);
EDG.forEach(e=>{for(let s=6;s<e.len-6;s+=rnd(15,22)){const q=at(e,s);[1,-1].forEach(sd=>{
 if(Math.random()>e.dens)return;const bw=rnd(12,22),bd=rnd(12,20),off=e.w/2+8+bd/2+rnd(0,5),x=q[0]+q[3]*sd*off,z=q[1]-q[2]*sd*off,rad=Math.hypot(bw,bd)/2;
 if(near(x,z)[0]<rad*.7+3||inZ(x,z,rad))return;
 const kx=Math.floor(x/24),kz=Math.floor(z/24);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const c=bk[(kx+i)+','+(kz+j)];if(c&&c.some(o=>Math.hypot(o[0]-x,o[1]-z)<(o[2]+rad)*.8))return}
 (bk[kx+','+kz]=bk[kx+','+kz]||[]).push([x,z,rad]);
 const r=Math.random(),l=r<.5?0:r<.85?1:2;BL[l].push([x,z,bw,[rnd(8,14),rnd(16,26),rnd(30,48)][l],bd,Math.atan2(-q[3],q[2])])})}});
/* district infill: designed blocks set back from the frontage so the Majestic, Hebbal,
   Yelahanka and airport corridors read as continuous city rather than open ground */
const DZ=[[-1937,-77,520,110],[-1500,-380,400,105],[-1000,-780,420,105],[-500,-1150,380,100],[140,-1400,440,100],[520,-2600,360,100],[300,-2000,300,100],[600,-2450,300,100],[880,-2900,310,100],[1120,-3300,280,95],[1980,120,300,100]];
{const addB=(x,z,bw,bd,h)=>{const rad=Math.hypot(bw,bd)/2;if(near(x,z)[0]<rad*.75+6)return;if(inZ(x,z,rad))return;
  const kx=Math.floor(x/24),kz=Math.floor(z/24);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const c=bk[(kx+i)+','+(kz+j)];if(c&&c.some(o=>Math.hypot(o[0]-x,o[1]-z)<(o[2]+rad)*.8))return}
  (bk[kx+','+kz]=bk[kx+','+kz]||[]).push([x,z,rad]);
  const r=Math.random(),l=r<.55?0:r<.86?1:2;BL[l].push([x,z,bw,h,bd,rnd(0,6.28),1])};
 DZ.forEach(([cx,cz,r,step])=>{for(let x=cx-r;x<=cx+r;x+=step)for(let z=cz-r;z<=cz+r;z+=step){
   if(Math.hypot(x-cx,z-cz)>r||Math.random()>.62)continue;
   addB(x+rnd(-step*.3,step*.3),z+rnd(-step*.3,step*.3),rnd(15,27),rnd(14,24),rnd(10,36))}});}
/* backdrop tree belt: canopy behind the street frontage and around set-back
   blocks so gaps between buildings do not reveal bare ground */
{const clear=(x,z)=>{if(near(x,z)[0]<2.2||inZ(x,z,0))return false;const kx=Math.floor(x/24),kz=Math.floor(z/24);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const c=bk[(kx+i)+','+(kz+j)];if(c&&c.some(o=>Math.hypot(o[0]-x,o[1]-z)<o[2]+.7))return false}return true};
 const put=(x,z,s)=>{if(clear(x,z))BT.push([x,z,s])};
 BL.forEach(arr=>arr.forEach(b=>{
  const [x,z,bw,h,bd,rot,inf]=b;
  if(!inf){
   const ox=Math.sin(rot),oz=Math.cos(rot),sg=near(x+ox*10,z+oz*10)[0]>=near(x-ox*10,z-oz*10)[0]?1:-1;
   const tgt=DZ.some(([cx,cz,r])=>Math.hypot(x-cx,z-cz)<r+40);
   if(Math.random()<(tgt?.62:.16)){
    put(x+ox*sg*(bd/2+rnd(4,12)),z+oz*sg*(bd/2+rnd(4,12)),rnd(.85,1.5));
    if(tgt&&Math.random()<.3)put(x+ox*sg*(bd/2+rnd(13,22)),z+oz*sg*(bd/2+rnd(13,22)),rnd(.9,1.6))}
  }else if(Math.random()<.35){
   const a=rnd(0,6.28),r=Math.hypot(bw,bd)/2+rnd(3,11);put(x+Math.cos(a)*r,z+Math.sin(a)*r,rnd(.9,1.5))}
 }));
 /* open lots between the set-back blocks: clustered planting so bare ground
    between the road and the second row of buildings does not read as empty */
 DZ.forEach(([cx,cz,r])=>{const n=Math.round(r/3.5);for(let k=0;k<n;k++){
  const a=rnd(0,6.28),rr=Math.sqrt(Math.random())*r,x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr;
  if(Math.random()<.6)put(x,z,rnd(.8,1.4))}});}
BL.forEach((arr,l)=>{const ry=[1,2,4][l],sm=new THREE.MeshLambertMaterial({map:tex(0,ry),emissive:0x000000,emissiveMap:tex(1,ry)});SM.push(sm);
 const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),[sm,sm,roofM,roofM,sm,sm],arr.length),d=new THREE.Object3D();im.frustumCulled=false;im.castShadow=im.receiveShadow=true;
 arr.forEach((b,i)=>{d.position.set(b[0],b[3]/2+.2,b[1]);d.rotation.y=b[5];d.scale.set(b[2],b[3],b[4]);d.updateMatrix();im.setMatrixAt(i,d.matrix);im.setColorAt(i,new THREE.Color(pick(TINT)))});sc.add(im)});
/* building details: AC units on facades + rooftop water tanks (instanced) */
{const AC=[],TNK=[];
 BL.forEach(arr=>arr.forEach(b=>{
  if(b[6])return;const [x,z,bw,h,bd,rot]=b;const c=Math.cos(rot),s=Math.sin(rot);
  const nac=Math.random()<.6?1:2;
  for(let k=0;k<nac;k++){
   const side=Math.random()<.5?1:-1;const face=Math.random()<.5?'w':'d';
   const lx=face==='w'?side*(bw/2+.12):rnd(-bw/3,bw/3);
   const lz=face==='w'?rnd(-bd/3,bd/3):side*(bd/2+.12);
   const fy=.2+rnd(1.5,h-.5)*2.6;
   AC.push([x+lx*c+lz*s, fy, z-lx*s+lz*c, rot, rnd(.5,.7),rnd(.35,.45),rnd(.3,.4)]);
  }
  if(Math.random()<.85){
   const lx=rnd(-bw/4,bw/4),lz=rnd(-bd/4,bd/4);
   TNK.push([x+lx*c+lz*s, .2+h+.55, z-lx*s+lz*c, rot, rnd(.9,1.3)]);
  }
 }));
 const mkD=(geo,mat,arr)=>{if(!arr.length)return;const m=new THREE.InstancedMesh(geo,mat,arr.length);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;const d=new THREE.Object3D();
  arr.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.y=a[3];if(a.length>4)d.scale.set(a[4],a[5],a[6]);else d.scale.set(a[4],.9,a[4]);d.updateMatrix();m.setMatrixAt(i,d.matrix)});m.count=arr.length;sc.add(m)};
 mkD(new THREE.BoxGeometry(1,1,1),M('#d8d8d4'),AC);
 mkD(new THREE.CylinderGeometry(.45,.45,.9,10),M('#7a8189'),TNK);
 /* balconies: small ledges protruding from facades at upper floors */
 {const BAL=[];
  BL.forEach(arr=>arr.forEach(b=>{
   if(b[6])return;const [x,z,bw,h,bd,rot]=b;const c=Math.cos(rot),s=Math.sin(rot);
   const nf=Math.max(1,Math.floor(h/2.6));
   for(let f=1;f<=nf;f++){
    if(Math.random()>.65)continue;
    const side=Math.random()<.5?1:-1;const face=Math.random()<.5?'w':'d';
    const lx=face==='w'?side*(bw/2+.05):rnd(-bw/3,bw/3);
    const lz=face==='w'?rnd(-bd/3,bd/3):side*(bd/2+.05);
    const fy=.2+(f*2.6)+rnd(-.1,.1);
    const w=face==='w'?rnd(1.2,2.2):rnd(.6,1.1);
    const d=face==='w'?rnd(.5,.8):rnd(1.2,2.2);
    BAL.push([x+lx*c+lz*s, fy, z-lx*s+lz*c, rot, w, .08, d, side]);
   }
  }));
  if(BAL.length){const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M('#c9c2b4'),BAL.length);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;const d=new THREE.Object3D();
   BAL.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.y=a[3];d.scale.set(a[4],a[5],a[6]);d.updateMatrix();m.setMatrixAt(i,d.matrix)});m.count=BAL.length;sc.add(m);
   /* balcony railings */
   const RAL=[];
   BAL.forEach(a=>{RAL.push([a[0],a[1]+.12,a[2],a[3],a[4],.22,a[6]])});
   if(RAL.length){const mr=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M('#8a8a8a'),RAL.length);mr.frustumCulled=false;const d2=new THREE.Object3D();
    RAL.forEach((a,i)=>{d2.position.set(a[0],a[1],a[2]);d2.rotation.y=a[3];d2.scale.set(a[4],a[5],a[6]);d2.updateMatrix();mr.setMatrixAt(i,d2.matrix)});mr.count=RAL.length;sc.add(mr)}}}
 /* shopfront awnings on ground floor */
 {const AWN=[];
  BL.forEach(arr=>arr.forEach(b=>{
   if(Math.random()>.45)return;
   if(b[6])return;const [x,z,bw,h,bd,rot]=b;const c=Math.cos(rot),s=Math.sin(rot);
   const side=Math.random()<.5?1:-1;const face=Math.random()<.5?'w':'d';
   const lx=face==='w'?side*(bw/2):rnd(-bw/4,bw/4);
   const lz=face==='w'?rnd(-bd/4,bd/4):side*(bd/2);
   const fy=.2+2.6;
   const w=face==='w'?rnd(2,4):rnd(.8,1.4);
   const d=face==='w'?rnd(.9,1.3):rnd(2,4);
   AWN.push([x+lx*c+lz*s, fy, z-lx*s+lz*c, rot, w, .12, d, side]);
  }));
  if(AWN.length){const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M('#c94a3a'),AWN.length);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;const d=new THREE.Object3D();
   AWN.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.y=a[3];d.scale.set(a[4],a[5],a[6]);d.updateMatrix();m.setMatrixAt(i,d.matrix)});m.count=AWN.length;sc.add(m);
   /* awning support brackets */
   const BRK=[];
   AWN.forEach(a=>{BRK.push([a[0],a[1]-.35,a[2],a[3]])});
   if(BRK.length){const mb=new THREE.InstancedMesh(new THREE.BoxGeometry(.06,.7,.06),M('#555555'),BRK.length);mb.frustumCulled=false;const db=new THREE.Object3D();
    BRK.forEach((a,i)=>{db.position.set(a[0],a[1],a[2]);db.rotation.y=a[3];db.updateMatrix();mb.setMatrixAt(i,db.matrix)});mb.count=BRK.length;sc.add(mb)}}}
 /* rooftop hoardings */
 {const HRD=[];
  BL.forEach(arr=>arr.forEach(b=>{
   if(Math.random()>.55)return;
   if(b[6])return;const [x,z,bw,h,bd,rot]=b;const c=Math.cos(rot),s=Math.sin(rot);
   const lx=rnd(-bw/4,bw/4),lz=bd/2+.15;
   HRD.push([x+lx*c+lz*s, .2+h+1.3, z-lx*s+lz*c, rot, rnd(3,6), rnd(1,1.6)]);
  }));
  if(HRD.length){const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,.12),M('#e8e8e4'),HRD.length);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;const d=new THREE.Object3D();
   HRD.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.y=a[3];d.scale.set(a[4],a[5],1);d.updateMatrix();m.setMatrixAt(i,d.matrix)});m.count=HRD.length;sc.add(m)}
  /* hoarding support poles */
  {const POL=[];
   HRD.forEach(a=>{POL.push([a[0],a[1]-a[5]/2-.6,a[2],a[3]])});
   if(POL.length){const m=new THREE.InstancedMesh(new THREE.CylinderGeometry(.06,.06,1.2,6),M('#555555'),POL.length);m.frustumCulled=false;const d=new THREE.Object3D();
    POL.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.y=a[3];d.updateMatrix();m.setMatrixAt(i,d.matrix)});m.count=POL.length;sc.add(m)}}}}
/* trees: low-poly broadleaf species with lumpy canopies */
let TRN=0,TREEQ=[];
{const TS=[],sp=()=>{const r=Math.random();return r<.4?0:r<.7?1:r<.85?2:3};
 EDG.forEach(e=>{for(let s=10;s<e.len-10;s+=rnd(16,26)){if(s<e.na.R+3||e.len-s<e.nb.R+3)continue;const q=at(e,s);[1,-1].forEach(sd=>{if(Math.random()>.5*e.dens+.1)return;const off=e.w/2+2.4,x=q[0]+q[3]*sd*off,z=q[1]-q[2]*sd*off;if(near(x,z)[0]<.8||inZ(x,z,0))return;TS.push([x,z,rnd(.8,1.3),sp()])})}});
 for(let k=0;k<150;k++){const a=rnd(0,6.28),r=Math.sqrt(Math.random())*190;TS.push([-720+Math.cos(a)*r,-120+Math.sin(a)*r,rnd(1,1.7),Math.random()<.7?0:1])}
 /* landscaped ring around the Ambedkar Veedhi landmark */
 for(let k=0;k<14;k++){const a=k/14*6.28;TS.push([-640+Math.cos(a)*rnd(30,44),-272+Math.sin(a)*rnd(30,44),rnd(.9,1.4),sp()])}
 /* lakeside planting at Hebbal and Yelahanka */
 for(let k=0;k<30;k++){const a=rnd(0,6.28),r=rnd(76,90);TS.push([330+Math.cos(a)*r,-1470+Math.sin(a)*r,rnd(.9,1.4),sp()])}
 for(let k=0;k<22;k++){const a=rnd(0,6.28),r=rnd(78,90);TS.push([700+Math.cos(a)*r,-2720+Math.sin(a)*r,rnd(.9,1.4),sp()])}
 /* backdrop belt from behind the building rows */
 BT.forEach(([x,z,s])=>TS.push([x,z,s,sp()]));
 /* circular planting (park clusters, lakeside rings) is placed by radius and can
    clip a road; drop any tree whose trunk would stand on the carriageway */
 for(let i=TS.length-1;i>=0;i--){if(near(TS[i][0],TS[i][1])[0]<1.8)TS.splice(i,1)}
 TRN=TS.length;TREEQ=TS;
 const PAL=[['#2f7d3a','#3e8f45','#2a6b34','#4a9a3f'],['#3b8a3e','#56a14a','#2f6f35','#6aa84f'],['#2b6a3a','#357a43','#2a5f33'],['#d9452b','#e8672f','#3b8a3e','#e3b92b','#e86da0']],tr=[];
 TS.forEach(([x,z,s,k])=>{const h=(k===2?4.6:3.4)*s;tr.push([x,z,s,h,k]);
  });
 
 const tg=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.3,1,5),M('#5a4632'),tr.length),d=new THREE.Object3D();
 tg.frustumCulled=false;tg.castShadow=true;
 tr.forEach((t,i)=>{d.position.set(t[0],t[3]/2,t[1]);d.rotation.set(0,0,0);d.scale.set(t[2],t[3],t[2]);d.updateMatrix();tg.setMatrixAt(i,d.matrix)});
 /* canopy blobs: low-poly icosahedrons (better volume) */
const bl=[];tr.forEach(([x,z,s,h,k])=>{const pal=PAL[k],nb=k===2?2:k===0?3:2;
 for(let i=0;i<nb;i++){const a=rnd(0,6.28),r=k===2?rnd(0,.4):rnd(.5,1.9)*s*(k===0?1.35:1),y=k===2?h+i*1.4*s:h+rnd(.2,2)*s,sz=k===2?rnd(1.1,1.5)*s:rnd(1.5,2.4)*s*(k===0?1.25:1);bl.push([x+Math.cos(a)*r,y,z+Math.sin(a)*r,sz,pick(pal)])}});


const ig=new THREE.IcosahedronGeometry(1,0),pa=ig.attributes.position;
for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),l=Math.hypot(x,y,z)||1,r=1+.14*Math.sin(x*6.1+y*3.7)*Math.cos(z*5.3+x*2.9);pa.setXYZ(i,x/l*r,y/l*r*.85,z/l*r)}ig.computeVertexNormals();
const cg=new THREE.InstancedMesh(ig,new THREE.MeshLambertMaterial({flatShading:true}),bl.length),col=new THREE.Color();
cg.frustumCulled=false;cg.castShadow=cg.receiveShadow=true;
bl.forEach((b,i)=>{const d=new THREE.Object3D();d.position.set(b[0],b[1],b[2]);d.rotation.set(rnd(0,3),rnd(0,6),0);d.scale.setScalar(b[3]);d.updateMatrix();cg.setMatrixAt(i,d.matrix);cg.setColorAt(i,col.set(b[4]))});
 sc.add(tg,cg)}
/* street lamps with night glow */
const LP=[],LPm=Bm('#6b6b6b');LP.push(LPm);
const gt=ctex((g,w,h)=>{const r=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);r.addColorStop(0,'rgba(255,214,140,.9)');r.addColorStop(1,'rgba(255,214,140,0)');g.fillStyle=r;g.fillRect(0,0,w,h)},64,64),LG=new THREE.MeshBasicMaterial({map:gt,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
{const N=1000,pg=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.12,7,6),M('#4a4d52'),N),hg=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,.2,.5),LPm,N),gg=new THREE.InstancedMesh(new THREE.CircleGeometry(9,16),LG,N),d=new THREE.Object3D(),d2=new THREE.Object3D(),d3=new THREE.Object3D();let c=0;
 pg.frustumCulled=hg.frustumCulled=gg.frustumCulled=false;pg.castShadow=true;d3.rotation.x=-Math.PI/2;
 EDG.forEach(e=>{let sd=1;for(let s=20;s<e.len-20&&c<N;s+=38){sd=-sd;if(s<e.na.R+6||e.len-s<e.nb.R+6)continue;const q=at(e,s),off=e.w/2+1.2,x=q[0]+q[3]*sd*off,z=q[1]-q[2]*sd*off,hx=x-q[3]*sd*.7,hz=z+q[2]*sd*.7;
  d.position.set(x,3.5,z);d.updateMatrix();pg.setMatrixAt(c,d.matrix);
  d2.position.set(hx,7,hz);d2.rotation.y=Math.atan2(q[2],q[3]);d2.updateMatrix();hg.setMatrixAt(c,d2.matrix);
  d3.position.set(hx,.24,hz);d3.updateMatrix();gg.setMatrixAt(c,d3.matrix);c++}});
 pg.count=hg.count=gg.count=c;sc.add(pg,hg,gg)}
/* landmarks: Vidhana Soudha and UB City */
{/* Vidhana Soudha: granite plinth, long wings, portico columns, central tower and dome */
 const cx=-760,cz=-405,gr=M('#cdb48a'),gr2=M('#b89f74'),gr3=M('#d8c49c'),win=M('#26344a');
 bx(106,2.2,46,gr3,cx,1.1,cz);
 bx(46,11,34,gr,cx-30,6.7,cz);bx(46,11,34,gr,cx+30,6.7,cz);
 bx(34,16,34,gr,cx,9.2,cz);bx(26,5,26,gr2,cx,19.7,cz);bx(18,4,18,gr,cx,24.2,cz);
 {const dr=new THREE.Mesh(new THREE.CylinderGeometry(7,8,4,16),gr2);dr.position.set(cx,28.2,cz);sc.add(dr)}
 const dm=new THREE.Mesh(new THREE.SphereGeometry(7,18,12,0,Math.PI*2,0,Math.PI/2),gr2);dm.position.set(cx,30.2,cz);sc.add(dm);
 /* portico roof, columns and grand steps */
 bx(72,1.2,10,gr3,cx,10.4,cz+21);
 for(let i=0;i<8;i++)bx(1.3,8,1.3,gr3,cx-31+i*8.86,6.2,cz+20.5);
 for(let i=0;i<4;i++)bx(52+i*6,1.1,3.2,gr3,cx,.55,cz+27+i*3.2);
 /* window grids on the front face */
 for(let r=0;r<2;r++)for(let i=0;i<14;i++)bx(2.6,2.4,.25,win,cx-40+i*6.15,5.3+r*3.6,cz+17.2);
 for(let i=0;i<5;i++)bx(2.4,3.2,.25,win,cx-12+i*6,9.5,cz+17.2);
 /* corner pavilions */
 [[-46,-1],[46,-1],[-46,1],[46,1]].forEach(([dx,s])=>bx(7,14,7,gr2,cx+dx,8.2,cz+s*13));
 /* flag */
 bx(.18,12,.18,M('#c9c9c9'),cx+18,32.2,cz+8);
 bx(3,1.8,.1,M('#ff9933'),cx+19.5,36.6,cz+8);bx(3,1.8,.1,M('#ffffff'),cx+19.5,34.8,cz+8);bx(3,1.8,.1,M('#138808'),cx+19.5,33,cz+8);
}
{/* UB City: granite-and-glass retail podium with three stepped towers, a lit
   crown and a canopied entrance facing Vittal Mallya Road */
 const ux=-340,uz=80;
 const glass=new THREE.MeshStandardMaterial({color:'#8fb9d8',roughness:.07,metalness:.78,envMapIntensity:1.6});
 const glass2=new THREE.MeshStandardMaterial({color:'#a8cbe4',roughness:.1,metalness:.7,envMapIntensity:1.45});
 const stone=M('#2c313a'),trim=M('#d6dde5'),warm=M('#e8c98a');
 {const pv=new THREE.Mesh(new THREE.PlaneGeometry(86,58),M('#b9b3a6'));pv.rotation.x=-Math.PI/2;pv.position.set(ux,.05,uz);pv.receiveShadow=true;sc.add(pv)}
 /* stepped retail podium */
 bx(72,7.5,48,stone,ux,3.8,uz);
 bx(70,3.2,46,glass,ux,9.1,uz);
 bx(74,1.1,50,trim,ux,11.2,uz);
 bx(60,4.5,38,M('#3a404a'),ux,13.8,uz);
 bx(58,2.6,36,glass,ux,17.4,uz);
 bx(62,.9,40,trim,ux,19.1,uz);
 /* entrance canopy and columns on the south face */
 bx(30,1.1,10,trim,ux,7.4,uz-28);
 for(let i=0;i<6;i++)bx(.8,7,1.2,trim,ux-12+i*4.8,3.9,uz-29);
 /* towers: [offset x, offset z, width, height, depth, material] */
 const towers=[[-14,2,22,64,22,glass],[-32,14,17,46,17,glass2],[-2,18,15,38,15,glass2]];
 towers.forEach(([dx,dz,w,h,d,gm])=>{
  const x=ux+dx,z=uz+dz;
  bx(w,h,d,gm,x,h/2+11,z);
  for(const sx of[-1,1])for(const sz of[-1,1])bx(1.2,h*.94,1.2,trim,x+sx*w/2,h/2+11,z+sz*d/2);
  for(let y=18;y<h+8;y+=8)bx(w+.3,.5,d+.3,trim,x,y,z);
  bx(w*.8,1.6,d*.8,warm,x,h+12.4,z);
 });
 /* mall signage */
 {const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');g.fillStyle='#111820';g.fillRect(0,0,512,96);g.fillStyle='#ffffff';g.font='bold 58px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('UB CITY',256,52);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(26,4.9),new THREE.MeshBasicMaterial({map:CT(c),side:THREE.DoubleSide}));m.position.set(ux,7.2,uz-24.2);m.rotation.y=Math.PI;sc.add(m)}
}
{/* Ambedkar Veedhi corner: sandstone-and-glass government office anchoring the
   junction with Kempegowda Road */
 const cx=-640,cz=-272,st=M('#c9b58d'),st2=M('#b6a179'),gl=new THREE.MeshStandardMaterial({color:'#7fa8c4',roughness:.12,metalness:.6,envMapIntensity:1.3});
 bx(38,3,30,st,cx,1.6,cz);
 bx(34,22,26,st,cx,14,cz);
 bx(26,7,20,st2,cx,28,cz);
 for(let i=0;i<7;i++)bx(2.6,16,.4,gl,cx-13+i*4.4,14,cz-13.1);
 for(let i=0;i<7;i++)bx(.4,16,2.4,gl,cx+17.1,14,cz-10+i*3.3);
 for(let y=6;y<=22;y+=5.5)bx(35.4,.6,.8,st2,cx,y,cz-13.15);
 bx(10,4.4,.5,M('#22303c'),cx,3.2,cz-13.3);
 for(let i=0;i<6;i++)bx(1.1,6,1.1,st2,cx-13+i*5.2,3.4,cz-13.6);
 bx(36,1.2,6,st2,cx,7.4,cz-14);
 bx(30,.8,24,st2,cx,24.6,cz);
 bx(.16,8,.16,M('#c9c9c9'),cx+8,32,cz+6);
 bx(2.4,1.4,.08,M('#ff9933'),cx+9.2,35,cz+6);
}
{/* Kempegowda International Airport: terminal, forecourt, control tower, apron, runway and parked aircraft */
 bx(120,12,36,M('#cfd6dd'),1150,6,-3560);bx(132,2,52,M('#7d8a99'),1150,13,-3560);bx(118,8,1,new THREE.MeshStandardMaterial({color:'#6fa3c7',roughness:.1,metalness:.7}),1150,5,-3541);bx(60,22,30,M('#b8c4d0'),1150,11,-3610);
 /* departure canopy on the forecourt */
 bx(74,.7,14,M('#e3e7eb'),1150,10.5,-3522);bx(.8,9,14,M('#aab3bd'),1118,5.2,-3522);bx(.8,9,14,M('#aab3bd'),1182,5.2,-3522);
 /* paved forecourt, drop-off lanes and entrance planting */
 {const fv=new THREE.Mesh(new THREE.PlaneGeometry(320,70),M('#9aa0a8'));fv.rotation.x=-Math.PI/2;fv.position.set(1150,.045,-3520);sc.add(fv);
  const ln=Bm('#e8e8e2');for(let i=-1;i<=1;i++)bx(.34,.02,56,ln,1150+i*23,.055,-3518);
  [[1058,-3504],[1242,-3504]].forEach(([x,z])=>{bx(15,.65,4.5,M('#4f8a3f'),x,.38,z);for(let k=-1;k<=1;k++)bx(.5,2.2,.5,M('#8a8f96'),x+k*5,.6,z+3.2)})}
 /* DEPARTURES sign on the terminal facade */
 {const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#0f3b6b';g.fillRect(0,0,512,128);g.fillStyle='#ffffff';g.font='bold 62px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('DEPARTURES',256,66);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(34,8),new THREE.MeshBasicMaterial({map:CT(c),side:THREE.DoubleSide}));m.position.set(1150,10.4,-3540.2);sc.add(m)}
 /* airport name board on the terminal roof */
 {const c=document.createElement('canvas');c.width=1024;c.height=128;const g=c.getContext('2d');g.fillStyle='#0f3b6b';g.fillRect(0,0,1024,128);g.strokeStyle='#7fb3e0';g.lineWidth=8;g.strokeRect(5,5,1014,118);g.fillStyle='#ffffff';g.font='bold 54px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('KEMPEgowda  INTERNATIONAL  AIRPORT',512,66);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(86,8),new THREE.MeshBasicMaterial({map:CT(c),side:THREE.DoubleSide}));m.position.set(1150,17.8,-3533.6);sc.add(m)}
 /* control tower */
 {const tw=M('#dfe3e8'),gl=new THREE.MeshStandardMaterial({color:'#6fa3c7',roughness:.12,metalness:.7});
  const b=new THREE.Mesh(new THREE.CylinderGeometry(3.2,4.4,24,12),tw);b.position.set(1360,12,-3640);b.castShadow=b.receiveShadow=true;sc.add(b);
  bx(9,5,9,gl,1360,26.5,-3640);bx(11,1.1,11,M('#9aa3ad'),1360,29.3,-3640);bx(1.5,3.2,1.5,M('#9aa3ad'),1360,31,-3640)}
 /* apron, taxiway and runway with painted markings */
 {const ap=new THREE.Mesh(new THREE.PlaneGeometry(430,74),M('#8f949c'));ap.rotation.x=-Math.PI/2;ap.position.set(1150,.03,-3775);sc.add(ap);
  const tw=new THREE.Mesh(new THREE.PlaneGeometry(26,190),M('#7c8087'));tw.rotation.x=-Math.PI/2;tw.position.set(1150,.032,-3895);sc.add(tw);
  const rt=ctex((g,w,h)=>{g.fillStyle='#3b3d42';g.fillRect(0,0,w,h);g.fillStyle='#e9e9e4';for(let x=18;x<w;x+=46)g.fillRect(x,h*.47,26,4);g.fillStyle='#d8d8d2';g.fillRect(0,6,w,4);g.fillRect(0,h-10,w,4)},512,128);
  const rw=new THREE.Mesh(new THREE.PlaneGeometry(820,44),new THREE.MeshStandardMaterial({map:rt,roughness:.92,metalness:0}));rw.rotation.x=-Math.PI/2;rw.position.set(1150,.035,-4010);sc.add(rw)}
 /* parked airliners */
 {const wm=M('#f4f6f8'),gm=M('#c8ced6'),bm=M('#2a5d9e'),dk=M('#26344a');
  const plane=(x,z,ry)=>{const g=new THREE.Group();
   const fs=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.4,27,12),wm);fs.rotation.z=Math.PI/2;fs.position.y=3.4;fs.castShadow=true;g.add(fs);
   const nose=new THREE.Mesh(new THREE.SphereGeometry(2.4,12,8),wm);nose.position.set(13.5,3.4,0);g.add(nose);
   const wing=new THREE.Mesh(new THREE.BoxGeometry(5.4,.5,31),gm);wing.position.set(.6,3.2,0);wing.castShadow=true;g.add(wing);
   const tail=new THREE.Mesh(new THREE.BoxGeometry(3.4,.4,11),gm);tail.position.set(-12,3.7,0);g.add(tail);
   const fin=new THREE.Mesh(new THREE.BoxGeometry(6.6,.45,6),bm);fin.position.set(-12.6,6.1,0);fin.rotation.z=.22;g.add(fin);
   [1,-1].forEach(s=>{const e=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,4.2,10),gm);e.rotation.z=Math.PI/2;e.position.set(1.4,2.5,s*8.2);g.add(e)});
   const ck=new THREE.Mesh(new THREE.BoxGeometry(4,1.1,4.2),dk);ck.position.set(9.4,4.1,0);g.add(ck);
   [8,-8].forEach(s=>{const st=new THREE.Mesh(new THREE.BoxGeometry(30,.5,.5),bm);st.position.set(0,3.4,s*.45);g.add(st)});
   g.position.set(x,0,z);g.rotation.y=ry;sc.add(g)};
  plane(980,-3805,.5);plane(1330,-3820,-.35)}
 /* airport taxi rank */
 for(let i=0;i<6;i++){const x=1004+i*26;bx(1.9,.95,4.3,M('#f2c400'),x,.75,-3520);bx(1.5,.6,1.6,M('#2b3a4a'),x,1.45,-3521)}
 /* Majestic bus stand canopy */
 bx(60,6,24,M('#c9a26b'),-1990,3,-140);bx(66,1.2,30,M('#8c5a3c'),-1990,7,-140);bx(30,12,16,M('#d8c49c'),-2030,6,-190)}
/* ---------- taxi ---------- */
const HLm=new THREE.MeshStandardMaterial({color:'#e9f1f8',roughness:.1,metalness:.35,envMapIntensity:1.35}),TLm=Bm('#7a1010'),RVm=Bm('#4a4a4a'),INL=Bm('#4a3000'),INR=Bm('#4a3000'),IND=[0,0];let pv=0;
const CLC=document.createElement('canvas');CLC.width=512;CLC.height=256;const clx=CLC.getContext('2d'),CLT=CT(CLC);
const INC=document.createElement('canvas');INC.width=448;INC.height=256;const inx=INC.getContext('2d'),INFT=CT(INC);
let ODO=1842;
const GRAIN=ctex((g,w,h)=>{g.fillStyle='#8a8a8a';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle='rgba(0,0,0,'+Math.random()*.25+')';g.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)}},64,64);
let dcf=0;
function dial(g,cx,cy,r,v,max,ticks,red,col){g.save();
 g.lineWidth=5;g.strokeStyle='rgba(110,150,180,.18)';g.beginPath();g.arc(cx,cy,r,.75*Math.PI,2.25*Math.PI);g.stroke();
 for(let i=0;i<=ticks;i++){const a=.75*Math.PI+1.5*Math.PI*i/ticks,len=i%2?5:9;
  g.strokeStyle=red&&i>=ticks-red?'#ff4a4a':'rgba(190,215,235,.72)';g.lineWidth=i%2?2:3;
  g.beginPath();g.moveTo(cx+Math.cos(a)*(r-6),cy+Math.sin(a)*(r-6));g.lineTo(cx+Math.cos(a)*(r-6-len),cy+Math.sin(a)*(r-6-len));g.stroke()}
 const a=.75*Math.PI+1.5*Math.PI*Math.min(1,Math.max(0,v/max));
 g.strokeStyle=col;g.lineWidth=4;g.lineCap='round';g.shadowColor=col;g.shadowBlur=12;
 g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*(r-18),cy+Math.sin(a)*(r-18));g.stroke();
 g.shadowBlur=0;g.fillStyle='#0a1018';g.beginPath();g.arc(cx,cy,9,0,7);g.fill();g.strokeStyle=col;g.lineWidth=2.5;g.stroke();g.restore()}
function limSign(g,x,y,r,n){g.save();g.fillStyle='#ffffff';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#d62828';g.lineWidth=r*.3;g.beginPath();g.arc(x,y,r*.84,0,7);g.stroke();g.fillStyle='#111111';g.font='bold '+Math.round(r*(String(n).length>2?.66:.92))+'px sans-serif';g.textAlign='center';g.fillText(n,x,y+r*.32);g.restore()}
function drawCl(bl){if((dcf^=1))return;
 const g=clx,kmh=Math.abs(pl.v)*3.6,W=512,H=256;
 const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0e1823');bg.addColorStop(.5,'#070d13');bg.addColorStop(1,'#03060a');g.fillStyle=bg;g.fillRect(0,0,W,H);
 const glow=g.createRadialGradient(256,148,10,256,148,250);glow.addColorStop(0,'rgba(52,124,180,.16)');glow.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=glow;g.fillRect(0,0,W,H);
 dial(g,106,150,82,kmh,160,16,3,'#ffb545');
 dial(g,406,150,82,Math.max(0,pl.rpm),7000,16,3,'#63d3ff');
 g.textAlign='center';g.font='bold 12px sans-serif';g.fillStyle='#6d879d';g.fillText('km/h',106,100);g.fillText('rpm \u00d71000',406,100);
 g.font='bold 22px sans-serif';g.fillStyle='#ffd166';g.fillText(pl.gear<0?'R':'D'+pl.gear,256,46);
 g.font='bold 50px sans-serif';g.fillStyle='#f2f8ff';g.fillText(Math.round(kmh),256,96);
 g.font='bold 12px sans-serif';g.fillStyle='#6d879d';g.fillText('km/h',256,112);
 limSign(g,256,148,19,curLim);
 g.font='27px sans-serif';g.textAlign='center';
 g.fillStyle=IND[0]&&bl?'#ffae1a':'#1b2530';g.fillText('\u25C0',196,44);
 g.fillStyle=IND[1]&&bl?'#ffae1a':'#1b2530';g.fillText('\u25B6',316,44);
 g.font='bold 11px sans-serif';
 if(hp<45){g.fillStyle=bl?'#ff5252':'rgba(255,82,82,.3)';g.fillText('CAR DAMAGED',256,18)}
 else if(fuel<18){g.fillStyle=bl?'#ffb020':'rgba(255,176,32,.34)';g.fillText('LOW FUEL',256,18)}
 else if(CR.on){g.fillStyle='#34d399';g.fillText('CRUISE '+(CR.auto?'AUTO':Math.round(CR.v*3.6)),256,18)}
 const bar=(x,y,w,v,c1,c2)=>{g.fillStyle='#0d1922';g.fillRect(x,y,w,9);const gr=g.createLinearGradient(x,0,x+w,0);gr.addColorStop(0,c1);gr.addColorStop(1,c2);g.fillStyle=gr;g.fillRect(x+1,y+1,Math.max(0,(w-2)*Math.min(1,Math.max(0,v))),7)};
 g.font='bold 10px sans-serif';g.fillStyle='#6d879d';g.textAlign='left';g.fillText('FUEL',192,196);g.textAlign='right';g.fillText(Math.round(fuel)+'%',320,196);bar(192,200,128,fuel/100,'#ff6b3d','#2fd07a');
 const et=Math.round(78+Math.min(14,pl.rpm/7000*14));
 g.textAlign='left';g.fillStyle='#6d879d';g.fillText('TEMP',192,222);g.textAlign='right';g.fillText(et+'\u00b0C',320,222);bar(192,226,128,(et-50)/55,'#4aa8ff','#ff5a4a');
 g.textAlign='left';g.font='bold 11px sans-serif';g.fillStyle='#546e83';g.fillText('ODO '+Math.round(ODO).toLocaleString('en-IN'),20,32);
 g.textAlign='right';const dd=new Date();g.fillText(String(dd.getHours()).padStart(2,'0')+':'+String(dd.getMinutes()).padStart(2,'0'),492,32);
 CLT.needsUpdate=true;
 const q=inx,QW=448,QH=256,d=new Date();
 const qb=q.createLinearGradient(0,0,0,QH);qb.addColorStop(0,'#0e2638');qb.addColorStop(1,'#050d15');q.fillStyle=qb;q.fillRect(0,0,QW,QH);
 q.fillStyle='rgba(90,180,240,.13)';q.fillRect(0,0,QW,46);
 q.textAlign='left';q.font='bold 25px sans-serif';q.fillStyle='#eaf6ff';q.fillText(String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),14,32);
 limSign(q,116,23,15,curLim);
 q.textAlign='right';q.font='bold 14px sans-serif';q.fillStyle='#8fc6ea';q.fillText(['CLEAR','RAIN','FOG'][wx]+(night?' \u00b7 NIGHT':' \u00b7 DAY'),QW-14,30);
 q.textAlign='center';q.font='bold 21px sans-serif';q.fillStyle='#ffffff';q.fillText(roadName(),QW/2,76);
 q.strokeStyle='rgba(110,170,220,.22)';q.lineWidth=1;q.beginPath();q.moveTo(14,88);q.lineTo(QW-14,88);q.stroke();
 const n=RT&&RT.ins&&RT.ins.length?RT.ins[0]:null;
 if(trip){
  if(n){const parts=n.txt.split(' onto ');
   q.textAlign='center';q.font='bold 62px sans-serif';q.fillStyle='#3fd8ff';q.fillText(/left/.test(n.txt)?'\u2190':'\u2192',54,170);
   q.textAlign='left';q.font='bold 20px sans-serif';q.fillStyle='#ffffff';q.fillText(parts[0],98,126);
   q.font='15px sans-serif';q.fillStyle='#9fc0d8';q.fillText(parts[1]||('to '+(trip.stage?trip.t[0]:trip.f[0])),98,150);
   q.textAlign='right';q.font='bold 30px sans-serif';q.fillStyle='#ffd166';q.fillText(Math.round(Math.hypot(n.x-pl.x,n.z-pl.z))+' m',QW-16,152)}
  else{q.textAlign='center';q.font='bold 20px sans-serif';q.fillStyle='#3fd8ff';q.fillText('Continue to '+(trip.stage?trip.t[0]:trip.f[0]),QW/2,130);
   q.font='bold 32px sans-serif';q.fillStyle='#ffd166';q.fillText(Math.round(trip.d||0)+' m',QW/2,170)}
  q.textAlign='left';q.font='bold 11px sans-serif';q.fillStyle='#7fa0b8';q.fillText(trip.stage?'METER':'EST. FARE',14,206);
  q.font='bold 24px sans-serif';q.fillStyle=trip.stage?'#34d399':'#ffd166';q.fillText('\u20b9'+Math.round(trip.stage?meterFare(trip):trip.fare),14,232);
  q.textAlign='right';q.font='bold 11px sans-serif';q.fillStyle='#7fa0b8';q.fillText('WALLET',QW-14,206);
  q.font='bold 24px sans-serif';q.fillStyle='#eaf6ff';q.fillText('\u20b9'+Math.round(wallet),QW-14,232);
  q.textAlign='left';q.font='bold 12px sans-serif';q.fillStyle='#9fc0d8';
  q.fillText(trip.stage?((trip.dist*.002).toFixed(1)+' km \u00b7 '+(trip.surge>1?'\u26a1'+trip.surge+'\u00d7':'normal')+(trip.rush?' \u00b7 RUSH':'')):('Pickup \u00b7 '+Math.max(0,Math.ceil(trip.pt))+'s \u00b7 '+trip.name),14,252)}
 else{q.textAlign='center';q.font='bold 26px sans-serif';q.fillStyle='#3fd8ff';q.fillText(mode===2?'WAITING FOR BOOKINGS':'FREE DRIVE',QW/2,142);
  q.font='14px sans-serif';q.fillStyle='#9fc0d8';q.fillText(mode===2?(isMobile?'Tap a fare on the left':'Accept a booking on the right panel'):'Explore Bengaluru \u00b7 M for the map',QW/2,170);
  q.textAlign='left';q.font='bold 11px sans-serif';q.fillStyle='#7fa0b8';q.fillText('WALLET',14,206);
  q.font='bold 24px sans-serif';q.fillStyle='#eaf6ff';q.fillText('\u20b9'+Math.round(wallet),14,232);
  q.textAlign='left';q.font='bold 12px sans-serif';q.fillStyle='#9fc0d8';q.fillText(tN?('Avg rating '+(tSum/tN).toFixed(1)+' \u00b7 '+tN+' trips'):'No trips yet',14,252)}
 INFT.needsUpdate=true}
function sh(pts){const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));return s}
function mkTaxi(){
 const g=new THREE.Group(),body=new THREE.Group(),ext=new THREE.Group(),int=new THREE.Group();body.add(ext,int);g.add(body);
 const W=new THREE.MeshPhysicalMaterial({color:'#f6f6f1',roughness:.28,metalness:.25,clearcoat:1,clearcoatRoughness:.06}),D=M('#16181d'),CH=new THREE.MeshStandardMaterial({color:'#e2e6ea',roughness:.16,metalness:1}),
  GL=new THREE.MeshStandardMaterial({color:'#1a2634',roughness:.05,metalness:.85,transparent:true,opacity:.55,side:THREE.DoubleSide,envMapIntensity:1.5}),YP=(()=>{const c=document.createElement('canvas');c.width=128;c.height=32;const g=c.getContext('2d');g.fillStyle='#f2c200';g.fillRect(0,0,128,32);g.strokeStyle='#222222';g.lineWidth=2;g.strokeRect(2,2,124,28);g.fillStyle='#111111';g.font='bold 19px sans-serif';g.textAlign='center';g.fillText('KA 01 TX 0709',64,23);return new THREE.MeshBasicMaterial({map:CT(c)})})()

 const e=(w,h,l,m,x,y,z)=>bx(w,h,l,m,x,y,z,ext),n=(w,h,l,m,x,y,z)=>bx(w,h,l,m,x,y,z,int);
 /* shell: Innova-style MPV side profile extruded across the width */
 const sg=new THREE.ExtrudeGeometry(sh([[-2.37,.5],[-2.37,1.12],[-2.28,1.68],[-2.1,1.78],[.35,1.78],[1.05,1.18],[2.1,1.08],[2.37,.98],[2.37,.5]]),{depth:1.7,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:2});
 sg.translate(0,0,-.85);sg.rotateY(-Math.PI/2);ext.add(new THREE.Mesh(sg,W));
 /* glass: three side windows per side, windshield, rear glass */
 [[[-.4,1.34],[-.4,1.74],[.3,1.74],[.82,1.34]],[[-1.4,1.34],[-1.4,1.74],[-.48,1.74],[-.48,1.34]],[[-2.2,1.34],[-2.25,1.66],[-2.08,1.74],[-1.48,1.74],[-1.48,1.34]]].forEach(p=>[1,-1].forEach(s=>{const m=new THREE.Mesh(new THREE.ShapeGeometry(sh(p)),GL);m.rotation.y=-Math.PI/2;m.position.x=s*.93;ext.add(m)}));
 const ws=new THREE.Mesh(new THREE.PlaneGeometry(1.62,.92),GL);ws.rotation.x=-.863;ws.position.set(0,1.545,.752);ext.add(ws);
 const rg=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.45),GL);rg.rotation.y=Math.PI;rg.position.set(0,1.42,-2.41);ext.add(rg);
 /* front: grille, lamps, indicators, fog lamps, bumpers, plates */
 e(1.05,.3,.08,D,0,.84,2.45);[.93,.77].forEach(y=>e(1.1,.04,.1,CH,0,y,2.46));[1,-1].forEach(s=>e(.04,.34,.1,CH,s*.53,.85,2.46));
 [1,-1].forEach(s=>{e(.46,.26,.06,D,s*.66,.88,2.415);e(.4,.19,.03,CH,s*.66,.88,2.447);e(.36,.15,.04,HLm,s*.66,.88,2.462);e(.14,.09,.05,D,s*.5,.88,2.44);e(.16,.09,.05,s>0?INL:INR,s*.86,.72,2.435);e(.13,.11,.04,HLm,s*.6,.56,2.455);
  e(.3,.4,.06,TLm,s*.78,1.02,-2.435);e(.06,.34,.3,TLm,s*.93,1.02,-2.3);e(.16,.08,.05,s>0?INL:INR,s*.78,.78,-2.445);e(.14,.09,.04,RVm,s*.55,.6,-2.455)});
 e(1.86,.26,.12,D,0,.55,2.43);e(1.0,.05,.1,CH,0,.46,2.48);e(.5,.12,.02,YP,0,.64,2.5);e(1.86,.28,.1,D,0,.58,-2.46);e(.5,.12,.02,YP,0,.72,-2.51);
 e(1.5,.05,.2,W,0,1.86,-2.25);e(.5,.04,.03,TLm,0,1.83,-2.36);
 /* sides: door shut lines, handles, chrome beltline, sills, roof rails, mirrors */
 [1,-1].forEach(s=>{[.95,-.45,-1.45].forEach(z=>e(.012,.72,.025,D,s*.925,1,z));[.4,-.6].forEach(z=>e(.02,.04,.18,CH,s*.93,1.2,z));e(.02,.025,3.5,CH,s*.93,1.3,-.35);e(.04,.12,3,D,s*.925,.52,0);e(.04,.05,2.8,CH,s*.7,1.88,-.9);
  bx(.12,.14,.22,W,s*1.04,1.28,.95,ext);bx(.03,.03,.12,s>0?INL:INR,s*1.1,1.3,.95,ext)});
 const c2=document.createElement('canvas');c2.width=128;c2.height=48;const x2=c2.getContext('2d');x2.fillStyle='#f5c518';x2.fillRect(0,0,128,48);x2.fillStyle='#111';x2.font='bold 34px sans-serif';x2.textAlign='center';x2.fillText('TAXI',64,38);
 e(.62,.18,.22,new THREE.MeshBasicMaterial({map:CT(c2)}),0,1.95,.1);e(.07,.1,.2,D,0,1.9,-1.4);
 /* finish: rubber window seals, pillars, door decals, mud flaps, exhaust, antenna, grille slats */
 const RB=new THREE.MeshStandardMaterial({color:'#15161a',roughness:.96});
 [[[-.4,1.34],[-.4,1.74],[.3,1.74],[.82,1.34]],[[-1.4,1.34],[-1.4,1.74],[-.48,1.74],[-.48,1.34]],[[-2.2,1.34],[-2.25,1.66],[-2.08,1.74],[-1.48,1.74],[-1.48,1.34]]].forEach(p=>[1,-1].forEach(s=>{
  const cx=p.reduce((a,q)=>a+q[0],0)/p.length,cy=p.reduce((a,q)=>a+q[1],0)/p.length;
  const m=new THREE.Mesh(new THREE.ShapeGeometry(sh(p.map(q=>[cx+(q[0]-cx)*1.06,cy+(q[1]-cy)*1.08]))),RB);
  m.rotation.y=-Math.PI/2;m.position.x=s*.921;ext.add(m)}));
 [1,-1].forEach(s=>{e(.012,.4,.11,RB,s*.919,1.54,-.44);e(.012,.4,.11,RB,s*.919,1.54,-1.47)});
 const c3=document.createElement('canvas');c3.width=180;c3.height=60;const x3=c3.getContext('2d');x3.fillStyle='#f5c518';x3.fillRect(0,0,180,60);x3.fillStyle='#111111';x3.font='bold 34px sans-serif';x3.textAlign='center';x3.fillText('TAXI',90,44);
 [1,-1].forEach(s=>{const d3=new THREE.Mesh(new THREE.PlaneGeometry(.34,.115),new THREE.MeshBasicMaterial({map:CT(c3)}));d3.rotation.y=s>0?Math.PI/2:-Math.PI/2;d3.position.set(s*.929,1.02,.62);ext.add(d3)});
 [1.02,-1.96].forEach(z=>[1,-1].forEach(s=>e(.02,.24,.3,D,s*.88,.26,z)));
 const ex2=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,.18,10),CH);ex2.rotation.x=Math.PI/2;ex2.position.set(.55,.34,-2.5);ext.add(ex2);
 bx(.016,.34,.016,D,.62,1.95,-1.92,ext);
 [.66,.72,.78,.84,.9,.96].forEach(y=>e(.98,.014,.05,M('#0b0c0e'),0,y,2.49));
 e(1.72,.09,.1,D,0,.42,2.41);e(1.15,.04,.06,CH,0,.37,2.45);
 /* wheel-arch lips, screen trim, mirrors, cowl */
 [[1.5],[-1.5]].forEach(([z])=>[1,-1].forEach(s=>{const a=new THREE.Mesh(new THREE.TorusGeometry(.47,.035,6,16,Math.PI),D);a.position.set(s*.925,.4,z);a.rotation.y=Math.PI/2;a.castShadow=true;ext.add(a)}));
 /* wheel-arch recesses (dark insets behind each wheel) */
 [1.5,-1.5].forEach(z=>[1,-1].forEach(s=>e(.18,.42,.28,M('#0a0b0d'),s*.92,.42,z)));
 const wf=new THREE.Mesh(new THREE.PlaneGeometry(1.72,.99),RB);wf.rotation.x=-.863;wf.position.set(0,1.545,.74);ext.add(wf);
 const rf=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.56),RB);rf.rotation.y=Math.PI;rf.position.set(0,1.42,-2.402);ext.add(rf);
 [1,-1].forEach(s=>{e(.055,.055,.96,RB,s*.9,1.48,.72).rotation.x=.71});
 e(1.6,.05,.14,RB,0,1.15,1.04);
 const MG2=new THREE.MeshStandardMaterial({color:'#1b2733',metalness:.9,roughness:.06});
 [1,-1].forEach(s=>{bx(.1,.115,.016,MG2,s*1.04,1.28,.836,ext);bx(.035,.035,.16,D,s*.98,1.28,.95,ext)});
 /* wheels: arch, tyre, alloy rim with spokes (spin group) inside a steer group */
 const wh=[],yw=[];
 [[1,1.5],[-1,1.5],[1,-1.5],[-1,-1.5]].forEach((p,i)=>{const ar=new THREE.Mesh(new THREE.CylinderGeometry(.44,.44,.05,18),D);ar.rotation.z=Math.PI/2;ar.position.set(p[0]*.925,.38,p[1]);ext.add(ar);
  const y=new THREE.Group(),s=new THREE.Group(),t=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.24,18),M('#0d0d0f')),r=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.25,16),CH);
  t.rotation.z=r.rotation.z=Math.PI/2;s.add(t,r);const ox=p[0]>0?1:-1;for(let k=0;k<5;k++){const sp=bx(.27,.035,.42,D,0,0,0,s);sp.rotation.x=k*Math.PI/5;const hi=bx(.28,.012,.18,CH,0,0,0,s);hi.rotation.x=k*Math.PI/5}
  const lip=new THREE.Mesh(new THREE.TorusGeometry(.245,.02,6,20),CH);lip.rotation.y=Math.PI/2;lip.position.x=ox*.125;s.add(lip);const dsc=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.02,18),M('#6b6e73'));dsc.rotation.z=Math.PI/2;dsc.position.x=ox*.04;s.add(dsc);bx(.06,.12,.09,M('#c0392b'),ox*.05,0,.14,y);y.add(s);y.position.set(p[0]*.84,.37,p[1]);g.add(y);wh.push(s);if(i<2)yw.push(y)});
 /* interior: floor, headliner, door cards, A-pillars, dashboard, console, seats */
 const SE=M('#8a7a62'),DK=M('#25262b'),BE=M('#cdc6b4');
 n(1.7,.04,4,DK,0,.5,-.1);n(1.7,.04,2.5,BE,0,1.74,-.9);
 [1,-1].forEach(s=>{n(.04,.45,3.2,DK,s*.84,.82,-.2);const a=n(.055,.055,.95,DK,s*.9,1.48,.72);a.rotation.x=.71});
 const DM=new THREE.MeshStandardMaterial({color:'#2a2b30',roughness:.85,map:GRAIN}),dg=new THREE.ExtrudeGeometry(sh([[.5,.72],[.5,.92],[.6,1.05],[.72,1.2],[.86,1.27],[1.04,1.24],[1.1,1.14],[1.1,.72]]),{depth:1.7,bevelEnabled:false});
 dg.translate(0,0,-.85);dg.rotateY(-Math.PI/2);int.add(new THREE.Mesh(dg,DM));
 n(1.64,.018,.02,M('#5d6874'),0,.915,.505);n(1.7,.26,.04,M('#3a3b41'),0,.70,.515);n(.6,.2,.02,M('#34353a'),.45,.87,.503);n(.14,.03,.04,CH,.45,.79,.512);
 n(.6,.3,.02,DK,-.45,1.16,.61);n(.62,.025,.13,DK,-.45,1.30,.60);n(.4,.2,.05,DK,0,1.12,.52);
 [[-.72,1.12],[.72,1.12],[-.17,1.0],[.17,1.0]].forEach(([x,y])=>{n(.16,.06,.03,M('#1a1a1d'),x,y,.43);for(let k=-1;k<=1;k++)n(.13,.006,.034,M('#555555'),x,y+k*.016,.428)});
 [-.12,0,.12].forEach(x=>{const kn=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.03,10),CH);kn.rotation.x=Math.PI/2;kn.position.set(x,.9,.508);int.add(kn)});
 n(.3,.32,.95,DK,0,.66,.15);n(.28,.07,.4,SE,0,.86,-.12);n(.04,.14,.04,DK,0,.9,.2);const gk2=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),DK);gk2.position.set(0,.99,.2);int.add(gk2);n(.04,.04,.26,DK,.1,.88,.1);
 [1,-1].forEach(s=>{n(.1,.07,.9,BE,s*.8,.92,.1);n(.06,.03,.2,M('#111111'),s*.8,.97,.5)});[-.45,.45].forEach(x=>n(.4,.02,.2,BE,x,1.72,.25));
 n(.03,.1,.03,DK,0,1.7,.3);n(.29,.09,.045,DK,0,1.62,.315);const mr=new THREE.Mesh(new THREE.BoxGeometry(.26,.07,.012),new THREE.MeshStandardMaterial({color:'#c8dce8',metalness:1,roughness:.03,envMapIntensity:2.2}));mr.rotation.y=Math.PI;mr.position.set(0,1.62,.29);int.add(mr);n(.28,.012,.014,M('#1a1a1d'),0,1.62,.282);
 [-.45,.45].forEach(x=>{n(.5,.14,.5,SE,x,.66,-.12);const b=n(.5,.62,.12,SE,x,1.05,-.42);b.rotation.x=-.15;n(.26,.2,.1,SE,x,1.45,-.49)});
 n(1.4,.14,.5,SE,0,.68,-1);const b2=n(1.4,.6,.12,SE,0,1.06,-1.3);b2.rotation.x=-.12;[-.45,0,.45].forEach(x=>n(.26,.2,.1,SE,x,1.45,-1.36));n(1.4,.12,.4,SE,0,.72,-1.78);n(1.4,.5,.1,SE,0,1,-2.02);
 /* right-hand drive steering wheel + instrument cluster */
 const sw=new THREE.Group(),swi=new THREE.Group(),LEA=new THREE.MeshStandardMaterial({color:'#17181b',roughness:.55});swi.add(new THREE.Mesh(new THREE.TorusGeometry(.19,.026,12,32),LEA));
 [0,Math.PI,-Math.PI/2].forEach(a=>{const sp=bx(.04,.19,.024,LEA,0,0,0,swi);sp.rotation.z=a-Math.PI/2;sp.position.set(Math.cos(a)*.113,Math.sin(a)*.113,0);
  const si=bx(.016,.13,.028,CH,0,0,0,swi);si.rotation.z=a-Math.PI/2;si.position.set(Math.cos(a)*.113,Math.sin(a)*.113,.003);
  const cap=bx(.07,.05,.03,CH,Math.cos(a)*.165,Math.sin(a)*.165,.012,swi);cap.rotation.z=a});
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(.062,.062,.05,18),LEA);hub.rotation.x=Math.PI/2;swi.add(hub);[-1,1].forEach(s=>bx(.04,.022,.02,CH,s*.12,-.03,.022,swi));
 const hpc=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.012,16),M('#1e2026'));hpc.rotation.x=Math.PI/2;hpc.position.z=.032;swi.add(hpc);
 const st=new THREE.Mesh(new THREE.TorusGeometry(.19,.0018,4,48),M('#8d7a5e'));st.position.z=.0245;swi.add(st);
 sw.add(swi);sw.position.set(-.45,.98,.42);sw.rotation.x=.41;int.add(sw);
 const col=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,.24,10),DK);col.rotation.x=1.1;col.position.set(-.45,.9,.55);int.add(col);
 /* indicator + wiper stalks */
 [1,-1].forEach(s=>{const st=new THREE.Mesh(new THREE.CylinderGeometry(.012,.014,.22,8),DK);st.rotation.z=s*.6;st.position.set(-.45+s*.12,1.02,.52);int.add(st)});
 /* gear lever */
 const gl=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,.28,10),CH);gl.rotation.x=.35;gl.position.set(.25,.72,.25);int.add(gl);
 const gk2b=new THREE.Mesh(new THREE.SphereGeometry(.032,8,6),M('#1a1a1d'));gk2b.position.set(.25,.86,.18);int.add(gk2b);
 const cl=new THREE.Mesh(new THREE.PlaneGeometry(.54,.27),new THREE.MeshBasicMaterial({map:CLT}));cl.rotation.y=Math.PI;cl.position.set(-.45,1.16,.585);int.add(cl);
 const inf=new THREE.Mesh(new THREE.PlaneGeometry(.32,.19),new THREE.MeshBasicMaterial({map:INFT}));inf.rotation.y=Math.PI;inf.position.set(-.02,1.155,.45);int.add(inf);
 n(.44,.26,.02,DK,0,1.15,.466);n(.06,.2,.08,DK,0,.98,.5);
 const wip=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.32,1.2,1.02);p.rotation.x=.5;bx(.025,.02,.55,DK,0,0,.27,p);int.add(p);return p});
 /* passenger */
 const pax=new THREE.Group();bx(.4,.5,.25,M('#e07a3f'),0,0,0,pax);const hd=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),M('#d9a77a'));hd.position.y=.42;pax.add(hd);pax.position.set(.4,1.02,-1.12);pax.visible=false;int.add(pax);
 const hl=new THREE.SpotLight(0xfff1c8,0,90,.55,.5);hl.decay=0;hl.penumbra=.6;hl.position.set(0,1,2.5);hl.target.position.set(0,.5,24);g.add(hl,hl.target);
 sc.add(g);return{g,body,ext,int,paint:W,wh,yw,hl,sw:swi,pax,wip}}
const tx=mkTaxi(),pl={x:-10,z:70,h:-.1,v:0,vl:0,st:0,r:2.1,gear:1,rpm:900,ay:0,thr:0};tx.paint.envMapIntensity=1.35;
tx.g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
/* ---------- traffic ---------- */
const AI=[];
/* ---------- detailed vehicle models: merged geometry in paint / trim / glass / lamp layers ---------- */
const _o=new THREE.Object3D();
function PT(g,x,y,z,c,rx,ry,rz){_o.position.set(x,y,z);_o.rotation.set(rx||0,ry||0,rz||0);_o.updateMatrix();return[g,_o.matrix.clone(),c]}
function MGeo(parts){const P=[],N=[],C=[];parts.forEach(([g,m,c])=>{const q=g.index?g.toNonIndexed():g.clone();q.applyMatrix4(m);const p=q.attributes.position.array,n=q.attributes.normal.array,col=new THREE.Color(c||'#ffffff');for(let i=0;i<p.length;i+=3){P.push(p[i],p[i+1],p[i+2]);N.push(n[i],n[i+1],n[i+2]);C.push(col.r,col.g,col.b)}});
 const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.Float32BufferAttribute(P,3));r.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));r.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return r}
const BXg=(w,h,l)=>new THREE.BoxGeometry(w,h,l),CYg=(r1,r2,h,s)=>new THREE.CylinderGeometry(r1,r2,h,s||10),SPg=r=>new THREE.SphereGeometry(r,8,6);
function BODY(pts,width,bev){const g=new THREE.ExtrudeGeometry(sh(pts),{depth:width-2*bev,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:2});g.translate(0,0,-(width-2*bev)/2);g.rotateY(-Math.PI/2);return g}
function WHL(x,y,z,r,w){const h=Math.PI/2;return[PT(CYg(r,r,w,14),x,y,z,'#101011',0,0,h),PT(CYg(r*.62,r*.62,w+.02,10),x,y,z,'#b9bec5',0,0,h)]}
function GLZ(z0,y0,z1,y1,w,off){const sz=z1-z0,sy=y1-y0,L=Math.hypot(sz,sy);let nz=-sy/L,ny=sz/L;if(ny<0){nz=-nz;ny=-ny}return PT(BXg(w,.02,L),0,(y0+y1)/2+ny*off,(z0+z1)/2+nz*off,'#ffffff',Math.atan2(y0-y1,z1-z0))}
function pack(o){return{paint:MGeo(o.paint),trim:MGeo(o.trim),glass:o.glass?MGeo(o.glass):null,head:MGeo(o.head),tail:MGeo(o.tail),beacon:o.beacon?MGeo(o.beacon):null}}
function carV(P_,G_,W_,R_,L,wr,wf,wrr,belt,hy,ty,ex){const id=[0,0,0,'#ffffff'];
 const paint=[PT(BODY(P_,1.68,.06),0,0,0,'#ffffff')],trim=[PT(BXg(1.72,.2,.12),0,.5,L,'#16171a'),PT(BXg(1.72,.2,.12),0,.52,-L,'#16171a'),PT(BXg(.7,.14,.05),0,hy-.02,L+.04,'#0e0e10'),PT(BXg(.5,.12,.02),0,.62,L+.1,'#f2f2f2'),PT(BXg(.5,.12,.02),0,.72,-L-.1,'#f2f2f2'),PT(BXg(1.7,.1,L*1.5),0,.4,0,'#16171a')].concat(ex||[]);
 const head=[],tail=[];
 [1,-1].forEach(s=>{trim.push(PT(BXg(.12,.1,.2),s*.97,belt+.1,W_[2]-.1,'#16171a'));[wf,wrr].forEach(z=>{trim.push(PT(CYg(wr+.07,wr+.07,.05,16),s*.86,wr,z,'#0d0d0f',0,0,Math.PI/2),...WHL(s*.8,wr,z,wr,.22))});
  head.push(PT(BXg(.44,.16,.06),s*.62,hy,L+.05,'#ffffff'));tail.push(PT(BXg(.4,.2,.06),s*.6,ty,-L-.05,'#ffffff'))});
 const glass=[PT(BODY(G_,1.72,.01),0,0,0,'#ffffff'),GLZ(W_[0],W_[1],W_[2],W_[3],1.5,.07),GLZ(R_[0],R_[1],R_[2],R_[3],1.45,.05)];
 return pack({paint,trim,glass,head,tail})}
const CARS={
 hatch:()=>carV([[-1.95,.4],[-1.95,1.12],[-1.72,1.38],[.4,1.4],[1.0,.98],[1.88,.9],[1.95,.72],[1.95,.4]],[[-1.64,1],[-1.64,1.2],[-1.52,1.33],[.38,1.35],[.9,1]],[.4,1.4,1,.98],[-1.72,1.38,-1.95,1.15],1.95,.32,1.25,-1.2,1,.78,.95),
 sedan:()=>carV([[-2.15,.4],[-2.15,.98],[-1.85,1.05],[-1.25,1.36],[.5,1.36],[1.05,1],[2.05,.92],[2.15,.78],[2.15,.4]],[[-1.15,1.04],[-1.15,1.2],[-1,1.33],[.48,1.33],[.95,1.04]],[.5,1.36,1.05,1],[-1.25,1.36,-1.85,1.05],2.15,.32,1.4,-1.35,1.04,.8,1),
 suv:()=>carV([[-2.2,.5],[-2.2,1.35],[-2,1.72],[.3,1.72],[.95,1.18],[2.05,1.1],[2.2,.95],[2.2,.5]],[[-2,1.34],[-2.05,1.62],[-1.92,1.7],[.28,1.7],[.82,1.34]],[.3,1.72,.95,1.18],[-2,1.72,-2.2,1.35],2.2,.37,1.45,-1.4,1.35,1,1.2)};
function autoV(){return pack({
 paint:[PT(BODY([[-1.15,1.05],[-1.15,1.62],[-.2,1.7],[.5,1.62],[.85,1.2],[.85,1.05]],1.3,.05),0,0,0,'#ffffff')],
 trim:[PT(BXg(1.3,.5,1.9),0,.62,-.25,'#1b1b1b'),PT(BXg(.6,.5,.8),0,.55,.8,'#1b1b1b'),PT(BXg(1.1,.14,.45),0,.9,-.72,'#3a2a1f'),PT(BXg(.8,.05,.05),0,1.05,.6,'#222222'),PT(BXg(.38,.5,.24),0,1.2,.25,'#6b7a3c'),PT(SPg(.12),0,1.58,.28,'#c99a72'),...WHL(0,.26,1.05,.26,.12),...WHL(.62,.26,-.8,.26,.14),...WHL(-.62,.26,-.8,.26,.14)],
 glass:[PT(BXg(1.1,.5,.03),0,1.33,.8,'#ffffff',-.4)],head:[PT(BXg(.2,.2,.05),0,.88,1.22,'#ffffff')],tail:[PT(BXg(.5,.1,.05),0,.72,-1.24,'#ffffff')]})}
function busV(sc2){return pack({
 paint:[PT(BODY([[-5.2,.55],[-5.2,3.1],[4.8,3.15],[5.2,2.9],[5.3,1],[5.2,.55]],2.5,.08),0,0,0,'#ffffff')],
 trim:[PT(BXg(2.56,.3,10.4),0,.62,0,'#1a1a1c'),PT(BXg(2.57,.14,10.4),0,1.3,0,sc2||'#f2f2f2'),PT(BXg(1.7,.3,3.2),0,3.35,-1.2,'#cfd3d8'),PT(BXg(1.6,.32,.05),0,2.95,5.44,'#ffb000'),PT(BXg(2.4,.24,.2),0,.5,5.38,'#222222'),PT(BXg(2.4,.24,.2),0,.5,-5.3,'#222222'),
  ...[1,-1].flatMap(s=>[PT(BXg(.1,.3,.1),s*1.45,2.6,5.1,'#222222'),...WHL(s*1.05,.5,3.3,.5,.3),...WHL(s*1.05,.5,-3,.5,.3),...WHL(s*1.05,.5,-3.7,.5,.3)])],
 glass:[PT(BXg(2.54,.85,9.2),0,2.25,-.2,'#ffffff'),PT(BXg(2.2,1,.06),0,2.1,5.4,'#ffffff')],
 head:[1,-1].map(s=>PT(BXg(.5,.25,.06),s*.9,.95,5.43,'#ffffff')),tail:[1,-1].map(s=>PT(BXg(.4,.3,.06),s,1.4,-5.4,'#ffffff'))})}
function truckV(c1){return pack({
 paint:[PT(BXg(2.3,1.7,1.9),0,1.5,3,'#ffffff'),PT(BXg(2.2,.9,.8),0,1.05,4.15,'#ffffff')],
 trim:[PT(BXg(2.2,.3,8.4),0,.65,0,'#1c1c1e'),PT(BXg(2.5,2.1,5.6),0,2.15,-.9,c1),PT(BXg(2.52,.14,5.6),0,1.55,-.9,'#f5c518'),PT(BXg(2.52,.14,5.6),0,2.9,-.9,'#f5c518'),PT(BXg(2.3,.3,.3),0,.55,4.62,'#222222'),
  ...[1,-1].flatMap(s=>[...WHL(s*1.05,.5,3.2,.5,.3),...WHL(s*1.05,.5,-1.6,.5,.3),...WHL(s*1.05,.5,-2.6,.5,.3),PT(BXg(.2,.3,.1),s*1.25,2.1,3.9,'#222222')])],
 glass:[PT(BXg(2,.7,.05),0,1.95,3.98,'#ffffff'),PT(BXg(2.32,.6,1),0,1.95,3.1,'#ffffff')],
 head:[1,-1].map(s=>PT(BXg(.4,.25,.06),s*.8,1.05,4.6,'#ffffff')),tail:[1,-1].map(s=>PT(BXg(.4,.3,.06),s,.95,-4.22,'#ffffff'))})}
function bikeV(sc1,hc){return pack({
 paint:[PT(BXg(.3,.22,.5),0,1,.15,'#ffffff')],
 trim:[...WHL(0,.31,.65,.31,.1),...WHL(0,.31,-.62,.31,.1),PT(BXg(.3,.1,.6),0,.86,-.15,'#222222'),PT(BXg(.24,.3,.4),0,.55,0,'#444444'),PT(BXg(.06,.7,.06),0,.65,.62,'#9a9a9a',-.25),PT(BXg(.6,.04,.04),0,1.08,.5,'#222222'),
  PT(BXg(.34,.5,.2),0,1.28,-.08,sc1,.2),PT(SPg(.13),0,1.7,.02,hc),PT(BXg(.12,.5,.14),.2,.85,0,'#2b3445',.3),PT(BXg(.12,.5,.14),-.2,.85,0,'#2b3445',.3),PT(BXg(.07,.45,.07),.2,1.2,.3,sc1,1),PT(BXg(.07,.45,.07),-.2,1.2,.3,sc1,1)],
 glass:null,head:[PT(BXg(.16,.16,.08),0,.98,.76,'#ffffff')],tail:[PT(BXg(.14,.08,.05),0,.88,-.52,'#ffffff')]})}
const BEAC=Bm('#ff2020'),SEDP=[[[-2.15,.4],[-2.15,.98],[-1.85,1.05],[-1.25,1.36],[.5,1.36],[1.05,1],[2.05,.92],[2.15,.78],[2.15,.4]],[[-1.15,1.04],[-1.15,1.2],[-1,1.33],[.48,1.33],[.95,1.04]],[.5,1.36,1.05,1],[-1.25,1.36,-1.85,1.05]];
CARS.cab=()=>carV(SEDP[0],SEDP[1],SEDP[2],SEDP[3],2.15,.32,1.4,-1.35,1.04,.8,1,[PT(BXg(.6,.16,.22),0,1.45,.1,'#f5c518')]);
const VANP=[[[-1.75,.4],[-1.75,1.6],[-1.6,1.68],[.75,1.68],[.95,1.5],[1.55,1.28],[1.72,1.05],[1.72,.4]],[[-1.5,1],[-1.5,1.55],[.7,1.6],[.88,1.45],[.88,1]],[.85,1.62,1.5,1.3],[-1.6,1.66,-1.75,1.5]];
function vanV(){return carV(VANP[0],VANP[1],VANP[2],VANP[3],1.72,.3,1.15,-1,1,.85,1.05)}
function ambV(){const b=carV(VANP[0],VANP[1],VANP[2],VANP[3],1.72,.3,1.15,-1,1,.85,1.05,[PT(BXg(1.72,.14,3.2),0,1,0,'#c0392b'),PT(BXg(.9,.1,.22),0,1.74,.3,'#222222'),...[1,-1].flatMap(s=>[PT(BXg(.02,.5,.16),s*.86,1.25,-.3,'#c0392b'),PT(BXg(.02,.16,.5),s*.86,1.25,-.3,'#c0392b')])]);
 b.beacon=MGeo([PT(BXg(.36,.12,.2),-.2,1.8,.3,'#ffffff'),PT(BXg(.36,.12,.2),.2,1.8,.3,'#ffffff')]);return b}
function pickupV(cg){return pack({
 paint:[PT(BXg(1.7,1,1.5),0,1.3,.9,'#ffffff'),PT(BXg(1.65,.6,.9),0,.95,1.9,'#ffffff')],
 trim:[PT(BXg(1.75,.2,4.4),0,.55,-.05,'#1c1c1e'),PT(BXg(1.7,.1,1.9),0,.85,-1.15,'#3a3a3e'),PT(BXg(.08,.42,1.9),.85,1.1,-1.15,'#d0d3d8'),PT(BXg(.08,.42,1.9),-.85,1.1,-1.15,'#d0d3d8'),PT(BXg(1.7,.42,.08),0,1.1,-2.1,'#d0d3d8'),PT(BXg(1.7,.42,.08),0,1.1,-.2,'#d0d3d8'),PT(BXg(1.4,.7,1.3),0,1.3,-1.2,cg),PT(BXg(1.7,.22,.18),0,.5,2.38,'#222222'),
  ...[1,-1].flatMap(s=>[...WHL(s*.8,.34,1.6,.34,.22),...WHL(s*.8,.34,-1.4,.34,.22)])],
 glass:[PT(BXg(1.5,.5,.04),0,1.55,1.68,'#ffffff',-.3),PT(BXg(1.72,.4,.9),0,1.55,.85,'#ffffff')],
 head:[1,-1].map(s=>PT(BXg(.35,.16,.06),s*.6,.95,2.22,'#ffffff')),tail:[1,-1].map(s=>PT(BXg(.3,.18,.06),s*.7,.9,-2.12,'#ffffff'))})}
function scooterV(sc1,hc){return pack({
 paint:[PT(BXg(.38,.5,.7),0,.65,-.25,'#ffffff'),PT(BXg(.34,.3,.4),0,.55,.55,'#ffffff')],
 trim:[...WHL(0,.22,.62,.22,.1),...WHL(0,.22,-.58,.22,.1),PT(BXg(.34,.06,.55),0,.38,.12,'#222222'),PT(BXg(.3,.1,.5),0,.95,-.3,'#222222'),PT(BXg(.5,.04,.04),0,1.05,.5,'#222222'),PT(BXg(.05,.65,.05),0,.65,.6,'#9a9a9a',-.2),
  PT(BXg(.32,.5,.2),0,1.3,-.02,sc1,.1),PT(SPg(.12),0,1.72,.02,hc),PT(BXg(.12,.45,.14),.15,.8,.15,'#2b3445',.5),PT(BXg(.12,.45,.14),-.15,.8,.15,'#2b3445',.5),PT(BXg(.06,.4,.06),.2,1.2,.3,sc1,1),PT(BXg(.06,.4,.06),-.2,1.2,.3,sc1,1)],
 glass:null,head:[PT(BXg(.14,.14,.06),0,.95,.7,'#ffffff')],tail:[PT(BXg(.14,.06,.05),0,.9,-.62,'#ffffff')]})}
const VC={},PMc={},TRM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.2}),GLs=new THREE.MeshStandardMaterial({color:'#1b2430',roughness:.05,metalness:.85,transparent:true,opacity:.62,envMapIntensity:1.6}),TLA=Bm('#b01c1c');
const HORNt=ctex((g,w,h)=>{g.fillStyle='#e6c229';g.fillRect(0,0,w,h);g.fillStyle='#b01c1c';g.font='bold 30px sans-serif';g.textAlign='center';g.fillText('HORN OK PLEASE',w/2,h*.62)},256,64);
const SHIRT=['#3b82f6','#e07a3f','#2ecc71','#c0392b','#ecf0f1'],HEL=['#111111','#c0392b','#f1c40f','#2c6bb3'],PAINT=['#f4f4f0','#f4f4f0','#c9ccd1','#8c9096','#c0392b','#2c6bb3','#1f2937','#7a1f1f'];
function mkAI(t){const g=new THREE.Group();let k=t,b,pc;
 if(t==='truck'){const c=pick(['#e17055','#0984e3','#00b894']);k+=c;b=VC[k]||(VC[k]=truckV(c));pc=pick(['#d63031','#1f4fa0','#f4f4f0'])}
 else if(t==='bike'){const s=pick(SHIRT),h=pick(HEL);k+=s+h;b=VC[k]||(VC[k]=bikeV(s,h));pc=pick(PAINT)}
 else if(t==='scooter'){const s=pick(SHIRT),h=pick(HEL);k+=s+h;b=VC[k]||(VC[k]=scooterV(s,h));pc=pick(['#c0392b','#2c6bb3','#f4f4f0','#8c9096','#1f7a4d'])}
 else if(t==='pickup'){const c=pick(['#e8d27a','#c9ccd1','#7a8fa6']);k+=c;b=VC[k]||(VC[k]=pickupV(c));pc=pick(['#f4f4f0','#f4f4f0','#c0392b','#2c6bb3'])}
 else if(t==='ambulance'){b=VC[k]||(VC[k]=ambV());pc='#f7f7f4'}
 else if(t==='school'){b=VC[k]||(VC[k]=busV('#111111'));pc='#f4c20d'}
 else if(t==='van'){b=VC[k]||(VC[k]=vanV());pc=pick(['#f4f4f0','#f4f4f0','#c9ccd1','#2c6bb3'])}
 else if(t==='cab'){b=VC[k]||(VC[k]=CARS.cab());pc=pick(['#f4f4f0','#f4f4f0','#f5c518'])}
 else{b=VC[k]||(VC[k]=t==='auto'?autoV():t==='bus'?busV():CARS[t]());pc=t==='auto'?pick(['#f4c20d','#f4c20d','#1f9d55']):t==='bus'?pick(['#1f4fa0','#1f4fa0','#c0392b']):pick(PAINT)}
 const pm=PMc[pc]||(PMc[pc]=new THREE.MeshPhysicalMaterial({color:pc,roughness:.35,metalness:.35,clearcoat:.7,clearcoatRoughness:.15,envMapIntensity:1.2}));
 [[b.paint,pm],[b.trim,TRM],[b.glass,GLs],[b.head,HLm],[b.tail,TLA],[b.beacon,BEAC]].forEach(([geo,m],i)=>{if(!geo)return;const o=new THREE.Mesh(geo,m);o.castShadow=i<2;g.add(o)});
 if(t==='truck'){const hp=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.5),new THREE.MeshBasicMaterial({map:HORNt}));hp.position.set(0,1.5,-3.73);hp.rotation.y=Math.PI;g.add(hp)}
 sc.add(g);return g}
const VD={hatch:{hw:.85,hl:1.95,v:[13,19]},sedan:{hw:.85,hl:2.15,v:[13,20]},suv:{hw:.92,hl:2.2,v:[12,18]},auto:{hw:.7,hl:1.4,v:[9,13]},bus:{hw:1.3,hl:5.3,v:[11,15]},truck:{hw:1.3,hl:4.2,v:[10,13]},bike:{hw:.35,hl:1,v:[15,22]},
 scooter:{hw:.35,hl:.95,v:[10,15]},van:{hw:.85,hl:1.75,v:[12,18]},pickup:{hw:.85,hl:2.2,v:[9,13]},ambulance:{hw:.9,hl:2.4,v:[16,22]},school:{hw:1.3,hl:5.3,v:[10,14]},cab:{hw:.85,hl:2.15,v:[13,20]}};
const VW=['hatch','hatch','hatch','sedan','sedan','suv','auto','auto','auto','bike','bike','bus','truck','scooter','scooter','van','pickup','cab','cab','ambulance','school'];
function obb(ax,az,ay,ahw,ahl,bx,bz,by,bhw,bhl){
 const af=[Math.sin(ay),Math.cos(ay)],al=[Math.cos(ay),-Math.sin(ay)],bf=[Math.sin(by),Math.cos(by)],bl=[Math.cos(by),-Math.sin(by)],dx=ax-bx,dz=az-bz;let best=1e9,nx=0,nz=0;
 for(const u of[af,al,bf,bl]){const ra=ahl*Math.abs(af[0]*u[0]+af[1]*u[1])+ahw*Math.abs(al[0]*u[0]+al[1]*u[1]),rb=bhl*Math.abs(bf[0]*u[0]+bf[1]*u[1])+bhw*Math.abs(bl[0]*u[0]+bl[1]*u[1]),dd=dx*u[0]+dz*u[1],ov=ra+rb-Math.abs(dd);if(ov<=0)return null;if(ov<best){best=ov;const s=dd<0?-1:1;nx=u[0]*s;nz=u[1]*s}}
 return{nx,nz,d:best}}

function respawn(a,far){
 if(!a.e)Object.assign(a,{e:EDG[0],s:20,d:1,v:0,idle:0,turn:0,nx:null,nnd:null,x:0,z:0,yaw:0});
 for(let t=0;t<14;t++){const e=pick(EDG),s=rnd(0,e.len),d=Math.random()<.5?1:-1,q=at(e,s),dd=Math.hypot(q[0]-pl.x,q[1]-pl.z);
  if(far&&(dd<90||dd>320))continue;if(dd<35)continue;
  Object.assign(a,{e,s,d,v:a.vm*.85,idle:0,turn:0,nx:null,nnd:null,x:q[0],z:q[1],yaw:Math.atan2(q[2]*d,q[3]*d)});return}}
for(let i=0;i<36;i++){const t=pick(VW),d=VD[t],a={t,m:mkAI(t),vm:rnd(d.v[0],d.v[1]),r:d.hl,hw:d.hw,hl:d.hl};respawn(a,true);AI.push(a)}
/* choose the next edge before the junction so the car can brake for the angle
   instead of discovering the turn only when it is already on top of it */
function nextTurn(a,nd,e,fx,fz){
 const opts=nd.eds.filter(q=>q.e!==e),o=opts.length?pick(opts):nd.eds[0];
 const dot=Math.max(-1,Math.min(1,fx*o.out[0]+fz*o.out[1]));
 return{o,ang:Math.acos(dot)}
}
function stepAI(a,dt){
 const e=a.e,rem=a.d>0?e.len-a.s:a.s,nd=a.d>0?e.nb:e.na,fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
 let tv=a.vm*(e.w>=14?1.12:e.w<=10?.82:1);
 const chk=o=>{if(o===a)return;const dx=o.x-a.x,dz=o.z-a.z,ah=dx*fx+dz*fz;if(ah<=0||ah>a.r+o.r+22)return;if(Math.abs(dx*fz-dz*fx)<3.2){const g=a.r+o.r+4;tv=Math.min(tv,Math.max(0,(ah-g)*1.6))}};
 AI.forEach(chk);chk(pl);PD.forEach(p=>{if(p.mv)chk(p)});
 const D0=nd.R+3.5+a.hl;
 if(nd.eds.length>=2){
  if(!a.nx||a.nnd!==nd){a.nx=nextTurn(a,nd,e,fx,fz);a.nnd=nd}
  /* target speed for the angle: a sharp left/right slows to ~22 km/h, a gentle
     merge keeps 43 km/h. Braking is spread over the approach so it never dumps
     all of the speed in the last few metres. */
  const vt=a.nx.ang>1.5?6:a.nx.ang>.6?9:99;
  if(vt<99&&rem<D0+vt*3+8)tv=Math.min(tv,vt+Math.max(0,rem-D0)*.6);
 }
 if(nd.eds.length>=3){const o=nd.eds.find(q=>q.e===e),st=sg(nd,o.ph);if(st!=='g'&&rem>D0-1&&(st==='r'||rem-D0>10))tv=Math.min(tv,Math.max(0,(rem-D0)*1.2))}
 if(a.turn>0){a.turn-=dt;tv=Math.min(tv,a.tv||11)}
 a.v+=Math.max(-20*dt,Math.min(9*dt,tv-a.v));a.s+=a.d*a.v*dt;
 if(a.d>0?a.s>=e.len:a.s<=0){
  const {o,ang}=a.nx||nextTurn(a,nd,e,fx,fz);
  a.turn=Math.max(.55,Math.min(1.9,ang*1.15));a.tv=ang>1.5?6:ang>.6?9:99;
  a.e=o.e;a.d=o.dir;a.s=o.dir>0?0:o.e.len;a.nx=null;a.nnd=null}
 const q=at(a.e,a.s),tx=q[2]*a.d,tz=q[3]*a.d,ln=a.e.w*.25;
 const blend=a.turn>0?4.2:6;
 a.x+=(q[0]+tz*ln-a.x)*Math.min(1,dt*blend);a.z+=(q[1]-tx*ln-a.z)*Math.min(1,dt*blend);
 let dy=Math.atan2(tx,tz)-a.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
 const yr=(a.turn>0?3.2:4.2)*dt;a.yaw+=Math.max(-yr,Math.min(yr,dy*Math.min(1,dt*8)));a.m.position.set(a.x,0,a.z);a.m.rotation.y=a.yaw;
 if(a.v<.3)a.idle+=dt;else a.idle=0;if(a.idle>25||Math.hypot(a.x-pl.x,a.z-pl.z)>380)respawn(a,true)}
function pedStep(dt){for(const p of PD){p.w-=dt;p.hc-=dt;
 if(!p.mv){if(p.w<=0&&redLeft(p.nd,p.ph)>p.cw/1.3+2)p.mv=1}
 else{const tg=p.ti?p.b:p.a,dx=tg[0]-p.x,dz=tg[1]-p.z,d=Math.hypot(dx,dz),sp=1.35*dt;if(d<=sp){p.x=tg[0];p.z=tg[1];p.mv=0;p.ti^=1;p.w=rnd(2,7)}else{p.x+=dx/d*sp;p.z+=dz/d*sp}}}}
function sigCheck(){
 const fx=Math.sin(pl.h),fz=Math.cos(pl.h),vs=pl.vs||(pl.vs=new Map());
 for(const nd of SIGS){const d=Math.hypot(nd.x-pl.x,nd.z-pl.z);if(d>nd.R+14){vs.set(nd,99);continue}
  const pd=vs.get(nd)||99;vs.set(nd,d);
  if(pd>nd.R+3.5&&d<=nd.R+3.5&&pl.v>4){let bo=null,bv=.55;for(const o of nd.eds){const k=-(o.out[0]*fx+o.out[1]*fz);if(k>bv){bv=k;bo=o}}
   if(bo&&sg(nd,bo.ph)==='r'&&clk-(pl.vt||-9)>6){pl.vt=clk;if(trip&&trip.stage)trip.viol++;if(mode===2)wallet=Math.max(0,wallet-60);toast('Red light jumped!'+(mode===2?' Fine -\u20B960':''));tone(300,.3,'sawtooth',.08)}}}
 for(const p of PD){const dx=p.x-pl.x,dz=p.z-pl.z,lx=dx*Math.cos(pl.h)-dz*Math.sin(pl.h),lz=dx*Math.sin(pl.h)+dz*Math.cos(pl.h);if(p.hc<=0&&Math.abs(lx)<1.2&&Math.abs(lz)<2.7&&Math.abs(pl.v)>1.5){p.hc=3;hurt(6);if(mode===2)wallet=Math.max(0,wallet-100);toast('You hit a pedestrian!'+(mode===2?' -\u20B9100':''))}}}
function sigDraw(){
 sigLamps();BEAC.color.set(Math.floor(performance.now()/220)%2?'#2a6bff':'#ff2020');
 pedDraw();pxDraw()}
function sigAhead(){const fx=Math.sin(pl.h),fz=Math.cos(pl.h);let best=null,bd=95;
 for(const nd of SIGS){const dx=nd.x-pl.x,dz=nd.z-pl.z,d=Math.hypot(dx,dz);if(d<bd&&d>2&&dx*fx+dz*fz>d*.75){let bo=null,bv=-2;for(const o of nd.eds){const v=-(o.out[0]*fx+o.out[1]*fz);if(v>bv){bv=v;bo=o}}if(bv>.6){bd=d;best={nd,o:bo,d}}}}return best}
function sigHud(){const s=sigAhead(),el=$('sg');if(!s){el.style.display='none';return}const st=sg(s.nd,s.o.ph);el.style.display='block';el.innerHTML='<i style="background:'+(st==='g'?'#22d36a':st==='y'?'#ffb020':'#ff2a2a')+'"></i>Signal '+Math.round(s.d)+' m \u00b7 '+Math.ceil(sigLeft(s.nd,s.o.ph))+' s'}
/* ---------- markers ---------- */
function mkMark(c){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.11,side:THREE.DoubleSide,depthWrite:false});
 const d=new THREE.Mesh(new THREE.CircleGeometry(4.2,32),m);d.rotation.x=-Math.PI/2;d.position.y=.16;
 const b=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,8),m);b.position.y=.45;g.add(d,b);sc.add(g);return g}
const mk=mkBay();mk.visible=false;FU.forEach(f=>{const m=mkMark('#38bdf8');m.position.set(f[0]*P,0,f[1]*P)});
/* ---------- state ---------- */
let mode=0,wallet=0,fuel=100,hp=100,night=0,cam1=0,cm=0,hitCD=0,trip=null,book=[],bkT=0,tN=0,tSum=0,toastT=0,menu=1,shake=0,dwell=0,svc=0,saveT=0,last=performance.now(),hist=[],indT=0;
const K={},T={};
const ok=(x,z)=>{for(const[dx,dz]of[[2,0],[-2,0],[0,2],[0,-2]])if(near(x+dx,z+dz)[0]>5.5)return false;return true};
function toast(s){const t=$('toast');t.textContent=s;t.style.opacity=1;toastT=3.2}
function hurt(d){if(hitCD>0)return;hitCD=.6;hp-=d;CR.on=0;CR.auto=0;shake=.3;tone(110,.25,'sawtooth',.12,50);buzz(45);
 if(hp<=0){hp=100;pl.v=0;pl.vl=0;pl.x=-10;pl.z=70;pl.h=-.1;if(mode===2)wallet=Math.max(0,wallet-100);if(trip&&trip.stage)trip.hp0=100;toast('Car wrecked! Towed and repaired'+(mode===2?' (-₹100)':''))}}
let wx=0,RS=null;
const RNN=2000,rnP=new Float32Array(RNN*6);for(let i=0;i<RNN;i++){const k=i*6,x=Math.random()*60-30,y=Math.random()*28,z=Math.random()*60-30;rnP[k]=x;rnP[k+1]=y;rnP[k+2]=z;rnP[k+3]=x;rnP[k+4]=y-1;rnP[k+5]=z}
const rainG=new THREE.BufferGeometry();rainG.setAttribute('position',new THREE.BufferAttribute(rnP,3));
const rain=new THREE.LineSegments(rainG,new THREE.LineBasicMaterial({color:'#cfe0ff',transparent:true,opacity:.35,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;sc.add(rain);
function rainStep(dt){if(!rain.visible)return;const sp=36*dt;for(let i=0;i<RNN;i++){const k=i*6;rnP[k+1]-=sp;rnP[k+4]-=sp;if(rnP[k+4]<0){const x=Math.random()*60-30,z=Math.random()*60-30,y=24+Math.random()*6;rnP[k]=x;rnP[k+1]=y;rnP[k+2]=z;rnP[k+3]=x;rnP[k+4]=y-1;rnP[k+5]=z}}rainG.attributes.position.needsUpdate=true;rain.position.set(cam.position.x,0,cam.position.z)}
function rainSnd(on){if(!AC)return;if(on&&!RS){const s=AC.createBufferSource();s.buffer=noiseBuf();s.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=3500;f.Q.value=.4;const g=AC.createGain();g.gain.value=.05;s.connect(f);f.connect(g);g.connect(AOUT());s.start();RS=s}else if(!on&&RS){RS.stop();RS=null}}
function applyEnv(){const n=night,w=wx,C=[['#2f6dc9','#a9cde9'],['#59626e','#9aa3ad'],['#a8b0b8','#c8cdd2']],N=[['#05091a','#1a2340'],['#0a0e16','#232a36'],['#101319','#2a2f38']],c=(n?N:C)[w];
 SKY.top.value.set(c[0]);SKY.hor.value.set(c[1]);SKY.night.value=n?1:0;SKY.cloud.value=w?1:0;
 const col=new THREE.Color(c[1]),fd=[[200,1200],[90,420],[30,220]][w];sc.background=col;sc.fog=new THREE.Fog(col,n?fd[0]*.7:fd[0],n?fd[1]*.6:fd[1]);
 hemi.intensity=n?.35:.42;sun.intensity=(n?.15:1.6)*[1,.55,.6][w];sun.color.set(n?'#8fa8ff':'#fff1d6');R.toneMappingExposure=(n?1.0:.85)*(w?.92:1);sc.environmentIntensity=n?.18:(w?.45:.7);
 SM.forEach(m=>m.emissive.setHex(n?0xffffff:0));LP.forEach(m=>m.color.set(n?'#ffd98a':'#6b6b6b'));LG.opacity=n?.75:(w?.35:0);tx.hl.intensity=(n||w)?2:0;HLm.color.set((n||w)?'#ffffff':'#e9f1f8');HLm.emissive.setHex((n||w)?0xfff2c8:0x000000);
 NMAT.forEach(m=>m.emissive.set(n?m.userData.k:'#000000'));ROADM.forEach(m=>{m.roughness=w===1?.42:.95;m.metalness=w===1?.12:0;m.color.set(m.userData.tint?(w===1?m.userData.tintWet:m.userData.tint):(w===1?'#8d939c':'#ffffff'))});rain.visible=w===1;try{envUpd()}catch(e){}}
function setNight(n){night=n;applyEnv();const b=$('dnBtn');if(b)b.textContent=night?'Day':'Night'}
function syncWx(){document.querySelectorAll('.wxbtn').forEach(b=>b.classList.toggle('on',+b.dataset.wx===wx))}
function setWx(w){wx=w;applyEnv();rainSnd(w===1);syncWx();toast(['Clear weather','Rain: roads are slippery, wipers on','Fog: visibility is low'][w])}
function toggleNight(){setNight(night^1);toast(night?'Night: headlights on':'Daytime: headlights off')}
setNight(0);
/* ---------- build 0.9: horn, speed limits, rash driving, cruise control, garage, challenges ---------- */
let UPL={eng:0,tyre:0,brk:0,tank:0},CARC={c:'#f6f6f1',f:0},hornType=0,CHL={a:0,b:0,c:0},gOpen=0,HN=null;
const UPm={eng:1,grip:1,brk:1,tank:1},WXG=()=>wx===1?.78:1;
const SW=['#f6f6f1','#c9ccd1','#2b2e34','#b3261e','#1e4fa3','#f5c518','#1f7a4d','#e8671f'];
const UPD=[['eng','Engine tune','+8% power per level',[800,1800]],['tyre','Performance tyres','+8% grip per level',[600,1400]],['brk','Brake kit','+10% braking per level',[500,1200]],['tank','Bigger fuel tank','+25% range per level',[700,1500]]];
function applyUP(){UPm.eng=1+.08*UPL.eng;UPm.grip=1+.08*UPL.tyre;UPm.brk=1+.1*UPL.brk;UPm.tank=1+.25*UPL.tank}
function applyCar(){const p=tx.paint,f=CARC.f;p.color.set(CARC.c).multiplyScalar(.8);p.metalness=[.15,.68,.04][f];p.roughness=[.34,.36,.62][f];p.clearcoat=[.7,.7,.3][f];p.clearcoatRoughness=f===2?.5:.16;p.envMapIntensity=f===1?.8:.5}
/* horn: dual-tone electric, air horn and bulb horn; hold to sound */
const HC=new Float32Array(256);for(let i=0;i<256;i++)HC[i]=Math.tanh((i/128-1)*2.2);
const HT=[{n:'Standard',f:[[420,'sawtooth'],[500,'sawtooth']],q:1.1,fc:1100,g:.16},{n:'Air horn',f:[[311,'sawtooth'],[370,'sawtooth'],[466,'sawtooth']],q:.8,fc:900,g:.2},{n:'Bulb horn',f:[[330,'square'],[333,'triangle']],q:2,fc:700,g:.18,trem:7}];
function hornStart(){au();if(!AC||HN)return;const h=HT[hornType],t=AC.currentTime,out=AC.createGain(),bp=AC.createBiquadFilter(),ws=AC.createWaveShaper(),os=[];
 ws.curve=HC;bp.type='bandpass';bp.frequency.value=h.fc;bp.Q.value=h.q;out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(h.g,t+.025);
 h.f.forEach(([f,ty])=>{const o=AC.createOscillator();o.type=ty;o.frequency.value=f*(1+(Math.random()-.5)*.004);o.connect(ws);o.start();os.push(o)});
 ws.connect(bp);bp.connect(out);out.connect(AOUT());
 if(h.trem){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=h.trem;lg.gain.value=h.g*.9;l.connect(lg);lg.connect(out.gain);l.start();os.push(l)}
 HN={out,os}}
function hornStop(){if(!HN||!AC)return;const t=AC.currentTime,h=HN;HN=null;h.out.gain.cancelScheduledValues(t);h.out.gain.setValueAtTime(h.out.gain.value,t);h.out.gain.linearRampToValueAtTime(0,t+.07);h.os.forEach(o=>{try{o.stop(t+.09)}catch(e){}})}
function horn(){hornStart();setTimeout(hornStop,380)}
/* speed limits, speed cameras, rash-driving warnings */
const LIMN={'Bellary Road':110,'Bellary Road South':100,'Outer Ring Road':100,'Hosur Road':90,'Old Madras Road':90,'MG Road':80,'Kempegowda Road':80,'Residency Road':80},limOf=e=>LIMN[e.name]||(e.w>=14?80:e.w>=12?70:60);
let curLim=80,limT=0,fp=false,rash=0,wT=0,wMsg='',lastBeep=0,fineCd=0,gapA=1e9,aheadV=0;const SH=[],CAMS=[],CR={on:0,v:0,auto:0,tv:0};
EDG.filter(e=>e.w>=12&&e.len>240).forEach((e,i)=>{if(i%2)return;const q=at(e,e.len*.55),off=e.w/2+1.6,x=q[0]+q[3]*off,z=q[1]-q[2]*off;
 bx(.14,5,.14,M('#555555'),x,2.5,z);bx(.5,.4,.9,M('#2a2d33'),x,5.1,z);bx(.18,.18,.06,Bm('#ff2b2b'),x,5.1,z-.46);bx(.9,.9,.05,Bm('#1769c9'),x,3.6,z+.12);CAMS.push({x:q[0],z:q[1],cd:0,lim:limOf(e)})});
function scanAhead(){gapA=1e9;const fx=Math.sin(pl.h),fz=Math.cos(pl.h);for(const a of AI){const dx=a.x-pl.x,dz=a.z-pl.z,lz=dx*fx+dz*fz,lx=dx*Math.cos(pl.h)-dz*Math.sin(pl.h);if(lz>0&&lz<60&&Math.abs(lx)<2.2+a.hw*.5){const g=lz-2.35-a.hl;if(g<gapA){gapA=g;aheadV=a.v}}}}
function rashTick(dt){
 const av=Math.abs(pl.v),kmh=av*3.6;limT-=dt;if(limT<=0){limT=.25;const n=near(pl.x,pl.z);curLim=n[1]&&n[0]<12?limOf(n[1][5]):60;fp=n[0]>.8&&n[0]<5.5}
 SH.push({t:clk,v:av});while(SH.length&&clk-SH[0].t>1)SH.shift();
 let add=0,msg='';const over=kmh-curLim;
 if(over>5){add=over>25?16:over>12?8:3;msg=over>12?'Rash driving! '+Math.round(kmh)+' km/h in a '+curLim+' zone':'Slow down: limit '+curLim}
 if(av>6&&Math.abs(pl.vl)>3){add+=10;msg='Drifting is dangerous'}
 if(av>10&&SH[0].v-av>9){add+=18;msg='Harsh braking'}
 if(fp&&av>1.5){add+=10;msg='Do not drive on the footpath'}
 rash=Math.max(0,Math.min(100,rash+(add?add*dt:-6*dt)));
 for(const c of CAMS){c.cd-=dt;const d=Math.hypot(c.x-pl.x,c.z-pl.z);
  if(d<12&&c.cd<=0){c.cd=10;if(kmh>c.lim+5){$('flash').style.opacity=.9;setTimeout(()=>$('flash').style.opacity=0,130);if(mode===2)wallet=Math.max(0,wallet-150);if(trip&&trip.stage)trip.viol++;rash=Math.min(100,rash+20);tone(1200,.1,'square',.06);toast('Speed camera: '+Math.round(kmh)+' km/h in a '+c.lim+' zone'+(mode===2?' - fine \u20B9150':''))}}
  else if(d<130&&kmh>c.lim&&!msg){const fx=Math.sin(pl.h),fz=Math.cos(pl.h);if((c.x-pl.x)*fx+(c.z-pl.z)*fz>d*.6){add=1;msg='Speed camera ahead: limit '+c.lim}}}
 if(msg&&add>0){wMsg=msg;wT=1.4;if(clk-lastBeep>1.6){lastBeep=clk;tone(880,.12,'square',.05)}}else wT=Math.max(0,wT-dt);
 fineCd-=dt;if(rash>=100&&fineCd<=0){fineCd=20;rash=45;if(mode===2)wallet=Math.max(0,wallet-250);if(trip&&trip.stage)trip.viol++;toast('Traffic police stopped you for rash driving'+(mode===2?' - fine \u20B9250':''))}}
/* cruise control (adaptive) and speed limiter */
function cruiseK(V,b){if(!CR.on)return 0;if(b||K.Space||hbOn||fuel<=0){CR.on=0;CR.auto=0;toast('Cruise off');return 0}
 let tv=CR.auto?curLim/3.6:CR.v;if(gapA<60)tv=Math.min(tv,Math.max(0,aheadV+(gapA-10)*.35));CR.tv=tv;return Math.max(0,Math.min(1,(tv-V)*.7))}
function toggleCruise(){if(CR.on){CR.on=0;CR.auto=0;toast('Cruise off');return}if(Math.abs(pl.v)*3.6<20){toast('Cruise needs 20+ km/h');return}CR.on=1;CR.v=Math.min(pl.v,35);toast('Cruise set to '+Math.round(CR.v*3.6)+' km/h. Brake to cancel.')}
function cruiseAdj(d){if(!CR.on)return;CR.auto=0;CR.v=Math.max(5.5,Math.min(35,CR.v+d/3.6));toast('Cruise '+Math.round(CR.v*3.6)+' km/h')}
function toggleLimiter(){CR.auto^=1;CR.on=CR.auto;toast(CR.auto?'Speed limiter on: following the road limit':'Speed limiter off')}
function hud2(){const kmh=Math.round(Math.abs(pl.v)*3.6),over=kmh>curLim+3;$('lim').textContent=curLim;$('lim').style.fontSize=curLim>=100?'17px':'21px';$('lim').classList.toggle('over',over);$('kmh').style.color=over?'#ff5a4d':'';
 const cc=$('cc');if(CR.on){cc.style.display='block';cc.textContent='CRUISE '+Math.round(CR.auto?curLim:CR.v*3.6)+(CR.auto?' AUTO':'')}else cc.style.display='none';
 $('rsh').style.width=Math.min(100,rash)+'%';const w=$('warn');if(wT>0){w.style.display='block';w.textContent=wMsg}else w.style.display='none';
 if(wx)$('rn').textContent+=' \u00b7 '+['','rain','fog'][wx]}
/* garage */
function renderGar(){const g=$('gar');g.innerHTML='<b>Garage</b> <span class="sm">Wallet \u20B9'+Math.round(wallet)+'</span> <button onclick="gk(\'close\')" style="float:right">Close (B)</button>'+
 '<div class="bq"><b>Paint</b><div class="swr">'+SW.map((c,i)=>'<span class="sw" style="background:'+c+(CARC.c===c?';outline:2px solid #f5c518':'')+'" onclick="gk(\'c\','+i+')"></span>').join('')+'<input type="color" value="'+CARC.c+'" oninput="gk(\'x\',this.value)"></div><div>'+['Gloss','Metallic','Matte'].map((n,i)=>'<button class="'+(CARC.f===i?'on':'')+'" onclick="gk(\'f\','+i+')">'+n+'</button>').join('')+'</div></div>'+
 '<div class="bq"><b>Upgrades</b>'+UPD.map((u,i)=>{const L=UPL[u[0]],pr=u[3][L];return'<div class="gu"><div>'+u[1]+' <span class="sm">Lv '+L+'/2 \u00b7 '+u[2]+'</span></div>'+(pr?'<button onclick="gk(\'u\','+i+')">\u20B9'+pr+'</button>':'<span class="sm">MAX</span>')+'</div>'}).join('')+'</div>'+
 '<div class="bq"><b>Horn</b> <span class="sm">(hold H in the game)</span><div>'+HT.map((h,i)=>'<button class="'+(hornType===i?'on':'')+'" onclick="gk(\'h\','+i+')">'+h.n+'</button>').join('')+'</div></div>'}
window.gk=(t,v)=>{if(t==='close'){gOpen=0;$('gar').style.display='none';setCam(gCm);return}
 if(t==='c')CARC.c=SW[v];else if(t==='x')CARC.c=v;else if(t==='f')CARC.f=v;else if(t==='h'){hornType=v;au();hornStart();setTimeout(hornStop,450)}
 else if(t==='u'){const u=UPD[v],L=UPL[u[0]],pr=u[3][L];if(!pr)return;if(wallet<pr){toast('Not enough money for that upgrade');return}wallet-=pr;UPL[u[0]]++;applyUP();toast(u[1]+' upgraded to level '+UPL[u[0]])}
 applyCar();save();if(t!=='x')renderGar()};
function openGarage(){if(gOpen){gk('close');return}au();gOpen=1;gCm=cm;setCam(5);renderGar();$('gar').style.display='block'}
/* challenges */
function chk(rt,t){if(rt>=4.8)CHL.a++;if(/Airport/.test(t.t[0]))CHL.b=1;if(wx===1)CHL.c++;
 [[CHL.a>=3,300,'Smooth operator',()=>CHL.a=0],[CHL.b>=1,250,'Airport run',()=>CHL.b=0],[CHL.c>=2,200,'Rain rider',()=>CHL.c=0]].forEach(([ok,r,n,rs])=>{if(ok){wallet+=r;rs();setTimeout(()=>toast('Challenge complete: '+n+' +\u20B9'+r),1800)}})}
function chText(){return'<div class="bq"><b>Challenges</b><div class="sm">Smooth operator: '+Math.min(CHL.a,3)+'/3 trips rated 4.8+ (\u20B9300)</div><div class="sm">Airport run: '+(CHL.b?'done':'not yet')+' (\u20B9250)</div><div class="sm">Rain rider: '+Math.min(CHL.c,2)+'/2 trips in rain (\u20B9200)</div></div>'}
/* ---------- build 0.10: camera modes (front view, orbit), graphics quality ---------- */
const ob={y:.65,p:.2,d:6.5,drag:0,lx:0,ly:0},CAMN=['Chase camera','Cockpit camera','Bonnet camera','Top view','Front view of the car','Orbit camera: drag to rotate, scroll to zoom'];
function prefNum(k,d){try{const v=parseInt(localStorage.getItem(k));return isNaN(v)?d:v}catch(e){return d}}
let gCm=0,QL=Math.max(0,Math.min(2,prefNum('bts_graph',isMobile?1:2))),fpsA=0,fpsN=0,fpsW=0,POST=null,PRS=1;
function setCam(c){cm=c;cam1=c===1?1:0;CH=pl.h;if(c===5){ob.y=.65;ob.p=.2;ob.d=6.5}const se=$('spd');if(se)se.style.opacity=cam1?'0':'1';const le=$('lim');if(le)le.style.opacity=cam1?'0':'1';toast(CAMN[c])}
{const cv=$('v');cv.addEventListener('pointerdown',e=>{if(cm===5){ob.drag=1;ob.lx=e.clientX;ob.ly=e.clientY}});addEventListener('pointerup',()=>ob.drag=0);
 cv.addEventListener('pointermove',e=>{if(ob.drag&&cm===5){ob.y-=(e.clientX-ob.lx)*.01;ob.p=Math.max(.05,Math.min(1.3,ob.p+(e.clientY-ob.ly)*.005));ob.lx=e.clientX;ob.ly=e.clientY}});
 cv.addEventListener('wheel',e=>{if(cm===5){ob.d=Math.max(3.5,Math.min(16,ob.d+e.deltaY*.01));e.preventDefault()}},{passive:false})}
/* steering sensitivity + haptics */
const STEERS=[.72,1,1.3];let STEER=STEERS[Math.max(0,Math.min(2,pref('bts_steer',1)))],VIB=pref('bts_vib',1)?1:0;
function setSteer(i,silent){i=Math.max(0,Math.min(2,+i||0));STEER=STEERS[i];try{localStorage.setItem('bts_steer',i)}catch(e){}document.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('on',+b.dataset.steer===i));if(!silent)toast('Steering: '+['Comfort','Normal','Sharp'][i])}
const buzz=p=>{try{if(VIB&&navigator.vibrate)navigator.vibrate(p)}catch(e){}};
function toggleVib(){VIB^=1;try{localStorage.setItem('bts_vib',VIB)}catch(e){}const b=$('vib');if(b)b.textContent=VIB?'On':'Off';if(VIB)buzz(30)}
function setQ(q,silent){QL=q;try{localStorage.setItem('bts_graph',q)}catch(e){}if(!silent){fpsA=0;fpsN=0;fpsW=0}PRS=1;R.shadowMap.enabled=q>0;sun.castShadow=q>0;const ms=q===2?2048:1024;sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
 applyPR();size();if(POST){POST.composer.setSize(innerWidth,innerHeight);applyQuality(POST,q)}sc.traverse(o=>{const m=o.material;if(m)(Array.isArray(m)?m:[m]).forEach(x=>x.needsUpdate=true)});if(!silent)toast('Graphics: '+['Low','Medium','High'][q])}
function applyPR(){const base=QL===2?Math.min(devicePixelRatio,2):QL===1?Math.min(devicePixelRatio,1.5):1;R.setPixelRatio(Math.max(.7,base*PRS))}
function autoQ(dt){if(dt>.2)return;if(fpsW++<60)return;fpsA+=dt;fpsN++;if(fpsN>=180){const avg=fpsA/fpsN;fpsA=0;fpsN=0;if(avg>.026){if(QL>0){setQ(QL-1,1);toast('Lowered graphics to '+['Low','Medium','High'][QL]+' for smoother play')}else if(PRS>.73){PRS=Math.max(.73,PRS-.12);applyPR();size();toast('Lowered resolution for smoother play')}}}}
if($('rn'))$('rn').onclick=()=>setCam((cm+1)%6);
/* ---------- build 1.0: full map, settings, pause ---------- */
let fmOpen=0,rcArm=0;
const FM={cx:0,cz:0,s:.1,drag:0,lx:0,ly:0};
const fmc=$('fmap');
let fmx=null;
function fmFit(){if(!fmc)return;const w=fmc.width||innerWidth,h=fmc.height||innerHeight;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;EDG.forEach(e=>e.pts.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}));FM.cx=(x0+x1)/2;FM.cz=(z0+z1)/2;FM.s=Math.min(w/(x1-x0+500),h/(z1-z0+500))}
function toggleFM(){if(!fmc)return;fmOpen^=1;fmc.style.display=fmOpen?'block':'none';const fmb=$('fmb');if(fmb)fmb.style.display=fmOpen?'block':'none';if(fmOpen){fmc.width=innerWidth;fmc.height=innerHeight;fmx=fmc.getContext('2d');fmFit();drawFM()}}
function fmz(f){FM.s*=f;drawFM()}
function drawFM(){if(!fmc||!fmx)return;const g=fmx,w=fmc.width,h=fmc.height,S=FM.s,X=x=>(x-FM.cx)*S+w/2,Y=z=>(z-FM.cz)*S+h/2;
 g.fillStyle='#10131a';g.fillRect(0,0,w,h);
 g.fillStyle='#1f3d27';g.beginPath();g.arc(X(-720),Y(-120),200*S,0,7);g.fill();g.fillStyle='#1d3b57';g.beginPath();g.arc(X(800),Y(-300),150*S,0,7);g.fill();
 g.lineCap='round';g.lineJoin='round';
 EDG.forEach(e=>{g.strokeStyle=e.w>=14?'#8a8fa3':'#5d6275';g.lineWidth=Math.max(1.5,e.w*S*1.1);g.beginPath();e.pts.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.stroke()});
 if(RT){g.strokeStyle='#38d9ff';g.lineWidth=4;g.beginPath();RT.pts.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.stroke()}
 const best={};EDG.forEach(e=>{if(!best[e.name]||e.len>best[e.name].len)best[e.name]=e});g.fillStyle='#d9dcea';g.font='11px "Trebuchet MS",sans-serif';g.textAlign='center';
 for(const n in best){const e=best[n];if(e.len*S<50)continue;const q=at(e,e.len/2);g.fillText(n,X(q[0]),Y(q[1])-5)}
 g.font='bold 12px "Trebuchet MS",sans-serif';g.textAlign='left';PL.forEach(p=>{g.fillStyle='#fb923c';g.beginPath();g.arc(X(p[1]),Y(p[2]),4,0,7);g.fill();g.fillStyle='#ffffff';g.fillText(p[0],X(p[1])+7,Y(p[2])+4)});
 FU.forEach(f=>{g.fillStyle='#38bdf8';g.beginPath();g.arc(X(f[0]),Y(f[1]),4,0,7);g.fill()});
 const t=tgt();if(t){g.strokeStyle='#34d399';g.lineWidth=3;g.beginPath();g.arc(X(t[1]),Y(t[2]),9,0,7);g.stroke()}
 g.save();g.translate(X(pl.x),Y(pl.z));g.rotate(Math.PI-pl.h);g.fillStyle='#f5c518';g.beginPath();g.moveTo(0,-10);g.lineTo(7,8);g.lineTo(-7,8);g.fill();g.restore();
 g.fillStyle='#ffffff';g.font='13px sans-serif';g.fillText('Full map: drag to pan, scroll or use +/- to zoom, K or Esc to close. Orange = places, blue = fuel, yellow = you',12,h-14)}
if(fmc){fmc.addEventListener('pointerdown',e=>{FM.drag=1;FM.lx=e.clientX;FM.ly=e.clientY});fmc.addEventListener('pointermove',e=>{if(!FM.drag)return;FM.cx-=(e.clientX-FM.lx)/FM.s;FM.cz-=(e.clientY-FM.ly)/FM.s;FM.lx=e.clientX;FM.ly=e.clientY;drawFM()});fmc.addEventListener('wheel',e=>{e.preventDefault();const f=e.deltaY<0?1.2:1/1.2,w=fmc.width,h=fmc.height,wx=(e.clientX-w/2)/FM.s+FM.cx,wz=(e.clientY-h/2)/FM.s+FM.cz;FM.s*=f;FM.cx=wx-(e.clientX-w/2)/FM.s;FM.cz=wz-(e.clientY-h/2)/FM.s;drawFM()},{passive:false})}
addEventListener('pointerup',()=>FM.drag=0);
addEventListener('resize',()=>{if(fmOpen){fmc.width=innerWidth;fmc.height=innerHeight;drawFM()}});
const $mm=$('mm');if($mm)$mm.onclick=toggleFM;
function resumeGame(){if(!mode)return;menu=0;$('menu').style.display='none';if(mode===2&&!trip)$('bk').style.display='block';rotUpdate()}
function toggleSnd(){MUTE^=1;const s=$('snd');if(s)s.textContent=MUTE?'Off':'On';try{localStorage.setItem('bts_mute',MUTE)}catch(e){}if(AC){if(MASTER)MASTER.gain.value=MUTE?0:VOL/100;if(MUTE){hornStop();AC.suspend()}else AC.resume()}}
function resetCareer(){if(!rcArm){rcArm=1;$('rc').textContent='Click again to confirm';setTimeout(()=>{rcArm=0;$('rc').textContent='Reset career'},4000);return}
 rcArm=0;$('rc').textContent='Reset career';try{localStorage.removeItem(userKey())}catch(e){}wallet=0;tN=0;tSum=0;hist=[];UPL={eng:0,tyre:0,brk:0,tank:0};CARC={c:'#f6f6f1',f:0};hornType=0;CHL={a:0,b:0,c:0};applyUP();applyCar();trip=null;RT=null;setRoute(null);toast('Career data reset')}
document.addEventListener('visibilitychange',()=>{if(document.hidden){hornStop();if(AC&&!MUTE)AC.suspend()}else if(AC&&!MUTE)AC.resume()});
/* ---------- taxi career: bookings, GPS route, fare meter, ratings, history ---------- */
const NM=['Ananya','Rohit','Meera','Karthik','Divya','Arjun','Sneha','Vikram','Lakshmi','Imran','Pooja','Suresh'],TIERS=['Rookie','Trusted','Pro','Elite'];
let RT=null,rtT=0,RL=null,mmZ=0,sumT=0;
/* daily goal + trip streak */
let DAY={d:'',n:0,e:0,c:0},STREAK=0,LASTD='';
const dkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dayKey=()=>dkey(Date.now()),ydayKey=()=>dkey(Date.now()-864e5);
function dayRoll(){const t=dayKey();if(DAY.d!==t)DAY={d:t,n:0,e:0,c:0};return DAY}
function tierProg(){const t=tier();if(t>=3)return 'Elite driver \u2014 top tier reached';const need=[[3,4.2],[8,4.5],[15,4.7]][t],a=tN?tSum/tN:0;return Math.max(0,need[0]-tN)+' more trips and '+need[1]+'\u2605 avg to '+TIERS[t+1]+' (now '+a.toFixed(1)+'\u2605)'}
const tier=()=>{const a=tN?tSum/tN:0;return tN>=15&&a>=4.7?3:tN>=8&&a>=4.5?2:tN>=3&&a>=4.2?1:0};
const meterFare=t=>(60+Math.max(0,t.dist*.002-1.5)*22+t.wait*.02)*t.surge;
const tgt=()=>trip?(trip.stage?trip.t:trip.f):null;
let curUser=null;
function userKey(){return curUser?'bts_u_'+curUser:'bts_guest'}
function save(){try{localStorage.setItem(userKey(),JSON.stringify({w:wallet,n:tN,s:tSum,h:hist.slice(-8),c:CARC,u:UPL,hn:hornType,ch:CHL,o:Math.round(ODO),dy:DAY,st:STREAK,ld:LASTD}))}catch(e){}}
function loadProfile(){wallet=0;tN=0;tSum=0;hist=[];UPL={eng:0,tyre:0,brk:0,tank:0};CARC={c:'#f6f6f1',f:0};hornType=0;CHL={a:0,b:0,c:0};DAY={d:'',n:0,e:0,c:0};STREAK=0;LASTD='';try{
 let raw=localStorage.getItem(userKey());
 if(!raw){const legacy=localStorage.getItem('bts');if(legacy){localStorage.setItem(userKey(),legacy);localStorage.removeItem('bts');raw=legacy}}
 const o=JSON.parse(raw||'null');if(o){wallet=o.w||0;tN=o.n||0;tSum=o.s||0;hist=o.h||[];if(o.c)CARC=o.c;if(o.u)UPL=o.u;hornType=o.hn||0;if(o.ch)CHL=o.ch;if(o.o)ODO=o.o;if(o.dy)DAY=o.dy;STREAK=o.st||0;LASTD=o.ld||''}}catch(e){}applyUP();applyCar();updateProfileUI()}
try{const s=localStorage.getItem('bts_session');if(s)curUser=s}catch(e){}
loadProfile();
/* ---------- start game directly (no name entry) ---------- */
function enterGame(){showMenu()}
function showMenu(){try{setCam(0)}catch(e){};const m=$('menu');if(m)m.style.display='flex';const ps=$('pstate');if(ps&&!mode)ps.textContent='Choose a mode to drive';updateProfileUI();updateMenuMeta()}
/* daily goal / streak card on the menu */
function updateMenuMeta(){const e=$('menuProg');if(!e)return;const D=dayRoll();e.innerHTML='<div class="mprow"><span>Daily goal · 5 trips</span><b>'+Math.min(D.n,5)+'/5'+(D.c?' ✓':'')+'</b></div><div class="mpbar"><i style="width:'+Math.min(100,D.n/5*100)+'%"></i></div><div class="mprow"><span>Streak</span><b>'+STREAK+' day'+(STREAK===1?'':'s')+'</b><span class="sm">₹'+Math.round(D.e)+' today</span></div><div class="mpnext">'+tierProg()+'</div>'}
/* ---------- profile page (safe: rendered only when opened) ---------- */
let profOpen=0;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderProfile(){
 const set=(id,v)=>{const e=$(id);if(e)e.textContent=v};
 const avg=tN?tSum/tN:0,chDone=(CHL.a>=3?1:0)+(CHL.b?1:0)+(CHL.c>=2?1:0);
 set('profName',curUser||'Guest');set('profTier',(TIERS[tier()]||'Rookie')+' driver');set('profAvatar',['\uD83D\uDC64','\u2B50','\uD83C\uDFC5','\uD83D\uDC51'][tier()]||'\uD83D\uDC64');const ni=$('profNameInput');if(ni)ni.value=curUser||'Guest';
 const st=$('profStats');
 if(st)st.innerHTML=[['Rating',tN?avg.toFixed(1):'\u2013'],['Trips',tN],['Wallet','\u20B9'+Math.round(wallet)],['Odometer',ODO.toFixed(1)+' km'],['Streak',STREAK+' day'+(STREAK===1?'':'s')],['Today','\u20B9'+Math.round(dayRoll().e)],['Challenges',chDone+'/3']]
  .map(a=>'<div class="prof-stat"><b>'+esc(a[1])+'</b><span>'+esc(a[0])+'</span></div>').join('');
 const body=$('profBody');if(!body)return;
 const ups=UPD.map(u=>'<div class="gu"><div>'+esc(u[1])+' <span class="sm">Lv '+(UPL[u[0]]||0)+'/2</span></div><span class="sm">'+esc(u[2])+'</span></div>').join('');
 const trips=hist.length?hist.slice().reverse().map(function(x){return '<div class="bq">'+esc(x.f)+' \u2192 '+esc(x.t)+'<div class="sm">'+esc(x.km)+' km \u00b7 \u20B9'+esc(x.fare)+' \u00b7 '+'★'.repeat(Math.max(0,Math.min(5,Math.round(x.rt||0))))+'</div></div>'}).join(''):'<div class="sm">No trips yet \u2014 pick Taxi Career and accept a booking.</div>';
 const horn=HT[hornType]?HT[hornType].n:'Standard';
 body.innerHTML='<h3>Taxi</h3><div class="sm" style="margin:-2px 0 6px;opacity:.75">'+esc(tierProg())+'</div><div class="swr"><span class="sw" style="background:'+esc(CARC.c)+'"></span><span class="sm">'+esc(['Gloss','Metallic','Matte'][CARC.f]||'Gloss')+' finish \u00b7 '+esc(horn)+' horn</span></div>'+
  '<h3>Upgrades</h3>'+ups+chText()+'<h3>Recent trips</h3>'+trips;
}
function openProfile(){const p=$('prof');if(!p)return;try{renderProfile()}catch(e){}profOpen=1;p.style.display='flex'}
function closeProfile(){const p=$('prof');if(p)p.style.display='none';profOpen=0}
function renameDriver(){const inp=$('profNameInput');if(!inp)return;const nm=inp.value.trim().replace(/\s+/g,' ');if(nm.length<2||nm.length>16){toast('Name must be 2-16 characters');return}
 if(nm===(curUser||'Guest')){toast('That is already your name');return}
 const oldKey=userKey(),newKey='bts_u_'+nm;
 try{if(localStorage.getItem(newKey)&&newKey!==oldKey&&!confirm('A driver named "'+nm+'" already exists. Overwrite that profile?'))return}catch(e){}
 save();let oldData=null;try{oldData=localStorage.getItem(oldKey)}catch(e){}
 curUser=nm;try{localStorage.setItem('bts_session',nm)}catch(e){}
 try{if(oldData)localStorage.setItem(newKey,oldData);else save()}catch(e){}
 if(oldKey!=='bts_guest')try{localStorage.removeItem(oldKey)}catch(e){}
 loadProfile();renderProfile();toast('Driver renamed to '+nm)}
{const pb=$('pbtn');if(pb)pb.onclick=openProfile;const pc=$('profClose');if(pc)pc.onclick=closeProfile;const pf=$('prof');if(pf)pf.addEventListener('pointerdown',function(e){if(e.target===pf)closeProfile()});const rb=$('profRename');if(rb)rb.onclick=renameDriver;const ri=$('profNameInput');if(ri)ri.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();renameDriver()}});const sb=$('snd');if(sb&&MUTE)sb.textContent='Off'}
addEventListener('pagehide',save);
/* bookings */
function mkBook(f,t){const pdm=Math.hypot(f[1]-pl.x,f[2]-pl.z),m=(Math.abs(f[1]-t[1])+Math.abs(f[2]-t[2]))*1.25,km=m*.002,surge=Math.random()<.25+tier()*.08?+(1.2+Math.random()*.6).toFixed(1):1,rush=Math.random()<.3,pri=Math.random()<.18;
 return{f,t,km,pd:pdm*.002,surge,rush,pri,name:pick(NM),fare:Math.round((60+Math.max(0,km-1.5)*22)*surge*(pri?1.3:1)),lim:(m/9*(rush?.85:1)+30)*(pri?.85:1),pt:60+pdm/10}}
function genBook(){book=[];const used={};let g=0;
 while(book.length<3&&g++<160){const f=pick(PL),t=pick(PL);if(f===t||used[f[0]+t[0]])continue;const pdm=Math.hypot(f[1]-pl.x,f[2]-pl.z);if(pdm>(g<60?800:5000))continue;
  used[f[0]+t[0]]=1;book.push(mkBook(f,t))}
 // Long-haul airport runs: add one often enough to be discoverable.
 const AP=PL.find(p=>/Airport/i.test(p[0]));
 if(AP&&!book.some(b=>/Airport/i.test(b.t[0]))&&Math.random()<.35){
  const fromAirport=Math.random()<.2,other=pick(PL.filter(p=>p!==AP)),b=mkBook(fromAirport?AP:other,fromAirport?other:AP);
  if(book.length>=3)book[2]=b;else book.push(b)}
 renderBook()}
function renderBook(){$('bk').innerHTML='<b>Booking requests</b>'+book.map((b,i)=>`<div class="bq"><div class="bkroute"><span class="bkname">${b.name}: </span>${b.f[0]} → ${b.t[0]}</div><div class="sm bkmeta">${b.km.toFixed(1)} km · ~${Math.max(1,Math.round(b.lim/60))} min · ₹${b.fare}${b.surge>1?' · ⚡'+b.surge+'×':''}${b.rush?' · RUSH':''}${b.pri?' · PRIORITY':''} · pickup ${b.pd.toFixed(1)} km</div><div class="sm bkmeta2">₹${b.fare} · ${b.km.toFixed(1)} km · ${b.pd.toFixed(1)} km${b.surge>1?' · ⚡'+b.surge+'×':''}${b.rush?' · RUSH':''}${b.pri?' · PRIORITY':''}</div><button class="bkacc" onclick="acc(${i})">Accept<span class="bkk"> (${i+1})</span></button></div>`).join('')+'<div class="bq sm bkfoot">'+TIERS[tier()]+' driver · T trips · C cancel · G map zoom</div>'}
function acc(i){if(mode!==2||trip||menu||!book[i])return;trip=Object.assign({stage:0,el:0,hp0:hp,dist:0,wait:0,jerk:0,spd:0,viol:0,jc:0},book[i]);$('bk').style.display='none';rtT=0;buzz(25);toast(trip.name+' is waiting at '+trip.f[0]+'. Follow the GPS line.')}
window.acc=acc;
function cancelTrip(){if(mode!==2||!trip)return;if(trip.stage){toast('Passenger is onboard. Drop them off first.');return}toast('Booking cancelled (rating hit)');tN++;tSum+=3;trip=null;RT=null;setRoute(null);save();genBook();$('bk').style.display='block'}
/* GPS routing: shortest path over the road graph */
function nearIdx(e,x,z){let bi=0,bd=1e12;e.pts.forEach((p,i)=>{const d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;bi=i}});return bi}
function route(tx,tz){
 const a=near(pl.x,pl.z)[1],b=near(tx,tz)[1];if(!a||!b)return null;
 const ea=a[5],eb=b[5],ia=nearIdx(ea,pl.x,pl.z),ib=nearIdx(eb,tx,tz),P0=[pl.x,pl.z],P1=[tx,tz];
 if(ea===eb){const lo=Math.min(ia,ib),hi=Math.max(ia,ib),seg=ea.pts.slice(lo,hi+1);if(ia>ib)seg.reverse();return{pts:[P0,...seg,P1],ins:[]}}
 const D=new Map(),PV=new Map(),open=[],gv=n=>D.has(n)?D.get(n):1e9,hy=(n,x,z)=>Math.hypot(n.x-x,n.z-z);
 const push=(n,d,p)=>{if(d<gv(n)){D.set(n,d);PV.set(n,p);open.push([d,n])}};
 push(ea.na,hy(ea.na,pl.x,pl.z),null);push(ea.nb,hy(ea.nb,pl.x,pl.z),null);
 while(open.length){open.sort((u,v)=>u[0]-v[0]);const[d,n]=open.shift();if(d>gv(n))continue;for(const o of n.eds)push(o.dir>0?o.e.nb:o.e.na,d+o.e.len,{n,o})}
 let end=null,be=1e9;[eb.na,eb.nb].forEach(n=>{const d=gv(n)+hy(n,tx,tz);if(d<be){be=d;end=n}});if(!end||be>=1e9)return null;
 const path=[];let n=end;while(PV.get(n)){const p=PV.get(n);path.unshift(p);n=p.n}
 const pts=[P0,...(n===ea.na?ea.pts.slice(0,ia+1).reverse():ea.pts.slice(ia))],ins=[];
 let L=pts.length,inD=L>=2?nrm([pts[L-1][0]-pts[L-2][0],pts[L-1][1]-pts[L-2][1]]):null;
 const turnAt=(nd,od,name)=>{if(!inD)return;const lf=od[0]*inD[1]-od[1]*inD[0],dp=inD[0]*od[0]+inD[1]*od[1];if(dp<.9)ins.push({x:nd.x,z:nd.z,txt:(lf>0?'Turn left':'Turn right')+' onto '+name})};
 path.forEach(p=>{const q=p.o.dir>0?p.o.e.pts:p.o.e.pts.slice().reverse();turnAt(p.n,p.o.out,p.o.e.name);pts.push(...q);L=q.length;inD=nrm([q[L-1][0]-q[L-2][0],q[L-1][1]-q[L-2][1]])});
 const q=end===eb.na?eb.pts.slice(0,ib+1):eb.pts.slice(ib).reverse();if(q.length>=2)turnAt(end,nrm([q[1][0]-q[0][0],q[1][1]-q[0][1]]),eb.name);
 pts.push(...q,P1);return{pts,ins}}
function setRoute(r){RT=r;if(!r){if(RL)RL.visible=false;return}
 const pos=[],idx=[],Q=r.pts;let vi=0;
 for(let i=0;i<Q.length;i++){const a=Q[Math.max(i-1,0)],b=Q[Math.min(i+1,Q.length-1)];let tx=b[0]-a[0],tz=b[1]-a[1];const m=Math.hypot(tx,tz)||1;tx/=m;tz/=m;const p=Q[i];pos.push(p[0]+tz*.45,.075,p[1]-tx*.45,p[0]-tz*.45,.075,p[1]+tx*.45);if(i>0)idx.push(vi-2,vi-1,vi,vi-1,vi+1,vi);vi+=2}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
 if(!RL){RL=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:'#38d9ff',transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));RL.frustumCulled=false;sc.add(RL)}else{RL.geometry.dispose();RL.geometry=g}RL.visible=true}
/* per-frame career logic */
function careerTick(dt){pxStep(dt);
 if(mode!==2||!trip){if(RT){RT=null;setRoute(null)}return}
 rtT-=dt;if(rtT<=0){rtT=.9;const t=tgt(),k=pinfo(t);setRoute(route(k.kx,k.kz))}
 if(trip.stage){const av=Math.abs(pl.v);trip.dist+=av*dt;if(av<.8)trip.wait+=dt;if(av*3.6>curLim+5)trip.spd+=dt;trip.jc-=dt;
  if(trip.jc<=0&&av>3&&(K.Space||hbOn)&&av>8){trip.jerk++;trip.jc=1.5}}
 else{trip.pt-=dt;if(trip.pt<=0){toast(trip.name+' cancelled: you took too long');tN++;tSum+=2;trip=null;RT=null;setRoute(null);save();genBook();$('bk').style.display='block'}}}
function careerHud(){const m=$('meter'),a=$('ad');
 if(mode===2&&trip){m.style.display='block';
  m.innerHTML=trip.stage?'<b>FARE METER</b><div class="mt">₹'+Math.round(meterFare(trip))+'</div><div class="sm">'+(trip.dist*.002).toFixed(1)+' km'+(trip.surge>1?' · ⚡'+trip.surge+'×':'')+(trip.rush?' · RUSH':'')+'</div>':'<b>'+trip.name+'</b><div class="sm">Pickup: '+trip.f[0]+'</div><div class="sm">Patience '+Math.max(0,Math.ceil(trip.pt))+'s</div>'}
 else m.style.display='none';
 if(RT&&trip){if(RT.ins.length){const n=RT.ins[0];a.textContent=n.txt+' · '+Math.round(Math.hypot(n.x-pl.x,n.z-pl.z))+' m'}else a.textContent='Continue to '+(trip.stage?trip.t[0]:trip.f[0])+' · '+Math.round(trip.d||0)+' m'}}
/* arrival: boarding and drop-off */
function arrive(){au();
 if(!trip.stage){trip.stage=1;trip.el=0;trip.hp0=hp;trip.dist=0;trip.wait=0;trip.jerk=0;trip.spd=0;trip.viol=0;trip.jc=0;rtT=0;tone(660,.15,'sine',.1);toast(trip.name+': “'+trip.t[0]+', please'+(trip.rush?'. I’m late!':'.')+'”')}
 else{const dm=Math.max(0,trip.hp0-hp),late=trip.el>trip.lim,meter=Math.round(meterFare(trip)*(1+tier()*.05)),tip=late?0:(trip.rush?45:25),dp=Math.round(dm*.8),
  rt=Math.max(1,Math.min(5,5-dm*.02-trip.jerk*.15-trip.spd*.02-trip.viol*.35-(late?.5:0))),clean=rt>=4.8&&!late,bonus=clean?50:0,fare=Math.max(20,meter+tip+bonus-dp),notes=[];
  if(!dm&&!trip.jerk&&trip.spd<3&&!trip.viol)notes.push('Smooth, safe drive');if(dm)notes.push('Car damage');if(trip.jerk)notes.push(trip.jerk+' harsh moves');if(trip.spd>=3)notes.push('Speeding '+Math.round(trip.spd)+'s');if(trip.viol)notes.push('Red light jumped');if(late)notes.push('Arrived late');
  const km=(trip.dist*.002).toFixed(1),sr=Math.round(rt);wallet+=fare;tN++;tSum+=rt;chk(rt,trip);hist.push({f:trip.f[0],t:trip.t[0],km,fare,rt,note:notes[0]});if(hist.length>8)hist.shift();
  const D=dayRoll();D.n++;D.e+=fare;let dayMsg='';
  if(D.n===1){wallet+=100;dayMsg='First trip today +₹100'}
  if(D.n>=5&&!D.c){D.c=1;wallet+=500;dayMsg=(dayMsg?dayMsg+' · ':'')+'Daily goal reached +₹500'}
  if(LASTD!==D.d){STREAK=LASTD===ydayKey()?STREAK+1:1;LASTD=D.d}
  buzz([18,40,18]);
  tone(988,.1,'square',.06);setTimeout(()=>tone(1319,.3,'square',.06),100);startAlight(trip.t);
  const s=$('sum');s.innerHTML='<div class="sumhead"><b>Trip complete</b><div class="tot">₹'+fare+'</div></div><div class="sumroute">'+trip.f[0]+' → '+trip.t[0]+'</div><div class="sm">'+trip.name+' · '+km+' km</div><div class="bq sumcost"><span>Meter ₹'+meter+(trip.surge>1?' (⚡'+trip.surge+'× surge)':'')+'</span><span>Tip ₹'+tip+'</span>'+(bonus?'<span>Clean drive +₹'+bonus+'</span>':'')+(dp?'<span>Damage −₹'+dp+'</span>':'')+'</div><div class="sumrate"><div class="stars">'+'★'.repeat(sr)+'☆'.repeat(5-sr)+'</div><div class="sm">'+notes.join(' · ')+'</div></div><div class="sm sumday">'+(dayMsg?'<span class="ok">'+dayMsg+'</span> · ':'')+'Daily '+Math.min(D.n,5)+'/5 · '+STREAK+'d streak</div><div class="sm sumtap">Tap to continue</div>';
  s.style.display='block';if(isMobile)$('bk').style.display='none';clearTimeout(sumT);sumT=setTimeout(hideSum,isMobile?6500:9000);
  trip=null;RT=null;setRoute(null);save();genBook()}}
function hideSum(){const s=$('sum');if(s)s.style.display='none';clearTimeout(sumT);if(mode===2&&!trip&&!menu)$('bk').style.display='block'}
function toggleHist(){const h=$('hist');if(h.style.display==='block'){h.style.display='none';return}
 h.innerHTML='<b>Trip history</b> <span class="sm">(T to close)</span>'+(hist.length?hist.slice().reverse().map(x=>'<div class="bq">'+x.f+' → '+x.t+'<div class="sm">'+x.km+' km · ₹'+x.fare+' · '+'★'.repeat(Math.round(x.rt))+' · '+(x.note||'')+'</div></div>').join(''):'<div class="sm">No trips yet. Choose Taxi Career and accept a booking.</div>')+'<div class="bq sm">Lifetime: '+tN+' rated trips · average '+(tN?(tSum/tN).toFixed(1):'–')+' · '+TIERS[tier()]+' driver</div>'+chText();h.style.display='block'}
/* ---------- kerbside pickup/drop: footpath passenger + painted bay ---------- */
function pinfo(p){if(p.i)return p.i;let be=null,bi=0,bd=1e18;
 for(const e of EDG)e.pts.forEach((q,i)=>{const d=(q[0]-p[1])**2+(q[1]-p[2])**2;if(d<bd){bd=d;be=e;bi=i}});
 const q=at(be,be.cl[bi]),tx=q[2],tz=q[3],nx=tz,nz=-tx,sd=Math.abs(Math.round(p[1]*7+p[2]*3))%2?1:-1,w=be.w;
 return p.i={tx,tz,nx,nz,sd,w,qx:q[0],qz:q[1],kx:q[0]+nx*sd*(w/2-2.2),kz:q[1]+nz*sd*(w/2-2.2),sx:q[0]+nx*sd*(w/2+1.8),sz:q[1]+nz*sd*(w/2+1.8),yaw:Math.atan2(tx,tz)}}
function mkBay(){const g=new THREE.Group(),y=new THREE.MeshBasicMaterial({color:'#ffd21f'}),b=(w,l,x,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.03,l),y);m.position.set(x,.12,z);g.add(m)};
 b(.2,6.4,-1.3,0);b(.2,6.4,1.3,0);b(2.6,.2,0,-3.2);b(2.6,.2,0,3.2);
 const fm=new THREE.MeshBasicMaterial({color:'#fb923c'}),bm=new THREE.MeshBasicMaterial({color:'#fb923c',transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false});
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,3.4,6),new THREE.MeshStandardMaterial({color:'#444444'})),flag=new THREE.Mesh(new THREE.BoxGeometry(.05,.7,1.1),fm),beam=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,40,10,1,true),bm);
 pole.position.set(4,1.7,0);flag.position.set(4,3,.55);beam.position.set(4,20,0);[pole,flag,beam].forEach(o=>{o.userData.fl=1;g.add(o)});flag.userData.fc=beam.userData.fc=1;sc.add(g);return g}
function tripTick(dt){const t=tgt(),k=pinfo(t),d=Math.hypot(k.kx-pl.x,k.kz-pl.z);trip.d=d;if(trip.stage)trip.el+=dt;
 const stopped=Math.abs(pl.v)<3.5&&d<7;
 if(trip.stage){if(stopped){dwell+=dt;if(dwell>1.2){dwell=0;arrive()}}else dwell=0}
 else if(stopped&&PXm.mode==='wait')PXm.mode='board'}
/* the passenger: waits on the footpath, walks to the cab door, and walks away after drop-off */
const PXm={q:null,mode:'',x:0,z:0,tx:0,tz:0,t:0,face:0,mv:0,look:null};
function pxShow(v){if(!PXm.q){PXm.q=mkPerson();PXm.look=randLook();dress(PXm.q,PXm.look)}PXm.q.g.visible=v}
function pxMove(m,tx,tz,dt,sp){const dx=tx-m.x,dz=tz-m.z,d=Math.hypot(dx,dz);m.mv=d>.08;if(d>.05){const st=Math.min(d,sp*dt);m.x+=dx/d*st;m.z+=dz/d*st;m.face=Math.atan2(dx,dz)}return d}
const doorSide=(x,z)=>Math.sign((x-pl.x)*Math.cos(pl.h)-(z-pl.z)*Math.sin(pl.h))||1;
function startAlight(p){const k=pinfo(p),m=PXm;pxShow(1);m.k=k;const sd=doorSide(k.sx,k.sz);m.x=pl.x+Math.cos(pl.h)*sd*1.4;m.z=pl.z-Math.sin(pl.h)*sd*1.4;m.tx=k.sx;m.tz=k.sz;m.mode='alight';m.t=0}
function pxStep(dt){const m=PXm;m.t+=dt;m.mv=0;
 const want=mode===2&&trip&&!trip.stage;
 if(want){const k=pinfo(trip.f);m.k=k;
  if(m.mode!=='wait'&&m.mode!=='board'){pxShow(1);m.look=randLook();dress(m.q,m.look);m.mode='wait';m.x=k.sx;m.z=k.sz;m.face=Math.atan2(-k.nx*k.sd,-k.nz*k.sd)}
  if(m.mode==='board'){const sd=doorSide(m.x,m.z),dx=pl.x+Math.cos(pl.h)*sd*1.5,dz=pl.z-Math.sin(pl.h)*sd*1.5;
   if(Math.abs(pl.v)>5||Math.hypot(k.kx-pl.x,k.kz-pl.z)>14)m.mode='wait';
   else if(pxMove(m,dx,dz,dt,1.6)<.8){m.mode='';m.q.g.visible=false;arrive()}}
  else pxMove(m,k.sx,k.sz,dt,1.6)}
 else if(m.mode==='wait'||m.mode==='board'){m.mode='';if(m.q)m.q.g.visible=false}
 if(m.mode==='alight'){if(pxMove(m,m.tx,m.tz,dt,1.5)<.3){m.mode='gone';m.t=0}}
 else if(m.mode==='gone'&&m.t>5){m.mode='';if(m.q)m.q.g.visible=false}}
function pxDraw(){const m=PXm;if(!m.q||!m.q.g.visible)return;
 const k=m.k;let gy=0;
 if(k){const lat=(m.x-k.qx)*k.nx+(m.z-k.qz)*k.nz;if(lat*k.sd>k.w/2+.02)gy=.2}
 m.gy=(m.gy??gy)+(gy-(m.gy??gy))*.18;
 m.q.g.position.set(m.x,m.gy,m.z);m.q.g.rotation.y=m.face;walkAnim(m.q,m.mv,clk*1.3)}
function pedDraw(){const c=[];for(const p of PD){p.dn=Math.hypot(p.x-pl.x,p.z-pl.z);if(p.dn<130)c.push(p)}c.sort((a,b)=>a.dn-b.dn);
 PP.forEach((q,i)=>{const p=c[i];if(!p){q.g.visible=false;return}if(q.id!==p.id){q.id=p.id;dress(q,p.look)}const tg=p.ti?p.b:p.a;
  const gyOn=(Math.hypot(p.x-p.a[0],p.z-p.a[1])<1.8||Math.hypot(p.x-p.b[0],p.z-p.b[1])<1.8)?.2:0;
  p.gy=(p.gy??gyOn)+(gyOn-(p.gy??gyOn))*.2;
  q.g.visible=true;q.g.position.set(p.x,p.gy,p.z);q.g.rotation.y=Math.atan2(tg[0]-p.x,tg[1]-p.z);walkAnim(q,p.mv,clk+p.an)})}
/* ---------- input ---------- */
let hbOn=0;
function toggleHB(){hbOn^=1;const b=$('hbBtn');if(b)b.classList.toggle('on',!!hbOn);toast(hbOn?'Handbrake on':'Handbrake released')}
addEventListener('keydown',e=>{if(profOpen&&e.code!=='Escape')return;if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();K[e.code]=1;au();
 if(e.code==='KeyH'){if(!e.repeat)hornStart()}else if(e.code==='KeyV')setCam((cm+1)%6);else if(e.code==='KeyF')setCam(cm===4?0:4);else if(e.code==='KeyO')setQ((QL+2)%3);else if(e.code==='KeyQ'){IND[0]^=1;IND[1]=0}else if(e.code==='KeyE'){IND[1]^=1;IND[0]=0}else if(e.code==='KeyX'){IND[0]=IND[1]=(IND[0]&&IND[1])?0:1}else if(e.code==='KeyN')setNight(night^1);else if(e.code==='KeyM')openMenu();else if(e.code==='KeyT')toggleHist();else if(e.code==='KeyC')cancelTrip();else if(e.code==='KeyG')mmZ=(mmZ+1)%3;else if(e.code==='KeyZ')toggleCruise();else if(e.code==='KeyL')toggleLimiter();else if(e.code==='Equal'||e.code==='NumpadAdd')cruiseAdj(5);else if(e.code==='Minus'||e.code==='NumpadSubtract')cruiseAdj(-5);else if(e.code==='KeyU')setWx((wx+1)%3);else if(e.code==='KeyB')openGarage();else if(e.code==='KeyK')toggleFM();else if(e.code==='Escape'){if(profOpen)closeProfile();else if(fmOpen)toggleFM();else if(gOpen)gk('close');else if(menu&&mode)resumeGame();else if(!menu)openMenu()}
 else if(e.code==='KeyR'&&mode===2&&!trip)genBook();else if(/^Digit[1-3]$/.test(e.code))acc(+e.code[5]-1)});
addEventListener('keyup',e=>{K[e.code]=0;if(e.code==='KeyH')hornStop()});
document.querySelectorAll('#tch b').forEach(b=>{const k=b.dataset.k;b.addEventListener('pointerdown',e=>{e.preventDefault();au();if(k)T[k]=1;else hornStart()});['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>{if(k)T[k]=0;else hornStop()}))});
{const pb=$('pauseBtn');if(pb)pb.onclick=()=>{au();openMenu()}}
{const hb=$('hbBtn');if(hb)hb.onclick=()=>{au();toggleHB()}}
{const cb=$('camBtn');if(cb)cb.onclick=()=>{au();setCam((cm+1)%6)}}
{const sm=$('sum');if(sm)sm.onclick=()=>hideSum()}
/* ---------- landscape play on phones ---------- */
let rotSkip=0,rotBlock=0;
const rotMq=matchMedia('(orientation: portrait)');
function rotUpdate(){const want=isMobile&&rotMq.matches&&mode>0&&!menu&&!rotSkip;rotBlock=want?1:0;const el=$('rot');if(el)el.classList.toggle('on',!!want)}
async function lockLandscape(){
 if(!isMobile||Math.min(innerWidth,innerHeight)>820)return;
 try{const de=document.documentElement;
  if(!document.fullscreenElement&&de.requestFullscreen)await de.requestFullscreen({navigationUI:'hide'});
  if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape')}catch(e){}}
if(rotMq.addEventListener)rotMq.addEventListener('change',rotUpdate);
{const rs=$('rotSkip');if(rs)rs.onclick=()=>{rotSkip=1;rotUpdate()}}
/* Netlify free-plan badge (bottom-right iframe): keep the right touch cluster above it */
{const bc=()=>document.body.classList.toggle('nlbadge',!!document.getElementById('nl-badge-frame'));bc();if(window.MutationObserver)new MutationObserver(bc).observe(document.documentElement,{childList:true,subtree:true})}
function openMenu(){menu=1;$('b4').style.display=mode?'inline-block':'none';if(mode)save();if(EN){EN.g.gain.value=0;EN.sg.gain.value=0}$('menu').style.display='flex';const ps=$('pstate');if(ps)ps.textContent=mode?'Game paused':'Choose a mode to drive';updateMenuMeta();rotUpdate()}
function start(m){menu=0;mode=m;trip=null;au();$('menu').style.display='none';$('bk').style.display='none';if(m===2){genBook();$('bk').style.display='block'}if(m===2){if(!isMobile)toast('Taxi Career: accept a booking (keys 1-3)')}else toast('Free Drive: explore the district');rotUpdate()}
const _start=(m)=>{enterGame();start(m);lockLandscape()};
$('b1').onclick=()=>_start(1);$('b2').onclick=()=>_start(2);$('b3').onclick=()=>{if(!curUser){curUser='Guest';try{localStorage.setItem('bts_session',curUser)}catch(e){}loadProfile()}enterGame();openGarage()};$('ccb').addEventListener('pointerdown',e=>{e.preventDefault();au();toggleCruise()});
/* ---------- preview / showcase page ---------- */
{const PV=$('pv');
 const openPreview=()=>{if(!PV)return;PV.classList.remove('off');PV.scrollTop=0;const m=$('menu');if(m)m.style.display='none'};
 const closePreview=(show)=>{if(PV)PV.classList.add('off');try{sessionStorage.setItem('bts_pv_seen','1')}catch(e){};if(show)showMenu()};
 if(PV){
  const play=()=>closePreview(true);
  ['pvPlay','pvPlay2','pvClose'].forEach(id=>{const b=$(id);if(b)b.onclick=play});
  const pf=$('pvFree');if(pf)pf.onclick=()=>{closePreview(false);_start(1)};
  const pb=$('pvBtn');if(pb)pb.onclick=openPreview;
  let seen=false;try{seen=sessionStorage.getItem('bts_pv_seen')==='1'}catch(e){}
  if(seen)PV.classList.add('off');
  addEventListener('keydown',e=>{if(e.code==='Escape'&&!PV.classList.contains('off')){e.preventDefault();play()}});
 }
}
const GS=[8,14,21,29,38],GA=[7.5,6.2,4.8,3.6,2.8],SU={p:0,pv:0,r:0,rv:0,y:0,yv:0,bump:0};let CH=0,EN;
function engSnd(thr,sl){if(!AC)return;if(!EN){try{const o=AC.createOscillator(),f=AC.createBiquadFilter(),g=AC.createGain(),s=AC.createOscillator(),sg=AC.createGain();o.type='sawtooth';f.type='lowpass';f.frequency.value=500;g.gain.value=0;o.connect(f);f.connect(g);g.connect(AOUT());o.start();s.type='square';s.frequency.value=780;sg.gain.value=0;s.connect(sg);sg.connect(AOUT());s.start();EN={o,f,g,s,sg}}catch(e){return}}
 const t=AC.currentTime;EN.o.frequency.setTargetAtTime(pl.rpm/30,t,.05);EN.f.frequency.setTargetAtTime(350+pl.rpm*.12,t,.05);EN.g.gain.setTargetAtTime(menu?0:.03+.05*thr,t,.08);EN.sg.gain.setTargetAtTime(menu?0:sl,t,.05)}
/* ---------- tick ---------- */
function tick(dt){
 const g=K.ArrowUp||K.KeyW||T.g,b=K.ArrowDown||K.KeyS||T.b,l=K.ArrowLeft||K.KeyA||T.l,r=K.ArrowRight||K.KeyD||T.r;
 pl.brk=0;
 const V=pl.v,av=Math.abs(V),cr=cruiseK(V,b),thrT=((g||cr>0)&&fuel>0)?1:0,hb=(K.Space||hbOn)?1:0;
 pl.thr+=(thrT-pl.thr)*Math.min(1,dt*(thrT>pl.thr?2.6:7));
 const thr=pl.thr,tk=pl.thr;
 /* automatic 5-speed gearbox + engine torque curve */
 if(V<-.5)pl.gear=-1;else{if(pl.gear<1)pl.gear=1;if(1000+5000*av/GS[pl.gear-1]>5700&&pl.gear<5)pl.gear++;else if(pl.gear>1&&av<GS[pl.gear-2]*.62)pl.gear--}
 const gi=pl.gear<0?0:pl.gear-1;
 pl.rpm+=(Math.min(6300,1000+5000*av/GS[gi]+thr*(av<3?1800:300))-pl.rpm)*Math.min(1,dt*8);
 const tf=Math.max(.3,1-Math.pow((pl.rpm-3300)/3800,2));
 let a=0,brk=0;
 if(thr>.02){if(V<-.5)brk=1;else if(pl.rpm<6200)a+=GA[gi]*tf*tk*UPm.eng*(wx===1?.9:1)}
 if(b){if(V>.5)brk=1;else if(V>-8)a-=3.4}
 if(CR.on&&!g&&V>CR.tv+1.5){const dd=Math.min(3,(V-CR.tv)*.8);a-=dd;if(dd>2)pl.brk=1}
 if(brk){a-=Math.sign(V)*(12.5-3.5*Math.min(1,av/32))*UPm.brk;pl.brk=1}
 if(hb){a-=Math.sign(V)*4;pl.brk=1}
 a-=Math.sign(V)*(.25+av*.01+.0009*av*av);
 if(!thr&&!b)a-=Math.sign(V)*Math.max(0,pl.rpm-900)*.0004*(pl.gear>0?1:.3);
 let nv=V+a*dt;if((brk||hb||(!thr&&!b))&&V!==0&&Math.sign(nv)!==Math.sign(V))nv=0;
 pl.v=nv;pl.ax=a;
 
 
 /* steering, yaw limited by tyre grip, lateral slip and drifting */
 pl.st+=((((l?1:0)-(r?1:0))*Math.min(.62*STEER,.9/(1+Math.abs(pl.v)*.1)))-pl.st)*Math.min(1,dt*(Math.abs(pl.v)<2?10:6.5));
 let om=pl.v*Math.tan(pl.st)/3.1;const wm=(hb?16:9.2*UPm.grip*WXG())/Math.max(Math.abs(pl.v),2.5);om=Math.max(-wm,Math.min(wm,om*(hb?1.5:1)));const dh=om*dt;pl.h+=dh;pl.ay=om*pl.v;
 pl.vl-=pl.v*dh;{const mu=(hb?4.5:9.5)*UPm.grip*WXG(),kg=hb?1.6:9,cr=Math.max(-mu*dt,Math.min(mu*dt,pl.vl*kg*dt));pl.vl-=cr;pl.v-=Math.sign(pl.v)*Math.abs(cr)*.18}
 
 const px=pl.x,pz=pl.z,nx=px+(Math.sin(pl.h)*pl.v+Math.cos(pl.h)*pl.vl)*dt,nz=pz+(Math.cos(pl.h)*pl.v-Math.sin(pl.h)*pl.vl)*dt;
 if(ok(nx,nz)){pl.x=nx;pl.z=nz}else{if(ok(nx,pz))pl.x=nx;else if(ok(px,nz))pl.z=nz;const i=Math.hypot(pl.v,pl.vl);if(i>2)hurt(i*1.2);pl.v=i>2?-pl.v*.25:0;pl.vl=0}
 hitCD=Math.max(0,hitCD-dt);shake=Math.max(0,shake-dt);
 fuel=Math.max(0,fuel-(.008+thr*(pl.rpm/6000)*.085)*dt/UPm.tank);
 if(fuel<=0){fuel=15;if(mode===2)wallet=Math.max(0,wallet-80);toast('Out of fuel! Emergency delivery'+(mode===2?' (-₹80)':''))}
 if(!isFinite(pl.x+pl.z+pl.v+pl.h+pl.vl)){pl.x=-10;pl.z=70;pl.h=-.1;pl.v=0;pl.vl=0}
 clk+=dt;AI.forEach(a=>stepAI(a,dt));scanAhead();rashTick(dt);pedStep(dt);sigCheck();careerTick(dt);
 for(const a of AI){if(Math.abs(a.x-pl.x)>9||Math.abs(a.z-pl.z)>9)continue;const c=obb(pl.x,pl.z,pl.h,.9,2.35,a.x,a.z,a.yaw,a.hw,a.hl);
  if(c){pl.x+=c.nx*c.d*.6;pl.z+=c.nz*c.d*.6;a.x-=c.nx*c.d*.4;a.z-=c.nz*c.d*.4;const rel=Math.abs(pl.v-a.v);a.v*=.3;if(rel>1.5){hurt(rel*1.1+2);toast(pick(['Collision! Watch the traffic','Bump! The passenger is not happy']))}pl.v*=.7}}
 if(!ok(pl.x,pl.z)){pl.x=px;pl.z=pz}
 svc=0;for(const f of FU){if(Math.hypot(f[0]*P-pl.x,f[1]*P-pl.z)<11&&Math.abs(pl.v)<3.5&&(fuel<99||hp<99)){svc=1;fuel=Math.min(100,fuel+25*dt);hp=Math.min(100,hp+8*dt);if(mode===2)wallet=Math.max(0,wallet-6*dt)}}
 if(mode===2&&trip)tripTick(dt);
 if(mode===2&&!trip){bkT+=dt;if(bkT>25){bkT=0;genBook()}}
 if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.opacity=0}
 if(IND[0]||IND[1]){indT+=dt;if(indT>.7){indT=0;tone(1250,.025,'square',.018)}}
 engSnd(thr,Math.abs(pl.vl)>2.5&&av>5?Math.min(.035,(Math.abs(pl.vl)-2.5)*.01):0);
 screech(Math.abs(pl.vl)>2.2&&av>4?Math.min(.05,(Math.abs(pl.vl)-2.2)*.012):0);
 saveT+=dt;if(saveT>=15){saveT=0;save()}
}
/* ---------- HUD ---------- */
const mm=$('mm');const mmCtx=mm?mm.getContext('2d'):null;
function roadName(){const n=near(pl.x,pl.z);return n[1]&&n[0]<12?n[1][5].name:'Off-road'}
function drawMM(){const S=[.21,.07,.026][mmZ],c=mmCtx;if(!c)return;const X=x=>(x-pl.x)*S+70,Y=z=>(z-pl.z)*S+70,dot=(x,z,col,r)=>{let px=X(x),pz=Y(z);const dx=px-70,dz=pz-70,d=Math.hypot(dx,dz);if(d>64){px=70+dx/d*64;pz=70+dz/d*64}c.fillStyle=col;c.beginPath();c.arc(px,pz,r,0,7);c.fill()};
 c.fillStyle='#17151f';c.fillRect(0,0,140,140);c.strokeStyle='#5b5873';c.lineCap='round';
 EDG.forEach(e=>{c.lineWidth=Math.max(1.5,e.w*S);c.beginPath();e.pts.forEach((p,i)=>i?c.lineTo(X(p[0]),Y(p[1])):c.moveTo(X(p[0]),Y(p[1])));c.stroke()});
 if(RT){c.strokeStyle='#38d9ff';c.lineWidth=3;c.beginPath();RT.pts.forEach((p,i)=>i?c.lineTo(X(p[0]),Y(p[1])):c.moveTo(X(p[0]),Y(p[1])));c.stroke()}FU.forEach(f=>dot(f[0],f[1],'#38bdf8',3));const t=tgt();if(t)dot(t[1],t[2],trip.stage?'#34d399':'#fb923c',4.5);
 c.fillStyle='#8b8aa0';AI.forEach(a=>{const x=X(a.x),y=Y(a.z);if(x>0&&x<140&&y>0&&y<140)c.fillRect(x-1,y-1,2,2)});
 c.save();c.translate(70,70);c.rotate(Math.PI-pl.h);c.fillStyle='#f5c518';c.beginPath();c.moveTo(0,-6);c.lineTo(4,5);c.lineTo(-4,5);c.fill();c.restore()}
function hud(){
 $('wal').textContent=mode===2?'₹'+Math.round(wallet):'Free drive';$('rat').textContent=(tN?(tSum/tN).toFixed(1):'–')+' · '+TIERS[tier()];$('trn').textContent=tN;
 $('fb').style.width=fuel+'%';$('fb').style.background=fuel<20?'#ef4444':'#f5c518';$('hbr').style.width=hp+'%';$('hbr').style.background=hp<30?'#ef4444':'#34d399';
 $('kmh').textContent=Math.round(Math.abs(pl.v)*3.6);$('gr').textContent=(pl.gear<0?'R':'D'+pl.gear)+' \u00b7 '+Math.round(pl.rpm/10)*10+' rpm'+(Math.abs(pl.vl)>2.5&&Math.abs(pl.v)>5?' \u00b7 DRIFT':'');$('rpm').style.width=Math.min(100,pl.rpm/63)+'%';$('rpm').style.background=pl.rpm>5600?'#ef4444':'#f5c518';$('rn').textContent=roadName()+(night?' · night':'');
 const t=tgt();let s;
 if(svc)s='Refuelling and repairs…';else if(mode!==2)s='Free drive: explore the district. Blue rings are fuel stations';else if(!trip)s=isMobile?'Tap a fare to accept':'Accept a booking (press 1, 2 or 3)';
 else if(!trip.stage)s='Pick up at '+trip.f[0];else s='Drop at '+trip.t[0]+' · '+Math.max(0,Math.ceil(trip.lim-trip.el))+'s left';
 if(trip&&trip.d<30&&Math.abs(pl.v)>=3.5)s='Slow down and pull over by the kerb';
 $('tc').textContent=s;
 const ar=$('ar'),ad=$('ad');if(t){const rel=Math.atan2(t[1]*P-pl.x,t[2]*P-pl.z)-pl.h;ar.style.display='block';ar.style.transform='translateX(-50%) rotate('+(-rel)+'rad)';ad.textContent=Math.round(trip.d||0)+' m'}else{ar.style.display='none';ad.textContent=''}
 drawMM();sigHud();careerHud();hud2()}
/* ---------- render ---------- */
function render(dt){
 ODO+=Math.abs(pl.v)*dt/1000;
 tx.g.position.set(pl.x,0,pl.z);tx.g.rotation.y=pl.h;tx.ext.visible=!cam1;
 const ac=(pl.v-pv)/Math.max(dt,.001),kk=cam1?.35:1,sdt=Math.min(dt,.03);pv=pl.v;
 SU.bump-=dt;if(pl.v>4&&SU.bump<=0){SU.bump=rnd(.08,.25);SU.yv+=rnd(-1,1)*.012*Math.min(1,pl.v/20)}if(shake>.27)SU.yv+=.05;
 const tp=Math.max(-.05,Math.min(.05,-ac*.004)),tr=Math.max(-.06,Math.min(.06,(pl.ay||0)*.0045));
 SU.pv+=(-110*(SU.p-tp)-13*SU.pv)*sdt;SU.p+=SU.pv*sdt;SU.rv+=(-110*(SU.r-tr)-13*SU.rv)*sdt;SU.r+=SU.rv*sdt;SU.yv+=(-140*SU.y-15*SU.yv)*sdt;SU.y+=SU.yv*sdt;
 tx.body.rotation.x=SU.p*kk;tx.body.rotation.z=SU.r*kk;tx.body.position.y=SU.y*kk;
 tx.wh.forEach(w=>w.rotation.x+=pl.v*dt/.36);tx.yw.forEach(y=>y.rotation.y=pl.st*.9);tx.sw.rotation.z=-pl.st*2.6;
 const bl=Math.floor(performance.now()/380)%2;TLm.color.set(pl.brk?'#ff2a2a':'#7a1010');RVm.color.set(pl.v<-.3?'#ffffff':'#4a4a4a');
 INL.color.set(IND[0]&&bl?'#ffa200':'#4a3000');INR.color.set(IND[1]&&bl?'#ffa200':'#4a3000');tx.pax.visible=!!(trip&&trip.stage);if(cam1)drawCl(bl);
 const fx=Math.sin(pl.h),fz=Math.cos(pl.h);
 
 cam.up.set(0,1,0);
 if(cm===0){let tg=pl.h;if(Math.hypot(pl.v,pl.vl)>4&&pl.v>=0)tg=Math.atan2(Math.sin(pl.h)*pl.v+Math.cos(pl.h)*pl.vl,Math.cos(pl.h)*pl.v-Math.sin(pl.h)*pl.vl);let d2=tg-CH;d2=Math.atan2(Math.sin(d2),Math.cos(d2));CH+=d2*Math.min(1,dt*2.5);
  const dist=9+Math.abs(pl.v)*.1;cam.position.lerp(new THREE.Vector3(pl.x-Math.sin(CH)*dist,4.4+Math.min(Math.abs(pl.v)*.05,1.4),pl.z-Math.cos(CH)*dist),Math.min(1,dt*7));cam.lookAt(pl.x+fx*5,1.6,pl.z+fz*5)}
 else if(cm===2){cam.position.set(pl.x+fx*1.3,1.42,pl.z+fz*1.3);cam.lookAt(pl.x+fx*30,1.1,pl.z+fz*30)}
 else if(cm===3){cam.up.set(fx,0,fz);cam.position.set(pl.x,42+Math.abs(pl.v)*.8,pl.z);cam.lookAt(pl.x+fx*3,0,pl.z+fz*3)}
 else if(cm===4){const dd=7.5+Math.abs(pl.v)*.08;cam.position.lerp(new THREE.Vector3(pl.x+fx*dd,3.2,pl.z+fz*dd),Math.min(1,dt*7));cam.lookAt(pl.x,1.1,pl.z)}
 else if(cm===5){if(gOpen&&!ob.drag)ob.y+=dt*.35;const cp=Math.cos(ob.p);cam.position.set(pl.x+Math.sin(pl.h+ob.y)*cp*ob.d,1.1+Math.sin(ob.p)*ob.d,pl.z+Math.cos(pl.h+ob.y)*cp*ob.d);cam.lookAt(pl.x,1.1,pl.z)}
 else{cam.position.set(pl.x-fx*.30-Math.cos(pl.h)*.45,1.44,pl.z-fz*.30+Math.sin(pl.h)*.45);cam.lookAt(pl.x+fx*30,1.32,pl.z+fz*30)}
 if(shake>0){cam.position.x+=rnd(-.15,.15);cam.position.y+=rnd(-.1,.1)}
 const t=tgt();mk.visible=!!t;if(t){const k=pinfo(t),col=trip.stage?'#34d399':'#fb923c';mk.position.set(k.kx,0,k.kz);mk.rotation.y=k.yaw;mk.children.forEach(c=>{if(c.userData.fl){c.position.x=4*k.sd;if(c.userData.fc)c.material.color.set(col)}})}
 const ff=cm===0?62+Math.min(16,Math.abs(pl.v)*.45):cm===3?50:cm===1?64:68;if(Math.abs(cam.fov-ff)>.05){cam.fov+=(ff-cam.fov)*Math.min(1,dt*5);cam.updateProjectionMatrix()}
 sigDraw();sun.position.set(pl.x+80,75,pl.z+40);sun.target.position.set(pl.x,0,pl.z);sky.position.copy(cam.position);rainStep(dt);if(wx===1){const wa=Math.sin(performance.now()/230)*.75;tx.wip.forEach((w,i)=>w.rotation.y=wa*(i?-1:1))}
 renderFrame(R,POST,sc,cam)}
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(!menu&&!gOpen&&!fmOpen&&!rotBlock){tick(dt);hud();autoQ(dt)}render(dt);requestAnimationFrame(frame)}
POST=createPostFX(R,sc,cam);applyQuality(POST,QL);setQ(QL,1);
cam.position.set(-10,6,25);requestAnimationFrame(frame);
/* inline HTML handlers live outside module scope, so expose the ones the markup calls */
Object.assign(window,{setQ,toggleSnd,resetCareer,resumeGame,fmz,fmFit,drawFM,toggleFM,setCam,enterGame,loadProfile,applyUP,applyCar,showMenu,openProfile,closeProfile,setWx,setNight,toggleNight,toggleHB,setVol,setSteer,toggleVib});
syncWx();setVol(VOL);setSteer(Math.max(0,STEERS.indexOf(STEER)),1);{const vb=$('vib');if(vb)vb.textContent=VIB?'On':'Off'}
/* dev-only inspection hook for automated QA — dead code in production builds */
if(import.meta.env.DEV){
 window.__qa={get pl(){return pl},get trip(){return trip},get book(){return book},get PXm(){return PXm},get mode(){return mode},get hist(){return hist},get wallet(){return wallet},get tN(){return tN},get hb(){return hbOn},get wx(){return wx},get night(){return night},get day(){return DAY},get streak(){return STREAK},get ai(){return AI},get edges(){return EDG},get nodes(){return NODES},get buildings(){return BL},get trees(){return TRN},get treePts(){return TREEQ},get backdrop(){return BT},route,acc,genBook,arrive,tgt,pinfo,start,toggleHB,setWx,setNight,tick,K};
}
/* ---------- phase 2: PBR ground textures + HDR reflections ---------- */
(async()=>{
 try{
  const [road,walk,hdr]=await Promise.all([
   loadPBRSet('/assets/tex/asphalt',4,4),
   loadPBRSet('/assets/tex/pavers',3,6),
   loadHDR(R,'/assets/hdri/sky_1k.hdr'),
  ]);
  HDRI_ENV=hdr;sc.environment=hdr;
  const apply=(m,set)=>{m.map=set.diffuse;m.normalMap=set.normal;m.roughnessMap=set.arm;m.metalnessMap=set.arm;m.emissiveMap=set.diffuse;m.roughness=1;m.metalness=1;m.color.set('#ffffff');m.needsUpdate=true};
  apply(MAT_RD,road);apply(MAT_SW,walk);
  MAT_RD.userData.tint='#8a8a8a';MAT_RD.userData.tintWet='#666a71';
  MAT_SW.userData.tint='#b8b8b8';MAT_SW.userData.tintWet='#8e9198';
  applyEnv();
  console.info('[assets] PBR road, pavers and HDR environment ready');
 }catch(e){console.warn('[assets] environment failed:',e)}
})()
setTimeout(()=>{showMenu()},60)

