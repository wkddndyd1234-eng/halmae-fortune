import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fortuneCycles} from '../netlify/functions/fortune-cycles.mjs';
import {buildFortuneReport} from '../netlify/functions/fortune-report.mjs';
import {DIALOGUE_VERSION,FINAL_DIALOGUE_VERSION,dialogueAnnual,dialogueEncounter,dialogueFarewell,dialogueFree} from '../netlify/functions/dalmyeong-dialogue.mjs';

const winter={name:'김가람',birthDate:'1992-01-21',birthTime:'01:30',gender:'male',calendarType:'solar'};
const book=(input,now)=>buildFortuneReport({...input,manuscriptVersion:DIALOGUE_VERSION},{now});
test('new edition preserves the free and paid structure and quotes chapter fourteen exactly',()=>{
 const report=book(winter);
 assert.deepEqual(report.meta.elementCounts,{목:0,화:1,토:4,금:3,수:0});
 assert.equal(report.meta.fictionalAnecdotes,true);
 assert.equal(dialogueFree(fortuneCycles(winter),'가람아').length,5);
 assert.equal(report.chapters.length,26);
 assert.equal(report.chapters[13].story.intro[0],dialogueAnnual(fortuneCycles(winter)).excerpt);
 const months=report.chapters.slice(14).map(c=>c.story);
 assert.equal(new Set(months.map(m=>m.title)).size,12);
 assert.equal(new Set(months.map(m=>m.sections.at(-1).paragraphs[0])).size,12);
 assert.ok(months.every(m=>m.sections.length===7));
 assert.deepEqual(book(winter,Date.UTC(2030,0)),report);
});
test('two charts sharing a day stem produce different readings independent of the name',()=>{
 const other={...winter,birthDate:'1992-05-20'};
 const first=fortuneCycles(winter),second=fortuneCycles(other);
 assert.equal(first.saju.dayStem,second.saju.dayStem);
 assert.notEqual(first.saju.pillars[1],second.saju.pillars[1]);
 assert.notDeepEqual(dialogueFree(first,'가람아'),dialogueFree(second,'가람아'));
 assert.notDeepEqual(book(winter).chapters.map(c=>c.story),book(other).chapters.map(c=>c.story));
 assert.deepEqual(book(winter).chapters.map(c=>c.story),book({...winter,name:'박하늘'}).chapters.map(c=>c.story));
});


test('the frozen copy edit uses a separate version and leaves the paid excerpt unchanged',()=>{
 const previous=book(winter);
 const current=buildFortuneReport({...winter,manuscriptVersion:FINAL_DIALOGUE_VERSION});
 assert.match(previous.chapters[0].story.intro[0],/자기 얼굴에 불을 댔어/);
 assert.match(current.chapters[0].story.intro[0],/등불을 제 얼굴 앞으로 들어 올렸어/);
 assert.deepEqual(current.meta,previous.meta);
 assert.equal(current.chapters[13].story.intro[0],dialogueAnnual(fortuneCycles(winter)).excerpt);
});

test('depth edition adds calculated evidence without changing its preview or the 12 month structure',async()=>{
 const {DEPTH_VERSION}=await import('../netlify/functions/dalmyeong-depth.mjs');
 const deep=input=>buildFortuneReport({...input,manuscriptVersion:DEPTH_VERSION});
 const f=fortuneCycles(winter);
 const current=deep(winter);
 const frozen=buildFortuneReport({...winter,manuscriptVersion:FINAL_DIALOGUE_VERSION});
 assert.equal(current.chapters.length,26);
 assert.deepEqual(current.chapters.map(c=>c.story.intro),frozen.chapters.map(c=>c.story.intro));
 assert.equal(current.chapters[13].story.intro[0],dialogueAnnual(f).excerpt);
 assert.ok(current.chapters.slice(0,14).every((c,i)=>c.story.sections.length>frozen.chapters[i].story.sections.length));
 const [cycle]=f.annual.decades;
 assert.ok(current.chapters[12].story.sections[0].paragraphs[0].includes(cycle.pillar));
 assert.match(current.chapters[13].story.sections[1].title,/열두 달/);
 assert.ok(current.chapters.slice(14).every((c,i)=>c.story.sections.length===7 && c.story.sections[0].paragraphs[0].includes(f.monthly[i].pillar)));
 const other=deep({...winter,birthDate:'1992-05-20'});
 assert.notDeepEqual(other.chapters[7].story.sections[0],current.chapters[7].story.sections[0]);
 const unknown=deep({...winter,birthTime:null});
 assert.match(unknown.chapters[12].story.sections[0].paragraphs[0],/출생시각/);
});

