# settle 계약

## Requirements

### 계산 모델의 역할 계약

정착의 규칙과 증명은 [계산 모델](../assets/MODEL.md)이 소유합니다. 이 문서는 규칙을 다시 적지 않고, 역할을 나눈 자식 모듈과 그 사이의 계약, 그리고 수용 그룹의 시험이 확인하는 동작을 기록합니다.

| 역할 | 소유 모듈 | 레코드와 런타임의 쓰기 권한 |
| --- | --- | --- |
| 입력 | [entries](entries/DETAIL.md) | 공개 노드와 바인딩의 쓰기를 `SettlementInput`으로 정규화하고 결과를 게시에 넘깁니다. 수명 판정과 식 평가를 하지 않습니다. |
| 유도 | [solve](solve/DETAIL.md) | 설치된 원본에서 완결된 해 하나 또는 예산 소진의 진단 읽기를 계산합니다. 원본을 쓰지 않습니다. |
| 반응 | [react](react/DETAIL.md) | 완결된 해와 이전 기준에서 기본값 하나 또는 주입 한 층의 쓰기를 산출합니다. 핸들러 인수는 외부 별칭에서 분리된 읽기입니다. |
| 조작 | [operation](operation/DETAIL.md) | 호출자·기본값·주입 쓰기를 적용하고 계보와 예산을 세며 체크포인트를 고릅니다. 유도·반응·확정을 조합합니다. |
| 확정 | [commit](commit/DETAIL.md) | 고른 체크포인트의 기억과 마지막 성공 기준을 저장하고 확정 시점의 원본 정책을 적용합니다. |
| 게시 | [publish](publish/DETAIL.md) | 확정한 읽기를 공개 레코드로 게시하고 호출 또는 바깥 배치 양 끝의 읽기를 비교해 사건을 배달합니다. 선언과 식을 평가하지 않습니다. |

`utils/`의 주제 구획(원본 설치, 작업 상태, 읽기, 쓰기, 로드 보호)과 `types/`의 계약 타입은 여러 자식 모듈이 함께 쓰는 정착의 기관입니다. 기관은 자식 모듈을 가져오지 않으며, 자식 모듈끼리는 서로의 `index.ts`로만 만납니다. 조작과 게시는 서로를 가져오지 않습니다. 정착 결과가 그 사이의 유일한 통로이므로 게시가 조작의 작업 상태를 읽거나 조작이 게시 시점을 가정하는 일이 생기지 않습니다.

### 정착 한 번의 흐름

공개 쓰기·로드·배열 동사·맥락 교체·reset은 모두 entries를 거쳐 operation의 같은 조작으로 정착합니다. 마운트나 배열 편집을 위한 별도 경로를 두지 않으므로 같은 원본은 진입 종류와 무관하게 같은 읽기를 냅니다. 열린 배치 안에서도 각 호출은 즉시 확정하고 게시합니다. 사건의 배달과 진입 사슬은 [write](../write/DETAIL.md), 검증 판정과 예약은 [validation](../validation/DETAIL.md)과 [validationScheduling](../validationScheduling/DETAIL.md)이 소유합니다.

