// Read visible character counts as symbolic motifs, not as strength or fate scores.
const motifs={
 목:{title:'넌 길을 만들어야 신나는 사람이구나',scene:'새로운 것을 배우고 시작하는 모습이 이 나무의 상징과 잘 어울려. 그런데 새싹을 여기저기 심기만 하면 손이 모자라지 않겠니? 지금 가장 키우고 싶은 일 하나를 골라 끝까지 돌보는 습관을 들여 봐.',pair:'시작과 성장'},
 화:{title:'마음에 불이 붙으면 누구보다 뜨거운 사람이구나',scene:'좋아하는 일에서는 표정부터 살아나고 사람들까지 신나게 만드는 모습을 떠올려 볼 수 있어. 하지만 모든 일에 열정을 쏟으면 방전되기 쉽지. 힘을 줄 일과 가볍게 넘길 일을 정하고, 중요한 일에 가장 좋은 시간을 써라.',pair:'표현과 열정'},
 토:{title:'네가 있으면 마음 놓이는 사람들이 있겠구나',scene:'안정과 돌봄의 흙이 떠오르는구나. 맡은 일은 끝까지 챙기고 약속도 지키려는 모습이 잘 어울리지. 다만 편한 것이 익숙해지면 바꿔야 할 때도 오래 참기 쉽단다. 결과가 나아지지 않는 일은 작은 부분부터 다르게 해봐.',pair:'안정과 돌봄'},
 금:{title:'너한테는 그냥 넘어갈 수 없는 한 끗이 있구나',scene:'무엇이 필요한지 가리고 좋은 것을 골라내는 쇠의 상징이야. 그 기준은 실력을 만드는 힘이지. 그런데 모든 사람과 모든 일에 똑같은 기준을 들이대면 지치기 쉽다. 꼭 지켜야 할 것과 흘려보낼 것을 나눠 봐.',pair:'기준과 판단'},
 수:{title:'남이 못 본 길까지 생각하는 눈이 있구나',scene:'물이 길을 찾듯 여러 가능성을 살피는 모습을 떠올릴 수 있어. 그런데 생각을 너무 오래 하다 보면 움직일 시간이 줄어들지. 지금 확인할 수 있는 사실부터 챙기고 작은 행동 하나로 네 생각을 시험해 봐.',pair:'관찰과 유연함'},
};
export function elementPersonality(chart){
 const entries=Object.entries(motifs).filter(([key])=>Number.isInteger(chart.elements[key])&&chart.elements[key]>0).sort(([a],[b])=>chart.elements[b]-chart.elements[a]);
 const count=entries.reduce((sum,[key])=>sum+chart.elements[key],0);
 if(count<6)return {title:'아직 장부에 빈칸이 있구나',body:'확인된 글자가 적으니 어느 오행이 두드러진다고 단정하지 않으마. 위의 자연 상징을 중심으로 네 기질을 읽어 보렴.'};
 const top=entries.filter(([key])=>chart.elements[key]===chart.elements[entries[0][0]]);
 const [key,first]=entries[0];
 if(top.length>1){
  const names=top.map(([k])=>k).join('·');
  const themes=top.map(([,v])=>v.pair).join(', ');
  return {title:'네 안에는 서로 다른 재주가 있구나',body:names+'의 글자가 같은 수로 나타나는구나. '+themes+'의 상징을 함께 떠올려 볼 수 있겠어. 상황마다 어떤 모습이 더 자연스럽게 나오는지 살펴봐. 새로운 일이 닥치면 무작정 한 가지 방식만 고집하지 말고, 지금 필요한 재주를 골라 써 보렴.'};
 }
 const second=entries[1];
 const runners=second?entries.slice(1).filter(([k])=>chart.elements[k]===chart.elements[second[0]]):[];
 return {title:first.title,body:key+'의 글자가 '+chart.elements[key]+'개로 가장 많이 보이는구나. '+first.scene+(runners.length===1?' '+second[0]+'도 함께 나타나니 '+second[1].pair+'의 모습도 살펴보렴.':'')};
}