const issuedAt=Date.UTC(2026,10,30);
const editorialInput={...winter,birthTime:'01:20',approvedAt:new Date(issuedAt).toISOString(),manuscriptVersion:9};

test('editorial edition keeps preview, introduces no jargon in prose, and retains the calculated periods for all ten day stems',()=>{
 const stems=new Set(), roles=new Set();
 const jargon=/\p{Script=Han}|일간|십성|지장간|합충형해|비견|겁재|식신|상관(?=는|이야)|편재(?=가|는)|정재|편관|정관|편인(?=의|을|과|이라)|정인(?=의|을|과|이라)/u;
 const badParticles=/(갑목|을목|병화|정화|무토|기토|경금|신금|임수|계수)(이야|과(?= 맞춰))|환경를|식신는|寅와/;
 for(let i=0;i<10;i++){
  const input={...editorialInput,birthDate:`1992-01-${i+11}`};
  const f=fortuneCycles(input);
  const {chapters}=buildFortuneReport(input);
  stems.add(f.saju.dayStem);
  f.monthly.forEach(m=>roles.add(m.tenGod));
  assert.equal(chapters.length,26);
  assert.equal(chapters[13].story.intro[0],dialogueAnnual(f).excerpt);
  for(const [j,{story}] of chapters.entries()){
   const prose=[...story.intro,...story.sections.flatMap(s=>s.paragraphs)].join(' ');
   const evidence=story.evidence.flatMap(s=>s.paragraphs).join(' ');
   assert.doesNotMatch(prose,jargon,input.birthDate+' '+story.title);
   assert.doesNotMatch(prose+evidence,badParticles);
   if(j<13)continue;
   const transit=j===13?f.annual:f.monthly[j-14];
   assert.ok(evidence.includes(transit.pillar));
   assert.ok(evidence.includes(transit.tenGod));
   if(j>13)assert.equal(story.sections.length,7);
  }
 }
 assert.equal(stems.size,10);
 assert.equal(roles.size,10);
});

test('chapter thirteen reads past, present and next at the stored purchase date, including unavailable data',()=>{
 const built=buildFortuneReport(editorialInput);
 const chapter=built.chapters[12].story;
 const f=fortuneCycles(editorialInput);
 const current=f.luck.decades.findIndex(d=>Date.parse(d.start)<=issuedAt&&Date.parse(d.end)>issuedAt);
 for(const [i,label] of ['이전','현재','다음'].entries()){
  const cycle=f.luck.decades[current+i-1];
  assert.ok(chapter.evidence[0].paragraphs.some(p=>p.startsWith(label)&&p.includes(cycle.pillar)&&p.includes(String(cycle.startAge))));
 }
 assert.doesNotMatch(chapter.intro.join(' '),/\d+\.\d+세/);
 assert.deepEqual(buildFortuneReport(editorialInput,{now:Date.UTC(2040,0)}),built);
 assert.match(buildFortuneReport({...editorialInput,birthTime:null}).chapters[12].story.intro[0],/출생 정보가 부족해/);
 const boundaryInput={...editorialInput,birthDate:'1992-02-04',birthTime:null};
 assert.equal(fortuneCycles(boundaryInput).saju.dateBoundaryUncertain,true);
 const boundary=buildFortuneReport(boundaryInput);
 assert.match(boundary.chapters[12].story.intro[0],/태어난 해나 달이 달라지는/);
 assert.ok(boundary.chapters.slice(13).every(({story})=>story.evidence.flatMap(s=>s.paragraphs).every(p=>!p.includes('태어난 달(')&&!p.includes('태어난 해('))));
});

