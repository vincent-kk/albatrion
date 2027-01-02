# engine contract

## Requirements

정착의 계산 규칙과 증명은 [Lean 모델](../../../models/README.md)이 소유합니다. 폼의 말로 옮긴 문장은 [결정 목록](../../../agents-workflow/behavior/DECISIONS.md)에, 엔진이 아직 모델과 다르게 동작하는 곳은 [파동 엔진 규격](../../../agents-workflow/steps/00-floor/WAVE-ENGINE.md)에 있습니다.

이 문서와 자식 문서는 모델이 정하지 않는 것을 정합니다. 값의 수용과 변환, 종류와 스키마의 병합, 가상 그룹, 상호작용, 실패의 보고와 배달이 여기에 속합니다. 엔진이 구성에서 거부하는 기능의 규칙도 적으며, 그 기능을 지원할 때 이 규칙을 따릅니다.

지원 범위는 [정착 구성 계약](processes/calculate/DETAIL.md)이 정합니다. 스키마 분석이 끝난 뒤 루트마다 엔진을 준비하여 첫 쓰기의 종류에 따라 준비 시점이 달라지지 않게 합니다.

기준 해석기는 배열 자리의 첫 후보가 참조일 때 작성 리소스에서 참조를 해석한 종류로 비활성 자리 표시자를 정합니다. 같은 종류를 읽기와 출력에 함께 적용하므로, 후보가 벗겨진 참조 홀더만 남아 객체와 배열을 잎으로 처리하지 않습니다.

NODE-016·045. 엔진은 자료를 담는 `structures`, 일을 하는 `processes`, 둘 다 모르는 기초 재료 `foundations`로 나누며, 의존은 `processes`에서 `structures`를 거쳐 `foundations`로만 흐릅니다. `structures`가 일을 하는 모듈을 가져오면 자료를 읽기만 하는 쪽까지 그 일에 묶입니다. `processes` 안에서는 컴파일·검증·정착·쓰기 순서로 앞의 모듈만 가져옵니다. 검증 결과는 주입된 콜백으로 되돌리며 타입 import로도 역방향 결합을 만들지 않습니다. 디렉터리 계층을 따르는 상대 경로에서 surface는 engine 진입점을 사용하고 자식은 형제의 진입점을 직접 사용하며, 절대 별칭은 계층 밖을 명시적으로 참조하는 예외입니다. 여러 자식이 공유하는 순수 보조는 이 경계에 두고 자식의 구현 형을 가져오지 않도록 필요한 칸만 구조적으로 받습니다.

경로 문법은 [jsonPointer](../../helpers/jsonPointer/DETAIL.md)의 정본을 사용합니다. 주소 해석과 현재 형상 조회를 섞으면 배열 이동·재진입 뒤 같은 주소가 다른 발생을 가리키는 사실을 잃습니다. 정적 작성 색인은 질의 miss로 늘리지 않으며 runtime 문법 메모는 트리 수명과 한도를 따릅니다. 생성기 스키마 코퍼스의 정본은 여러 자식이 소비하는 engine 시험 fixture에 둡니다.

## API Contracts

저장 주소의 가상 확장은 [record](structures/record/DETAIL.md)의 resolveStorageTargets가 소유합니다. 실제 노드는 자기 path를 사용하고 가상 그룹은 작성된 필드 순서대로 부모의 실제 저장 주소와 현재 노드를 제공합니다. reset의 로드 원천·배치 표시 충돌·updater 합성·검증 범위와 파생 규칙의 살아 있거나 잠복한 대상은 이 해석을 공유하여 가상 이름을 데이터 키로 사용하지 않습니다. 꺼진 필드도 튜플 위치와 저장 주소를 유지하되 현재 노드는 없을 수 있습니다. 실제 대상에는 확장 배열을 할당하지 않습니다.

### virtual-storage-model — 가상 튜플과 저장 주소의 상태 모형

가상 그룹은 데이터·원본·스냅숏을 소유하지 않습니다. 모형은 `(fields, host.child(name)?.__value__, host.retainedSlotOrOverlay(name), root.loadSnapshotAt(storagePath))`의 투영입니다. 각 constituent는 활성(visible: false 포함), 조건 비활성, 현재 oneOf·if 분기 부재 중 하나이며 보유 원본 유무와 별개입니다. 그룹 자체의 활성 상태도 별개입니다.

#### 읽기와 쓰기

