# 미룬 결함

[평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)에 따라 다음 단계를 막지 않고 미룬 결함의 목록입니다. 여기에 적은 결함은 모두 고쳐야 합니다. 고치는 단계가 02인 것은 [02의 목록](../02-gates-with-injection-and-recursion/KNOWN-DEFECTS.md)에 있습니다. 이 단계에서 참조 구현을 지우기 전에 목록이 비어 있어야 합니다. 비교에 쓰는 참조 구현을 지우면 원인을 찾기 어려워지기 때문입니다.

- 결함마다 재현하는 가장 작은 폼을 [이름 있는 폼](../../../tools/model-scenes/named-forms.mjs)으로 더하고, 그 이름을 적습니다. 정답표의 시험에는 다르게 나오는 폼으로 고정하며, 무작위 폼 가운데 같은 원인으로 다른 것도 함께 적습니다. 그러면 고쳤을 때 시험이 알려 주고, 잊은 결함이 남지 않습니다.
- 모델에 없는 동작(부분 리셋, 구독과 화면)은 재현하는 시험의 경로를 적습니다.
- 고친 결함은 행을 지웁니다.
- 모델이 맞는지 묻고 있는 차이는 여기에 적지 않고 [열린 질문](../../behavior/OPEN-QUESTIONS.md)에 둡니다.

`untyped-null/`로 시작하는 아래의 이름은 정답표에 없습니다. 표에는 맞는 폼만 있으므로, 행에 적은 폼을 만들어 모델의 답과 함께 더합니다.

| 이름 | 입력과 모델의 결과 | 엔진의 결과 | 나온 비율 |
| --- | --- | --- | --- |
| `untyped-null/object-list/missing` | `f: {properties: {x: {type:'number'}}, items: {type:'number'}}`를 `{}`로 열면 `/f/x`는 값 없는 필드이고, `{f: {x: 1}}`로 열면 1입니다. | 배열을 택해 두 폼 모두 `/f/x`가 없습니다. 구조가 둘인 자리의 종류를 정할 때 고칩니다. | 해당 모양 1건 |
| `two-containers`([폼과 모델의 답](records/inputs/two-containers/two-containers.answers.jsonl)) | 두 구조를 선언 둘이 나누어 적습니다. `k: {allOf: [{items: {type:'number'}}, {properties: {e: {type:'number'}}}]}`를 `{k: {e: 1}}`로 열면 `/k/e`는 1인 필드입니다. | `/k/e`가 없습니다. 값은 `k`에 통째로 남지만 입력기가 없고, `/k/e`에 쓴 값은 알림 없이 버려집니다. 조건이 이름을 가져가도 그 값이 남습니다. 먼저 적은 컨테이너만 노드로 삼기 때문입니다([기록](records/inputs/two-containers/report.md)). | 무작위 재귀 폼에서 모델과 다른 59개 중 38개 |
| `stated-beside-implied`([폼과 모델의 답](records/inputs/two-containers/two-containers.answers.jsonl)의 `a stated type beside`) | 조건 하나가 켜는 객체 `p` 안에서 한 조각은 `k: {items: {type:'number'}}`를, 다른 조각은 `k: {type:'object', properties: {e: {type:'number'}}}`를 적습니다. `{u: 1, p: {k: {e: 1}}}`로 열면 `/p/k/e`는 1인 필드입니다. | `/p/k`가 배열 노드이고 `/p/k/e`가 없습니다. 조건 아래에서는 적은 타입보다 먼저 온 구조가 노드를 정하기 때문입니다. 타입이 배열이고 이름을 적은 조각이 먼저 와도 같습니다. | 같은 59개 중 21개 |
| `terminals 53` (정답표의 무작위 폼) | 폼이 열립니다. | `union`으로 거부해야 할 폼에 타입을 적으라는 오류를 냅니다. 객체와 숫자를 함께 받는 `p` 아래에서 조각이 `s`에 `options.terminal`만 적은 모양입니다. | terminals 5,613개 중 21개 |
| 가상 그룹의 `resetSubtree` (모델에 없습니다. 그룹을 여는 단계에서 시험을 더합니다) | 그룹의 구성원이 불러온 값으로 돌아갑니다. `{a:'x',k:2,z:1}`로 열고 그룹에 `['q',3]`을 쓴 뒤 되돌리면 `['x',2]`입니다. | `['q',3]`이 남고, 되돌렸다는 알림만 갑니다. 그룹의 `children`도 비어 있습니다. | 그룹은 조건이 없고 `inject`나 `$ref`가 있는 폼에서만 열립니다 |
| `mixed-position-formula`([폼과 모델의 답](records/inputs/kinds-with-injection/kinds.answers.jsonl)) | 객체와 배열을 함께 받는 필드를 식이 읽습니다. 배열이 객체로 바뀌면 `/box/0`을 읽는 계산식은 앞의 값을 지킵니다. | 식은 값을 잃습니다. 이런 필드는 조건이 없고 주입이나 `$ref`가 있는 폼에서만 열리므로, 이 단계가 여러 타입을 여는 일과 함께 고칩니다. | 묶음에 없는 모양입니다 |
| `reference-settings/kinds 1117` | 객체와 배열을 받는 `f`가 `{x:4}`에서 `[5]`로 바뀐 뒤 `{f:{x:4},m:1}`을 병합하고 `k=0`을 두 번, `m=3`을 한 번 쓰면 `/f/x`가 4입니다. | 다섯째 입력에서 `/f/x`의 값이 없습니다. | 참조 설정 검토에서 추린 128개 중 1개 |

