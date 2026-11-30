import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fortuneCycles} from '../netlify/functions/fortune-cycles.mjs';
import {buildFortuneReport} from '../netlify/functions/fortune-report.mjs';
import {DIALOGUE_VERSION,dialogueAnnual,dialogueFree} from '../netlify/functions/dalmyeong-dialogue.mjs';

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
