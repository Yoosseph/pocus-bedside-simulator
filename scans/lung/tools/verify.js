/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* Run with Node; no dependencies. Tests geometry, rendered evidence and score exclusions. */
const assert=require('node:assert/strict');
{require('../../../js/vec.js');require('../js/lung.js');require('../js/basal.js');require('../js/echo.js');require('../js/phenotypes.js');}
const TEE=globalThis.TEE||globalThis._0;
const L=TEE.Lung,E=TEE.LungEcho;let checks=0;
function check(condition,message){assert.ok(condition,message);checks++;}
function render(z,c='normal',p='sector',time=0,d=L.zone(z).depth,s=L.home(z)){return E.render(s,c,p,d,60,time);}
for(const z of L.zones){
 const s=L.home(z.id),r=render(z.id);let score=L.score(s,z.id,r.stats,z.depth,60,'sector',4,false);
 check(score.stars===3,z.id+' canonical landmark/plane pass');
 check(L.score(s,z.id,r.stats,z.depth,60,'sector',4,true).stars===2,'Hint caps stars');
 check(L.score(s,z.id,r.stats,z.depth,60,'sector',1,false).stars===0,'Motion observation required');
 check(L.score(s,z.id,r.stats,z.depth,20,'sector',4,false).stars===0,'Poor gain rejected');
 const reversed={...s,rot:180};check(L.score(reversed,z.id,r.stats,z.depth,60,'sector',4,false).stars===0,'Reversed marker rejected');
 const wrong=L.home(z.id[0]==='R'?'L'+z.id[1]:'R'+z.id[1]);check(L.score(wrong,z.id,r.stats,z.depth,60,'sector',4,false).stars===0,'Wrong side rejected');
 for(const tilt of [-4,4]){const st={...s,rot:tilt};const rr=render(z.id,'normal','sector',0,z.depth,st);check(L.score(st,z.id,rr.stats,z.depth,60,'sector',4,false).stars>0,z.id+' small rotation remains usable');}
 if(z.id.endsWith('3')){let shallow=render(z.id,'normal','sector',0,50);check(L.score(s,z.id,shallow.stats,50,60,'sector',4,false).stars===0,'Missing deep landmarks rejected');}
 else{const st={...s,z:s.z+14},rib=render(z.id,'normal','sector',0,z.depth,st);check(rib.stats.centerBlocked,'Rib blocks center ray');check(L.score(st,z.id,rib.stats,z.depth,60,'sector',4,false).stars===0,'Center rib shadow cannot pass');}
 console.log(z.id+' — required rendered landmarks and physical plane pass');
}
const sce=render('R1','sce','linear',0,50);check(sce.stats.pleuralRays===0,'Subcutaneous air hides pleura');
const eff=render('R3','effusion'),normalBase=render('R3');check(eff.stats.fluid>1000,'Effusion visible');check(eff.stats.spine>normalBase.stats.spine,'Effusion extends visible spine');
check(render('L3','consolidation').stats.consolidation>1000,'Consolidation visible');
check(render('L3','effusion').stats.fluid===0,'Right effusion does not leak to left');
check(L.finding('focal','L2')==='normal','Focal right B-lines spare left');
function difference(a,b){let n=0;for(let i=0;i<a.data.length;i+=4)if(a.data[i]!==b.data[i])n++;return n;}
check(difference(render('R1','ptx','linear',0,50),render('R1','ptx','linear',.4,50))===0,'Pneumothorax interface is stationary');
check(difference(render('R1','pulse','linear',0,50),render('R1','pulse','linear',.2,50))>100,'Lung pulse changes rendered pixels');
check(difference(render('R1','normal','linear',0,50),render('R1','normal','linear',.5,50))>1000,'Sliding changes rendered pixels');
check(difference(render('R2','point','linear',0,50),render('R2','point','linear',3,50))>100,'Lung point changes rendered pixels');
check(L.moving('point',[0,0,-10],0).slide&&!L.moving('point',[0,0,-10],1).slide,'Lung point boundary crosses a sampled pleural point');
let b=render('R2','b','sector',0,120),a=render('R2','normal','sector',0,120);check(b.anchors.bline&&difference(a,b)>2000,'B-lines rendered, not just case labels');
for(const probe of ['linear','sector','curved']){check(render('R1','normal',probe).data.some(x=>x>0&&x<255),'Transducer renders '+probe);}