## 공유 참조와 함께 이미 열리는 폼

다음 가상 그룹은 공유 참조에 조건을 붙이기 전에도 같은 차이를 보입니다. [경계표 시험](../../../src/core/engine/__tests__/boundaryAnswers.workload.test.ts)은 각 폼의 전체 이름과 처음 다른 입력을 원인별로 고정합니다.

- `shared-virtual-group` 58개에서 모델 도구의 개별 값 목록에는 가상 그룹 자체가 없습니다. 엔진은 그룹의 구성원을 모아 `/g` 또는 `/a/g`에 배열로 보여 줍니다. 답안표에서 `[2]`는 길이 2를 뜻하므로, 같은 시험이 그룹의 실제 배열을 선언된 구성원의 값과 따로 비교합니다.
- `two-ways`는 한 정의를 여러 길로 데려오는 폼 6,458개이고, 그중 382개가 모델과 다릅니다. 이 382개는 길마다 정의를 따로 두고 풀어 적은 폼도 똑같이 다르므로 길의 문제가 아닙니다. 원인마다 이름을 붙여 [고정했습니다](../../../src/core/engine/__tests__/fixtures/twoWaysDifferences.ts).
  - `number-piece-output` 260개: 숫자를 받는 조각이 `properties`를 함께 적으면, 모델은 그 이름의 값을 조각과 함께 보내고 엔진은 필드의 출력에 남깁니다. [숫자, 글자나 배열을 받는 조각의 이름](CARRIED-OVER.md)과 같은 원인입니다.
  - `empty-row-output` 32개: `null`을 받는 조각이 떠난 뒤 목록의 행이 모델에서는 빈 자리이고, 엔진에서는 앞의 값입니다.
  - `unconstrained-branch` 90개: 결함이 아닙니다. `enum`의 값이 여러 종류인 갈래에 엔진은 `type`을 적으라고 요구하고, 모델은 이 규칙을 검사하지 않습니다.
- 배열을 객체로 바꿀 때 확인할 15개는 [폼과 모델의 답](records/inputs/kinds-with-injection/list-to-object.answers.jsonl)에 있습니다. 함께 받는 종류만 보고 이 폼을 닫으면 이미 일치하는 8개도 닫힙니다.
