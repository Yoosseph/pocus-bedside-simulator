/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* Writes PPM files that can be viewed or assembled with standard image tools. */
const fs=require('fs'),path=require('path');require('../../../js/vec.js');require('../js/lung.js');require('../js/basal.js');require('../js/echo.js');
const out=process.argv[2]||'reference-frames';fs.mkdirSync(out,{recursive:true});
const items=TEE.Lung.zones.map(z=>[z.id,'normal','sector',z.depth]);items.push(['R1','normal','linear',50],['R2','b','sector',120],['R2','confluent','sector',120],['R1','ptx','linear',50],['R3','effusion','sector',180],['L3','consolidation','sector',180]);
for(let i=0;i<items.length;i++){const[z,c,p,d]=items[i],r=TEE.LungEcho.render(TEE.Lung.home(z),c,p,d,60,0),buf=Buffer.alloc(r.W*r.H*3);for(let k=0;k<r.W*r.H;k++)buf[k*3]=buf[k*3+1]=buf[k*3+2]=r.data[k*4];const name=String(i+1).padStart(2,'0')+'-'+z+'-'+c+'-'+p;fs.writeFileSync(path.join(out,name+'.ppm'),Buffer.concat([Buffer.from(`P6\n${r.W} ${r.H}\n255\n`),buf]));}