check(TEE.Phenotypes.list.length===5,'Five canonical phenotypes');
check(!TEE.Phenotypes.list.includes(TEE.Phenotypes.quality),'Quality is a separate outcome');
for(const z of L.zones){
 check(L.finding('focalstill',z.id)===(z.id==='R1'?'ptx':'normal'),'Absent sliding remains focal '+z.id);
 check(L.finding('focalpulse',z.id)===(z.id==='R1'?'pulse':'normal'),'Pulse variant remains focal '+z.id);
 check(L.finding('focal',z.id)===(z.id==='R2'?'b':'normal'),'Focal B-line distribution '+z.id);
 check(L.finding('b',z.id)==='b','Diffuse B-lines bilateral '+z.id);
 check(L.finding('combined',z.id)===(z.id==='R3'?'effusion':z.id==='L3'?'consolidation':'normal'),'Combined basal distribution '+z.id);
}
for(const z of ['R3','L3']){
 const o=TEE.Basal.organs[z],d=TEE.Basal.dome;
 check(d(z,o.c[1],0)<d(z,o.c[1]-o.r[1]*.7,0)&&d(z,o.c[1],0)<d(z,o.c[1]+o.r[1]*.7,0),'Dome apex bows cranially '+z);
 check(d(z,o.c[1],0,2)>d(z,o.c[1],0,0),'Diaphragm descends caudally with inspiration '+z);
 check(difference(render(z),render(z,'normal','sector',2))>1000,'Basal respiratory movement '+z);
}
const con=render('L3','consolidation');
check(con.stats.bronchogram>10,'Air bronchograms visible within consolidation');
check(eff.stats.compressed>100,'Compressed lung visible in fluid');
check(difference(render('R3','effusion'),render('R3','effusion','sector',2))>1000,'Effusion lung and diaphragm move');


for(const [id,z,other] of [['hemiR','R3','L3'],['hemiL','L3','R3']]){
 for(const zone of L.zones)check(L.finding(id,zone.id)===(zone.id===z?'paradox':'normal'),'Dysfunction limited to affected base '+id+zone.id);
 const B=TEE.Basal,o=B.organs[z];
 check(B.dome(z,o.c[1],0,0,'paradox')<B.dome(z,o.c[1],0,0)-20,'Resting diaphragm elevated '+z);
 check(B.dome(z,o.c[1],0,2,'paradox')<B.dome(z,o.c[1],0,0,'paradox'),'Paradoxical cranial inspiration '+z);
 const ex=render(z,id,'sector',0,180),ins=render(z,id,'sector',2,180);
 check(ex.stats.organ>1000&&ins.stats.organ>1000,'Elevated organ visible through breath '+z);
 check(ex.stats.diaphragm>50&&ins.stats.diaphragm>50,'Elevated dome visible through breath '+z);
 check(difference(ex,ins)>1000,'Paradoxical movement renders '+z);
 check(difference(render(other,id),render(other,'normal'))===0,'Opposite base unchanged '+id);
 const cx=r=>{let n=0,sum=0;r.codes.forEach((m,i)=>{if(m==='liver'||m==='spleen'){n++;sum+=i%r.W;}});return sum/n;};
 check(cx(ins)<cx(ex),'Organ moves toward screen-left/cranial on inspiration '+z);
}


for(const z of L.zones)for(const offset of [-2,0,2]){
 const s={...L.home(z.id),z:L.home(z.id).z+offset},r=render(z.id,'normal','sector',0,z.depth,s);
 check(r.stats.cranialRibRays>=8,'Cranial rib intersects sector '+z.id+' offset '+offset);
 check(r.stats.caudalRibRays>=8,'Caudal rib intersects sector '+z.id+' offset '+offset);
 check(!r.stats.centerBlocked,'Interspace center stays open '+z.id+' offset '+offset);
}
console.log(`All six views pass. ${checks} checks passed.`);
