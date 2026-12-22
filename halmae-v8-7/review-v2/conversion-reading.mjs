import {createReading,examples} from './manuscript.mjs';
import {stories} from './personality-stories.mjs';
import {strongPortrait} from './strong-portrait.mjs';
import {everydayPortrait} from './everyday-portrait.mjs';
import {elementPersonality} from './element-personality.mjs';
import {fortuneCycles} from '../netlify/lib/fortune-cycles.mjs';
export {examples};

// Customer-facing preview only. Historic paid reports remain on the original manuscript.
const voices={
 gap:['든든한 사람도 기대고 싶은 날이 있지','단체방에 다들 날짜만 묻고 있으면 네가 예약부터 해 놓는 편이지? 그런데 정작 네가 힘든 날에는 누구한테 전화해야 할지 막막할 때도 있겠어. 맨날 대장 할 필요 없다.'],
 eul:['맞춰주는 것과 포기하는 건 다르단다','약속 장소는 너 좋다는 데로 가자고 해 놓고, 꼭 하고 싶은 일이 생기면 어떻게든 시간을 만들어 내는 편이지? 얌전해 보여도 속에는 네 계획이 있구나.'],
 byeong:['밖에선 태양인데 집에선 방전','모임 분위기 살리고 집에 오면 알림도 보기 싫은 날 있지? 남들 웃겨 주는 건 잘하지만 네가 힘들 때 누구한테 말할지 모르고 말이야. 허허, 태양도 밤에는 쉬어.'],
 jeong:['조용히 있는다고 모르는 게 아니야','다들 웃고 넘겼는데 옆 사람 표정이 살짝 굳은 걸 네가 봤을 수 있어. 집에 와서 그때 한마디 할걸 생각도 하지. 네가 모든 분위기를 책임질 건 아니야.'],
 mu:['느린 게 아니라 납득할 시간이 필요한 거야','남들이 벌써 결정했어도 이유가 분명하지 않으면 너는 한 번 더 생각할 수 있지. 대신 네가 마음먹고 시작한 일은 비가 와도 약속한 날을 지키는 쪽이겠어.'],
 gi:['네가 안 챙기면 누가 챙기냐고?','다들 불편하다고만 말할 때 너는 치우고 정리하고 도와주는 편이겠어. 그런데 일이 끝나면 다들 처음부터 편했던 줄 알고 있지. 네 공도 네 몫이야.'],
 gyeong:['결론부터 듣고 싶은 거 맞지?','말이 한참 돌아가면 그래서 뭘 하자는 건데 싶을 수 있겠어. 결정은 빨라도 집에 와서 아까 말이 조금 셌나 생각하는 날도 있지.'],
 sin:['잘했는데 왜 흠부터 찾니','칭찬이 열 개 와도 수정 요청 하나가 머리에 남는 편일 수 있어. 결과물의 작은 차이를 보는 눈은 좋은데 너 자신한테까지 그렇게 엄격할 필요는 없다.'],
 im:['친구 이야기 들어주다 네 얘기는 맨 끝','서로 다른 사람들의 사정을 다 들어 주고 연결해 주는 일이 자연스러울 수 있어. 그런데 대화 끝에 네 얘기는 어디 갔니? 바다도 들어오는 물만 있으면 넘친다.'],
 gye:['눈치가 빠른 건 좋지만 추측은 천천히','어제와 다른 말투가 느껴지면 네가 뭘 잘못했나 돌아볼 수 있지. 그런데 상대는 그냥 잠을 못 자서 그럴 수도 있다. 네 마음까지 밤새 일 시키지 마라.'],
};
const tones={비견:'사람들과 같이 있을 때도 네 의견을 낼 공간이 있어야 마음이 편할 수 있겠어.',겁재:'비슷한 사람을 만나면 반갑다가도 네 속도를 지키고 싶어질 수 있겠구나.',식신:'마음이 놓이는 자리에서는 네 방식으로 꾸준히 무언가 해내는 편이겠어.',상관:'답답한 상황에서 해결 방법이 떠오르면 말이 많아질 수 있겠어.',정재:'사람을 볼 때 말보다 실제로 행동하는지 눈여겨볼 수 있어.',편재:'새로운 제안에 귀가 열리지만 마음이 가는 것과 꾸준히 이어가는 건 다를 수 있단다.',정관:'약속한 일을 끝내고 나서야 마음이 놓이는 날도 있겠구나.',편관:'부탁을 받으면 어떤 사람으로 기억될지까지 신경 쓸 수 있구나.',정인:'마음을 놓고 물어볼 수 있는 사람 옆에서는 더 편해질 수 있겠어.',편인:'이해가 안 된 말은 그 자리보다 혼자 돌아와서 더 생각이 날 수 있어.'};
const questions=['남들 앞에서는 괜찮은데 혼자 있을 때 왜 달라질까?','남들이 아닌 나만의 재주는 무엇일까?','어떤 일을 할 때 내 능력을 더 잘 쓸 수 있을까?','나는 어떤 방식으로 벌고 지키는 게 맞을까?','좋아하는 사람 앞에서 나는 어떻게 달라질까?','나와 오래 함께해도 마음이 편한 사람은?','앞으로 몇 해, 무엇을 바꾸고 무엇을 지킬까?','2027년에는 일·돈·인연 중 무엇을 살펴볼까?'];
const profileQuestions={
 gap:['시작은 빠른데 모든 책임까지 맡으면 왜 지칠까?','먼저 시작한 일을 오래 이어지는 수입으로 만들려면?','챙겨주는 마음이 상대에게도 제대로 전해질까?'],
 eul:['상대에 맞춰 바꾸는 재주를 어떤 일에 써볼까?','작게 시작한 일을 계속 남는 벌이로 만들려면?','좋아하는 사람에게 내 취향은 어떻게 말할까?'],
 byeong:['사람들 앞에서 빛나는 내 재주를 어떤 일에 써볼까?','아이디어를 실제 수입으로 이어가려면?','좋아하는 사람의 반응이 신경 쓰일 때는?'],
 jeong:['한 가지에 깊게 집중하는 내 재주는 어디서 빛날까?','정성 들인 일을 제값 받는 일로 만들려면?','말없이 챙기는 마음은 어떻게 전해질까?'],
 mu:['꾸준히 쌓는 실력이 인정받는 자리는 어디일까?','오래 쌓은 재주로 안정적인 벌이를 만들려면?','약속을 잘 지키는 나에게 편한 관계는?'],
 gi:['다른 사람이 놓친 불편을 알아보는 재주를 어디에 쓸까?','도와주다 내 몫까지 내어주지 않으려면?','챙겨주는 일과 함께 나누는 사랑은 어떻게 다를까?'],
 gyeong:['빠르게 문제를 해결하는 내 강점은 어디서 살아날까?','빠른 판단이 벌이가 되려면 무엇을 따져봐야 할까?','답을 빨리 듣고 싶은 내 마음을 어떻게 전할까?'],
 sin:['한 끗 차이를 보는 내 눈이 인정받는 일은?','완성도와 들인 시간에 맞는 값을 받으려면?','작은 흠보다 관계 전체를 보려면?'],
 im:['여러 사람과 정보를 연결하는 재주를 어디에 써볼까?','새로운 기회가 많을 때 내 몫을 남기는 방법은?','상대 이야기를 듣는 나도 이해받으려면?'],
 gye:['남들이 놓친 작은 단서를 찾는 눈을 어디에 써볼까?','작게 나가는 돈과 새로운 벌이를 어떻게 살펴볼까?','짧은 답장에 마음을 다 쓰지 않으려면?'],
};
const monthQs=['올해 첫걸음은 어디서부터 시작할까?','새로운 만남에서 무엇을 눈여겨볼까?','준비한 재주를 어떻게 꺼내 볼까?','익숙한 사람과 일에서 무엇을 다시 볼까?','새 계획을 시험할 때 무엇을 확인할까?','다시 찾아오는 기회를 어떻게 알아볼까?','힘을 아끼면서도 잘해낼 방법은?','오래 해 온 것 중 무엇을 남길까?','쌓아 온 실력을 어디에 보여줄까?','미뤄 둔 말과 제안은 어떻게 꺼낼까?','다시 만나는 사람에게 무엇을 물어볼까?','다음 해까지 가져갈 것은 무엇일까?'];
const roles={비견:'내 몫',겁재:'협업과 비용',식신:'꾸준한 성과',상관:'방식의 변화',편재:'새로운 제안',정재:'꾸준한 수입',편관:'책임과 속도',정관:'역할과 약속',편인:'새로운 배움',정인:'도움과 실력'};
export function createConversionReading(input){
 const reading=createReading(input),cycle=fortuneCycles(input);
 const uncertain=cycle.saju.dateBoundaryUncertain;
 const [,body]=voices[reading.symbol.image];
 const portrait=strongPortrait[reading.symbol.image];
 const old=reading.free[0];
 const free=[{
  title:uncertain?old.title:portrait.heading,label:'성격과 기질',greeting:reading.call+', 가만, 네 이야기를 좀 해 보자.',
  segments:[['',uncertain?'태어난 때의 경계가 분명하지 않으니 계절에서 읽은 이야기란다. '+body:portrait.lead],
    ...stories[reading.symbol.image],
    ...(!uncertain?[everydayPortrait[reading.symbol.image]]:[]),
    ...(uncertain?[]:[['태어난 달에서 보이는 또 다른 모습',(old.segments[2]?.[1]??old.segments[1][1])+' '+(tones[cycle.stemTenGods[1]]??'')]]),
    uncertain?['네 재주를 더 잘 쓰려면',(reading.free[1].segments[2]?.[1]??reading.free[1].segments[1][1])]:portrait.tip],
  closing:'좋은 재주를 갖고도 그 재주 때문에 지치는 일이 있지. 네가 가진 장점은 살리고, 힘든 습관은 조금씩 바꿔 보면 된단다.',
 }];
 const teasers=reading.chapters.map((c,i)=>({title:c.title,question:i<8?(!uncertain&&i>=2&&i<=4?profileQuestions[reading.symbol.image][i-2]:questions[i]):monthQs[i-8],
   ...(i>=8&&!uncertain&&roles[cycle.monthly[i-8].tenGod]?{theme:roles[cycle.monthly[i-8].tenGod]}:{})}));
 return {...reading,symbol:{...reading.symbol,title:uncertain?reading.symbol.title:portrait.title},free,teasers,elementPortrait:elementPersonality(reading.chart)};
}
export function publicConversionReading(input){
 const {name,call,chart,symbol,free,teasers,notes,elementPortrait}=createConversionReading(input);
 // Do not transmit paid body, annual breakdown, excerpt, or raw evidence to the free endpoint.
 return {name,call,chart,symbol:{image:symbol.image,label:symbol.label,title:symbol.title,keywords:symbol.keywords},free,teasers,notes,elementPortrait};
}
