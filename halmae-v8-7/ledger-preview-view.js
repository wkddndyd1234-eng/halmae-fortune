import {calculateSaju} from './saju.mjs';
import {cyclesForSaju} from './fortune-cycles.mjs';
import {paidAnnualExcerpt} from './dalmyeong-reading.mjs';

export function renderLedgerPreview(container,saju) {
 const view=saju??calculateSaju({birthDate:'2000-01-01',birthTime:'12:00'});
 container.querySelector('[data-preview-label]').textContent=saju?
  '2027년엔 어떤 힘을 쓰면 좋을까':'가상 생일로 만든 전체 풀이 예시';
 container.querySelector('blockquote').textContent=paidAnnualExcerpt(cyclesForSaju(view));
}
