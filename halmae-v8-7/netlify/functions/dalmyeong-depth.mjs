export const DEPTH_VERSION=8;

const stemNames=Object.fromEntries([...'甲乙丙丁戊己庚辛壬癸'].map((key,i)=>[key,['갑목','을목','병화','정화','무토','기토','경금','신금','임수','계수'][i]]));
const elementNames={목:'나무',화:'불',토:'흙',금:'쇠',수:'물'};
const locationNames={년:'태어난 해',월:'태어난 달',일:'태어난 날',시:'태어난 시각'};
const localeDate=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'});
const date=iso=>localeDate.format(new Date(iso));
const roles={
 비견:['내 기준을 세우고 같은 눈높이에서 일하는 힘','스스로 판단할 몫이 또렷한 환경','독립적인 기준을 대화로 맞출 수 있는 인연'],
 겁재:['비슷한 재주를 가진 사람과 겨루거나 손을 잡는 힘','협업과 경쟁이 동시에 있는 환경','같은 편이면서도 각자의 몫을 인정해 주는 인연'],
 식신:['익힌 솜씨를 꾸준히 쓸 만한 결과로 내는 힘','제작·실습처럼 개선한 결과를 곧바로 볼 수 있는 환경','작은 정성을 알아보고 일상을 고루 나누는 인연'],
 상관:['불편한 점을 집어내어 방식이나 표현을 바꾸는 힘','기획·편집처럼 문제를 짚고 고칠 수 있는 환경','다른 의견을 말해도 관계를 걸고 넘어지지 않는 인연'],
 정재:['일정한 거래와 관리로 수입을 쌓는 힘','반복 거래나 운영처럼 약속과 품질을 지키는 환경','한 번의 표현보다 약속을 오래 지키는 인연'],
 편재:['새로운 사람과 수요를 알아차려 거래를 여는 힘','새 시장·제휴·영업처럼 바깥 반응을 바로 볼 수 있는 환경','새 경험을 함께 즐기면서 서로의 여유를 존중하는 인연'],
 정관:['약속과 책임을 맡아 질서를 지키는 힘','역할과 결정 권한이 명확한 환경','책임의 경계를 함께 정하고 서로 지켜 주는 인연'],
 편관:['압박이 있는 상황에서 우선순위를 잡는 힘','당장 막힌 곳을 진단하고 해결할 여지가 있는 환경','급한 순간에도 상대 이야기를 듣는 인연'],
 정인:['배운 것을 익혀 알기 쉽게 전하는 힘','교육·자료 정리처럼 경험을 쌓고 전할 수 있는 환경','질문을 반기고 천천히 답할 시간을 기다리는 인연'],
 편인:['남이 지나친 단서에서 다른 답을 찾는 힘','조사·연구처럼 한 방법을 그대로 따르지 않아도 되는 환경','서로의 낯선 생각을 재촉하지 않고 들어 주는 인연'],
};
const dynamics={
 충:'서로 움직일 방향이나 때가 어긋나는 상징',
 형:'비슷한 부담이나 갈등이 반복되기 쉬운 상징',
 해:'겉으로 맞춘 것과 실제 느끼는 바가 어긋나는 상징',
 육합:'힘을 합치거나 함께 움직이기 쉬운 상징',
};
const role=ten=>roles[ten][0];
const group=(title,...paragraphs)=>({title,paragraphs});
const cautious=new Set(['충','형','해']);
const exposed=f=>f.saju.dateBoundaryUncertain?[]:f.stemTenGods.flatMap((ten,i)=>ten?[{ten,position:['년','월','일','시'][i]}]:[]);
const observed=(f,set)=>exposed(f).filter(({ten})=>set.includes(ten));
const describe=list=>list.map(({ten,position})=>locationNames[position]+'의 '+ten).join('·');
const visibleRelations=(f,relations)=>f.saju.dateBoundaryUncertain?relations.filter(r=>r.position==='일'):relations;
const transitionText=({position,natal,transit,type})=>`들어오는 ${transit}와 ${locationNames[position]}의 ${natal}의 ‘${type} 관계’는 ${dynamics[type]}이야.`;
const visibilityNote='태어난 날은 확인되지만 태어난 달과 해가 절기 경계에 걸려 있어. 그 두 자리는 빼고 읽을게.';

function nativeBalance(f,outer){
 const {saju:s,season}=f;
 if(!outer)return visibilityNote;
 const dayElement=s.dayElement, seasonElement=season.chiefElement;
 const matching=dayElement===seasonElement;
 return `${season.season}의 중심은 ${elementNames[seasonElement]} 기운이야. ${matching?'태어난 날도 같은 기운이라, 계절의 성격과 네가 먼저 드러내는 성향을 같은 방향에서 읽을 수 있어.':`태어난 날의 ${elementNames[dayElement]} 기운과는 달라. 처음에 자연스러운 방식과 네가 놓인 자리에서 익히는 방식이 다를 수 있다는 대목이지.`}`;
}

