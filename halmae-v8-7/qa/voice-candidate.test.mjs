import assert from 'node:assert/strict';
import test from 'node:test';
import {createWarmReading} from '../review-v2/voice-candidate.mjs';
import {createReading} from '../review-v2/manuscript.mjs';
const samples=new Map();
for(let i=1;i<=28;i++){
 const input={name:'김하늘',birthDate:'1995-03-'+String(i).padStart(2,'0'),birthTime:'09:20',gender:'female',calendarType:'solar'};
 const previous=createReading(input);
 if(!samples.has(previous.symbol.image))samples.set(previous.symbol.image,input);
}
test('10 natural symbols represented',()=>assert.equal(samples.size,10));
for(const [symbol,input] of samples)test(symbol+' preserves chart, all 20 chapters, artwork and exact preview',()=>{
 const before=createReading(input),after=createWarmReading(input);
 assert.deepEqual(after.chart,before.chart);
 assert.deepEqual(after.notes,before.notes);
 assert.deepEqual(after.chapters.map(c=>c.art),before.chapters.map(c=>c.art));
 assert.equal(new Set(after.chapters.map(c=>c.art)).size,20);
 assert.equal(after.free.length,5);
 assert.equal(after.chapters.length,20);
 assert.equal(after.preview,after.chapters[7].sections[0].body);
 assert.ok(after.free.every(c=>c.segments.length&&c.checks.length===0));
 assert.ok(after.chapters.every(c=>c.sections.length&&c.paragraphs.every(Boolean)));
 assert.equal(after.offer.proposedAmount,12900);
});
test('unknown time stays unknown',()=>{
 const x={name:'검수',birthDate:'1995-03-15',birthTime:'',gender:'female',calendarType:'solar'};
 assert.deepEqual(createWarmReading(x).chart,createReading(x).chart);
 assert.equal(createWarmReading(x).chart.pillars[3],null);
});
test('same natural symbol and different month roles produce different free and paid readings',()=>{
 const a={name:'검수',birthDate:'1995-03-15',birthTime:'09:20',gender:'female',calendarType:'solar'};
 const ra=createWarmReading(a);
 let found=false;
 for(let m=1;m<=12;m++)for(let d=1;d<=27;d++){
  const b={...a,birthDate:'1995-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
  const rb=createWarmReading(b);
  if(rb.symbol.image===ra.symbol.image&&rb.free[1].paragraphs.join()!==ra.free[1].paragraphs.join()&&rb.chapters[2].paragraphs.join()!==ra.chapters[2].paragraphs.join()){found=true;break;}
 }
 assert.ok(found);
});
