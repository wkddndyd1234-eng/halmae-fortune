import {calculateSaju} from './saju.mjs';
import {cyclesForSaju} from './fortune-cycles.mjs';
import {dialogueAnnual} from './dalmyeong-dialogue.mjs';

export function renderLedgerPreview(container,saju) {
 const view=saju??calculateSaju({birthDate:'2000-01-01',birthTime:'12:00'});
 container.querySelector('[data-preview-label]').textContent=saju?
  '제14편 · 2027년 장부에서 들려주는 이야기':'가상 생일로 만든 전체 풀이 예시';
 container.querySelector('blockquote').textContent=dialogueAnnual(cyclesForSaju(view)).excerpt;
}
