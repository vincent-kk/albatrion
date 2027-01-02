여섯 쟁점의 문구를 MODEL.md와 decisions.md에 대조하여 수정했습니다. 아래에서 model fact는 문서가 규정하는 사실이며 현 구현의 실행 확인을 뜻하지 않고, new policy는 이번 합의문에 명시적으로 추가하는 선택입니다. 저장소 수정, 빌드, 테스트, 설치는 하지 않았습니다.

1. G1~G6 판정

G1 — B에 동의합니다 — model fact.

서명 문구: 수용된 초기 객체는 자기 미선언 키 집합을 보존하므로 load({box:{}})의 box는 {city:'Seoul'}이며 extra는 추가하지 않고, box 자체가 부재하거나 타입상 수용되지 않아 기본값을 설치하는 경우에는 기본값의 extra도 함께 들어갑니다.
이유: A load는 수용된 초기 컨테이너의 data-declared places를 정확히 보존하면서 schema-declared places를 채운다고 명시합니다.
여기서 빈 객체 {}는 컨테이너 자체의 부재가 아닙니다. 이미 존재하는 미선언 키의 내부에 관한 일반 병합 정책까지 이 사례로 확대하지 않습니다.

G2 — 참조 위치의 일반 설정을 우선한다는 문구에 서명하되, model fact로 인증하지 않습니다 — new policy / 호환성 미확인.

서명 문구: 참조 대상과 참조 위치가 같은 필드의 같은 일반 단일값 설정을 쓰면 참조 위치의 형제 선언이 우선하며, 이는 $ref와 properties 등 키의 나열 순서와 무관하고, 대상의 조각과의 경쟁에는 일반 S 순위를 적용합니다.
이유: MODEL이 확실히 말하는 것은 동일 순위에서 holder 다음 overlay가 온다는 순서뿐이며, 읽기가 허용된 두 문서는 holder와 overlay 중 어느 것이 참조 대상이고 어느 것이 참조 위치의 형제 선언인지 명시적으로 대응시키지 않습니다.
따라서 인용문에서 곧바로 “사용처가 대상보다 강하다”를 증명했다고 말할 수 없습니다. holder가 참조 위치이고 overlay가 펼친 대상이라면 모델의 결과는 대상 우선이므로 이번 문구는 반대 방향의 호환성 변경입니다. 대응이 반대라면 같은 방향일 수 있으나, properties.x의 하위 순위까지 문구 하나로 확인할 수는 없습니다. 이를 미확인 상태로 숨기지 않고 새 정책으로 표기합니다.
또한 “every sibling keyword beats”는 너무 넓습니다. required 같은 누적 키를 덮어쓰지 않으며, 대상 내부의 활성 조각까지 참조 위치의 평범한 default가 무조건 이기게 하지 않습니다. 같은 일반 설정의 충돌에 한정해야 앞서 합의한 조각 우선과 모순되지 않습니다.

G3 — A에 동의합니다 — model fact.

서명 문구: 명시적으로 선택된 inactiveValue: undefined는 자기 이탈 설정의 존재를 유지하면서 교체값만 없애므로, 다른 clear나 resolver가 없는 사례에서는 city의 'Seoul'을 보관하고 부모의 'parent'를 상속하지 않습니다.
이유: Selection and facets의 명시적 undefined와 The commit의 “An own setting that supplies neither a clear nor a replacement keeps the source”를 함께 적용하면 설정의 존재와 교체값의 존재를 구별해야 합니다.
open=false 동안 공개된 box가 사라지는 것과 보관된 city 값은 별개이며, 재활성화하여 'Seoul'을 확인할 수 있습니다. undefined가 다른 키의 unsetOnInactive:true나 별도 등록 resolver까지 취소한다는 뜻은 아닙니다.

G4 — 같은 선언 안에서는 제안에 동의합니다 — model fact.

서명 문구: items는 그 items를 작성한 선언 자체의 prefixItems 또는 legacy tuple prefix 뒤 위치에만 적용되므로, 같은 선언의 prefixItems[0]과 items가 위치 0에서 경쟁하지 않습니다.
이유: Templates가 “that declaration's own prefix”를 명시하며 다른 선언의 prefix 길이는 적용 범위를 제한하지 않기 때문입니다.
반대로 root.prefixItems[0]과 root.allOf[0].items는 경쟁할 수 있습니다. 뒤 조각에 자체 prefix가 없으면 위치 0에도 적용되고, S로 조각의 I가 이깁니다. “tuple과 items는 절대 충돌하지 않는다”로 일반화하면 안 됩니다.

