/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* Ray-based lung teaching image. Artifacts follow the first visible interface.
   v0.6: the renderer is split into begin → rays → rows → end so the interface can build a
   higher-density frame in short time slices (the "Detail" control) without blocking the page.
   render() still runs all four stages synchronously and its output at the default scale is
   byte-identical to v0.5 (tools/compare-engines.js proves it against the previous engine).
   opt.scale (1, 2 or 4) multiplies pixel, ray and sample density; it is display-only —
   scoring always uses the default scale (see app.js). */
(function(G){'use strict';const T=G.TEE,L=T.Lung,V=T.V;
const W=440,H=360,NB=240;
const LABEL_MATS=['pleura','diaphragm','liver','spleen','fluid','consolidation','spine','bline','aline','rib'];
function hash(x,y){let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function geometry(probe,depth){const R=probe==='curved'?55:0,half=(probe==='curved'?34:40)*Math.PI/180;return {R,half,xmax:probe==='linear'?22:(R+depth)*Math.sin(half),ytop:probe==='linear'?0:R*Math.cos(half),ybot:R+depth};}
// Pixel → (ray, sample) lookup depends only on probe geometry, depth and frame size, so it is
// computed once per combination with exactly the expressions v0.5 evaluated per pixel.
const lutCache=new Map();
function lut(probe,depth,w,h,nb,ns,step){
 const key=probe+'/'+depth+'/'+w+'x'+h+'/'+nb+'/'+ns;let m=lutCache.get(key);if(m)return m;
 const g=geometry(probe,depth),linear=probe==='linear',B=new Int32Array(w*h),J=new Int32Array(w*h);B.fill(-1);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let xx=(x/(w-1)*2-1)*g.xmax,yy=g.ytop+y/(h-1)*(g.ybot-g.ytop),rho=Math.hypot(xx,yy),ang=Math.atan2(xx,yy),d=linear?yy:rho-g.R;
  if(d<0||d>depth||(!linear&&Math.abs(ang)>g.half))continue;
  const k=y*w+x;B[k]=Math.max(0,Math.min(nb-1,Math.round((linear?x/(w-1):(ang/g.half+1)/2)*(nb-1))));J[k]=Math.max(0,Math.min(ns-1,Math.round(d/step)));
 }
 if(lutCache.size>=6)lutCache.delete(lutCache.keys().next().value);
 m={B,J};lutCache.set(key,m);return m;
}
function begin(state,id,probe,depth,gain,time,opt){
 if(L.nearest(state).id.endsWith('3')&&T.Basal)return T.Basal.begin(state,id,probe,depth,gain,time,opt);
 const F=opt&&opt.scale||1,w=W*F,h=H*F,nb=NB*F;
 const pose=L.pose(state),g=geometry(probe,depth),linear=probe==='linear',step=depth/(h-1),stats={pleuralRays:0,ribRays:0,cranialRibRays:0,caudalRibRays:0,diaphragm:0,organ:0,spine:0,fluid:0,consolidation:0,pleuralFraction:0,centerBlocked:false};
 const r={W:w,H:h,NB:nb,F,pose,g,linear,step,rays:new Array(nb),stats,anchors:{},labelAcc:{},data:new Uint8ClampedArray(w*h*4),id,probe,depth,gain,time,region:L.nearest(state).id,map:lut(probe,depth,w,h,nb,h,step)};
 r.rays_=(b0,b1)=>rays(r,b0,b1);r.rows_=(y0,y1)=>rows(r,y0,y1);r.end_=()=>end(r);return r;
}
function rays(r,b0,b1){
 const {NB:nb,H:h,pose,g,linear,step,stats,id,depth,gain,time,region}=r;
 for(let b=b0;b<b1;b++){
  let ang=(b/(nb-1)*2-1)*g.half,dir=linear?pose.n:V.add(V.mul(pose.n,Math.cos(ang)),V.mul(pose.L,Math.sin(ang)));
  let origin=linear?V.add(pose.tip,V.mul(pose.L,(b/(nb-1)*2-1)*22)):V.sub(pose.tip,V.mul(pose.n,g.R));
  const values=new Uint8Array(h),mats=new Array(h);let block=null;
  for(let j=0;j<h;j++){
   let t=j*step,point=V.add(origin,V.mul(dir,t+(linear?0:g.R))),a=L.sample(point,id,time,region),noise=hash(b*3+Math.round(point[2]*2),j*2);
   let val=0,mat=a.m;
   if(block){
    if(block.kind==='rib'){val=2+noise*4;mat='shadow';}
    else if(block.kind==='air'){val=(j%12<2?100:13)*(1-t/depth*.6)+noise*20;mat='airShadow';}
    else{
     let dt=t-block.t,motion=L.moving(block.f,block.p,time),drift=motion.slide?Math.sin(time*Math.PI/2)*5:0;
     let n=hash(Math.floor(b+drift),j),spacing=Math.max(12,block.t),aline=Math.abs((dt+spacing*.5)%spacing-spacing*.5)<step*1.2;
     let bx=(b/(nb-1)*2-1)*28-drift*.35;
     let bline=block.f==='b'?[ -15,-8,0,8,15].some(x=>Math.abs(bx-x)<.7+dt*.012):block.f==='confluent'?Math.abs(bx)<16:false;
     val=bline?150+n*100:(aline?125+n*75:9+n*34)*Math.max(.35,1-dt/depth*.5);mat=bline?'bline':aline?'aline':'artifact';
     if(dt<1.7){let pulse=motion.pulse?Math.sin(time*2*Math.PI*1.2)*.5:0;val=160+hash(Math.floor(b+drift),Math.floor(j+pulse))*95;mat='pleura';}
    }
   }else{
    switch(mat){
     case 'outside':val=0;break;
     case 'skin':val=125+noise*90;break;
     case 'soft':val=22+noise*67+Math.pow(Math.sin(a.d*1.8),16)*32;break;
     case 'rib':val=180+noise*65;block={kind:'rib',t};stats.ribRays++;if(b<nb/2)stats.cranialRibRays++;else stats.caudalRibRays++;if(Math.abs(b-nb/2)<2)stats.centerBlocked=true;break;
     case 'air':val=190+noise*60;block={kind:'air',t};break;
     case 'lung':val=190+noise*65;block={kind:'lung',t,f:a.f,p:point};stats.pleuralRays++;mat='pleura';break;
     case 'diaphragm':val=185+noise*65;break;
     case 'liver':case 'spleen':val=43+noise*83;break;
     case 'spine':val=145+noise*90;block={kind:'rib',t};break;
     case 'fluid':val=2+noise*7;break;
     case 'compressed':val=57+noise*92;break;
     case 'consolidation':val=46+noise*85;let dot=Math.sin(point[2]*.6+Math.sin(time*Math.PI/2)*.5)*Math.sin(a.d*.75);if(dot>.84)val=225;break;
    }
   }
   values[j]=Math.min(255,val*(gain/60));mats[j]=mat;
  }
  r.rays[b]={values,mats};
 }
}
function rows(r,y0,y1){
 const {W:w,rays:rs,stats,labelAcc,data,map}=r,{B,J}=map;
 for(let y=y0;y<y1;y++)for(let x=0;x<w;x++){
  let k=(y*w+x)*4,i=y*w+x;data[k+3]=255;
  const b=B[i];if(b<0)continue;const j=J[i];
  let val=rs[b].values[j],m=rs[b].mats[j];data[k]=data[k+1]=data[k+2]=val;
  if(m==='diaphragm')stats.diaphragm++;if(m==='liver'||m==='spleen')stats.organ++;if(m==='spine'&&val>40)stats.spine++;if(m==='fluid')stats.fluid++;if(m==='consolidation')stats.consolidation++;
  if(LABEL_MATS.includes(m)&&val>20){if(!labelAcc[m])labelAcc[m]=[];labelAcc[m].push([x,y]);}
 }
}
function end(r){
 const {labelAcc,anchors,stats}=r;
 for(let m in labelAcc){let points=labelAcc[m];if(points.length>12)anchors[m]=points[Math.floor(points.length*.55)];}
 stats.pleuralFraction=stats.pleuralRays/r.NB;
 return {W:r.W,H:r.H,data:r.data,stats,anchors,pose:r.pose,probe:r.probe,depth:r.depth,time:r.time,scale:r.F};
}
function render(state,id,probe,depth,gain,time,opt){
 const r=begin(state,id,probe,depth,gain,time,opt);r.rays_(0,r.NB);r.rows_(0,r.H);return r.end_();
}
T.LungEcho={render,begin,geometry};
})(typeof window!=='undefined'?window:globalThis);
