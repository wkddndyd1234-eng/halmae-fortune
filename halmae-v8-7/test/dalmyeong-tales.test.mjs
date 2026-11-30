import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TALE_VERSION,freeTales,taleExcerpt} from '../netlify/functions/dalmyeong-tales.mjs';
import {fortuneCycles} from '../netlify/functions/fortune-cycles.mjs';
import {buildFortuneReport} from '../netlify/functions/fortune-report.mjs';

const chart={name:'김민서',birthDate:'1995-07-15',birthTime:'14:30',gender:'female'};
const edition=input=>buildFortuneReport({...input,manuscriptVersion:TALE_VERSION});
const prose=story=>[...story.intro,...story.sections.flatMap(s=>s.paragraphs)];
const sentences=paragraphs=>paragraphs.flatMap(p=>p.split(/(?<=[.!?])\s+/));

test('고객별 일화, 유료 미리보기, 다시 열어도 고정되는 26편',()=>{
 const alternatives=new Set();
 for(let i=0;i<30;i++){
  const birthDate=new Date(Date.UTC(1980+i, i%12, i%27+1)).toISOString().slice(0,10);
  const input={...chart,birthDate,birthTime:i%5===0?'':'14:30'};
  const f=fortuneCycles(input);
  const free=freeTales(f),book=edition(input);
  const allPaid=book.chapters.flatMap(c=>prose(c.story));
  assert.equal(free.length,5);
  assert.equal(book.chapters.length,26);
  assert.equal(book.meta.fictionalAnecdotes,true);
  assert.equal(book.chapters[13].story.intro[0],taleExcerpt(f));
  assert.equal(new Set(book.chapters.map(c=>c.story.intro[0])).size,26);
  const paidSentences=new Set(sentences(allPaid));
  assert.ok(!sentences(free.flatMap(e=>e.paragraphs)).some(line=>paidSentences.has(line)));
  assert.deepEqual(edition({...input,name:'이름만 바꿈'}).chapters.map(c=>c.story),book.chapters.map(c=>c.story));
  assert.deepEqual(buildFortuneReport({...input,manuscriptVersion:TALE_VERSION},{now:Date.UTC(2030,0,1)}),book);
  alternatives.add(book.chapters[6].story.intro[0]);
 }
 assert.ok(alternatives.size>=3);
});

test('월별 12편의 적용 기간과 주제, 달명 한마디가 유지된다',()=>{
 const f=fortuneCycles(chart),book=edition(chart);
 const monthly=book.chapters.slice(14);
 assert.equal(monthly.length,12);
 assert.equal(new Set(monthly.map(c=>c.story.sections.at(-1).paragraphs[0])).size,12);
 for(const [index,c] of monthly.entries()){
  assert.equal(c.story.sections.length,7);
  assert.equal(c.story.sections.at(-1).title,'달명의 한마디');
  assert.match(c.story.title,new RegExp(`2027년 ${index+1}월`));
  assert.ok(c.bullets.some(p=>p.includes(f.monthly[index].pillar)));
  assert.ok(c.bullets.some(p=>p.includes('한국 시간')));
 }
});