G5 — 제안을 두 경우로 나누어 수정합니다 — model fact.

서명 문구: 무조건적인 plain anyOf/oneOf는 검증상 일치 여부로 설정 선언을 선택하지 않고, 해당 주소에서 유일하게 선택된 shape일 때만 그 선언의 설정·종류를 제공하며, 명시적 조건이나 discriminator가 선택한 기여는 각각 참여하므로 여러 gated anyOf 또는 gated oneOf가 동시에 선택되면 단일값은 뒤 항목이 이깁니다.
이유: Selection and facets는 plain disjunction의 sole-shape 제한과 explicit conditions/discriminator의 기여를 별도 문장으로 규정하고, gated oneOf에 별도의 단일 승자 제한을 두지 않습니다.
따라서 “두 분기가 구조적으로 맞는다”만으로 A와 B를 경쟁시켜 B를 고르는 설명에는 동의하지 않습니다. 두 분기가 명시적 active 조건으로 함께 선택되었다면 B입니다. oneOf의 검증상 배타성은 별개이므로 값의 선택이 B여도 원래 스키마의 oneOf 검증은 실패할 수 있습니다. 충돌 경고를 추가하지 않는다는 결정이 검증 오류까지 없애지는 않습니다.

G6 — MODEL에 대한 문구로 동의합니다 — model fact, 단 decisions와 상충.

서명 문구: 가상 그룹이 멤버에게 선언하는 설정은 그룹 순위에 묶이며, 같은 소유자의 실재 프로퍼티 뒤에 그룹의 작성 순서로 놓이므로 멤버 자체와 멤버 내부 조각보다 강하고 소유자의 조각보다 약합니다.
이유: Declaration order와 Virtual groups가 이 순서를 직접 규정하며 그룹 default/derived의 각 tuple 원소도 그룹 순위의 멤버 선언이라고 설명합니다.
다만 decisions.md의 Virtual group 행은 그룹의 default·derived 등 여섯 선언을 생성 시 거부한다고 기록합니다. 이는 순위의 불명확함이 아니라 기능 허용 여부가 충돌한 것입니다. 아래 규칙은 요청대로 MODEL의 허용된 멤버 선언 순위를 기술하며, 새로운 그룹 기능을 허용하라는 구현 지시가 아닙니다. MODEL 기준을 계약으로 채택할지와 상충 기록 정리는 조정자가 확인해야 합니다.

2. 완전한 수정 규칙 — 30줄

