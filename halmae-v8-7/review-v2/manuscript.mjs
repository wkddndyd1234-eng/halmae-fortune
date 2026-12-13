import {characterCopy} from './character-copy.mjs';
import {deeperFree} from './deep-copy.mjs';
import {directAddress,salesCopyFor,annualCards} from './sales-copy.mjs';
import {pillarElements} from '../netlify/lib/saju.mjs';
import {fortuneCycles} from '../netlify/lib/fortune-cycles.mjs';
import {symbolFor} from './symbols.mjs';
import {portraits} from './editorial.mjs';
import {readingDepth,editorialDepth} from './reading-depth.mjs';
import {currents,monthStory} from './calendar-editorial.mjs';

const labels=['성격과 본모습','타고난 재능','돈복과 재물운','사랑과 인연','2027년 신년운세'];
const leadIns=['가만, 네 얘기부터 좀 하자.','빈말보다 네가 해낼 수 있는 걸 보마.','지갑 이야기라고 귀가 벌써 열렸구나.','모르는 척은 잠깐 접어 둬라.','2027년 장부는 여기서부터야.'];
const hints=['1장 · 낯선 자리와 가까운 사람 앞에서 달라지는 점','2·3장 · 네 재주가 힘을 얻는 일과 자리','4장 · 돈 버는 방법과 다시 찾아오는 손님','5·6장 · 마음을 건네는 방법과 오래 같이 갈 사람','8~20장 · 2027년 전체 운세와 열두 달의 자세한 풀이'];
const checksBySymbol={
 gap:'단체방에서 먼저 날짜를 올린다|지는 게임도 한 판만 더 하자고 한다|내 사람이 부탁하면 귀찮아도 나선다|걸어가다가 아까 내 말을 다시 생각한다',
 eul:'막힌 길에서 골목부터 찾는다|같은 얘기도 누구한테 하느냐에 따라 다르게 한다|안 될 것 같아도 다른 방법을 찾아본다|말싸움은 피하지만 하고 싶은 건 따로 해낸다',
 byeong:'웃긴 걸 발견하면 바로 보낼 사람이 생각난다|단체방에 답이 없으면 말 하나 더 붙일지 고민한다|관심 있는 일은 밥때를 놓쳐도 붙든다|잘했다는 말을 들으면 다시 해 보고 싶어진다',
 jeong:'집에 오는 길에 아까 해 줄 말을 떠올린다|여럿이 있을 때 한 사람이 조용해진 걸 본다|괜찮았던 한 문장을 오래 기억한다|누가 흘려 한 말을 다음에 챙긴다',
 mu:'바꿀 일은 먼저 이유부터 묻는다|오래 쓴 물건은 망가져도 바로 버리지 않는다|멀어도 약속한 날이면 간다|내가 괜찮은지 물어도 바로 말이 안 나온다',
 gi:'가게에 들어가면 어디서 손님이 헤매는지 보인다|누가 부탁할 말을 하기 전에 먼저 돕는다|나중에 할 일까지 미리 해 놓는다|내가 한 일이 당연해지면 서운하다',
 gyeong:'말이 길어지면 결론부터 듣고 싶다|물건이 망가지면 원인을 먼저 찾는다|결정을 내린 뒤 말투가 마음에 걸린다|하고 싶은 말은 웬만하면 직접 한다',
 sin:'물건을 사기 전 모서리나 마감을 본다|다 됐다고 해도 한 번 더 읽어 본다|칭찬 아홉 개보다 아쉬운 말 하나가 기억난다|싸게 여러 개보다 잘 고른 하나가 낫다',
 im:'양쪽 이야기를 다 듣는 편이다|따로 아는 두 사람을 서로 소개한 적 있다|일 하나를 들으면 다른 방법도 같이 생각난다|내 얘기는 대화 끝에 한다',
 gye:'어제와 달라진 말투를 기억한다|따로 들은 얘기 둘이 나중에 연결된다|조용히 듣다가 무슨 뜻인지 먼저 알아차린다|묻지 않고 혼자 답을 정해 놓은 적 있다',
};
const relationshipCopy={
 single:['처음 끌리는 쪽','새로운 사람을 볼 땐 마음이 움직이는 속도를 봐. 만나고 돌아오는 길에 다시 하고 싶은 얘기가 남는지도 꽤 중요하단다.'],
 partnered:['연애 중이라면','상대가 눈치챘으면 하는 것이 있니? 사진 속 표정보다 네 입에서 나온 한 문장이 훨씬 알아듣기 쉬워.'],
 married:['오래 같이 살고 있다면','서로 다 안다는 생각 때문에 작은 변화는 놓칠 수 있어. 요즘 새로 좋아하는 게 생겼는지 물어보면 뜻밖의 대답이 나오더라.'],
 other:['이름 붙이기 어려운 관계라면','어떤 사이라고 부르는 것보다 연락을 기다리는 시간이 너한테 어떻게 느껴지는지 먼저 보렴.'],
 unspecified:['관계 이름보다 중요한 것','함께 넘기기 쉬운 사소한 일에서 네 마음이 편해지는 때부터 봐라.'],
};
const positionCopy={
 년:'오래 알고 지낸 사람이 네 요즘 변화를 먼저 알아보는 때가 있을 수 있어.',
 월:'자주 가는 곳이나 일터의 분위기가 바뀌면 네가 하던 역할도 달라져 보일 수 있어.',
 일:'가까이 지내는 사이에서 예전에는 말 못 하던 것을 꺼낼 일이 생길 수 있어.',
 시:'혼자 품어 둔 계획이 전보다 또렷해지면 무엇부터 꺼내 놓을지 보렴.',
};
export const examples=[
 ['하린','1990-03-10','07:30','single'],['민지','1995-07-15','','partnered'],['준서','1992-01-18','13:10','married'],['서연','1988-10-23','18:20','unspecified'],['도윤','2000-02-20','09:50','single'],
].map(([name,birthDate,birthTime,relationship])=>({name,birthDate,birthTime,relationship,gender:'female',calendarType:'solar'}));

