/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* Basal lung model.
   Adapts the FAST body.js ellipsoid dome envelope, abdomen.js solid-organ/capsule
   geometry, and echo.js spatial texture / fluid-enhancement approach to a lung window.
   Coordinates in each fixed patient-space patch: u caudal, d medial/deep, e elevational.
   The diaphragm is a surface of the organ envelope, never a painted screen line. */
(function(G){'use strict';const T=G.TEE,V=T.V,L=T.Lung;
const organs={R3:{c:[30,74,0],r:[69,66,60],name:'liver'},L3:{c:[12,70,0],r:[54,58,43],name:'spleen'}};
function ellipsoid(c,r,u,d,e){return ((u-c[0])/r[0])**2+((d-c[1])/r[1])**2+((e-c[2])/r[2])**2;}
// FAST ellTopZ, with its cranial axis expressed as -u. Bow is toward the head.
function excursion(time,f='normal'){const inspiration=(1-Math.cos(time*Math.PI/2))/2;return f==='paradox'?-24-10*inspiration:6*inspiration;}
function dome(side,d,e,time=0,f='normal'){const o=organs[side],q=1-((d-o.c[1])/o.r[1])**2-((e-o.c[2])/o.r[2])**2;return q>0?o.c[0]+excursion(time,f)-o.r[0]*Math.sqrt(q):null;}
function local(point,side){const q=L.pose(L.home(side)),v=V.sub(point,q.tip);return [V.dot(v,q.L),V.dot(v,q.n),V.dot(v,q.N)];}
function segment(u,d,e,a,b){const v=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],p=[u-a[0],d-a[1],e-a[2]],t=Math.max(0,Math.min(1,V.dot(p,v)/V.dot(v,v)));return Math.hypot(p[0]-t*v[0],p[1]-t*v[1],p[2]-t*v[2]);}
const vessels=[[[20,57,0],[49,85,0]],[[30,67,0],[11,88,3]],[[43,80,0],[63,105,-3]]];
const bronch=[[[-48,64,0],[-52,102,1]],[[-50,79,1],[-63,95,0]],[[-51,84,1],[-44,97,-1]],[[-57,89,0],[-64,104,1]]];
function classify(u,d,e,side,f,time){
 const o=organs[side],inspire=(1-Math.cos(time*Math.PI/2))/2,shift=excursion(time,f),c=[o.c[0]+shift,o.c[1],0];
 if(d<0||d>190||Math.abs(e)>95)return 'outside';
 if(d<2)return 'skin';
 const rib=Math.min(Math.abs(u-14-e*.25),Math.abs(u+14-e*.25));
 if(d>8&&d<20&&rib<7*Math.sqrt(Math.max(0,1-((d-14)/6)**2)))return 'rib';
 if(d<16)return 'soft';
 const dia=dome(side,d,e,time,f),q=ellipsoid(c,o.r,u,d,e);
 // Several discrete vertebral bodies, with discs and a curved reflecting cortex.
 for(let k=-3;k<=3;k++){const vc=[k*25+3,143,0];let vq=ellipsoid(vc,[10,9,36],u,d,e);if(vq<1)return 'spine';}
 if(dia!==null&&u<c[0]&&Math.abs(Math.sqrt(q)-1)*Math.min(...o.r)<1.1)return 'diaphragm';
 if(q<1){
  if(side==='R3')for(const [a,b]of vessels){let dist=segment(u-shift,d,e,a,b);if(dist<1.8)return 'vessel';if(dist<2.3)return 'vesselWall';}
  return q>.965?'capsule':o.name;
 }
 const belowDome=dia!==null&&u>dia;
 if(belowDome)return 'fat';
 // Dependent pleural fluid, entirely cranial to the moving diaphragm.
 if(f==='effusion'&&d>16&&d<141&&u<(dia??20)-1.3&&u> -105){
  const sway=4*Math.sin(time*Math.PI/2);
  if(ellipsoid([-48+sway,56+2*inspire,0],[18,21,24],u,d,e)<1||ellipsoid([-38+sway,75,0],[12,20,19],u,d,e)<1)return 'compressed';
  return 'fluid';
 }
 if(f==='consolidation'&&d>16&&d<125){
  const boundary=-64+4*Math.sin(d*.19)+2*Math.sin(d*.47)+.11*(d-50),end=119+5*Math.sin(u*.31);
  if(u>boundary&&u<(dia??13)-1.4&&d<end&&Math.abs(e)<28){
   const expansion=2.5*Math.sin(time*Math.PI/2);
   for(const [a,b]of bronch)if(segment(u-expansion,d,e,a,b)<1.2)return 'bronchogram';
   return 'consolidation';
  }
 }
 // Aerated lung descends over the basal acoustic window during inspiration (curtain).
 // The costophrenic recess, as in FAST, allows an abdominal acoustic path caudally.
 if(u < (f==='paradox'?-34-10*inspire:-10+11*inspire) - .035*d || (dia!==null&&u<dia))return 'lung';
 return 'fat';
}
function hash(x,y,z=0){let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
// Smooth spatial speckle follows the sampled tissue rather than refreshing like TV static.
function noise(x,y,z){let a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),fx=x-a,fy=y-b,fz=z-c;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);let v=0;for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++)v+=hash(a+i,b+j,c+k)*(i?fx:1-fx)*(j?fy:1-fy)*(k?fz:1-fz);return v;}
// v0.6: begin → rays → rows → end stages (see echo.js); render() runs them all synchronously
// and stays byte-identical to v0.5 at the default scale. opt.scale multiplies density.
const LABEL_MATS=['diaphragm','liver','spleen','fluid','consolidation','spine','bronchogram','compressed','rib'];
const lutCache=new Map();
function lut(linear,R,half,depth,W,H,NB,NS,step,xmax,ytop,ybot){
 const key=(linear?'lin':'R'+R+'/'+half)+'/'+depth+'/'+W+'x'+H+'/'+NB+'/'+NS;let m=lutCache.get(key);if(m)return m;
 const B=new Int32Array(W*H),J=new Int32Array(W*H),E=new Float64Array(W*H);B.fill(-1);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const xx=(x/(W-1)*2-1)*xmax,yy=ytop+y/(H-1)*(ybot-ytop),rho=Math.hypot(xx,yy),ang=Math.atan2(xx,yy),d=linear?yy:rho-R,k=y*W+x;
  if(d<0||d>depth||(!linear&&Math.abs(ang)>half))continue;
  B[k]=Math.max(0,Math.min(NB-1,Math.round((linear?x/(W-1):(ang/half+1)/2)*(NB-1))));J[k]=Math.max(0,Math.min(NS-1,Math.round(d/step)));
  E[k]=linear?1:Math.min(1,Math.max(0,(1-Math.abs(ang)/half)/.07));
 }
 if(lutCache.size>=6)lutCache.delete(lutCache.keys().next().value);
 m={B,J,E};lutCache.set(key,m);return m;
}
function begin(state,id,probe,depth,gain,time,opt={}){
 const side=L.nearest(state).id,f=L.finding(id,side),pose=L.pose(state),ref=L.pose(L.home(side));
 const linear=probe==='linear',R=probe==='curved'?55:0,half=(probe==='curved'?34:40)*Math.PI/180,F=opt.scale||1;
 const W=(opt.small?220:440)*F,H=(opt.small?180:360)*F,NB=(opt.small?130:280)*F,NS=(opt.small?240:480)*F,step=depth/(NS-1),xmax=linear?22:(R+depth)*Math.sin(half),ytop=linear?0:R*Math.cos(half),ybot=R+depth;
 const stats={pleuralRays:0,ribRays:0,cranialRibRays:0,caudalRibRays:0,pleuralFraction:0,centerBlocked:false,diaphragm:0,organ:0,spine:0,fluid:0,consolidation:0,bronchogram:0,compressed:0,supraSpine:0,subSpine:0};
 const originOffset=V.sub(pose.tip,ref.tip),oLocal=[V.dot(originOffset,ref.L),V.dot(originOffset,ref.n),V.dot(originOffset,ref.N)];
 const nLocal=[V.dot(pose.n,ref.L),V.dot(pose.n,ref.n),V.dot(pose.n,ref.N)],lLocal=[V.dot(pose.L,ref.L),V.dot(pose.L,ref.n),V.dot(pose.L,ref.N)];
 const r={W,H,NB,NS,F,side,f,pose,linear,R,half,step,xmax,ytop,ybot,oLocal,nLocal,lLocal,rays:new Array(NB),materials:new Array(NB),stats,points:{},surfacePoints:[],data:new Uint8ClampedArray(W*H*4),codes:new Array(W*H),probe,depth,gain,time,map:lut(linear,R,half,depth,W,H,NB,NS,step,xmax,ytop,ybot)};
 r.rays_=(b0,b1)=>rays(r,b0,b1);r.rows_=(y0,y1)=>rows(r,y0,y1);r.end_=()=>end(r);return r;
}
function rays(r,b0,b1){
 const {NB,NS,side,f,linear,R,half,step,oLocal,nLocal,lLocal,stats,depth,gain,time}=r;
 for(let b=b0;b<b1;b++){
  const ang=(b/(NB-1)*2-1)*half,sa=Math.sin(ang),ca=Math.cos(ang),du=linear?nLocal[0]:nLocal[0]*ca+lLocal[0]*sa,dd=linear?nLocal[1]:nLocal[1]*ca+lLocal[1]*sa,de=linear?nLocal[2]:nLocal[2]*ca+lLocal[2]*sa;
  const lateral=linear?(b/(NB-1)*2-1)*22:0,ou=oLocal[0]-nLocal[0]*R+lLocal[0]*lateral,od=oLocal[1]-nLocal[1]*R+lLocal[1]*lateral,oe=oLocal[2]-nLocal[2]*R+lLocal[2]*lateral;
  const vals=new Float32Array(NS),mats=new Array(NS);let blocked=null,fluidPath=0,prev='soft';
  for(let j=0;j<NS;j++){
   const t=j*step,rr=t+R,u=ou+du*rr,d=od+dd*rr,e=oe+de*rr;
   let m=classify(u,d,e,side,f,time),val=0;
   const speckle=noise(u*1.65,d*2.1,e*.6),coarse=noise(u*.18,d*.22,e*.17),fine=hash(Math.floor(u*2.7),Math.floor(d*3.2),Math.floor(e));
   if(blocked){
    if(blocked.kind==='bone'){m='shadow';val=1.5+speckle*4;}
    else{
     const dt=t-blocked.t,period=Math.max(16,blocked.t),al=Math.exp(-Math.pow(((dt/period)-Math.round(dt/period))*period/1.1,2));
     const slide=3*Math.sin(time*Math.PI/2),an=noise((u+slide)*1.2,d*2.2,e);
     val=8+an*24+al*72*Math.exp(-dt/160);m='artifact';
     if(blocked.kind==='shred'){val+=30*Math.exp(-dt/65)*Math.max(0,noise(u*.45,0,e)-.4);}
     else if(f==='b'||f==='confluent'){
      const a=(b/(NB-1)*2-1)*28-slide*.35,bl=f==='confluent'?Math.abs(a)<17:[-16,-8,0,8,16].some(v=>Math.abs(a-v)<.8+dt*.01);
      if(bl){val=145+an*90;m='bline';}
     }
    }
   }else{
    switch(m){
     case 'outside':val=0;break;
     case 'skin':val=100+speckle*80;break;
     case 'soft':val=20+speckle*62+14*Math.sin(d*2+coarse*4);break;
     case 'fat':val=32+speckle*55+coarse*12;break;
     case 'rib':case 'spine':val=155+speckle*95;blocked={kind:'bone',t};if(m==='rib'){stats.ribRays++;if(b<NB/2)stats.cranialRibRays++;else stats.caudalRibRays++;if(Math.abs(b-NB/2)<2)stats.centerBlocked=true;}break;
     case 'lung':
      if(['consolidation','bronchogram','compressed'].includes(prev)){m='shred';val=100+speckle*95;blocked={kind:'shred',t};}
      else{m='pleura';val=110+speckle*105;blocked={kind:'air',t};stats.pleuralRays++;}
      break;
     case 'diaphragm':val=155+speckle*80;break;
     case 'capsule':val=90+speckle*70;break;
     case 'liver':val=28+speckle*94+coarse*26+fine*16;break;
     case 'spleen':val=32+speckle*91+coarse*18+fine*13;break;
     case 'vessel':val=2+speckle*5;break;
     case 'vesselWall':val=82+speckle*70;break;
     case 'fluid':val=1+speckle*5;fluidPath+=step;break;
     case 'compressed':val=27+speckle*80+coarse*15;break;
     case 'consolidation':val=24+speckle*82+coarse*32;break;
     case 'bronchogram':val=160+speckle*90;break;
    }
    // FAST's fluid-path enhancement, capped to avoid painting bright fluid.
    if(fluidPath&&m!=='fluid'&&m!=='shadow')val*=1+.30*Math.min(1,fluidPath/40);
   }
   val*=Math.max(.44,1-t/depth*.45)*(gain/60);vals[j]=Math.max(0,Math.min(255,val));mats[j]=m;prev=m;
  }
  r.rays[b]=vals;r.materials[b]=mats;
 }
}
function rows(r,y0,y1){
 const {W,H,side,f,pose,linear,R,xmax,ytop,ybot,rays:rs,materials,stats,points,surfacePoints,data,codes,time,map}=r,{B,J,E}=map;
 for(let y=y0;y<y1;y++)for(let x=0;x<W;x++){
  const k=y*W+x;data[k*4+3]=255;const b=B[k];if(b<0)continue;
  const j=J[k],m=materials[b][j];codes[k]=m;
  let val=rs[b][j];val*=E[k];
  data[k*4]=data[k*4+1]=data[k*4+2]=val;
  if(m==='diaphragm'){stats.diaphragm++;surfacePoints.push([x,y]);}
  if(m==='liver'||m==='spleen')stats.organ++;if(m==='spine')stats.spine++;if(m==='fluid')stats.fluid++;if(m==='consolidation')stats.consolidation++;if(m==='compressed')stats.compressed++;if(m==='bronchogram')stats.bronchogram++;
  if(m==='spine'){const xx=(x/(W-1)*2-1)*xmax,yy=ytop+y/(H-1)*(ybot-ytop);const p=V.add(pose.tip,V.add(V.mul(pose.n,yy-R),V.mul(pose.L,xx))),q=local(p,side),bound=dome(side,Math.min(130,q[1]),q[2],time,f);if(q[0]<(bound??0))stats.supraSpine++;else stats.subSpine++;}
  if(LABEL_MATS.includes(m)&&val>10){(points[m]||(points[m]=[])).push([x,y]);}
 }
}
function end(r){
 const {W,H,data,codes,points,stats,surfacePoints}=r;
 // A modest axial point-spread smooths ray sampling while retaining speckle and material truth.
 const raw=data.slice();for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){let k=y*W+x;if(!codes[k])continue;let v=raw[k*4]*.64+(raw[(k-1)*4]+raw[(k+1)*4])*.14+(raw[(k-W)*4]+raw[(k+W)*4])*.04;data[k*4]=data[k*4+1]=data[k*4+2]=v;}
 const anchors={};for(const[m,p]of Object.entries(points))if(p.length>12){let cx=p.reduce((s,a)=>s+a[0],0)/p.length,cy=p.reduce((s,a)=>s+a[1],0)/p.length;anchors[m]=p.reduce((a,b)=>Math.hypot(b[0]-cx,b[1]-cy)<Math.hypot(a[0]-cx,a[1]-cy)?b:a);}
 stats.pleuralFraction=stats.pleuralRays/r.NB;return {W,H,data,stats,anchors,pose:r.pose,probe:r.probe,depth:r.depth,time:r.time,diaphragmPixels:surfacePoints,codes,scale:r.F};
}
function render(state,id,probe,depth,gain,time,opt={}){
 const r=begin(state,id,probe,depth,gain,time,opt);r.rays_(0,r.NB);r.rows_(0,r.H);return r.end_();
}
T.Basal={organs,excursion,dome,local,classify,render,begin,ellipsoid};
})(typeof window!=='undefined'?window:globalThis);
