# Vincent에게 확인할 결정

비교에서 기존 제품의 결과는 단계 모델 원본인 `archive/settlement-engine-step-model` 태그에서 확인합니다. 아래 수치는 보존한 실행 기록입니다. 새 브랜치는 새 엔진과 독립 참조 인터프리터로 검증합니다.

<a id="what-survives-a-loop-budget-error"></a>

## 순환 예산을 초과하면 어떤 상태를 남깁니까?

예산 초과 시 호출자의 쓰기를 유지할지 결정해야 합니다. 서로 파생되는 `price`와 `total`이 있는 `rows`에 `{note:'first'}`를 삽입합니다. 단계 모델 원본, 새 엔진, 참조 인터프리터 모두 공급한 메모를 보존하고 `{count:1,rows:[{note:'first',price:64,total:64}]}`를 게시하며 `/rows`에서 오류를 보고합니다. 다른 폼에서 `/rate=5`를 쓰면 `{rate:5,a:64,b:64}`가 되고 0으로 되돌리면 `{rate:0}`이 됩니다. 루트 병합 변형에서도 공급한 추가 키를 유지합니다. MODEL 345는 호출자가 준 원본을 저장하고 진단용 읽기값을 게시합니다. 원칙 문구에는 “changes nothing”이라고 적혀 있습니다. [세 구현의 체크포인트 기록](../steps/01-gates-second-half/records/inputs/budget-leaves/REPORT.md)을 사용합니다.

## 재사용한 순환이 나중에 다시 시작되면 첫 예산을 이월합니까?

같은 Solve에서 나중에 레이아웃이 바뀌어 순환을 다시 시작할 때, 이월량을 0으로 둘지 첫 횟수와 마지막 튜플을 가상 장부에 담을지 결정해야 합니다. 상호 배타적인 `first`와 `second`에 각각 1을 주고 상대 값이 1이 아닐 때 활성화합니다. 무관한 `memo`를 두 번 변경합니다. 결정된 재사용 규칙은 순환을 실행하지 않고 소모량도 0으로 둡니다. 참조 인터프리터는 편집마다 최초 입력 튜플 두 개를 장부에 기록합니다. 두 선택 모두 재시작 전 실제 재계산은 0이며, 65번째 시도의 허용 여부가 달라질 수 있습니다. 재사용과 참조 장부는 확인했고 재시작 경계는 확인이 남았습니다. [후반부 보고서](../steps/01-gates-second-half/records/inputs/gb-cut/REPORT.md)와 [기존 작업 메모](../archive/task/payment-3.notes.md)를 사용합니다.

## 재시작 뒤 순회를 한 번도 끝내지 못하면 무엇을 게시합니까?

MODEL 224와 345의 마지막 완료 순회가 어느 실행을 가리키는지 결정해야 합니다. `level>0`일 때 활성인 `bonus=1`을 로드합니다. `level=min(level+1,63)+0*(rows/0??0)`이고 파생된 `rows`가 `[]`에서 `[0]`으로 바뀝니다. 단계 모델 원본과 참조는 `{rows:[0]}`을 게시하고 `/level`을 보고합니다. 앞선 실행의 마지막 순회를 게시하면 `{level:63,bonus:1,rows:[0]}`이 됩니다. [후반부 보고서](../steps/01-gates-second-half/records/inputs/gb-cut/REPORT.md)와 [모델 보완 기록](../archive/task/model-sentences-owed.md)을 사용합니다.

## 정지된 루트의 초기화에 실패하면 무엇을 게시합니까?

초기화 실패 중 게시할 진단 화면과 활성 상태를 결정해야 합니다. 문맥이 열려 있고 출력 가격이 1이 아닐 때 루트를 활성화합니다. 문맥에 오류가 없으면 가격은 2이며 오류가 나면 1입니다. 메모에 “original”을 로드하고 “edited”로 고친 뒤, 오류가 나는 문맥을 적용하고 루트를 초기화한 다음 복구합니다. 단계 모델 원본은 실패 중 루트가 없는 상태를, 참조는 빈 루트를 게시합니다. 복구하면 둘 다 “original”입니다. 일반 비활성 루트에서는 둘 다 초기화를 건너뛰며 다시 열면 “edited”입니다. [후반부 보고서](../steps/01-gates-second-half/records/inputs/gb-cut/REPORT.md)를 사용합니다.

## 다시 활성화한 순환 구성원은 어느 정착점을 선택합니까?

다시 들어온 구성원이 첫 실행에서 사용할 값을 결정해야 합니다. `quote=heldPrice`, `heldPrice=max(quote,0)`이고 `quote`가 −3보다 클 때 `heldPrice`가 활성입니다. `heldPrice`를 2로 로드하고 `quote`에 −1을 쓰면, 단계 모델 원본은 0/0을, 참조는 2/2를 게시합니다. 두 축소 생성 사례에서 단계 모델 원본은 각각 2와 0, 참조는 각각 1과 2를 냅니다. 새 엔진은 두 사례를 `contract:gate`로 거부합니다. [축소한 순환 실행](../steps/01-gates-second-half/records/inputs/cyc-open/REPORT.md), [후반부 보고서](../steps/01-gates-second-half/records/inputs/gb-cut/REPORT.md), MODEL 84, 205, 222의 보관 원본 규칙을 가리키는 작업 기록을 사용합니다.