- value는 fields 길이의 튜플입니다. 활성 칸은 `__value__`, 비활성·부재 칸은 undefined이며 순서를 압축하지 않습니다. children은 활성 constituent의 선언 순서 투영이므로 field 이름으로 칸과 연결합니다.
- setValue는 undefined 또는 정확한 길이의 배열을 받습니다. undefined는 모든 칸에 undefined를 준 것과 같고, sparse 배열의 빈 칸도 undefined입니다. null·비배열·짧거나 긴 배열은 INVALID_VIRTUAL_NODE_VALUES로 변경 전에 거부합니다. 배치의 거부는 앞선 표시를 취소하지 않습니다(EVENT-017).
- 각 칸은 **호출 진입 시점** constituent 상태로 분류합니다. undefined는 활성 칸을 비우고 비활성·부재 칸에서는 무시합니다. 같은 호출에서 gate가 켜져도 분류를 다시 하지 않습니다. 비활성·부재 칸의 non-undefined는 일반 비활성 선언 쓰기처럼 overlay에 보유하며 gate exit의 unset 정책과 별개입니다. 명시적으로 보유 값을 지우려면 살아 있는 호스트의 해당 이름에 undefined를 씁니다.
- Overwrite는 각 constituent의 전체 교체, Merge는 branch 객체 칸의 재귀 병합이며 그 밖의 칸은 일반 Merge 계약을 따릅니다. 튜플 자체의 길이를 Merge로 바꾸지는 않습니다.
- 같음은 VALUE-021(SameValueZero·배열·plain 객체 내용, 불투명 값 참조)입니다. 유효한 튜플이 직전 유효 뷰와 같으면 원본·overlay·스냅숏·상태·오류·배달·재검증을 바꾸지 않습니다. 배치 안에서도 앞선 호출이 정착한 값과 비교하며 updater도 그 값을 받습니다([EVENT-061](processes/dispatch/DETAIL.md#event-061--updater와-일반-읽기는-직전-확정을-봅니다)). 비교할 때는 부모의 값이 아니라 각 구성원의 값을 읽습니다. 부모의 값에서는 비어 있는 객체 구성원이 빠질 수 있기 때문입니다. 비활성이거나 없는 구성원의 칸은 보관한 원본이 있어도 `undefined`입니다.

#### 초기화와 주소 범위

살아 있는 가상 그룹의 resetSubtree는 비활성·분기 부재 constituent까지 각 저장 주소에서 로드 스냅숏을 읽어 초기화합니다. 스냅숏이 생략한 값은 보유 원본을 지우며 재활성화의 새 수명에서 SETTLE-005의 default를 채웁니다. 살아 있는 constituent는 그 노드의 resetSubtree처럼 자기 주소 범위의 보유 원본을 먼저 지우므로, 그 안의 조건 비활성 자손이 보유한 값도 스냅숏이 생략하면 지워집니다. 그룹 reset 결과는 각 constituent를 자기 노드에서 reset한 결과와 같습니다. 떼어진 constituent 자체 참조 또는 떼어진 가상 그룹의 resetSubtree는 무동작입니다. FormHandle.reset과 native form reset은 같은 폼 로드 수명으로 실제 저장 주소를 재로드하며 가상 이름을 데이터 키로 쓰지 않습니다.

저장 주소 동사는 닫힌 목록 `value`, `setValue`, `resetSubtree`, `defaultValue`, `isDivergent`, `inactiveValues`, `validate`입니다. defaultValue는 constituent별 스냅숏 튜플(비활성 칸 포함), isDivergent는 constituent 저장 출력과 로드 기준의 차이 중 하나라도 있으면 true, inactiveValues는 constituent 범위의 보유 값 목록입니다. outputValue는 항상 undefined이며 실제 제출 값은 부모의 outputValue입니다.

#### 나머지 노드 표면과 오류

errors는 그룹에 직접 지정한 외부 오류와 해당 노드에 배정된 판정만 읽습니다. 실제 constituent 오류를 그룹이나 다른 활성 칸으로 옮기지 않습니다. setExternalErrors·clearExternalErrors는 그룹 자체의 명령형 오류를 교체·삭제하고 globalErrors에 반영하며 constituent에 복제하지 않습니다. validate는 fields 저장 주소 범위의 판정을 갱신합니다. 비활성·부재 constituent issue도 globalErrors에 남아 유효성에 참여하지만 그룹·활성 형제 errors에 배정하지 않습니다.

setState·state는 그룹 자신의 상호작용을, setSubtreeState·clearSubtreeState는 그룹과 현재 활성 constituent 하위 트리를 바꿉니다. 비활성 원본은 건드리지 않습니다. globalState·globalErrors는 폼 전체 목록이며 subscribe·revision·request는 그 노드의 배달·명령 의미를 유지합니다. 배열 동사는 가상 그룹에 사용할 수 없어 종류 오류를 내며 실제 배열 constituent를 찾아 호출합니다. detached defaultValue·inactiveValues는 이탈 직전 투영을 보존하고 isDivergent는 일반 detached 계약처럼 false입니다. 쓰기·reset·상태·오류 명령은 기존 detached 계약을 따릅니다.

#### 선언·반응형 규칙과 토폴로지

virtual entry의 controls.active·visible·readOnly·disabled 및 일반 제어 선언은 일반 gate·상태 규칙을 따릅니다. controls.default·derived·inject가 가상 그룹에 쓰면 튜플을 setValue의 칸 분류와 같이 constituent 주소로 분배하고 그룹 주소에는 source·slot을 만들지 않습니다. 분류는 그 쓰기 시점의 constituent 상태를 따릅니다. 활성 칸은 교체합니다. 호출자가 `undefined`를 쓰면 활성 칸을 비우고, `inject`가 반환한 튜플의 `undefined`는 해당 칸에 쓰지 않습니다. 비활성·부재 칸은 정의된 값을 보유하고 `undefined`는 무시합니다. 그룹 자체가 비활성이어도 그룹 노드 없이 같은 constituent 주소로 분배합니다. 그러므로 정의된 칸의 결과는 같은 값을 constituent 주소에 직접 쓴 결과와 같습니다. 다른 필드의 식·watch·inject가 가상 경로를 읽으면 출력 트리에 그 키가 없어 undefined입니다. 반응형 규칙이 그룹 밖을 명시적으로 바꾸는 경우는 저장 격리의 예외입니다.

constituent를 좁히는 조건(조각의 controls.active, if/then)은 그룹이 없을 때와 같이 적용되고, 그룹 자신의 gate가 바뀌어도 constituent의 유효 스키마는 그대로입니다.

fields는 직계 실제 프로퍼티 이름만 허용합니다. 중복은 VIRTUAL_FIELDS_NOT_VALID, 다른 가상 그룹을 이름으로 참조하는 중첩 그룹은 VIRTUAL_FIELDS_NOT_IN_PROPERTIES로 생성 단계에 거부합니다. 빈 fields는 빈 튜플·빈 자식·빈 저장 범위로 허용합니다. 두 그룹이 constituent를 공유하면 마지막 실제 주소 쓰기가 이기며 reset도 겹친 실제 주소에만 적용하고 배달 순서는 일반 문서 순서입니다. 배열 item 안의 그룹은 item 신원·이동 주소·로드 원본 대응을 따르며 remove·clear 뒤 옛 그룹 쓰기는 무동작입니다. 부모 JSON 입력에 가상 이름을 넣으면 선언된 가상 키이므로 extras나 constituent 쓰기로 해석하지 않고 무시합니다.

#### 사건 뒤의 불변식

모든 사건 뒤 tuple 길이·이름 대응·활성 children 투영을 확인합니다. 그룹 밖 필드의 `__value__`·보유 원본·노드 신원·상호작용·오류는 해당 constituent와 교차하는 선언된 반응형 규칙의 의존 폐쇄 밖에서 보존됩니다. 같은 유효 튜플 쓰기는 배치 안팎에서 전체 모형 상태를 보존합니다. 객체 구성원을 `undefined`로 비운 뒤 그 안의 꺼진 필드가 값을 보관한 경우도 같습니다. 배치는 호출마다 정착하므로 같은 호출을 차례로 부른 결과와 같은 값과 원본을 남깁니다([EVENT-013](processes/dispatch/DETAIL.md#event-013--배치는-각-호출의-결과를-순서대로-읽습니다)). 그룹 reset 후 각 constituent를 활성화한 결과는 같은 constituents에 대한 부모 reset 후 활성화 결과 및 각 constituent 자체 reset 후 활성화 결과와 같습니다. 그룹에 대한 선언적 쓰기는 그룹의 활성 여부와 무관하게 같은 칸 분류의 setValue 분배와 같습니다. 순환 입력의 구조 동등성은 VALUE-021의 기존 비보장 범위이며 이 계약이 추가 보장하지 않습니다.

정착 사슬과 검증 snapshot의 얕은 입력 판정은 객체 참조와 원시 SameValueZero를 사용합니다. NaN의 자기 불일치를 새 입력으로 오인하면 무변경 쓰기가 콜백·검증을 되먹이므로 깊은 값 비교와 구별한 공유 판정을 사용합니다.

### SETTLE-043 — 값 변경의 공통 의미

VALUE-021. 원시는 SameValueZero로 비교하여 NaN끼리, -0과 0을 같은 값으로 봅니다. 배열은 길이·원소 순서, 평범한 객체는 own 키와 그 값을 비교하고 다른 객체·함수는 참조로 봅니다. 키의 순서는 값의 일부가 아니므로, 순서만 바꾸는 쓰기는 아무것도 바꾸지 않고 불러온 내용이 다른 순서로 돌아온 필드의 `isDivergent`는 false입니다(`sameModelValue`). 출력의 키 순서는 출력을 안정하게 하려고 지킵니다. 그래서 게시한 출력 객체를 다시 쓸 수 있는지만 순서까지 보며(`isSameOutput`, `sameValue`), 그 답으로 값의 변경을 알리지 않습니다. 다른 값이 함께 바뀌면 새 객체를 받은 순서대로 둡니다. 그 객체를 `watch`하는 필드는 `Object.is`로 견주므로 새 객체를 받습니다. 일반 객체는 태그가 `[object Object]`이고 프로토타입이 null이거나 그 프로토타입이 null인 객체입니다. 다른 realm에서 생성한 일반 객체의 자식 키도 읽고, 태그를 바꾼 객체는 불투명 값 하나로 보관합니다. 같은 참조에는 내려가지 않습니다. 배달·감시·파생에서 서로 다른 같음 판정을 쓰면 같은 값을 새 변경으로 알리거나 에지를 반복 소비합니다. 호출자가 같은 객체를 제자리 변경한 사실과 순환 객체의 구조 동등성을 보장하지 않습니다.

깊은 비교의 지름길은 불변 입력의 공유를 전제로 합니다. 통째 교체한 컨테이너의 원소를 훑는 비용과 바뀌지 않은 원소 내부까지 내려가는 비용을 구별합니다. 참조 복원 시점·배달 후보는 [calculate](processes/calculate/DETAIL.md), 반응의 실행 조건은 [Lean 모델](../../../models/README.md)이 정합니다. 값 의미를 포기해 성능 선을 맞추지 않습니다(TEST-071).

### value-acceptance — 원본의 수용과 변환

원본은 받은 그대로 보관하고, 선택된 종류로 읽을 때만 변환합니다. 종류가 다시 바뀌면 같은 원본을 새 종류로 읽을 수 있어야 하므로 변환 결과를 원본에 쓰지 않습니다.

선택된 종류에 속하는 값은 그대로 읽습니다. `number`와 `integer`에는 소수를 포함한 유한한 수가, `object`에는 배열이 아닌 객체가 속합니다. 속하지 않는 값은 다음 표에 있을 때만 변환해 읽고, 그 밖에는 읽을 수 있는 값이 없습니다. 선택된 종류의 나열 순서는 결과를 바꾸지 않습니다. 문자열을 수로 읽는 규칙은 `parseNumber` 한 곳에 있고, 계산(`readAs`)과 입력하는 글자의 해석(`readAcceptedValue`)이 함께 씁니다. 막는 실패: 같은 글자를 입력하는 동안에는 1로, 계산에서는 값 없음으로 읽는 것. 안전한 정수보다 큰 정수는 끝자리가 바뀐 수로 읽히지만 원본은 그대로입니다.

| 선택된 종류 | 변환해 읽는 원본 |
| --- | --- |
| `string` | 유한한 수와 불리언을 `String(raw)`로 읽습니다. 여러 종류가 선택됐으면 이 변환을 먼저 적용합니다. |
| `number`, `integer` | `Number(raw)`가 유한한 수인 문자열을 그 수로 읽습니다. 빈 문자열과 공백만 있는 문자열에는 값이 없습니다. 불리언은 1과 0으로 읽습니다. |
| `boolean` | 문자열 `'true'`, `'false'`와 수 1, 0을 읽습니다. |

객체, 배열과 `null`은 문자열로 바꾸지 않고, 문자열을 JSON으로 해석해 객체나 배열을 만들지도 않습니다. 숫자의 일부만 읽거나 빈 문자열을 0이나 `false`로 바꾸지도 않습니다. 이렇게 바꾸면 잘못된 입력이 검증을 통과하여 작성자가 고칠 기회를 잃습니다. 변환을 끄는 설정은 두지 않습니다. 같은 필드가 쓰는 경로에 따라 다른 값을 읽게 되기 때문입니다.

변환에 성공한 원본도 수용한 것으로 봅니다. 불일치 표시는 살아 있는 필드에 원본이 있는데 선택된 종류로 읽을 수 없을 때만 켜집니다. 배열 항목의 `null`은 항목이 `null`, 객체와 배열을 받지 않으면 빈 자리이며 불일치가 아닙니다. 이 자리의 값과 출력은 `undefined`이고 원본만 `null`로 남습니다. 객체나 배열 항목의 원본을 읽을 수 없으면 불일치이면서 자리도 비어 있습니다.

`node.source`는 선택된 종류와 무관하게 보유한 원본을 냅니다. 터미널이면 값 전체이고, 가지이면 자기 주소에 저장한 스칼라, 객체의 존재와 미선언 키, 또는 배열입니다.

### value-entry — 입력값의 복사와 거부

입력은 들어올 때 한 번 복사합니다. 배열과 [VALUE-021](#settle-043--값-변경의-공통-의미)의 일반 객체만 재귀로 복사하고, 그 밖의 객체는 참조 그대로 하나의 값으로 둡니다. 객체에서 값이 `undefined`인 키는 없는 키와 같습니다. 통째로 입력받는 객체도 같습니다.

자기 조상을 다시 담은 값은 입력 전체를 거부하고 `NON_JSON_WHOLE_VALUE`를 보고합니다. 거부한 쓰기는 직전 원본을 유지하고, 거부한 로드는 초기값을 주지 않으며, 거부한 기본값은 그 기회를 소비합니다. 같은 객체가 형제 자리에 되풀이되는 것은 거부하지 않습니다. 터미널 필드의 객체 원본이 이번 조작에서 바뀌었고 JSON이 아닌 값을 담으면 게시할 때 같은 코드를 보고합니다.

저장한 출력을 다시 불러오면 정보가 줄어듭니다. 꺼진 필드의 원본, 생략한 빈 값, 거부한 원본과 항목의 수명은 출력에 없습니다. 기본값이 있는 필드가 빈 문자열을 생략했다면 다시 불러올 때 기본값을 받습니다. 빈 문자열을 저장해야 하는 필드에는 `omitEmpty: false`를 선언합니다.

### recorded-reads — 기록한 읽기로 정하는 재사용

게시한 읽기에서 노드가 보일 것을 만드는 계산(오류, 원본과의 차이, `watch`의 값, 선언의 열쇠)의 규칙입니다. 정착하면서 계산식과 조건이 본 것을 견주는 일은 여기에 들지 않습니다. 모델이 본 인수를 값으로 견주므로 그쪽은 내용으로 비교하며, [정착의 문서](processes/calculate/processes/settle/DETAIL.md)가 정합니다. 보관한 결과를 그 계산이 읽은 것의 순서 있는 목록과 함께 두고, 지금 읽은 목록과 위치마다 같은 객체이거나 같은 원시값(`Object.is`)일 때만 다시 씁니다. 이 판정은 `foundations/utils/trace/verifyTrace` 하나가 하며, 기록한 읽기를 견주는 자리는 자체 반복이나 비교를 두지 않고 이 함수를 부릅니다. 자리마다 비교를 따로 쓰면 NaN·-0·길이·빈 목록을 다르게 보는 조건이 생겨 재사용이 보관 없이 계산한 결과와 갈라집니다. VALUE-021과 달리 -0과 0을 구별하고 내용이 같은 새 객체는 다시 계산합니다. 정체성만 보는 비교가 내용 비교보다 싸고, 다시 계산해도 값은 같기 때문입니다. 한 위치를 미리 바꿔 넣어야 하는 자리(호스트 수명을 슬롯에서 찾는 결정 증거)는 그 치환을 목록 준비에서 하고 판정은 같은 함수에 맡깁니다. 다시 계산한 결과가 보관한 결과와 같으면 보관한 객체를 돌려주는 차단은 `foundations/utils/trace/keepEqualResult`가 합니다. 소비자는 같은 값을 두 번 읽을 때 같은 참조를 받습니다.

### engine-derived-lifetimes — 파생 레코드와 생성 사실

호스트의 파생 슬롯은 각 소유자가 독립적으로 지연 준비합니다. 읽기만으로 모든 슬롯을 채우지 않고 미준비·null·false 결과를 구별하여 부적격 분석을 반복하지 않습니다. 청사진 노드를 키로 하는 슬롯은 같은 분석을 쓰는 트리들이 공유하므로 불변 분석만 담고 살아 있는 값·노드·판정을 담지 않습니다. 파생 저장소의 키는 청사진 노드와 트리 런타임이며, 필드 노드를 키로 하는 값은 [record](structures/record/DETAIL.md#surface-065--가변-메모를-키의-소유자에-둡니다)에 따라 그 노드의 칸에 둡니다. 생성 때 확정한 사실은 청사진에 두고 파생 저장소에 넣지 않습니다(SURFACE-065).

파생 저장소는 하나이고, 키 객체의 수명을 따르는 약한 맵이며, 교체하거나 비우는 통로가 없습니다. 통로를 두면 살아 있는 트리가 준비물을 잃고 같은 분석을 다시 판정합니다. 상수·단조 ID는 캐시 대상이 아닙니다. 노드·트리 메모의 보유·reset·폐기는 [record](structures/record/DETAIL.md), 소비자 요청 캐시는 [app/cache](../../app/cache/DETAIL.md)의 다른 수명입니다.

### fragment-owner-paths — 조각 소유권의 공통 언어

CONTROLS-077. 조각은 그 자리의 스키마를 구성하는 선언이므로 직접 쓴 제어는 조각을 담은 필드에 속합니다. `active`는 조각이 적용될지를 결정합니다. 자식의 선언 유무는 기본값·계산식과 표시·잠금의 대상을 바꾸지 않습니다. 부모의 상태가 자식에게 미치는 효과는 부모에 같은 제어를 직접 적었을 때와 같습니다. 자식마다 제어를 적용하려면 조각의 `properties`, `items` 또는 `prefixItems` 안에 적습니다. 이름으로 자식을 지정하는 선언은 `controls.fields`뿐입니다.

### schema-options — 열린 작성 옵션의 형

AuthoredSchema의 options는 알려진 옵션 형에 소비자 Options 제네릭과 열린 any 인덱스를 교차합니다. 알려진 키를 any로 넓히지 않아 자동완성과 오타 방어를 유지하며 controls의 닫힌 형은 바꾸지 않습니다. 런타임 수용·검사 정책은 [buildNodes](processes/compile/buildNodes/DETAIL.md)에 둡니다.

### validated-control-reads — 검증된 선언의 읽기

공유 제어 읽기는 collectDeclarations가 validateControlGroups를 마친 선언 및 그 선언에서 만든 유효 스키마만 받습니다. 얕은 형 보증과 예외는 [buildNodes의 읽기 계약](processes/compile/buildNodes/DETAIL.md#reserved-read-trust--로드-검증을-통과한-읽기)을 따릅니다. Read 헬퍼는 검증된 선언과 그 유효 투영을 신뢰하며, 이 보증을 검증 전 선언이나 임의의 외부 스키마로 넓히지 않습니다. 타입 뷰는 복사나 보유 상태를 추가하지 않습니다.

입력 형은 선택적인 검증된 controls 봉투를 가진 구조 또는 boolean 스키마로 제한합니다. 프로퍼티를 직접 읽어 반환 형의 보증이 Reflect.get의 any에 의존하지 않게 하며, 호출자가 형을 단언해 검증 경계를 우회하지 않습니다.

### engine-shared-storage — 공동 보조의 비용과 경계

경로 키 저장소는 native Map·Set 의미를 유지하며 항목 수 K와 깊이 D에 따른 O(KD) 접두 참조·색인 비용으로 국소 조회를 지원합니다. 인스턴스 adoption이나 메서드 패치를 하지 않습니다. 공유 동결 빈 배열은 identity sentinel을 제외하고 공용 EMPTY_ARRAY를 사용하여 변화 없는 읽기에 할당을 더하지 않습니다.

객체 합성과 extras 복사가 공유하는 안전한 키 쓰기는 이 경계에 두고 **proto**를 own property로 보존합니다. union fold를 포함하는 종류 정체성도 공통 보조로 계산하여 자식별 충돌 판정이 달라지지 않게 합니다. 별도 노드 고정 칸이나 영구 토큰 캐시를 더하지 않습니다.

### schema-keyword-positions — 스키마 위치의 단일 어휘

검증기 사본의 폼 그룹 제거와 terminal 하위 경고 조사는 같은 스키마 위치를 읽습니다. 그 위치는 `@winglet/json-schema/keyword`의 DEFAULT_KEYWORDS에서 종류별로 모듈 초기화 때 한 번 파생하며, 두 소비자가 목록을 따로 두지 않습니다. 따로 두면 한쪽 목록에서만 키워드가 빠져, 사본에서 지워지는 확장 키를 경고하지 않게 됩니다. 방언 표시는 쓰지 않고 모든 철자의 위치를 읽으며, 단일 위치의 배열은 튜플로 읽습니다. 이 표의 키워드가 바뀌면 이 패키지의 코드가 바뀌지 않아도 두 동작이 함께 바뀝니다.

리소스 색인과 검증 라우팅은 문서 루트의 방언으로 식별자 키를 한 번 정합니다. 루트가 draft-04이면 `id`를, 그 밖에는 `$id`를 문서 전체에서 읽습니다. 키가 다르면 라우팅이 색인이 등록하거나 놓친 식별자를 알아보지 못해 오류를 잘못 숨길 수 있습니다.

### 포인터 문법과 차등 프로브의 제한된 호출 계측

- 다음 두 시험은 `helpers/jsonPointer`의 내부 모듈 하나를 `vi.mock`으로 감싸 호출 수를 센다. 호출 수는 jsonPointer index로 나가지 않는 내부 함수의 일이고, 감싸기는 import 간선을 만들지 않으므로 파일마다 하나의 내부 모듈만 선언한다. 패턴이 아니라 파일 목록이며, 여기에 없는 시험은 같은 방식으로 내부를 감쌀 수 없다.
  - `foundations/utils/paths/__tests__/pointerSyntaxCache.test.ts`: 런타임 문법 캐시의 적중이 `utils/parsePointerSegments`를 다시 부르지 않음을 센다.
  - `processes/compile/__tests__/blueprint.owned-inline-path-work.test.ts`: 자식 생산자의 이름 이스케이프 횟수를 `utils/formatSegment` 감싸기로 센다.

- 차등 프로브는 함수 평가와 고정 경로 주입의 실제 호출을 감쌉니다. 계측은 관측에 필요한 작성 좌표만 읽으며 원래 연산의 결과를 돌려줍니다.

## Acceptance Criteria

### deferred-load-validation — 구조 선택과 검증 시점을 구별합니다

구조를 고르는 guard는 필요한 자리에서 동기로 실행하고 전체 검증 컴파일은 요청 경계를 따릅니다. 최초 검증이 원래 작성 루트를 사용하며 오류·검증 파동은 일반 마운트와 같습니다. 실행·예약 상세는 [validate](processes/validate/DETAIL.md)과 [validationScheduling](processes/validate/utils/validationScheduling/DETAIL.md)이 소유합니다.

### literal-star-controls — 예약 이름의 정확한 대상

별표 이름과 wildcard를 혼동하지 않고 fields·주입·watch가 같은 이름을 같은 속성으로 해석합니다. 문법 판정의 정본을 실행 계층별로 복제하지 않습니다.

### branchless-observables — 최적화의 관측 동등성

같은 스키마의 일반 분석과 빠른 분석은 최초와 후속 쓰기의 트리·값·오류·경고·진단·리비전·배달이 같습니다. 기능 부재를 증명하지 못한 입력은 일반 경로를 사용합니다.
작성된 스키마 객체의 접근자 속성을 읽는 횟수와 순서는 관측 계약에서 제외하며, 작성된 함수와 표현식의 평가는 관측 계약에 포함합니다. 작성된 스키마는 일반 데이터로 다루며 접근자를 위한 장치를 두지 않기 때문입니다.

### engine-entry — 조합 경계는 구현을 복제하지 않습니다

필요한 이름만 명명 재수출하며 내부 helpers가 패키지 표면으로 새지 않습니다.

### model-reference — 계산 결과의 기준

계산 결과의 기준은 [Lean 모델](../../../models/README.md)입니다. `__tests__/modelScenes.test.ts`는 모델이 출력한 장면을 엔진의 공개 노드로 실행하여 자기 값, 공개값, 주입 요청의 순서와 실패를 비교합니다. `__tests__/wave-reference/`는 모델 정의를 옮긴 참조이며, 장면이 다루지 않는 폼과 입력에서 엔진을 판정합니다.

참조는 모델 정의만 보고 고치며 엔진 코드를 가져오지 않습니다. 엔진의 결과에 맞춰 고치거나 계산을 재사용하면 양쪽에 있는 같은 결함을 비교로 찾을 수 없습니다. 참조의 파일은 모델의 디렉터리 단위로 나누어 정의와 나란히 읽을 수 있게 합니다.

값의 변환 규칙과 파동 한도는 모델의 매개변수입니다. 장면을 실행할 때는 모델의 장면용 변환을, 엔진과 비교할 때는 제품의 변환을 참조에 넘깁니다.

### strategy-observation — 전략 선택의 차등 관측

상호작용 초기화는 해당 경계에서 `resetInteraction` 술어가 플래그를 지운 인스턴스만 기록합니다. 배치의 구성원을 포함해 경계 끝까지 살아 있는 인스턴스를 현재 데이터 경로로 옮겨 정렬합니다. 표시 epoch의 단조성은 별도로 확인합니다.

실패 진단은 공개 오류 코드와 영향받은 주소를 비교합니다.

같은 선언과 입력을 엔진과 참조 인터프리터(`__tests__/step-reference/`)에 주고, 최초 로드와 각 조작, 배치의 각 구성원 직후 및 바깥 배달을 비교합니다. 각 읽기 경계에서 활성 트리와 자식의 유무, 노드 종류와 수용 타입, 전략, 저장 원본과 비활성 보유 원본, 로컬 값과 게시 출력, 불일치 표시, 연결된 반응과 호출, 기본값 및 상호작용 표식, 예산 진단을 관측합니다. 바깥 배달에서는 참조 인터프리터가 내는 경고와 변경 통지의 주소·순서·횟수 및 콜백에 전달된 값을 확인합니다. 기준 해석기는 순환 입력의 거절과 잎의 읽기를 비교합니다. `NON_JSON_WHOLE_VALUE`의 전송과 경고 수명은 `settle.reporter-boundary.test.ts`의 게시 경계에서 확인합니다. 배치 내부에는 바깥 배달이 없어야 합니다.

불일치 표시는 각 구성원 직후 모든 활성 주소에서 원본의 일치 여부와 독립적으로 비교하며, 읽을 수 없는 잎 배열 자리의 null은 빈 자리로 해석합니다.

경고는 구성원마다 발생 순서와 횟수를 읽고 바깥 배달의 순서도 확인합니다. 알려지지 않은 경고 종류는 비교를 실패시킵니다. 참조는 은퇴한 노드의 마지막 주소를 경고에 싣지 않으므로 이 경고는 코드로 비교하고, 주소는 `observedWarnings.test.ts`에서 별도로 확인합니다.

차등 프로브의 구성원별 보고 순서 비교에서 `WRITE_IN_OBSERVER`와 `NON_JSON_WHOLE_VALUE`는 계산 모델 밖의 공개 쓰기와 입력 경계 진단이므로 제외합니다.

수용 타입은 최초 로드와 각 구성원 뒤 양쪽 해의 순서 있는 `types`를 읽으며, 첫 Solve 실패의 진단 읽기도 포함합니다. [BLUEPRINT-040](processes/compile/effectiveSchema/DETAIL.md)의 추론·선언 교차·충돌 시 첫 종류 기여의 수용 타입 유지 순서를 콜백 스키마 직렬화에서 다시 만들지 않습니다. 가상 그룹은 호스트 구성원의 튜플을 투영하므로 JSON 수용 타입이 적용되지 않으며, `strategySelection.operations.test.ts`의 가상 튜플 기록에서 그 값을 확인합니다.

최초 로드와 각 구성원 뒤 값 구조의 own key와 배열 길이·인덱스 존재를 비교합니다. `undefined` 키와 배열 구멍은 각각 생략된 키와 명시적인 배열 원소와 구별합니다.

정착 비교의 live-source 채널은 구성원 직후 [보유 원본](#value-acceptance--원본의-수용과-변환)을 게시된 `node.source` 그대로 관측합니다. 투영 선택이 없을 때 `omitEmpty`는 배열의 직계 항목이면 false, 그 밖의 필드이면 true로 읽고 `omitTrailingEmpty`는 false로 읽습니다. 첫 Solve 실패 뒤에도 파생 설정과 콜백 스키마의 facet은 각자의 마지막 성공 기준에서 읽습니다. 프로브는 모든 기록에서 보유 원본을 비교하고, 양쪽에서 살아 있는 모든 주소의 원본을 비교합니다.

콜백 스키마의 facet 비교는 `enum`·`required`·`allOf`의 키 존재와 순서를 비교합니다. `$ref`·`$defs`·`definitions`는 각 해석기의 리소스 해석 방식에 속하므로 `operationRecursiveReentry.test.ts`의 선택된 재귀 자손을 확인하고, `properties`·`items`·`prefixItems`·`additionalItems`는 `operationWholeArrayWrites.test.ts`의 활성 구조와 투영으로 관측합니다. `oneOf`·`anyOf`·`if`·`then`·`else`는 선택에 사용하는 선언이므로 `settle.mount-conditional-branches.test.ts`의 선택 결과를 비교합니다. `type`·`nullable`은 양쪽 해의 수용 타입을 직접 대조합니다. 엔진은 콜백 인코딩을 자기 해와 대조하며, 참조의 작성 힌트는 `operationMergedNullableTypes.test.ts`처럼 선언에 독립 `type`이 없을 때 남을 수 있어 facet 비교에서 제외합니다. `controls`·`options`·`default`는 콜백 스키마에 표현하는 방식이 달라 `operationMergedFieldSettings.test.ts`의 선택 설정과 기본값 표식으로 확인합니다. `settle.observed-settings.test.ts`는 투영과 스키마의 메타데이터를 각각 확인합니다.

비활성 보유 원본은 각 구성원 직후 각자의 생존 소유자가 게시한 주소 전체를 비교합니다. 거부된 통째 값을 보유한 잎을 포함해 터미널 페이로드와 패킹된 배열은 주소 하나에서 읽고 그 자손은 중복에서 제외하며, 분기 객체는 보유하는 하위 주소에서 읽습니다. 활성 주소가 같은 자리를 차지하거나 가상 그룹·원본이 없는 extent 껍데기·undefined 원본인 경우는 목록에 독립 원본을 추가하지 않습니다. `observedKeptSources.test.ts`의 닫기와 다시 열기는 통째 객체, 분기 객체, 배열과 생략된 주소를 함께 확인합니다.

전략 선택 비교에서 실제 값 콜백은 순서와 반복을 그대로 보존합니다. 직접 콜백 없이 추론한 값 변경은 이전 트리의 경로가 종료 시점에 사라졌거나 다른 노드가 그 경로를 차지할 때만 이전 위치에 넣습니다. 그 밖의 추론한 값 변경은 끝에 붙여 살아 있는 노드의 누락된 콜백이 순서 비교에서 드러나게 합니다.

프로브가 구성원의 주소에서 활성 필드를 찾지 못하면 쓰기·병합·배열 편집에서 해당 주소를 오류로 보고합니다. 부분 초기화만 해당 주소에서 아무 작업 없이 끝나며 `missingPathActions.test.ts`에서 확인합니다.

노드 수명과 값 참조는 각 구현에서 경계를 넘는 동일성 관계를 계산해 비교합니다. 주소가 이동해도 수명이 이어지는지 확인하고, 새 노드가 같은 주소를 차지하는 경우를 구별합니다. 실행할 수 없는 폼은 생성 오류의 코드와 위치를 비교합니다. 비교 횟수를 사례별로 고정하고, 승인된 차이는 폼·조작·경로·관측 항목·양쪽 읽기의 정확한 집합으로 검증합니다. 건수만 맞추면 사라진 차이를 새 회귀가 대신할 수 있습니다.

선언 실패는 발생한 구성원 순서대로 각 보고의 공개 코드와 주소를 비교합니다. `if` 가드 예외는 GuardFailed, 그 밖의 선언 예외는 ExpressionThrew이며, 거부한 주입은 원인과 발신 주소를 함께 비교합니다. 구성원 안에서는 생존 선언과 새 타입 충돌을 발생 순서대로 읽고 예산 기록을 뒤에 붙입니다.

동기 반환과 예외 전송은 정착 실패 보고와 별개입니다. 반환과 undefined 예외도 구별하며, 코드가 있는 예외 묶음은 구성 요소 순서대로, 코드가 없는 예외는 이름과 메시지 또는 값으로 기록합니다. 비교는 같은 경계에 오류 진단이 없거나 던져진 예외 또는 그 재귀적 구성 요소에 코드가 없는 경우 전체 예외를 전송 차이로 기록합니다. 보고된 코드 예외의 전송 형태는 엔진 경계에서 직접 검증합니다.

전략 경계는 실제 스키마와 자식 통지를 배달 순서와 횟수대로 관측합니다. 수용 타입 변경은 별도 채널입니다. 참조의 스키마 통지는 같은 수명의 콜백 스키마 변경에서, 자식 통지는 구독한 부모의 순서 있는 자식 수명 또는 자식 목록 형태 변경에서 결정합니다. 터미널의 null과 빈 분기 목록은 구별하고, 자식의 수명과 순서가 그대로인 조상 이동은 주소 채널에서 관측합니다. 전체 로드는 같은 주소와 노드 종류로 연속해 살아 있는 수명만 이어 줍니다. 최초 로드에서는 루트만 구독하며 초기화 전 노드가 자식 변경 통지를 보내지 않는지 확인합니다. 최초의 자식 목록은 그 경계의 트리에서 별도로 대조합니다. 실패한 첫 Solve의 진단 스키마는 커밋 콜백과 별도로 읽습니다.

전략 배치의 바깥 경계에서는 각 구성원의 실제 핸들러 인수와 호출수를 배달 뒤 추가 호출까지 합쳐 참조의 독립 배치 재생과 대조합니다. 인수는 호출 순서대로 읽고 호출수는 호출 시점의 주소로 따로 합계합니다.

전략 비교의 콜백 스키마와 own terminal 옵션은 각자의 성공 커밋에서 읽습니다. 성공 시 공개 스키마도 해당 해와 확인합니다. 첫 Solve 실패의 공개 스키마는 엔진 진단 해로 독립 확인하며 참조에는 대응 공개 스키마가 없습니다. 진단에서만 등장한 수명에는 이전 커밋의 콜백 스키마를 부여하지 않습니다.

전략 구성원은 공개된 직접 자식의 활성 여부와 중복 없는 주소 목록, 연결된 핸들러의 작성 주소와 순서, 각 확정 수명의 기본값 표식을 확인합니다. 참조의 기본값 표식은 성공 시 확정 슬롯에서 읽고 첫 Solve 실패 시 성공 경계의 대응표를 유지합니다. 진단에서 처음 보이는 수명과 저장 메모리가 없는 가상 그룹의 표식은 false입니다. 가상 그룹의 구성원은 실재 부모도 공유하므로 독립 자식 목록을 대조하지 않고 실제 부모의 자식 목록과 가상 튜플 값에서 관측합니다. `strategySelection.operations.test.ts`는 통째 값으로 닫았다가 다시 열었을 때의 그룹을 확인합니다.

전략 비교와 차등 프로브는 구성원마다 실제 핸들러 진입을 호출 당시 주소로 셉니다. 게시 전에 버린 작업도 세며, 예산이 거부한 호출은 세지 않습니다.

전략 배달은 값 통지의 순서와 반복, 루트 변경 콜백의 전체 인수열, 구성원 순서에 따른 모든 예산 단계·선언 주소·참가자·기원을 대조합니다. 프로브는 양쪽의 값·타입·활성 통지와 같은 주소에서 일어난 수명 종료 및 진입을 대조하고, 루트 변경 콜백의 인수열을 호출 수와 독립적으로 대조합니다. 출력 객체 키의 열거 순서는 제외하며 값은 own key를 보존하는 구조로 대조합니다.

프로브와 전략 비교는 각자의 시작 트리로 값과 타입을 구독할 주소를 계산합니다. 첫 로드에는 양쪽 모두 루트 구독만 있으며 루트의 소속 변화는 부모 통지에 해당하지 않습니다. 저장 출력의 재로드는 각 구현이 자기 직전의 게시 출력을 입력으로 쓰며, 엔진의 저장 출력 고정점도 따로 확인합니다.

전체 폼 리셋의 이전 경로는 리셋 전후 같은 주소에서 같은 노드 종류로 살아 있는 수명에만 이어집니다. 리셋 때 사라졌거나 이미 비활성인 주소의 기록은 참조의 재할당 번호와 대응하지 않도록 폐기합니다.

정착 비교는 비활성 설치 슬롯의 원본을 양쪽 저장소에서 독립적으로 열거해 타입이 있는 경로로 대조합니다. 이름과 배열 위치는 별도 주소이며 한 주소의 여러 소유자는 작성된 경로로 구별합니다. 통째 값, 분기 객체의 자체 원본, 배열 extent와 자체 extra를 포함합니다. 설치된 원본이 없는 시험 슬롯은 목록에 넣지 않습니다. 진단 뷰가 임시 수명 번호를 게시해도 같은 설치 슬롯을 읽는 필드의 원본은 활성 소유로 유지합니다.

정착 예산은 구성원별 모든 예산 기록의 단계와 순서 있는 위치·작성 선언·인과 기원을 대조합니다. 참조가 선언 주소 대신 순번을 제공하면 그 구성원의 독립 템플릿에서 해석합니다. 해석할 수 없는 순번은 비교를 실패시킵니다.

정착 메모리는 성공 기준의 저장 수명마다 정확히 하나의 자체 슬롯 대응을 요구합니다. 기본값 표식은 전략 비교와 같은 참조 슬롯 읽기를 사용하며, 정착 비교는 순서 있는 파생 입력 키도 대조합니다. 첫 Solve 실패 때는 마지막 성공 시점에 기록한 대응을 사용합니다. 가상 그룹은 원본 슬롯과 파생 메모리를 소유하지 않습니다.

예산 기록의 실패 진단 이름은 공개 BudgetExceeded의 참조 표기인 budget으로 정규화합니다. 전략 비교와 차등 프로브는 같은 예산 읽기로 구성원 순서에 따른 단계와 참가자의 상세 좌표를 별도 채널에서 대조합니다.

## Boundary Exemptions

### `processes/compile/buildNodes/utils/declarations/collectSchemaCapabilities.ts` — 같은 입력의 일반 분석 대조

- **Consumers**: `__tests__/blueprint.branchless-differential.test.ts`
- **Direct import**: `allowed`
- **Reason**: 같은 스키마의 일반 분석을 강제하는 capability 감싸기는 공개 입력으로 표현할 수 없으므로 이 통합 시험만 vi.mock으로 자식 내부를 감쌉니다. 공개 수출을 넓히거나 다른 시험으로 예외를 확대하지 않습니다.

### `processes/calculate/processes/reflect/index.ts` — 초기화 수명의 게시 경계 관측

- **Consumers**: `__tests__/step-reference/engine-readings/fixtures/strategy/compareStrategyHistory.ts`
- **Direct import**: `allowed`
- **Reason**: 배치 구성원의 술어 초기화 수명은 공개 사건에 담기지 않습니다. 비교 어댑터의 Vitest 모의 모듈은 실제 게시에 인수를 전달하면서 확정 결과를 기록합니다.

### `processes/calculate/processes/settle/` — 정착 연산과 발생 수 계측

- **Consumers**: `processes/calculate/__tests__/fixtures/engineObservers.ts`, `__tests__/field-count/installFieldCount.ts`
- **Direct import**: `allowed`
- **Reason**: 독립 비교는 연산 전후의 결과를 보고, 발생 수 기록은 Solve 경계를 방문합니다. 두 관측을 공개 노드 사건에서 복원하면 거부와 중간 형상이 사라집니다.

### `processes/calculate/processes/prepare/` — 계산기 입력을 만드는 함수와 속성 선택 규칙

- **Consumers**: `processes/calculate/__tests__/engineContract.frame.test.ts`, `processes/calculate/__tests__/engineContract.frame-arrays.test.ts`, `processes/calculate/__tests__/facetSelection.test.ts`, `processes/calculate/processes/reflect/__tests__/positionSites.test.ts`, `processes/calculate/processes/reflect/__tests__/readEntry.test.ts`, `processes/calculate/processes/settle/operate/utils/__tests__/occurrenceTable.test.ts`, `processes/calculate/processes/settle/operate/utils/__tests__/outputTwins.test.ts`
- **Direct import**: `allowed`
- **Reason**: 이 시험들은 청사진에서 만든 계산기 입력이 있어야 자기 모듈을 검증할 수 있고, `facetSelection`은 계산기의 선택 규칙을 청사진의 규칙과 비교합니다. `buildGraphInput`과 `selectFacets`는 `prepare` 밖에 제품 사용자가 없으므로 시험을 위해 진입점을 넓히지 않습니다.

## Last Updated

공통 값 동등성·파생 수명·의존 경계·공유 보조의 비용이나 통합 검증 경계가 바뀔 때 갱신합니다.