function livelihood(f,inner){
 const money=observed(f,['정재','편재']);
 const dayMoney=f.hiddenTenGods[2].filter(({tenGod})=>['정재','편재'].includes(tenGod)).map(({tenGod})=>tenGod);
 const skill=observed(f,['식신','상관']);
 const visible=money.length?`${describe(money)}에서 ${[...new Set(money.map(({ten})=>role(ten)))].join('와 ')}을 읽어.`:
  f.saju.dateBoundaryUncertain?'출생 달과 해의 재물 표시는 참고값이라 풀이에서 뺐어.':'확인한 겉글자에 정재·편재가 드러나지 않아. 그걸 수입 부족으로 읽지는 않아.';
 const hidden=dayMoney.length?`태어난 날의 안쪽에서도 ${dayMoney.join('·')} 관계를 확인했어. 밖으로 보이는 거래 방식과 속으로 무엇을 안정적이라고 여기는지는 따로 살필 대목이야.`:
  `돈으로 바꿀 수 있는 성향은 태어난 날에서 보이는 ${role(inner)}과 함께 읽어 볼 만해.`;
 return visible+' '+hidden+' '+(skill.length?`${describe(skill)}도 보여. 그 재주가 실제 결과물로 연결되는지까지 보는 게 재물 풀이란다.`:'명식은 일의 방식과 자원에 접근하는 태도를 읽는 것이지, 수입 액수를 말해 주지는 않아.');
}

function currentDecade(f){
 const [first,next]=f.annual.decades;
 if(f.saju.dateBoundaryUncertain||!f.luck.decades.length)return ['출생시각이나 절기 정보가 충분하지 않아 대운의 시작 나이와 전환 시점을 읽지 않을게. 확인되는 2027년 세운과 각 달의 관계를 따로 보렴.'];
 if(!first)return ['계산한 대운 중 2027년 입춘부터 이듬해 입춘 사이와 겹치는 구간은 없어. 그해 세운과 달마다 들어오는 기운은 따로 읽을 수 있단다.'];
 const previous=f.luck.decades.find(d=>d.order===first.order-1);
 return [
  `2027년과 겹치는 ${first.pillar} 대운에서는 먼저 ‘${first.tenGod}’의 뜻을 살펴보렴. 그 긴 흐름에서 살필 주제는 ‘${role(first.tenGod)}’이야. 계산상 약 ${first.startAge}세부터 이어지는 구간이야.`,
  ...(next?[`계산상 ${date(next.start)} 전후에는 ${next.pillar} 대운의 ${next.tenGod}로 넘어가. 먼저 읽은 주제에 ‘${role(next.tenGod)}’이 새로 중심에 오는 차이를 살펴보렴.`]:
   [`이 대운은 근사 계산으로 ${date(first.end)} 전후까지야. ${previous?`앞 구간의 ${previous.tenGod}는 ‘${role(previous.tenGod)}’을 앞세웠고, 지금은 어떤 방식으로 힘을 쓰는지를 바꾸어 읽을 수 있어.`:'대운을 막 지나기 시작하는 구간이라 앞의 대운과 비교하지 않았단다.'}`]),
  '대운은 절기까지의 간격을 환산한 근사값이야. 날짜를 들어 사건이 일어난다고 단정하지 않아.',
 ];
}