01. S는 같은 필드의 같은 단일값 설정을 선택하고 V는 선택된 기본값을 적용하며, 별도 누적·종류·전략 규칙이 있는 설정은 그 자체 계약을 따릅니다.
02. S에는 선택된 선언만 참여합니다; plain anyOf/oneOf는 검증 일치로 선택하지 않으며 해당 주소에서 유일하게 선택된 shape일 때만 그 선언의 설정과 종류를 제공합니다.
03. 명시적 조건과 discriminator가 선택한 기여는 각각 참여하므로, 여러 gated anyOf 또는 gated oneOf가 함께 선택되면 모두 S에 참여하며 oneOf 검증의 배타성과 구분합니다.
04. 루트 순위는 빈 벡터이고, 각 스키마 단계에 [종류,항목번호]를 덧붙입니다.
05. 종류는 property/tuple/items=0, allOf=1, then/else=2, oneOf=3, anyOf=4입니다.
06. property는 선언 순서, tuple은 위치, items는 0, then은 0, else는 1, 나머지는 배열 인덱스를 항목번호로 씁니다.
07. items는 자기 선언의 tuple prefix 뒤에만 적용하며, 다른 선언의 prefix는 이를 제한하지 않습니다; 같은 선언의 prefixItems[0]과 items는 위치 0에서 경쟁하지 않습니다.
08. 루트부터 사전식으로 비교하여 큰 벡터가 이기고 접두 경로는 약하며, 같은 키워드 안에서는 뒤 항목이 더 강합니다.
09. 직접 필드 선언은 그 필드의 전체 스키마 경로에, controls.fields는 작성한 소유자의 경로에 묶입니다.
10. 조각 안에서도 fields는 조각 경로에, properties.x의 선언은 x까지 내려간 경로에 묶입니다.
11. 참조는 각 사용처에서 펼치며 같은 필드의 같은 일반 단일값 설정은 대상보다 참조 위치의 형제 선언이 우선합니다; 키 나열 순서는 무관하고 대상의 조각과는 S로 경쟁합니다 [new policy, 호환성 미확인].
12. 그 밖의 동일 벡터는 펼친 스키마의 수집 전위순에서 뒤 선언이 이기며, 폼 공통 설정은 모든 스키마 선언보다 약합니다.
13. 가상 그룹의 멤버 선언은 그룹 순위에 묶여 같은 소유자의 실재 프로퍼티 뒤에 작성 순서로 놓이며, 멤버 자체와 내부 조각보다 강하고 소유자 조각보다 약합니다 [MODEL 기준].
14. 키마다 독립적으로 선택하며 키 부재만 약한 선언을 찾고, 명시적 undefined는 그 키의 값을 취소하며 약한 값으로 돌아가지 않습니다.
15. 종류 순서는 고정된 충돌 해결 순서이며 희귀도나 논리적 구체성을 뜻하지 않고, 단일값 설정 충돌 자체에는 경고를 추가하지 않습니다.
16. V에서 보호하는 입력은 선택된 타입이 수용하는 값이고, 부재 또는 타입상 거절된 읽기는 기본값을 받을 빈 곳이며 모든 검증 오류가 빈 곳인 것은 아닙니다.
17. 수용되는 null·false·0·빈 문자열은 값이므로 기본값이 덮어쓰지 않으며 출력 생략은 타입 수용성과 별개입니다.
18. load/reset 범위에서는 입력을 보호한 뒤 바깥 컨테이너 기본값부터 안쪽 기본값까지 남은 빈 곳을 채우며, 먼저 채운 값은 안쪽 기본값으로 바꾸지 않습니다.
19. 수용된 초기 객체는 자기 미선언 키 집합을 보존합니다; 컨테이너 기본값으로 선언된 빈 자식을 채울 수 있으나 새로운 미선언 키를 추가하지 않습니다.
20. 컨테이너 자체가 부재하거나 타입상 거절되어 기본값을 설치하면 그 기본값이 컨테이너와 미선언 키를 공급할 수 있으며, 수용된 {}는 자체가 빈 곳인 경우가 아닙니다.
21. 수용된 초기 배열의 데이터 기반 extent는 보존하고, 스키마가 선언한 property/tuple의 빈 곳은 채울 수 있습니다; tuple의 고정 위치와 데이터 기반 tail을 구분합니다.
22. 일반 연산에서는 새 필드 자체가 비었을 때 그 필드 기본값을 주며, 수용된 객체 내부에 그 객체 기본값을 재귀 병합하지 않습니다.
23. 따라서 push({})는 항목 객체의 기본값을 건너뛰고 새 빈 자식의 기본값을 주며, 항목 자체가 비었다면 항목 기본값을 받을 수 있습니다.
24. 살아 있는 필드를 비우거나 선택된 기본값만 바꾸어서는 다시 채우지 않으며, load/reset 및 새 lifetime의 등장은 새 기본값 기회입니다.
25. 활성 조각의 기본값도 같은 기회와 채우기 제한을 받으며, derived와 초기 기본값의 시간 관계는 별도 계산 계약을 따릅니다.
26. 이탈은 마지막 커밋의 자기 설정을 먼저 사용하며, 명시적 undefined도 자기 설정의 존재를 유지하므로 부모 상속으로 넘어가지 않습니다.
27. 자기 이탈 설정이 아예 없을 때만 가장 가까운 이탈 조상의 설정을 받고 교체값의 해당 부분을 쓰며, clear나 resolver의 교체도 없는 자기 설정은 기존 값을 보관합니다.
28. 이미 비활성이던 자식에는 새로운 이탈 처리를 하지 않으며, 보관된 값과 비활성 동안의 공개 출력은 구분합니다.
29. required·bounds·enum·const·pattern은 검증 규칙대로 누적하고 schema readOnly는 true가 하나라도 있으면 잠그며, 다른 누적형 제어는 자체 계약을 따릅니다.
30. 컨테이너의 길이·미선언 키는 그 컨테이너 계약이 결정하며, 자식 설정의 S 비교가 컨테이너 멤버십을 정하지 않습니다.

3. 앞선 다섯 시험 장면에 미치는 영향

예상값 변경은 없습니다. 장면 2는 원문대로 “선택된” oneOf/anyOf 기여를 명시적 조건 또는 discriminator로 선택한다는 전제를 붙여야 합니다. 단순히 구조나 검증상 맞는 분기를 뜻했다면 그 장면의 ANY 예상은 성립하지 않으며, 그것은 G5에서 수정한 선택 단계의 오류입니다. 나머지 장면에는 미선언 키, 참조 위치의 충돌하는 형제 설정, tuple 범위, 가상 그룹이 없으므로 결과를 바꾸지 않습니다.

