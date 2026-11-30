import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paidAnnualExcerpt, MANUSCRIPT_VERSION, newEncounter, newEpisodes} from '../netlify/functions/dalmyeong-reading.mjs';
import {fortuneCycles} from '../netlify/functions/fortune-cycles.mjs';
import {buildFortuneReport} from '../netlify/functions/fortune-report.mjs';
import {topicExcerpt} from '../netlify/functions/story-scenes.mjs';

const now=Date.UTC(2026,10,30);
const customer={name:'김민지',birthDate:'1995-07-15',birthTime:'14:30',gender:'female'};
const unknown={...customer,birthDate:'2000-02-04',birthTime:''};

test('무료는 별도 첫 만남과 5화, 제14편 미리보기는 원문 그대로 표시',()=>{
 for(const input of [customer,unknown]){
  const f=fortuneCycles(input), episodes=newEpisodes(f);
  assert.notEqual(newEncounter(f,'민지야').title,episodes[0].title);
  assert.equal(episodes.length,5);
  assert.equal(new Set(episodes.map(e=>e.title)).size,5);
  const report=buildFortuneReport({...input,manuscriptVersion:MANUSCRIPT_VERSION},{now});
  assert.equal(report.chapters.length,26);
  assert.equal(report.chapters[13].story.sections[0].paragraphs[0],paidAnnualExcerpt(f));
  assert.equal(new Set(report.chapters.slice(14).map(c=>c.story.sections[0].paragraphs[0])).size,12);
  for(const c of report.chapters.slice(14)) assert.equal(c.story.sections.length,6);
 }
 assert.match(newEpisodes(fortuneCycles(unknown))[0].paragraphs.join(' '),/태어난 시각에 따라/);
});

test('같은 일간이어도 계절과 사주가 다르면 무료와 유료의 주제 해석이 달라짐',()=>{
 const a=fortuneCycles(customer);
 const next={...customer,birthDate:'1996-01-11'};
 const b=fortuneCycles(next);
 assert.equal(a.saju.dayStem,b.saju.dayStem);
 assert.notEqual(a.season.season,b.season.season);
 assert.notDeepEqual(newEpisodes(a),newEpisodes(b));
 const stories=input=>buildFortuneReport({...input,manuscriptVersion:MANUSCRIPT_VERSION},{now}).chapters.map(c=>c.story);
 assert.notDeepEqual(stories(customer).slice(0,14),stories(next).slice(0,14));
 assert.notDeepEqual(stories(customer).slice(14),stories(next).slice(14));
});

test('버전 없는 기존 주문과 v2 주문의 미리보기 원문이 유지됨',()=>{
 const prior=topicExcerpt(fortuneCycles(customer),13);
 for(const manuscriptVersion of [undefined,1,2]){
  const r=buildFortuneReport({...customer,manuscriptVersion},{now});
  assert.equal(r.chapters[13].story.intro[0],prior);
 }
});

test('1992-01-21: 선택한 분을 그대로 보존하고 직접 경계가 아닌 절기는 고객 경고에서 제외',()=>{
 const report=time=>buildFortuneReport({...customer,birthDate:'1992-01-21',birthTime:time,manuscriptVersion:MANUSCRIPT_VERSION},{now});
 const a=report('01:20'),b=report('01:30');
 assert.deepEqual(a.meta.pillars,b.meta.pillars);
 assert.equal(a.meta.birthTime,'01:20');
 assert.equal(b.meta.birthTime,'01:30');
 assert.ok(b.meta.calculationNotes.every(note=>!note.includes('48시간')));
 const boundary=buildFortuneReport({...unknown,manuscriptVersion:MANUSCRIPT_VERSION},{now});
 assert.ok(boundary.meta.calculationNotes.some(note=>note.includes('출생 시각 미상과 절입일')));
});

test('새 유료 발췌는 무료 5화에 포함되지 않고 제14편에만 들어감',()=>{
 for(const input of [customer,unknown,{...customer,birthDate:'1992-01-21',birthTime:'01:30'}]){
  const f=fortuneCycles(input), excerpt=paidAnnualExcerpt(f);
  const prior=buildFortuneReport({...input,manuscriptVersion:3},{now});
  const report=buildFortuneReport({...input,manuscriptVersion:MANUSCRIPT_VERSION},{now});
  assert.ok(!newEpisodes(f)[4].paragraphs.some(p=>p.includes(excerpt)));
  assert.ok(!JSON.stringify(prior.chapters[13].story).includes(excerpt));
  assert.equal(report.chapters[13].story.sections[0].paragraphs[0],excerpt);
 }
});