function annualLayers(f){
 const {annual:a,saju}=f;
 const yearLinks=visibleRelations(f,a.relations);
 const annual=group('정미년과 네 명식이 만나는 자리',
  `입춘(${date(a.start)})부터 보는 2027년 정미년의 윗글자 丁을 ${stemNames[saju.dayStem]}인 너와 견주어 ‘${a.tenGod}’의 뜻으로 읽어. 그래서 올해 바라볼 주제는 ‘${role(a.tenGod)}’이란다.`,
  ...(yearLinks.length?[yearLinks.map(transitionText).join(' ')]:
   ['확인한 원국 자리와 이 해의 아랫글자 사이에 합·충·형·해가 겹치는 곳은 없었어. 해가 던지는 주제를 읽되, 큰 변화가 반드시 생긴다고 보지는 않아.']),
  ...a.decades.map(d=>`${d.tenGod} 대운(${role(d.tenGod)})에 그해 주제가 들어와. ${d.tenGod===a.tenGod?'대운과 세운의 같은 주제를 함께 읽어. 강해진다고 무조건 길하다는 뜻은 아니야.':d.relations.length?`대운과 세운의 아랫글자에는 ${d.relations.join('·')}도 보여. ${d.relations.map(t=>dynamics[t]).join(', ')}으로 함께 봐.`:'대운은 긴 배경, 세운은 입춘부터 들어오는 한 해의 주제로 나눠 봐야 해.'}`));
 const spans=[];
 for(let i=0;i<4;i++){
  const months=f.monthly.slice(1+i*3,4+i*3);
  if(!months.length)break;
  const resonance=months.find(m=>m.tenGod===a.tenGod);
  const affinity=months.find(m=>visibleRelations(f,m.relations).some(r=>r.type==='육합'&&['월','일'].includes(r.position)));
  const use=resonance??affinity??months[0];
  const useLink=visibleRelations(f,use.relations).find(r=>r.type==='육합'&&['월','일'].includes(r.position));
  const adjustments=months.flatMap(m=>visibleRelations(f,m.relations)
   .filter(r=>['월','일'].includes(r.position)&&cautious.has(r.type)).map(r=>({m,r})));
  const watch=adjustments.find(({m})=>m!==use)??adjustments[0];
  spans.push(`${months[0].month}~${months.at(-1).month}월 중 ${use.month}월은 ‘${role(use.tenGod)}’을 펼쳐 볼 단서야${resonance?'(세운과 같은 십성)':useLink?`(${locationNames[useLink.position]} 자리 육합)`:''}. ${watch?`${watch.m.month}월에는 속도보다 조율을 먼저 볼 대목도 있지. ${transitionText(watch.r)}`:'이 구간의 일·월 자리에는 충·형·해가 직접 겹치지 않지만, 편안한 시기라고 단정할 근거도 없어.'}`);
 }
 return [annual,group('열두 달을 읽기 전에',
  `1월 소한부터 입춘 전까지는 앞 해의 절기 흐름이야. 이 구간은 ${f.monthly[0].tenGod}의 ‘${role(f.monthly[0].tenGod)}’을 따로 읽으렴. 뒤의 요약은 달마다 펼쳐 볼 대목이며 운의 순위를 매긴 것은 아니야.`,
  ...spans)];
}

