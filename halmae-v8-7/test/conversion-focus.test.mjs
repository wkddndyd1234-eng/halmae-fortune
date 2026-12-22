import assert from 'node:assert/strict';
import test from 'node:test';
import {createReading} from '../review-v2/manuscript.mjs';
import {publicConversionReading,createConversionReading} from '../review-v2/conversion-reading.mjs';
import {topics,topicFor} from '../review-v2/conversion-topics.mjs';
import {strongPortrait} from '../review-v2/strong-portrait.mjs';
const samples=new Map();
for(let i=1;i<=28;i++){
 const input={name:'김하늘',birthDate:'1995-03-'+String(i).padStart(2,'0'),birthTime:'09:20',gender:'female',calendarType:'solar'};
 const old=createReading(input);
 if(!samples.has(old.symbol.image))samples.set(old.symbol.image,input);
}
test('all ten symbols have distinct, concise public readings',()=>{
 assert.equal(samples.size,10);
 const texts=[];
 for(const [symbol,input] of samples){
  const original=createReading(input),candidate=createConversionReading(input),pub=publicConversionReading(input);
  assert.equal(pub.symbol.image,symbol);
  assert.deepEqual(pub.chart,original.chart);
  assert.deepEqual(candidate.chapters,original.chapters);
  assert.deepEqual(Object.keys(pub).sort(),['name','call','chart','symbol','free','teasers','notes','elementPortrait'].sort());
  assert.equal(pub.free.length,1);
  assert.equal(pub.teasers.length,20);
  assert.equal(new Set(pub.teasers.map(c=>c.question)).size,20);
  assert.ok(pub.teasers.every(c=>Object.keys(c).every(k=>['title','question','theme'].includes(k))));
  assert.ok(pub.free[0].segments.every(s=>s[1].length>0));
  assert.ok(pub.free[0].segments.map(s=>s[1]).join(' ').length>=760);
  assert.equal(pub.free[0].segments.length,7);
  assert.equal(pub.symbol.title,strongPortrait[symbol].title);
  assert.deepEqual(pub.free[0].segments.at(-1),strongPortrait[symbol].tip);
  assert.ok(pub.elementPortrait.title && pub.elementPortrait.body.length>40);
  texts.push(pub.free[0].segments[0][1]);
 }
 assert.equal(new Set(texts).size,10);
 assert.equal(new Set(Object.values(strongPortrait).map(v=>v.tip[1])).size,10);
});
test('unknown time/near boundary preserves calculation and caveats',()=>{
 const input={name:'검수',birthDate:'1995-03-15',birthTime:'',gender:'female',calendarType:'solar'};
 const before=createReading(input),after=publicConversionReading(input);
 assert.deepEqual(after.chart,before.chart);
 assert.deepEqual(after.notes,before.notes);
});
test('topic selection matches real chapters and defaults safely',()=>{
 assert.deepEqual(Object.keys(topics),['money','work','love','year','all']);
 for(const topic of Object.values(topics)){
  assert.equal(topic.first[0],topic.chapter);
  assert.equal(new Set(topic.first).size,4);
  assert.ok(topic.first.every(n=>n>=0&&n<20));
 }
 assert.equal(topicFor('__proto__'),topics.all);
});

import {elementPersonality} from "../review-v2/element-personality.mjs";
test("element stories reflect actual counts, ties and uncertain charts",()=>{
 assert.match(elementPersonality({elements:{목:4,화:1,토:1,금:1,수:1}}).body,/목의 글자가 4개/);
 assert.match(elementPersonality({elements:{목:1,화:3,토:3,금:1,수:0}}).body,/화·토/);
 assert.match(elementPersonality({elements:{목:1,화:1,토:0,금:0,수:0}}).body,/확인된 글자가 적으니/);
});
