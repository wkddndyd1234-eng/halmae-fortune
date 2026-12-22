export const topics=Object.freeze({
 money:{label:'재물과 돈복',art:'money',chapter:3,first:[3,1,2,7],intro:'돈이 궁금했구나. 네 재주가 수입으로 이어지는 조건과 돈이 새기 쉬운 습관, 장부에서 하나씩 짚어 보마.'},
 work:{label:'직업과 사업',art:'work',chapter:2,first:[2,1,6,7],intro:'일이 궁금했구나. 열심히 하는 것과 네 재주를 제대로 쓰는 건 다르지. 어떤 일에서 네 힘을 쓸 수 있는지 살펴보자.'},
 love:{label:'사랑과 인연',art:'love',chapter:4,first:[4,5,0,7],intro:'인연이 궁금했구나. 네가 마음을 주는 방식과 관계에서 자꾸 엇갈리는 순간, 어떤 사람과 마음이 편해지는지 이야기해 보자.'},
 year:{label:'2027년 운세',art:'year',chapter:7,first:[7,6,8,9],intro:'2027년이 궁금했구나. 한 해의 큰 흐름과 일·돈·인연을 살펴볼 열두 달 이야기가 장부에 있단다.'},
 all:{label:'전체 이야기',art:'person',chapter:0,first:[0,3,5,7],intro:'너의 기질에서 시작해 일과 돈, 인연, 2027년 열두 달까지. 남은 장부에서 하나씩 살펴보자꾸나.'}
});
export function topicFor(value){return Object.hasOwn(topics,value)?topics[value]:topics.all;}