function natalLayer(f,index){
 const s=f.saju, [,outer,day,hour]=s.pillars;
 const inner=f.hiddenTenGods[2][0].tenGod;
 const outerTen=s.dateBoundaryUncertain?null:f.stemTenGods[1];
 const close=f.relations.filter(r=>[r.a,r.b].includes('일')&&(!s.dateBoundaryUncertain||[r.a,r.b].includes('시')));
 const outward=roles[outerTen??inner][1];
 const visible=s.dateBoundaryUncertain?'태어난 날의 두 글자만으로 다른 자리를 헤아리지는 않을게.':
  `겉글자는 ${Object.entries(s.elements).map(([kind,count])=>`${elementNames[kind]} ${count}개`).join('·')}야. ${hour?'확인한 네 기둥':'시각을 빼고 확인한 세 기둥'}의 개수이고, 계절을 포함한 힘의 점수는 아니지.`;
 const lines=[
  [`태어난 날 ${day}의 윗글자는 ${stemNames[s.dayStem]}이야. 날의 안쪽은 네 기준으로 ${inner}, ‘${role(inner)}’이지.`,nativeBalance(f,outerTen)],
  [outerTen?`태어난 달 ${outer}에서는 ${outerTen}의 ‘${role(outerTen)}’이 먼저 눈에 띄어. 가까워진 뒤에는 ${inner}의 ‘${role(inner)}’도 쓰이는구나.`:visibilityNote,
   `두 자리의 뜻이 다르다고 성격이 둘이라는 말은 아니야. 책임을 맡았을 때와 네가 편한 사람 앞에서 먼저 챙기는 것이 어떻게 다른지 비교해 보는 자리란다.`],
  [visible,...(outerTen?[`태어난 달 ${outer}는 ${f.season.season}${f.season.transition?'에서 다음 계절로 넘어가는 길목':'에 놓여 있어'}. 각 기운은 어디에 놓였는지도 중요해. 예를 들어 가장 많이 보이는 글자라도 태어난 날의 기운과 같다고 해서 성격을 한 가지로 고를 수는 없단다.`]:[])],
  [`재능을 써 볼 자리는 ${outward}를 생각해 보렴. ${outerTen?`태어난 달의 십성 ${outerTen}의 뜻을 밖에서 자주 맡게 되는 역할로 읽었어.`:`확인한 태어난 날 안쪽의 ${inner}에서 꺼낸 해석이야.`} 같은 업종에서도 누구에게 결정권이 있는지에 따라 재주가 쓰이기 쉬운 정도는 달라져.`],
  [`겉으로 차분해 보여도, 가까운 이에게는 ${inner}의 ‘${role(inner)}’이 중요할 수 있어. 애써 상대 기대를 맞추다가 스스로 편한 방식을 뒤늦게 말하는 상황이 있는지 보는 대목이지.`],
  [close.length?`태어난 날의 아랫글자 ${s.dayBranch}와 ${close.map(r=>`${r.a==='일'?locationNames[r.b]:locationNames[r.a]}의 ${r.type}`).join('·')}을 함께 읽었어. ${[...new Set(close.map(r=>dynamics[r.type]))].join(', ')}이 관계에서 장면마다 다르게 나타날 수 있단다.`:'확인한 날 자리와 다른 글자 사이에 직접 맞물리는 관계가 확인되지 않았어. 관계가 반드시 평탄하거나 갈등이 없다는 판단은 여기서 할 수 없단다.'],
  [livelihood(f,inner)],
  [`직장과 사업을 비교할 때는 ‘${outward}’부터 떠올려 보렴. ${outerTen?`네 달의 ${outerTen}에서 본 강점은 ‘${role(outerTen)}’이야.`:`날 자리의 ${inner}에서 ‘${role(inner)}’을 읽은 것이 출발점이야.`} 직장이라면 그 재주를 맡아 쓸 권한, 사업이라면 그 재주에 손님이 값을 내는 지점을 살펴야 해.`],
  [`${day}의 안쪽 ${inner}에서 ${roles[inner][2]}을 편하게 여길 단서가 보여. 만남이나 결혼 시기를 정하는 자리가 아니라, 너와 상대가 가까워질 때 무엇을 편안해하는지 돌아보는 풀이란다.`],
  [close.length?`가까운 생활을 보는 날의 자리에 ${[...new Set(close.map(r=>r.type))].join('·')}이 보여. ${dynamics[close[0].type]}이므로 마음이 잘 맞느냐보다 실제 생활을 어떻게 나누는지가 차이를 만들 수 있어.`:`날 안쪽의 ${inner}에서 드러나는 ‘${role(inner)}’이 집 안에서는 어느 쪽에게 쏠리는지 보렴. 확인된 명식으로 혼인 시점이나 상대의 행동을 정할 수는 없어.`],
  [`일을 거들어 줄 사람을 볼 때는 ${outerTen?'태어난 달의 '+outerTen:'확인된 날 안쪽의 '+inner}에서 ‘${role(outerTen??inner)}’을 먼저 읽어. ${roles[outerTen??inner][1]}이 필요할 때, 네 일을 대신 가져가기보다 그 환경을 마련해 주는 사람이 실제로 도움이 되는 쪽이야.`],
  [outerTen?`밖에서 ${role(outerTen)}을 자주 쓰고, 집에서는 ${role(inner)}을 내려놓기 어려울 수 있겠어. 두 몫을 함께 맡는 날을 돌아보렴. 이 대목으로 특정 질환이나 체질을 판정하지 않아.`:visibilityNote+' 태어난 날에서 보이는 방식과 실제 지치는 상황을 대어 보는 편이 좋겠구나.'],
  currentDecade(f),
 ];
 const titles=['네 명식의 첫 글자','바깥과 안쪽에서 쓰는 다른 힘','기운의 수와 계절을 함께 읽기','재주가 쓰이는 환경','가까운 사람 앞에서','글자가 맞물리는 자리','재물이 들어오는 길','직장과 사업의 차이','마음이 놓이는 인연','오래 사귀며 드러나는 결','어떤 사람이 네 편이 되는지','네가 힘을 많이 쓰는 자리','2027년을 지나가는 대운'];
 return group(titles[index],...lines[index]);
}

export function deepenDialogue(f,index,story){
 if(index<13)return {...story,sections:[natalLayer(f,index),...story.sections]};
 if(index===13)return {...story,sections:[...annualLayers(f),...story.sections]};
 const m=f.monthly[index-14];
 const links=visibleRelations(f,m.relations).filter(r=>['월','일'].includes(r.position));
 const growth=links.find(r=>r.type==='육합');
 const risk=links.find(r=>cautious.has(r.type));
 const evidence=[
  `한국 시간 기준 ${date(m.start)} 절입부터 ${date(m.end)} 다음 절입 직전까지. ${m.pillar} 달의 윗글자를 ${stemNames[f.saju.dayStem]}과 맞춰 보면 ${m.tenGod}, ‘${role(m.tenGod)}’을 먼저 읽게 된단다.`,
  ...(growth?[`서로 힘을 보태 볼 대목. ${transitionText(growth)}`]:[]),
  ...(risk?[`조율을 먼저 할 대목. ${transitionText(risk)}`]:[]),
 ];
 return {...story,sections:story.sections.map((section,i)=>i===0?{...section,paragraphs:[...evidence,...section.paragraphs]}:section)};
}