test('the same day stem can yield different career and annual readings without a name change',()=>{
 const {chapters:first}=buildFortuneReport(editorialInput);
 const {chapters:second}=buildFortuneReport({...editorialInput,birthDate:'1992-05-20'});
 assert.equal(fortuneCycles(editorialInput).saju.dayStem,fortuneCycles({...editorialInput,birthDate:'1992-05-20'}).saju.dayStem);
 assert.notEqual(first[7].story.intro[0],second[7].story.intro[0]);
 assert.notDeepEqual(first[13].story.sections,second[13].story.sections);
});

test('all ten day stems greet with their own symbol and naturally connect to the calculated annual reading',()=>{
 const expected={甲:'큰 나무',乙:'피어나는 꽃',丙:'커다란 태양',丁:'따뜻한 등불',戊:'큰 산',己:'비옥한 대지',庚:'강인한 쇠',辛:'빛나는 보석',壬:'큰 바다',癸:'단비'};
 const seen=new Set();
 const bridges=new Set();
 for(let i=0;i<10;i++){
  const f=fortuneCycles({...winter,birthDate:`1992-01-${i+11}`});
  const greeting=dialogueEncounter(f,'가람아');
  assert.ok(greeting.title.endsWith(expected[f.saju.dayStem]));
  assert.equal(greeting.paragraphs[1].includes('넌 태양이구나'),f.saju.dayStem==='丙');
  assert.match(greeting.paragraphs[0],/가람아/);
  assert.equal(dialogueFree(f,'가람아').length,5);
  const bridge=dialogueFarewell(f);
  assert.match(bridge.paragraphs[1],/2027년/);
  assert.doesNotMatch(bridge.paragraphs.join(' '),/결제하지 않으면|오늘만|반드시 성공/);
  seen.add(greeting.title);
  bridges.add(bridge.paragraphs[1]);
 }
 assert.equal(seen.size,10);
 assert.equal(bridges.size,10);
});

test('release manuscript keeps the exact excerpt, all calculation evidence and seven topics per month',()=>{
 const previous=buildFortuneReport(editorialInput);
 const release=buildFortuneReport({...editorialInput,manuscriptVersion:10});
 assert.equal(release.chapters.length,26);
 const chapter=release.chapters[13].story;
 assert.equal(chapter.intro[0],previous.chapters[13].story.intro[0]);
 assert.equal(chapter.intro[0],dialogueAnnual(fortuneCycles(editorialInput)).excerpt);
 assert.equal(chapter.sections.at(-2).paragraphs.length,4);
 assert.deepEqual(chapter.sections.at(-1).paragraphs.map(p=>p.match(/^\d+/)[0]),Array.from({length:12},(_,i)=>String(i+1)));
 assert.deepEqual(release.chapters.map(c=>c.story.evidence),previous.chapters.map(c=>c.story.evidence));
 const months=release.chapters.slice(14).map(c=>c.story);
 assert.ok(months.every(m=>m.sections.length===7));
 assert.equal(new Set(months.map(m=>m.sections[0].paragraphs[0])).size,12);
 assert.equal(new Set(months.map(m=>m.sections[5].paragraphs[0])).size,12);
 assert.notEqual(release.chapters[1].story.intro.at(-2),release.chapters[5].story.intro[0]);
 const different=buildFortuneReport({...editorialInput,birthDate:'1992-05-22',manuscriptVersion:10});
 assert.notDeepEqual(different.chapters[13].story.sections.at(-1),chapter.sections.at(-1));
});