4. 엔진 팀의 실행 확인 목록

아래는 현재 엔진이 어느 결과를 내는지 확인할 검사이며, 실행 결과가 정책의 옳고 그름을 결정하지는 않습니다. 모두 아직 실행하지 않았습니다.

- G1: box={type:'object',default:{city:'Seoul',extra:1},properties:{city:{type:'string',default:'Busan'}}}, load({box:{}}); MODEL의 box={city:'Seoul'} 대 넓은 병합의 box={city:'Seoul',extra:1}. 대조 load({})에서는 기본값이 extra까지 공급하는지도 확인하십시오.
- G2-a: 대상 {type:'string',default:'TARGET'}, 참조 위치 {$ref:target,default:'SITE'}로 빈 필드 로드; SITE 대 TARGET. $ref/default 키 나열 순서를 뒤집어도 결과가 같은지 확인하십시오. SITE가 제안 정책이며 TARGET이면 호환성 변경입니다.
- G2-b: 대상 {type:'object',properties:{x:{type:'string',default:'TARGET'}}}, 참조 위치 {$ref:target,properties:{x:{type:'string',default:'SITE'}}}, load({}); x='SITE' 대 'TARGET'. properties/$ref 순서뿐 아니라 대상과 사용처의 무관한 형제 프로퍼티 위치를 바꾸어도 같은지 확인하여 수집 전위순과 자식 순위가 섞이는 문제를 분리하십시오.
- G3: box.controls={active:'../open',inactiveValue:{city:'parent'}}, city.controls={inactiveValue:undefined}; load({open:true,box:{city:'Seoul'}}), open=false 후 true; city='Seoul' 대 'parent'. 별도의 unsetOnInactive나 resolver는 두지 않습니다.
- G4-a: list={type:'array',prefixItems:[{type:'string',default:'T'}],items:{type:'string',default:'I'}}, 빈 position 0이 포함된 초기값 로드; position 0='T' 대 'I'. 같은 선언에서 items가 잘못 겹치는지를 확인합니다.
- G4-b: 같은 prefixItems를 두고 items를 allOf:[{items:{type:'string',default:'I'}}]로 옮긴 뒤 같은 로드; position 0='I' 대 'T'. 다른 선언의 prefix를 전역 제한으로 오용하는지를 확인합니다.
- G5-a: 루트가 mode:{type:'string',default:'BASE'}를 선언하고, 조건 없는 anyOf의 두 object 분기가 mode.default='A'와 'B'를 각각 선언하며 둘 다 같은 shape를 허용할 때 load({}); mode='BASE' 대 'B'. MODEL의 plain disjunction은 다중 shape에서 이 기본값 경쟁을 만들지 않습니다. 같은 구조의 oneOf도 폼 설정 선택과 검증 결과를 따로 관찰하십시오.
- G5-b: 앞의 두 분기 각각에 controls.active:'./on === true'를 붙이고 load({on:true}); anyOf와 oneOf 각각에서 mode='B' 대 'BASE' 또는 단일분기 강제 선택의 'A'. 모델상 gated 기여는 모두 참여하여 B이고, oneOf 검증은 별도 실패할 수 있습니다.
- G6: a.default='OWN', 가상 group={fields:['a'],controls:{default:['GROUP']}}로 load({}); MODEL은 a='GROUP'이고 decisions의 금지 규칙을 구현했다면 생성 오류입니다. 현재 두 문서는 한쪽이 값, 다른 쪽이 생성 거부를 규정하므로 이 검사는 “두 값” 비교로 위장할 수 없습니다. 허용된다면 소유자의 allOf에서 a.default='OUTER'를 추가한 대조 사례는 OUTER 대 GROUP으로 그룹 순위를 확인합니다.

G2의 holder/overlay가 어떤 authored 조각에 대응하는지는 구현 읽기로도 확인 가능한 사실이며, 실행만으로 정해야 하는 가치판단이 아닙니다. 이 작업의 제한된 자료만으로는 확인하지 못했고, 실제 소비자 결과와 순서 독립성은 위 검사로 확인해야 합니다. G6의 상충 기록은 실행으로 현재 동작을 알아낸 뒤에도 별도 계약 정리가 필요합니다.
