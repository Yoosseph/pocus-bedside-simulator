/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* Lung-specific anatomy and probe geometry. */
(function(G){
'use strict';
const T=G.TEE,V=T.V,rad=Math.PI/180;
const zones=[
{id:'R1',name:'Right anterior',lobe:'Right upper lobe',theta:-28,z:28,ics:'1st–3rd ICS · midclavicular',depth:70},
{id:'R2',name:'Right anterolateral',lobe:'Right middle lobe',theta:-64,z:-28,ics:'4th–5th ICS · anterior axillary',depth:70},
{id:'R3',name:'Right posterolateral',lobe:'Right lower lobe',theta:-106,z:-84,ics:'5th–7th ICS · mid-to-posterior axillary',depth:180},
{id:'L1',name:'Left anterior',lobe:'Left upper lobe',theta:28,z:28,ics:'1st–3rd ICS · midclavicular',depth:70},
{id:'L2',name:'Left anterolateral',lobe:'Lingula',theta:64,z:-28,ics:'4th–5th ICS · anterior axillary',depth:70},
{id:'L3',name:'Left posterolateral',lobe:'Left lower lobe',theta:106,z:-88,ics:'5th–7th ICS · mid-to-posterior axillary',depth:180}
];
const cases=[
{id:'hemiR',name:'Hemidiaphragm dysfunction · right',short:'Right paradoxical diaphragm',note:'R3: the liver and right diaphragm sit cranially and move farther toward the head during inspiration. Compare L3 for normal caudal descent. This demonstrates a paradoxical-motion variant of dysfunction; not all dysfunction has this motion pattern.'},
{id:'hemiL',name:'Hemidiaphragm dysfunction · left',short:'Left paradoxical diaphragm',note:'L3: the spleen and left diaphragm sit cranially and move farther toward the head during inspiration. Compare R3 for normal caudal descent. This demonstrates a paradoxical-motion variant of dysfunction; not all dysfunction has this motion pattern.'},
{id:'combined',name:'Effusion + consolidation',short:'Mixed basal findings',note:'Right basal effusion and left basal consolidation. Inspect both lung bases and compare with the other zones.'},
{id:'focalstill',name:'Focal absent sliding · R1',short:'Focal absent sliding',note:'Sliding is absent at R1 and preserved elsewhere. Absence of sliding is a finding with several possible causes, not a specific diagnosis.'},
{id:'focalpulse',name:'Focal absent sliding + pulse · R1',short:'Focal lung pulse',note:'R1 lacks respiratory sliding but has a lung pulse. The other windows retain their normal motion.'},
{id:'normal',name:'Normal aeration',short:'Normal',note:'Sliding pleura and horizontal A-lines. At the bases, follow the diaphragm and identify the liver or spleen and subdiaphragmatic spine.'},
{id:'b',name:'Diffuse B-lines',short:'Diffuse B-lines',note:'Multiple B-lines in both lungs. This is an interstitial pattern; ultrasound alone does not establish its cause.'},
{id:'focal',name:'Focal B-lines · right',short:'Focal B-lines',note:'B-lines are confined to R2 in this case. Compare the other zones before describing the distribution.'},
{id:'confluent',name:'Confluent B-lines',short:'Confluent B-lines',note:'Broad vertical artifacts occupy much of the interspace and efface the A-lines. This appearance is not specific for cardiogenic edema.'},
{id:'pulse',name:'Absent sliding + pulse',short:'Lung pulse',note:'Respiratory sliding is absent but a small cardiac-synchronous lung pulse remains. Absence of sliding alone does not establish pneumothorax.'},
{id:'ptx',name:'Pneumothorax pattern · right',short:'No sliding / pulse / B-lines',note:'R1 and R2 show a static pleural interface without B-lines or lung pulse. Pneumothorax is possible; this constellation alone is not specific.'},
{id:'point',name:'Lung point · right',short:'Lung point',note:'At R2, sliding aerated lung advances into and retreats from a static pleural interface. Slide within the zone to explore the boundary.'},
{id:'effusion',name:'Pleural effusion · right',short:'Pleural effusion',note:'R3 contains fluid above the diaphragm, with mobile compressed lung and visible supradiaphragmatic spine. Left-sided views are unaffected.'},
{id:'consolidation',name:'Consolidation · left',short:'Consolidation',note:'L3 shows tissue-like lung, an irregular deep boundary and moving air bronchograms. The appearance supports an infiltrative process but requires clinical context.'},
{id:'sce',name:'Subcutaneous air · right',short:'Inadequate pleural window',note:'Superficial air in R1 blocks the pleural line. Do not interpret a nonvisualized pleural line as absent sliding.'}
];
function zone(id){return zones.find(z=>z.id===id)||zones[0];}
function home(id){const z=zone(id);return {theta:z.theta,z:z.z,rot:0,fan:0,rock:0};}
function clamp(s){return {theta:Math.max(-125,Math.min(125,s.theta)),z:Math.max(-110,Math.min(65,s.z)),rot:((s.rot+540)%360)-180,fan:Math.max(-40,Math.min(40,s.fan)),rock:Math.max(-40,Math.min(40,s.rock))};}
function surface(theta,z){let a=theta*rad;return [145*Math.sin(a),100*Math.cos(a),z];}
function pose(s){let a=s.theta*rad,tip=surface(s.theta,s.z),n=V.norm([-Math.sin(a)/145,-Math.cos(a)/100,0]);let i=V.rot([0,0,1],n,s.rot*rad),e=V.cross(n,i);n=V.rot(n,i,s.fan*rad);e=V.rot(e,i,s.fan*rad);n=V.rot(n,e,s.rock*rad);i=V.rot(i,e,s.rock*rad);return {tip,n,i,L:V.mul(i,-1),N:V.norm(V.cross(i,n)),state:s};}
function nearest(s){let p=surface(s.theta,s.z);return zones.reduce((a,z)=>V.len(V.sub(p,surface(z.theta,z.z)))<V.len(V.sub(p,surface(a.theta,a.z)))?z:a,zones[0]);}
function region(x,y,z){const th=Math.atan2(x/145,y/100)/rad;return (x<0?'R':'L')+(z>-2?'1':Math.abs(th)<86?'2':'3');}
function finding(id,r){
 if((id==='hemiR'&&r==='R3')||(id==='hemiL'&&r==='L3'))return 'paradox';
 if(id==='combined'&&r==='R3')return 'effusion';if(id==='combined'&&r==='L3')return 'consolidation';
 if(id==='focalstill'&&r==='R1')return 'ptx';if(id==='focalpulse'&&r==='R1')return 'pulse';
 if(id==='b')return 'b';if(id==='confluent')return 'confluent';
 if(id==='focal'&&r==='R2')return 'b';if(id==='pulse')return 'pulse';
 if(id==='ptx'&&(r==='R1'||r==='R2'))return 'ptx';
 if(id==='point'&&r==='R1')return 'ptx';if(id==='point'&&r==='R2')return 'point';
 if(id==='effusion'&&r==='R3')return 'effusion';if(id==='consolidation'&&r==='L3')return 'consolidation';
 if(id==='sce'&&r==='R1')return 'sce';return 'normal';
}
function sample(p,id,time,sourceRegion){
 const x=p[0],y=p[1],z=p[2],rho=Math.hypot(x/145,y/100),d=(1-rho)*110,th=Math.atan2(x/145,y/100)/rad,r=region(x,y,z),f=finding(id,sourceRegion||r);
 const breath=Math.sin(time*2*Math.PI/4),dia=-78-.15*d+3*breath+(x>0?-5:0);
 if(d<0)return {m:'outside',d,r,f};
 if(d<2)return {m:'skin',d,r,f};
 if(f==='sce'&&d>6)return {m:'air',d,r,f};
 // Ribs are elliptical arcs at repeated cranio-caudal levels; sample the same solids from any plane.
 const ribDist=Math.abs(((z+2800)%28)-14);
 if(d>8&&d<20&&ribDist<7*Math.sqrt(Math.max(0,1-Math.pow((d-14)/6,2))))return {m:'rib',d,r,f};
 if(d<21+(f==='pulse'?.65*Math.sin(time*2*Math.PI*1.2):0))return {m:'soft',d,r,f};
 if(z<dia){
  if(d>76)return {m:'spine',d,r,f};
  if(z>dia-1.8)return {m:'diaphragm',d,r,f};
  return {m:x<0?'liver':'spleen',d,r,f};
 }
 if(f==='effusion'&&z<dia+48){
  if(d>76)return {m:'spine',d,r,f};
  if(d>28&&d<65&&z>dia+26+5*breath+8*Math.sin(d/16))return {m:'compressed',d,r,f};
  return {m:'fluid',d,r,f};
 }
 if(f==='consolidation'&&z<dia+54){
  if(d>85+5*Math.sin(z*.7))return {m:'lung',d,r,f};
  return {m:'consolidation',d,r,f};
 }
 return {m:'lung',d,r,f};
}
function moving(f,p,time){if(f==='ptx'||f==='sce')return {slide:false,pulse:false};if(f==='pulse')return {slide:false,pulse:true};if(f==='point'){return {slide:p[2] > -20+18*Math.sin(time*Math.PI/2),pulse:false};}return {slide:true,pulse:true};}
function score(s,id,stats,depth,gain,probe,seconds,hint){
 let z=zone(id),p=pose(s),q=pose(home(id)),distance=V.len(V.sub(p.tip,q.tip));
 const plane=Math.acos(Math.min(1,Math.abs(V.dot(p.N,q.N))))/rad,beam=V.angle(p.n,q.n)/rad,indicator=V.angle(p.i,q.i)/rad;
 let reasons=[];if(nearest(s).id!==id||distance>20)reasons.push('Move the probe to the requested '+id+' window.');
 if(indicator>30)reasons.push('Rotate the marker toward the head (screen left).');
 if(plane>25||beam>35)reasons.push('Reduce the tilt and align the imaging plane with the target.');
 if(gain<35||gain>85)reasons.push('Adjust gain so bright interfaces remain distinct from dark tissue.');
 if(id.endsWith('3')){
 if(probe==='linear')reasons.push('Use a low-frequency sector or curvilinear probe for the deep landmarks.');
 if(!(stats.diaphragm>12&&stats.organ>12&&stats.spine>12))reasons.push('Include the diaphragm, liver or spleen, and subdiaphragmatic spine; adjust depth and aim.');
 }else{
 if(stats.centerBlocked)reasons.push('Slide off the rib: the center beam is shadowed.');
 if(stats.pleuralFraction<.12)reasons.push('Find the pleural line through an open interspace.');
 if(stats.ribRays<2)reasons.push('Include the bounding ribs and their shadows.');
 if(depth<50)reasons.push('Increase depth to include an A-line below the pleura.');
 }
 if(seconds<4)reasons.push('Observe at least one full four-second respiratory cycle before storing.');
 let stars=reasons.length?0:plane<=6&&distance<=5&&indicator<=6?3:plane<=12&&distance<=10?2:1;if(hint)stars=Math.min(2,stars);
 return {stars,reasons,distance,plane,beam,indicator};
}
T.Lung={zones,cases,zone,home,clamp,pose,nearest,surface,sample,finding,moving,score};
})(typeof window!=='undefined'?window:globalThis);