const confirmedDayElements=pillar=>Object.fromEntries(['목','화','토','금','수'].map(element=>[element,pillarElements(pillar).filter(value=>value===element).length]));
const section=(title,body)=>({title,body,items:[]});
function chapter(title,lead,blocks,closing,keywords,art){
 const sections=blocks.map(([heading,body])=>section(heading,body));
 return {title,lead,sections,closing,keywords,art,paragraphs:[lead,...sections.map(s=>s.body),closing]};
}

export function createReading(input){
 const {saju,annual,monthly,season,stemTenGods}=fortuneCycles(input);
 const symbol=symbolFor(saju,season);
 const id=symbol.image;
 const [face,character,ability,talent,moneyTitle,money,loveTitle,love,privateSide,distinctSkill,career,moneyModel,dating,partner]=portraits[id];
 const [baseIntro,baseFeature,introKeys]=characterCopy[id];
 const introTitle=id==='byeong'?'해처럼 사람들을 모으는구나':baseIntro;
 const introText=id==='byeong'?'사람들이 어색해하는 방에 들어가면 먼저 말을 붙이는 쪽이구나. 한 사람이 웃으면 옆 사람까지 말을 얹게 만드는 힘이 있어.':baseFeature;
 const name=input.name.trim();
 const call=directAddress(name);
 const uncertain=saju.dateBoundaryUncertain;
 const role=uncertain?null:currents[annual.tenGod];
 const monthRole=uncertain?null:currents[stemTenGods[1]];
 const hourRole=uncertain?null:currents[stemTenGods[3]];
 const luck=uncertain?null:currents[annual.decades[0]?.tenGod];
 const relation=relationshipCopy[input.relationship]??relationshipCopy.unspecified;
 const depth=readingDepth(saju,symbol,stemTenGods[1],annual.tenGod);
 const additional=editorialDepth(saju,stemTenGods[1]);
 const freeDetail=deeperFree(id,null);
 const personalityArt=id==='gap'&&!uncertain?'person':'classic-episode-2';
 const gain=uncertain?null:monthly.find(m=>m.dayBranchCombine&&!m.dayBranchClash);
 const pause=uncertain?null:monthly.find(m=>m.dayBranchClash);
 const annualTitle=role?role[0]:'태어난 계절에서 살펴보는 2027년';
 const annualLead=role?role[1]:'태어난 날의 경계가 불확실해 2027년을 한쪽으로 단정하기는 어려워. 확실하지 않은 달을 억지로 골라 주지는 않을게.';
 const sectors=annualCards(annual.tenGod,role);
 sectors.splice(3,0,
  {title:'변화를 살펴볼 시기',body:gain?gain.month+'월에는 혼자 하던 일을 다른 사람과 해볼 만해. 전부 약속하기 전에 한 가지부터 나눠 해 봐라.':'가까운 시기를 콕 집기보다는 평소 네 손이 안 닿던 곳에서 어떤 부탁이 들어오는지 보렴.'},
  {title:'한 번 더 판단할 시기',body:pause?pause.month+'월엔 익숙한 방식이 엇갈릴 수 있겠어. 상대도 너와 같은 뜻으로 그 말을 들었는지 먼저 살펴봐.':'크게 바꾸고 싶어질 때 네가 이미 맡고 있는 일까지 가볍게 여기지는 마렴.'});
 const [featureKeys]=salesCopyFor(id);
 const titles=[uncertain?'태어난 계절로 읽은 네 모습':face,ability,moneyTitle,loveTitle,annualTitle];
 const freeSegments=[
  [['할매 눈에는 이렇게 보인다',character],['겉으로 보이는 것과 마음속',depth.natal?.[0]??'같은 사람도 처음 보는 자리와 아는 얼굴만 모인 자리에서 다른 표정을 보여. 한쪽만 네 성격이라고 정해 놓으면 나머지 반쪽이 섭섭하겠구나.']],
  [['네가 잘하는 한 가지',talent],['네 재주가 보이는 순간',depth.natal?.[1]??'대단한 일이 있어야 재주가 보이는 건 아니지. 생각보다 쉽게 끝낸 일이 있었다면, 처음 손댄 곳부터 거꾸로 떠올려 보렴. 남이라면 어디서 망설였을까?']],
  [['벌 때와 쓸 때',money],['돈이 들어오는 길',depth.natal?.[2]??'같은 일을 해도 네가 찾아가서 일감을 얻는 경우와, 예전에 본 사람이 다시 찾아오는 경우의 벌이는 다르지. 앞쪽은 나갈 품부터, 뒤쪽은 다시 부를 이유부터 보렴.']],
  [['마음이 먼저 움직일 때',love],['오래 마음이 가는 쪽',depth.natal?.[3]??'같이 있을 때 웃는 일도 좋지만 약속이 어긋났을 때 새 약속을 편히 잡을 수 있는 사람도 눈여겨보렴. 마음이 놓이는 데는 이유가 있어.'],relation],
  [['한 해의 첫머리',annualLead]],

 ];
 if(additional.free) for(const [index,body] of additional.free.entries()){
  freeSegments[index].push([['달의 기운을 더 읽으면','네 손에서 달라지는 것','한 번 오는 돈과 다시 오는 돈','마음이 놓이는 사이'][index],body]);
 }
 const freeClosing=[
  '다른 사람은 못 봐도 너는 네 웃는 얼굴과 참는 얼굴을 구별할 줄 알아야 한단다.',
  '뭘 잘하는지 모르겠으면 남들이 어디서 네 이름을 부르는지 들어 봐.',
  '돈이 얼마나 왔는지 못지않게 왜 다시 올지를 봐야 장부가 재미있지.',
  '눈치도 좋지만 마음은 듣는 쪽에서 알아먹게 해야 한다.',
  '한 해에는 별일 없는 날도 많아. 기회를 만났을 때 너답게 고를 수 있으면 된단다.',
 ];
 const freeChecks=[
  checksBySymbol[id].split('|'),...freeDetail.checks,
  ['새해에 가장 해보고 싶은 일이 하나 떠오른다','다시 만났으면 하는 사람이 있다','지금도 계속 가져가고 싶은 벌이 방식이 있다'],
 ];
 const free=titles.map((title,index)=>({
  title,label:labels[index],greeting:call+', '+leadIns[index],
  art:index===0?personalityArt:undefined,
  keywords:[featureKeys,...freeDetail.keys,'돈의 흐름|일과 사업|사랑과 인연|달라지는 선택'][index].split('|').join(' · '),
  segments:freeSegments[index],paragraphs:freeSegments[index].map(([,body])=>body),
  checks:freeChecks[index],closing:freeClosing[index],unlock:hints[index],
 }));

 const annualShift=uncertain?null:annual.relations.find(r=>r.position==='일')??annual.relations[0];
 const marked=monthly.find(m=>!uncertain&&['정재','편재'].includes(m.tenGod)&&m.month!==gain?.month&&m.month!==pause?.month);
 const preview=marked
  ?marked.month+'월은 ‘'+currents[marked.tenGod][2]+'’부터 살펴볼 만해. 한 번 크게 들어온 일과 작아도 다시 들어오는 일은 네게 서로 다른 값을 남겨. 얻은 돈뿐 아니라 같은 일을 한 번 더 할 수 있는지도 보렴.'
  :role?'2027년 장부에서 눈에 띄는 건 ‘'+role[2]+'’ 쪽이야. 일을 받기 전부터 무엇을 해줘서 돈을 받는지 말할 수 있으면, 단발 부탁과 키울 만한 벌이가 갈라져 보여.':'한 해를 미리 정하기 어려울 때는 지금 다시 부탁받고 있는 일을 봐라. 처음 돈을 받은 때보다 두 번째에도 그 일이 통하는지에 답이 있단다.';

 const art=['episode-5','final-work','story-work','episode-7','episode-8','story-love','episode-10','dalmyeong-4']
  .map(asset=>'classic-'+asset);
 const add=(index,title,intro,sections,closing,keywords=[])=>chapter(title,call+', '+intro,sections,closing,keywords,art[index]);
 const chapters=[
  add(0,'남들 앞에선 이 얼굴, 편한 사람 앞에선 저 얼굴','남이 처음 기억하는 너와 가까운 사람이 아는 너는 좀 다르겠구나.',[
   ['처음 보여 주는 얼굴',privateSide],
   ['낯선 자리에서 달라지는 말투',monthRole?'‘'+monthRole[4]+'’ 앞에서는 네가 속으로 고른 말과 입 밖으로 내놓은 말이 다를 수 있어. 편한 사이일수록 망설였던 한 문장이 더 잘 나오지.':'많은 사람 앞에서 쉽게 한 말도 집에 와서 다시 생각날 때가 있어. 그 차이가 어디서 생겼는지 보면 누구한테 마음이 놓이는지 알 수 있지.'],
   ['아무도 안 볼 때',hourRole?'혼자 있을 때는 ‘'+hourRole[3]+'’처럼 겉으로 드러나는 모습과 다른 일에 오래 집중할 수 있어. 친한 사람이 모르는 옛 취향이 하나 있다면 이런 쪽일 수 있단다.':'사람마다 혼자서만 풀어지는 버릇은 다르니까, 지금은 태어난 시각을 짐작해 속마음까지 맞혀 보진 않을게.'],
  ],'남들이 먼저 알아본다고 네 얼굴이 그것 하나로 끝나는 건 아니야.',[...introKeys.split('|').slice(0,2),'낯선 자리','혼자일 때']),
  add(1,'네 재주를 보여주는 바로 그 한 손','잘한다는 말보다 네가 어느 순간에 남들 손을 덜어 주는지 봐라.',[
   ['같은 일을 해도 네 손에서 달라지는 부분',distinctSkill],
   ['작게 시험해 볼 때','익숙한 사람에게 부탁하지 말고 네 일을 처음 보는 사람이 어떻게 쓰는지 봐. 네가 먼저 설명해 준 부분 말고, 그 사람이 스스로 잘 따라온 대목을 기억하거라.'],
   ['재주를 알아보는 신호','잘됐다고만 하는 사람도 있고 어떤 부분을 네가 했냐고 묻는 사람도 있다. 두 번째 질문에 짧게 답할 수 있어야 네 솜씨를 다른 일에도 가져갈 수 있지.'],
  ],'남은 오래 배운 일인데 너는 쉬워 보인다고? 그래서 값을 받는 거야.',freeDetail.keys[0].split('|')),
  add(2,'어디서 일하느냐에 따라 네 재주 값이 달라','잘하는 일도 자리를 잘못 고르면 네가 왜 힘든지 모른 채 오래 버틸 수 있지.',[
   ['네가 힘을 내기 좋은 일터',career],
   ['직장 안에서 일할 때','직함보다 누구한테 네 일을 보여 주고 누가 방법을 바꿀 수 있게 해 주는지부터 봐. 해 보라고 하고 결정은 다 가져가는 자리에서는 작은 차이도 만들기 어렵지.'],
   ...(depth.natal?[['업종보다 먼저 볼 일터의 조건',depth.natal[4]]]:[]),
   ...(additional.paid?[['자리를 옮기기 전에 볼 점',additional.paid[0]]]:[]),
   ['내 이름으로 일을 받는다면','첫 손님에게 내가 다 해 준다고 말하면 그다음에도 다 해야 돼. 네가 잘 끝낼 수 있는 결과 하나부터 약속하면, 처음 만난 사람도 뭘 맡길지 곧바로 알아듣는다.'],
  ],'붙잡고 버틸 자리보다 네 솜씨가 쓰인 게 눈에 보이는 자리를 골라라.',['일의 범위','결정권','내 이름으로 받는 일']),
  add(3,'수입은 어떻게 들어오고 어디서 빠지냐','지갑이 두꺼워지는 때보다 한 번 벌고도 다음 일을 할 돈이 남는지가 더 궁금하구나.',[
   ['네게 맞는 벌이의 모양',moneyModel],
   ...(depth.natal?[['같은 솜씨로 벌이를 나누는 법',depth.natal[5]]]:[]),
   ...(additional.paid?[['돈이 들어오기까지',additional.paid[1]]]:[]),
   ['월급과 내 벌이 사이','월급처럼 예상되는 돈에는 앞날을 준비할 여유가 있고, 건별 벌이에는 값을 스스로 정할 수 있는 재미가 있어. 무엇이 맞는지 보려면 한창 잘될 때보다 일이 뜸할 때도 다시 해낼 수 있는 쪽을 보렴.'],
   ['2027년에 실제로 셈해 볼 것',role?'‘'+role[2]+'’ 쪽에 돈이 오갈 수 있어. 받을 액수만 적지 말고 다음에도 같은 일을 받으려면 드는 시간과 비용도 적어 봐.':'가까운 시기나 액수를 정해 주기보다, 최근 두 번 이상 부탁받은 일이 비슷한 수입을 남겼는지 살펴보렴.'],
  ],'네 재주도 손님도 귀하지만 벌어 놓은 돈도 네 편이란다.',freeDetail.keys[1].split('|')),
  add(4,'마음이 갈 때 몸이 먼저 하는 말','좋아하는 마음에는 사람마다 다른 말버릇이 있단다.',[
   ['사귀기 전에 먼저 보이는 버릇',dating],
   ['서운할 때 상대가 듣는 말','마음 알아달라는 말과 내가 무엇 때문에 서운했는지 말하는 건 달라. 네가 아쉬웠던 순간 하나만 말하면 상대가 알아들을 대목이 비로소 생기지.'],
   ['표현이 오해로 돌아왔을 때','상대가 같은 방법으로 마음을 돌려주지 않는다고 그 마음이 없다고 보지 마. 네가 챙긴 것과 상대가 챙긴 것을 따로 생각해 보면 둘 다 말하지 않았던 일이 보인다.'],
  ],'할매는 장부를 읽어도 네 애인한테 마음 읽는 재주는 안 팔아. 한마디는 직접 하렴.',freeDetail.keys[2].split('|')),
  add(5,'오래 같이 있어도 덜 힘든 사람','처음에 웃음이 난 까닭과 나중에 마음이 놓이는 까닭은 다를 수 있지.',[
   ['오래 편한 사람의 특징',partner],
   ['지금 네 관계에서 살펴볼 점',{
    single:'처음 만나 잘 맞아도 일이 생겨 약속을 바꿔야 할 때 어떻게 대하는지 봐. 좋은 날은 누구나 좋은 얼굴을 보여 줄 수 있으니까.',
    partnered:'오래 전 좋아했던 일을 같이 해 보고 둘 중 누가 먼저 다른 걸 고르고 싶어 하는지 봐. 서로 변한 부분을 인정하기 좋은 작은 기회야.',
    married:'지금 상대 몫이라고 생각하는 일 하나를 서로 바꿔 해 보면 좋은 때가 있어. 고마웠던 부분이 설명 없이 눈에 보이기도 하거든.',
   }[input.relationship]??'어떤 사이든 네가 어렵다고 말을 꺼낼 때 기분부터 탓하는지 사정을 들어 주는지 살펴봐라. 같이 있기 편한 건 그럴 때 보인다.'],
   ...(annualShift?.position==='일'?[['가까운 사이에서 바뀌는 약속',annualShift.type==='육합'?'둘이 전에 안 하던 일을 함께 시작할 여지가 있어. 좋아하는 쪽으로만 맞춰 주다 끝내지 말고 네가 함께 해보고 싶은 몫도 꺼내 놓으렴.':'예전에는 그냥 넘겼던 말이 자꾸 마음에 걸릴 수 있지. 관계를 당장 판단하기보다 지금 둘이 중요하게 여기는 약속이 전과 같은지부터 보렴.']]:[]),
   ...(!uncertain?[['처음 끌림과 오래 남는 마음','만났을 때 네가 먼저 보는 것과 헤어진 뒤에 곱씹는 게 같은지 보렴. 둘이 다르면 처음 반한 이유로 계속 만날 이유까지 정하려 들지 않아도 돼. 앞 장에서는 네가 마음을 내보이는 모습, 이 장에서는 그 모습을 받아 주는 사람을 살폈단다.']]:[]),
   ['다른 의견을 두고도 다시 만날 수 있나','비슷한 취향은 친해지기 좋지만 서로 달라도 바뀌지 않는 약속이 있어야 오래 가는 법이야. 어긋난 다음날에 상대가 먼저 말을 붙일 수 있는지도 봐.'],
  ],'다 맞는 사람을 찾다가 너만 전부 맞추고 있지는 말거라.',['끌림','약속','싸운 뒤에 돌아오는 길']),
  add(6,'요즘과 다음 몇 해에 바꿔 볼 자리','같은 나라도 해가 지나면 똑같이 지낼 수만은 없어.',[
   ['길게 이어지는 변화',luck?'지금 긴 흐름에서는 ‘'+luck[3]+'’이 중요해질 수 있어. 새로운 간판보다 예전에는 네가 고르지 못하던 무엇을 이제 직접 고를 수 있는지 봐.':'태어난 시각이나 경계가 분명하지 않아 긴 흐름의 시작 시점을 단정하진 않을게. 평소 네가 바꾸고 싶던 것과 2027년에 바꿔 볼 만한 일을 따로 읽어 봐.'],
   ['네가 움직일 때 주변에서 달라지는 것',positionCopy[annualShift?.position]??'큰 결정을 한꺼번에 하지 말고 네 하루 중 먼저 바뀌는 부분을 봐. 한번 바꿔도 나머지 생활을 이어 갈 수 있는 것부터 움직이렴.'],
   ...(luck?[['긴 흐름과 한 해를 나누어 읽으면','큰 흐름은 몇 해에 걸쳐 익숙해지는 역할을 보고, 2027년 흐름은 그 안에서 두드러질 선택을 본단다. 해가 바뀐다고 오래 해온 역할이 한꺼번에 바뀌는 건 아니니, 새 제안을 받아도 몇 해 더 키울 수 있는 몫인지 함께 보렴.']]:[]),
   ['그대로 두어도 되는 것','다음 단계에 간다고 예전부터 잘해 오던 일을 모조리 접을 필요는 없어. 네가 오래 해온 것 중 다른 자리에서도 그대로 통할 것을 하나 남겨 두렴.'],
  ],'방향을 바꾸는 날에도 네가 걸어온 길까지 못난 길이 되는 건 아니야.',['긴 흐름','새로 정하는 것','남겨 둘 재주']),
  add(7,'2027년, 네가 먼저 힘을 줄 이야기','열두 달을 넘기기 전에 한 해가 너한테 어떤 선택을 가져오는지부터 보자.',[
   ['돈이 움직일 때 먼저 볼 것',preview],
   ...(depth.year?[['2027년의 큰 줄기',depth.year]]:[]),
   ['일과 사업에서 먼저 맡아 볼 것',role?'‘'+role[3]+'’부터 눈여겨봐. 처음부터 크게 맡겠다고 하지 말고 네가 고를 수 있는 부분을 실제 일에서 확인해 봐라.':'한 해를 단정하긴 어려워도, 배우려는 일과 지금 바로 해낼 일의 차이는 네가 직접 볼 수 있단다.'],
   ['사랑과 인연에서 달라질 것',role?'할매 눈에는 이런 쪽이 보이네. ‘'+role[4]+'’. 새로운 인연이든 오래 본 얼굴이든 네가 편히 대답할 수 있는지부터 보렴.':'얼굴이나 만날 날짜를 콕 집기는 어려워. 지금 곁에서 걱정과 즐거움을 둘 다 말할 수 있는 사람이 누구인지 생각해 봐.'],
   ['한 해를 움직이는 때',gain&&pause
    ?gain.month+'월엔 작은 일을 함께 해 보고, '+pause.month+'월엔 이미 함께하는 사람과 하던 방식을 다시 정해 봐라. 사람을 가르는 달이라기보다 방법을 다르게 골라 보는 때야.'
    :role?'2027년엔 특히 조심할 때가 있어. ‘'+role[5]+'’. 더 크게 하기보다 계속할 수 있는지 확인하렴.':'장부의 날짜만 기다리면서 하고 싶은 일을 미룰 필요는 없어. 작은 시험으로 네가 잘 맞는 때부터 찾아.'],
  ],'운이 좋다는 말보다 무엇을 할 때 네가 움직이는지 기억해 가렴.',['재물','일과 사업','사랑과 인연','주목할 시기']),
 ];
 const monthArt=[
  'winter','classic-ledger-month-2','spring','classic-ledger-month-4','classic-ledger-month-5','summer',
  'classic-ledger-month-7','classic-ledger-month-8','classic-ledger-month-9','classic-ledger-month-10','autumn','classic-ledger-month-12',
 ];
 const earlierRoles=new Set();
 for(const [i,cycle] of monthly.entries()){
  const m=monthStory(cycle,i,uncertain,earlierRoles.has(cycle.tenGod));
  earlierRoles.add(cycle.tenGod);
  chapters.push(chapter(cycle.month+'월 · '+m.title,call+', '+m.lead,m.sections,m.closing,m.keywords,monthArt[cycle.month-1]));
 }
 const chart=uncertain?{pillars:[null,null,saju.pillars[2],null],elements:confirmedDayElements(saju.pillars[2])}:
  {pillars:saju.pillars,elements:saju.elements};
 const natalRelation=uncertain?null:stemTenGods[1];
 const natalEvidence=[
  '태어난 날의 첫 글자와 계절의 바탕을 함께 보았어요. 오행의 개수만으로 기운의 강약을 단정하지 않아요.',
  '일간과 월간의 관계는 '+natalRelation+'입니다. 그 관계와 날의 자연 상징을 토대로 재주를 발휘하는 장면을 골랐어요.',
  '태어난 달의 첫 글자가 일간과 맺는 '+natalRelation+'의 관계에서 일이 편해지는 조건을 해석했어요.',
  '일간과 월간 사이의 '+natalRelation+'을 재물을 보는 관점에 참고했어요. 실제 수입이나 재산을 점치지 않아요.',
  '태어난 날의 상징을 표현 성향에 참고했어요. 입력한 관계 상태는 소재를 고르는 데만 사용해요.',
  annualShift?.position==='일'
   ?'2027년 지지가 태어난 날의 지지와 '+annualShift.type+'으로 만나는 지점을 반영했어요. 상대방의 사주나 관계 결과를 단정하지 않아요.'
   :'태어난 날의 상징과 선택한 관계 상태를 함께 보았어요. 상대방의 사주를 판단하는 궁합 풀이가 아니에요.',
 ];
 for(const [index,entry] of chapters.slice(0,8).entries()){
  const explanation=index===6
   ?(luck?'확인된 출생시각으로 절입 간격을 구한 근사 대운과 2027년의 관계를 나눠 보았어요. 출생지 태양시는 보정하지 않았어요.':'시각 또는 경계가 확정되지 않아 대운 시작 시점은 특정하지 않았어요.')
   :uncertain?'경계가 불분명해 확정하지 못한 기둥의 세부 관계나 달을 사용하지 않았어요.':
   index===7?'정미 세운과 일간의 '+annual.tenGod+' 관계를 읽고, 월별로 일지가 어울리거나 맞서는 시기를 구분했어요.':natalEvidence[index];
  entry.evidence=[section('풀이에 쓴 기준',explanation)];
 }
 return {name,call,chart,annualCards:sectors,symbol:{image:id,label:symbol.label,title:uncertain?symbol.title:introTitle,keywords:uncertain?symbol.keywords:introKeys.split('|').join(' · '),feature:(uncertain?symbol.feature:introText)+' '+depth.basis},
  free,chapters,preview,annualTopic:annualTitle,notes:[
   ...(!saju.birthTime?['태어난 시각에 따라 달라지는 해석과 긴 흐름의 시작 시점은 생략했어요.']:[]),
   ...(uncertain?['태어난 때의 경계는 단정하지 않고 계절을 중심으로 읽었어요.']:[]),
  ]};
}