입력 표시의 새로 고침 요청은 게시가 계산합니다. 호출자가 교체 쓰기로 준 값과 최종 읽기를 비교해 공식 필드의 값이 호출자가 쓴 값과 다를 때 요청하며, 조작은 이 판단을 하지 않습니다([publish](publish/DETAIL.md#api-contracts)). 필수 여부는 유도가 필드 읽기마다 제공하고 게시는 복사만 합니다.

공급된 재귀 입력은 노드 깊이 512까지만 확장하고, 더 깊은 입력은 깊은 부분을 설치하기 전에 `RECURSIVE_SHAPE_DIVERGED`를 보고합니다. 호출 스택을 보호하는 구현 경계이며 선언과 반응의 계보 예산과는 별개입니다(`MODEL.md`의 Known limits). 제한에 걸린 주소는 조작 사이에 남기지 않습니다. 남기면 저장한 출력을 다시 로드한 폼이 다른 조작에서 보고합니다.

모델이 정하지 않은 소비자 관례, 곧 오류와 경고의 메시지 문구·코드·사건 필드·경고의 유무는 재구성 전 엔진이 보이던 그대로 유지합니다. 문구나 필드로 원인을 가리던 소비자가 재구성만으로 깨지지 않게 하기 위해서입니다. 모델이 새로 만든 조건(예: 선언이 요구한 재귀 형상의 과금, 핸들러 안 공개 쓰기의 거절)만 새 문구를 가지며, 두 조건을 모델이 하나로 합친 경우에는 문구를 되살리지 않고 질문으로 남깁니다. 실패 문구는 `<원인> at <작성 위치 또는 대상 경로>` 형태입니다. 조건·파생·상호작용 초기화·이탈 정책 식·이탈 값 해결자는 각각 `Gate evaluation failed`, `Derive expression failed`, `Reset interaction expression failed`, `Exit policy expression failed`, `Inactive value resolver failed`입니다. 예산 오류는 예외입니다. 모든 단계가 한 문구 `Settlement budget exceeded at <정착 대상 경로>`를 쓰고, 소진한 단계는 문구가 아니라 진단의 `exceededBudget`과 오류 데이터의 `phase`에 모델의 단계 이름(`solve`, `default`, `inject`, `materialize`)으로 담깁니다. 단계를 문구와 별도 어휘로 두 번 적으면 모델의 단계와 어긋난 이름이 소비자 계약이 되기 때문입니다. 파생 공식이 값을 바꾼 필드와, 확정된 조작에서 기본값이나 `injectTo` 핸들러가 쓴 주소(그 아래에서 원본이 바뀐 필드 포함)의 값 사건은 `source: 'automatic'`을 담습니다. 이 주소 집합은 조작이 정착 결과로 게시에 넘기며 조작이 끝나면 버립니다. 호출자가 직접 쓴 주소는 호출자의 종류를 유지하고, 같은 조작에서 기본값이나 핸들러가 그 주소를 뒤이어 쓴 경우에만 `automatic`입니다. 재구성 전 패키지도 규칙 쓰기가 출력을 바꾼 레코드를 호출자의 대상이어도 `automatic`으로 전달했고(`recordSourceDecision`의 `hasAutomaticWrite`), 입력 부품은 이 구분으로 자기 입력이 아닌 값을 다시 읽습니다.

경로 문법은 jsonPointer의 정본을 사용합니다. 재사용하는 것은 주소의 문법뿐이며 인스턴스·선택·값·원본의 조회는 매번 현재 형상에서 구합니다. 주소만 같은 다른 수명이 이전 결과를 물려받으면 재키·재진입 뒤 다른 아이템의 값을 읽게 됩니다.

### 전수 순회의 비용

조작은 작업 시작과 확정에서 원본과 기준 필드를 열거하고, 게시는 이 경계에서 바뀐 레코드와 감시 색인이 찾은 감시자만 비교합니다. 영향 범위를 더 좁히는 최적화는 모델과의 비교가 통과한 뒤 측정에 근거해 추가합니다. 근거 없이 넣은 지름길은 같은 원본에서 이력에 따라 다른 읽기를 고르는 위험을 다시 만듭니다.

## API Contracts

정착의 바깥 경계는 `index.ts`가 이름으로 내보내는 entries의 진입 함수와 publish의 읽기 함수입니다. 진입 함수는 공개 호출 서명의 값과 옵션을 받고 결과를 게시한 뒤 반환합니다. 공개 배달 사슬 없이 진입 함수를 직접 부르면 확정한 읽기를 먼저 게시한 뒤 남은 실패를 발생 순서로 던집니다.

## Acceptance Criteria

### dispatch-batch — 배치 안의 쓰기

바깥 배치는 한 번 배달하며, 배치 안의 각 쓰기와 하위 트리 reset은 즉시 정착해 뒤따르는 updater와 읽기가 완료된 쓰기를 봅니다. 콜백 실패와 updater 실패는 표시된 쓰기를 확정한 뒤 다시 던지고, 중첩 실패는 바깥 배치로 전파합니다. 자동 쓰기 억제, 쓰이지 않은 형제와 비활성 원본, 배열 동사 뒤 살아남은 아이템의 정체성은 배치 안에서도 유지됩니다.

### SETTLE-044 — 가상 그룹 구성원의 게이트

가상 그룹의 구성원을 좁히는 게이트는 그룹이 없을 때와 같은 결과를 냅니다. if/then 게이트와 게이트를 가진 객체 안에 중첩된 그룹도 같습니다.

### settle-root-output-value — 루트는 자신을 지우지 않습니다

루트 객체와 배열은 비어 있어도 출력에서 사라지지 않으며, 리터럴 기본값이 아이템을 모두 잘라도 루트 배열은 `[]`를 냅니다.

### gate-predicate — 가드 실패의 표면

선택된 분기가 나갈 때도 검증 가드의 실패 표면이 보존됩니다.

### settle-reference-preservation — 바뀌지 않은 조상의 참조

공식 값이 복원된 뒤에도 바뀌지 않은 조상은 공개 값과 형상의 참조를 유지합니다.

### scenario-runner-union-entry — union 진입 장면

원래 입력 0은 앞선 종류와 무관하게 최종 타입 목록으로 해석되며, 타입 선택자가 호출자 원본을 읽을 때 목록에 따라 false 또는 문자열로 해석됩니다.

### scenario-runner-effective-list — 유효 목록 장면

좁혀지지 않은 유효 타입 목록은 스칼라 `schemaType`과 같습니다.

### settle-recursive-fill — 원본 없는 재귀 사슬

호출자가 연 배열 자리와 호출자가 준 배열 값은 재귀 아이템을 유한하게 엽니다. 기본값이 재귀 키를 `[]`로 명시하면 채움 사슬이 닫히고, 끝나지 않는 채움은 정착 오류와 진단으로 끊깁니다. 게이트 없는 객체 순환은 분석에서 거절되지 않고, 원본이 없으면 참조 holder가 처음 반복되는 자리에서 멈추며, 조건이 그 순환을 담은 필드를 켜도 예산 오류 없이 같은 자리에서 멈춥니다.

### settle-reporter-boundary — 정착 중 보고 금지

검증기 누락과 JSON이 아닌 전체 값 경고는 정착 중 보고하지 않고 소유한 사슬이 배달할 때까지 보유합니다. 보고기가 미완성 트리를 읽지 않게 하는 경계입니다.

### settle-runtime-predicates — 힌트의 원자성

게이트가 켠 옵션과 표시 힌트는 마지막 원자 요소와 참조를 유지하고, 판정이 없는 호스트는 재귀 힌트 병합을 유지합니다.

### settle-failure-identity — 공유 규칙 실패의 발생 식별

공유 규칙의 실패는 발생마다 식별되며 같은 발생의 정상 결과만 그 실패를 지웁니다.

### settle-gates — 게이트 계산

식 컴파일러와 가드의 실패는 입력을 확정한 뒤 원인을 기록하고, 노드 active는 컴파일된 식을 씁니다. null 객체 아래에 쓰인 불투명 필드도 읽습니다.

### settle-discriminator-comparison — 판별 값의 엄격 비교

판별 게이트는 −0과 0을 같게, 수 1과 문자열 "1"을 다르게 보며, NaN은 어느 분기도 켜지 않습니다.

### settle-budget — 나감과 예산

최종 형상에 없는 채움은 거두고, 나가는 노드는 자기 원본을 지우되 떼어진 읽기는 고정합니다. 나감 정책은 직전 확정 선언을 읽습니다. 고리가 평가 상한을 소진한 예산 초과는 그 상한(유도 한 번 안의 변경 평가 64회)을 진단의 `iterations`로, 고리의 선언을 오류 `details.participants`(선언 키워드인 `kind`, `path`, `schemaPath`)로 함께 게시합니다. 모델은 이 진단과 오류 데이터를 정하지 않으므로 재구축 전 패키지의 관측을 따르며, 계보·배열 확장 예산에는 두 값을 두지 않습니다. 계보(`LINEAGE_LIMIT`)·고리 평가(`LOOP_EVALUATION_LIMIT`)·배열 확장(`ARRAY_EXPANSION_LIMIT`)·재귀 실체화(`RECURSION_LIMIT`)의 네 상한은 `MODEL.md`가 한 번 정하는 한 수이므로, 그 수는 공용 기반 주제 `utils/budget`의 `SETTLEMENT_BUDGET` 한 곳에만 선언하고 네 상한은 무엇을 세는지 말하는 자기 이름으로 그 선언을 읽습니다. 공급된 재귀 입력의 깊이 512도 `utils/loadProtection`의 `SUPPLIED_RECURSIVE_DEPTH` 한 곳에만 둡니다. 같은 수를 여러 곳에 적으면 한 곳만 바뀐 날 모델과 다른 지점에서 예산 오류나 깊이 거절이 납니다. `src/__tests__/importModel.test.ts`의 구조 가드가 settle과 write에서 이름이 `LIMIT`·`CAP`·`BUDGET`·`DEPTH`로 끝나는 상수에 수 리터럴을 주는 다른 선언을 막고, 참조 해석기의 시험이 참조의 예산과 이 수가 같은지 확인합니다.

### settle-derive — 공식의 실행

로드는 로드한 원본에서 공식을 실행하고, 발화하지 않은 공식은 같은 원본의 호출자 값을 남깁니다. 자동 쓰기 억제는 로드의 간선을 소비합니다.

### settle-state-keys — 상태 키의 결합

readOnly와 disabled는 OR로, visible은 AND로 선언 위치를 가로질러 결합합니다.

### settle-item-fragment-layer — 배열 아이템의 조각 층

아이템 조각의 상태 키와 기본값, `unsetOnInactive`는 조각이 켜진 동안에만 적용됩니다.

### settle-virtual — 가상 그룹의 쓰기

가상 그룹은 로드된 형제를 실제 노드로 읽고, 직접 잎 쓰기 뒤 배열을 나눴다 다시 조립하며, Merge는 부분 쓰기를 합니다.

### settle-context — 맥락 변경

맥락 변경은 게이트·공식·상호작용 초기화를 다시 계산하지만 주입은 발화하지 않습니다. 깊이 같은 맥락은 정착하지 않고 리비전과 참조를 유지합니다.

### settle-write — 로드와 쓰기의 수명

로드는 새 수명을 열고, Overwrite는 빠진 자식 원본을 새 수명 없이 교체하며, Merge는 빠진 키를 남깁니다.

### settle-array — 배열 구조 동사

push는 동기로 적용되고 입력을 복사하며, 새 아이템의 없는 자손만 채웁니다. remove는 살아 있는 정체성·경로·상호작용 상태를 옮깁니다.

### settle-array-selection-reuse — 구조 정착 뒤 아이템 선택

중첩 아이템 추가·마지막 아이템 제거·튜플 extras가 전체 쓰기와 같은 배달과 읽기를 냅니다.

### settle-delivery — 배달 표시

바뀐 노드를 표시하고 커밋마다 배달 비트를 한 번씩 올리며, 값 사건은 이전·새 값 참조와 호출자 교체 원본을 싣습니다.

### settle-array-carryover — 투영된 빈 자리

로드가 잘라낸 자리는 null 원본의 빈 아이템으로 남고, 빈 루트 배열과 없는 잎 자리는 null로 냅니다.

### settle-array-declarations — 아이템 경로에 결합된 선언

visible·readOnly·fields 선언과 if/then 게이트는 해당 아이템에만 결합되며, 비활성 아이템은 나가도 배열 자리를 유지합니다.

### settle-array-legacy-ports — 빈 배열과 최소 길이

로드한 빈 중첩 배열과 부분 배열은 자식 쓰기 전에도 그대로 보이며 `minItems`로 채우지 않습니다.

### settle-array-lifecycle — 소멸과 잠재 원본

소멸한 아이템은 나감 잠재 원본을 남기지 않고, 비활성 배열은 호스트 하나의 잠재 원본으로 보관되었다가 아이템을 다시 만듭니다.

### settle-array-recursion — 재귀 아이템의 유한 확장

빈 아이템은 참조된 필드와 빈 배열 기저 사례까지만 펼치고, push는 아이템마다 한 단계만 펼칩니다.

### settle-array-scaling — 배열 정착의 계수 상한

현재 하위 트리를 게시하기 전에 들어온 사촌을 관측하고, 대량 나감과 재진입의 값과 비활성 원본을 보존합니다.

### settle-array-writes — 배열 교체와 로드

전체 배열 쓰기는 자리·키·상호작용 상태를 유지하고 새 꼬리만 채우며, 로드 reset은 살아남은 아이템 정체성을 유지합니다.

### settle-array-empty-item-null — 호출자 로드의 null 아이템

null 아이템 자리는 빈 아이템의 자리 표시와 검증 오류를 내고, 저장한 JSON 출력을 다시 로드하면 같은 빈 아이템이 됩니다.

### settle-array-empty-item-null-writes — 쓰기가 준 null 아이템

전체 배열 쓰기의 null 항목은 빈 자리가 되고 undefined 항목만 채워지며, 같은 배치에서 null로 비운 아이템의 updater는 undefined를 받습니다.

### settle-array-empty-item-null-defaults — 빈 자리와 채움

값 없이 push한 아이템은 기본값으로 채우고, null로 비운 아이템은 배열을 가진 분기가 다시 들어와도 비어 있습니다.

### settle-array-empty-item-state — 빈 자리의 저장 상태

무작위 호출 순서의 매 호출 뒤에도 null 원본 없는 살아 있는 빈 자리가 남지 않습니다.

### settle-array-empty-item-reentry — 빈 자리의 재진입

비운 방법, 게이트 단계, 호출 묶음과 무관하게 빈 자리는 재진입 뒤에도 비어 있습니다.

### settle-array-empty-item-hidden — 숨은 빈 자리

숨은 부모를 거친 호출자 쓰기와 나감·재진입 뒤에도 비운 자리는 비어 있고, 쓰기가 만든 자리는 유지됩니다.

### settle-array-empty-item-null-negatives — 값이나 misfit으로 남는 null

정적으로 nullable인 아이템의 null과 단말 배열 값은 실제 값으로 남습니다.

### settle-static-first-load-empty-item-null — 리터럴 기본값의 빈 자리

리터럴 기본값 배열의 구멍과 열거되지 않는 인덱스는 null 빈 아이템으로 로드됩니다.

### settle-write-commit — 커밋의 관측

목록 밖의 마운트 기본값은 채움으로, 직접 로드한 목록 밖 값은 로드로 보고하며, 직렬화는 선호·선언·extra 키 순서를 지킵니다.

### settle-gates-conflicts — 공유 선언 충돌

빈 타입 교집합은 공식·채움·나감 지우기를 확정한 뒤 충돌 표시와 읽기의 보고로 남습니다.

### settle-state-keys-context — 맥락 상태 키

fields 항목은 지정한 형제 모두에 대해 한 번 평가하며, 상태 키의 식 실패는 그 선언만 무시하고 확정합니다.

### settle-delivery-watch-index — 감시 후보

관련 없는 감시 읽기는 건너뛰고, 조건 의존이 형상에 들어오거나 맥락이 바뀐 감시자만 새로 읽습니다.

### settle-delivery-watch-exit — 나감의 감시 배달

형제·그룹·중첩 호스트의 나감과 재진입은 전수 탐색과 같은 감시자에게 배달됩니다.

### settle-derive-exit-policy — 나감 정책과 상호작용 기준

나감 정책의 커밋은 resetInteraction 기준을 보존합니다.

### settle-derive-locality — 공식의 국소성

다시 켜진 공유 선언은 자기 필드를 다시 계산하고, 잎 입력은 관련 없는 가지를 읽지 않습니다.

### settle-derive-selection — 선택된 선언의 공식

중첩 if가 공유 노드에 붙인 공식은 즉시 적용됩니다.

### settle-budget-expression-errors — 로드의 식 실패

실패한 공식은 보고하고 첫 순환의 값은 유지합니다.

### settle-gates-error-exits — 던지는 게이트의 나감

던지는 조상 게이트는 앞선 자식 나감의 원본을 지우고, 다른 나감과 공식은 계속 진행합니다.

### settle-array-fill-descendants — 같은 라운드의 자손 채움

아이템 안 배열과 객체 기본값이 만든 자손도 같은 정착에서 채우며, `DisableAutomaticWrites`는 두 채움을 모두 억제합니다. 같은 재귀 배열을 다시 낳는 자동 기본값은 정착 오류로 끊깁니다.

### settle-write-global-state — 참 상태 셈

참인 상태 키는 진입에서 더하고 나감에서 빼며 재진입에서 다시 더합니다.

### settle-misfit-memo-rebuild — 불일치 메모

불일치 집합이 바뀐 정착에서만 메모를 다시 만들고, 바뀌지 않으면 행과 경로 배열을 유지합니다.

### settle-derive-same-value — 깊은 값 동등

같은 값 판정은 평범한 값을 깊이 비교하고 원시값은 SameValueZero로 비교하며, 같은 단말 원본 참조를 유지합니다.

### settle-reference-revival — 직전 커밋 기준의 참조

중간 값을 거친 정착도 확정된 객체 참조를 유지하고, 조립 시 되살린 자식 참조를 부모가 가집니다.

### settle-children-retention — 자식 목록의 유지

같은 자식을 같은 순서로 다시 고르면 부모의 자식 배열을 유지하고, 자식이 실제로 나가면 새 배열을 게시합니다.

### settle-write-traversal — 쓰기의 방문 범위

잎 쓰기 뒤 활성 형상을 풀고 게시하며, 통째 쓰기는 전체 형상을 게시하되 건드리지 않은 형제의 리비전을 유지합니다.

### settle-write-value-model — 종류별 원본

null과 스칼라 객체 호스트는 자식을 받지 않고 보존되며, 불투명 키와 extra 키 순서는 쓰기를 가로질러 유지됩니다.

### settle-transition — 최종 형상의 나감과 재진입

종류가 바뀌어도 마지막 입력 원본과 통째 쓰기 원본을 유지하며, 통째 쓰기는 범위 안 모든 종류의 유일한 원본이 됩니다.

### settle-pending-exit-key — 나감 대기의 키

나감이 대기 중일 때만 키를 만들며, 마운트와 나감 없는 재선택은 키를 만들지 않습니다.

### settle-exit-pruning-identity — 소멸 때 대기 나감의 정리

remove나 prefixItems 경계로 소멸한 아이템 경로에 옮겨진 나가는 필드는 노드 정체성으로 떼어집니다.

### settle-array-clear — 배열 비우기

clear는 호스트 접두사로 비우고, 호스트와 조상에만 배달하며 제거된 노드는 배달 없이 은퇴합니다.

### settle-array-clear-cost — 비우기의 작업량

은퇴한 아이템의 원본을 지우고 남은 호스트만 게시합니다.

### settle-array-integration — 배열의 런타임 저장소

예산 중단은 앞선 아이템 주입 오류를 보존하고, pop·remove는 아이템과 자손의 상호작용 수를 전역 셈에서 뺍니다.

### settle-array-append — 추가

push는 일반 쓰기와 같은 읽기를 내며, 희소하거나 짧은 로드 스냅숏은 바꾸지 않습니다.

### settle-array-pop — 끝 제거

pop과 `remove(N-1)`은 같은 결과를 내고, 빈 배열의 pop은 아무것도 하지 않습니다.

### settle-array-splice — 중간 제거와 삽입

중간 remove와 insert는 일반 쓰기와 같은 읽기를 냅니다.

### settle-array-insert — 삽입

insert는 같은 배열의 전체 쓰기와 같은 값·출력·배달·호스트 리비전을 내고 중첩 자손을 아이템과 함께 옮깁니다.

### settle-array-rekey — 배열 경로 이동

pop·remove로 떼어진 참조와 떼어진 배열 동사의 쓰기는 무시되며, 예산 오류는 하나만 남고 쓴 키를 재사용하지 않습니다.

### derive-array-items — 아이템별 공식

각 아이템은 자기 형제에서 파생하고, 나가는 필드는 선택된 아이템에서만 지우며, fields와 injectTo의 대상은 아이템마다 해석합니다.

### derive-rank — 같은 대상의 우선순위

같은 대상에 쓰는 여러 출처는 문서 순서, 선언 층, 조각 순서로 고릅니다.

### derive-edge — injectTo의 간선

null 반환은 출처 간선을 소비하고, 단말 아래 대상과 맥락 토큰 대상은 거절하며, 실패한 규칙만 버리고 다른 후보는 적용합니다.

### derive-fragment-array-reset — 조각 resetInteraction의 배열 대상

조각의 resetInteraction은 아이템마다 자기 간선에서 초기화하고, 조각이 꺼진 동안은 초기화하지 않습니다. 새 아이템의 간선은 기존 아이템의 참 간선을 다시 재생하지 않습니다.

### derive-fragment-array-derived — 조각 공식의 배열 대상

배열 호스트의 조각 공식은 저장된 아이템과 튜플·추가 아이템 값을 유지합니다.

## Last Updated

자식 모듈의 역할 분담, 정착 진입의 경로, 또는 수용 그룹을 검증하는 시험이 바뀔 때 갱신합니다.
