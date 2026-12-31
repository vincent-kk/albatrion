# 미룬 결함

[평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)에 따라 다음 단계를 막지 않고 미룬 결함의 목록입니다. 여기에 적은 결함은 모두 고쳐야 합니다. 고치는 단계가 02인 것은 [02의 목록](../02-gates-with-injection-and-recursion/KNOWN-DEFECTS.md)에 있습니다. 이 단계에서 참조 구현을 지우기 전에 목록이 비어 있어야 합니다. 비교에 쓰는 참조 구현을 지우면 원인을 찾기 어려워지기 때문입니다.

- 결함마다 재현하는 가장 작은 폼을 [이름 있는 폼](../../../tools/model-scenes/named-forms.mjs)으로 더하고, 그 이름을 적습니다. 정답표의 시험에는 다르게 나오는 폼으로 고정하며, 무작위 폼 가운데 같은 원인으로 다른 것도 함께 적습니다. 그러면 고쳤을 때 시험이 알려 주고, 잊은 결함이 남지 않습니다.
- 모델에 없는 동작(부분 리셋, 구독과 화면)은 재현하는 시험의 경로를 적습니다.
- 고친 결함은 행을 지웁니다.
- 모델이 맞는지 묻고 있는 차이는 여기에 적지 않고 [열린 질문](../../behavior/OPEN-QUESTIONS.md)에 둡니다.

| 이름 | 입력과 모델의 결과 | 엔진의 결과 | 나온 비율 |
| --- | --- | --- | --- |
| `terminals 53` (정답표의 무작위 폼) | 폼이 열립니다. | `union`으로 거부해야 할 폼에 타입을 적으라는 오류를 냅니다. 객체와 숫자를 함께 받는 `p` 아래에서 조각이 `s`에 `options.terminal`만 적은 모양입니다. | terminals 5,613개 중 21개 |
| 가상 그룹의 `resetSubtree` (모델에 없습니다. 그룹을 여는 단계에서 시험을 더합니다) | 그룹의 구성원이 불러온 값으로 돌아갑니다. `{a:'x',k:2,z:1}`로 열고 그룹에 `['q',3]`을 쓴 뒤 되돌리면 `['x',2]`입니다. | `['q',3]`이 남고, 되돌렸다는 알림만 갑니다. 그룹의 `children`도 비어 있습니다. | 그룹은 조건이 없고 `inject`나 `$ref`가 있는 폼에서만 열립니다 |
| `mixed-branch-without-a-type`([폼과 모델의 답](../../../tools/model-scenes/boundary-answers/types-left-out.jsonl)의 `branches/*/number + object/*`처럼 객체나 배열과 다른 종류를 `type`으로 적은 갈래) | `p: {oneOf: [{type: 'number'}, {type: 'object', properties: {x: {type: 'number'}}}]}`에 숫자를 주면 숫자이고 객체를 주면 `x`가 필드입니다. | `UNKNOWN_JSON_SCHEMA`로 거부하며 `type`을 적으라고 합니다. 값이 틀리거나 사라지지는 않습니다. 스칼라와 컨테이너 사이를 값으로 고르는 일과 함께 엽니다. | 갈래의 짝 1,821개 중 42개 |
| `push-while-a-list-shows`([폼과 모델의 답](../../../tools/model-scenes/boundary-answers/turning-writes.jsonl)의 `method-*`) | `p`에 `/g === 1`의 조각이 `{items: {type: 'number'}}`를, `/g === 0`의 조각이 `{properties: {x: {type: 'number'}}}`를 줍니다. `{g: 1, p: [7, 8]}`로 열고 `g`를 0으로 바꾸면 이름을 주는 조각만 적용되고 `p`는 배열을 통째로 보입니다. 모델은 `insert(0, 21)`로 배열의 앞에 21을 넣습니다. | `insert`, `remove`, `clear`, `push`가 `ARRAY_METHOD_ON_NON_ARRAY`(`Cannot insert non-array node at /p`)로 거부되고 값은 그대로입니다. 적용된 선언에 행이 없어 노드가 객체이기 때문입니다. 행을 주는 선언도 함께 적용되면 됩니다. 행이 없는 필드가 배열 동작을 받을지는 [Vincent에게 물을 것](README.md#결정이-필요한-사항)과 함께 정합니다. | 해당 모양의 배열 동작 전부 |

## 공유 참조와 함께 이미 열리는 폼

다음 가상 그룹은 공유 참조에 조건을 붙이기 전에도 같은 차이를 보입니다. [경계표 시험](../../../src/core/engine/__tests__/boundaryAnswers.workload.test.ts)은 각 폼의 전체 이름과 처음 다른 입력을 원인별로 고정합니다.

- `shared-virtual-group` 58개에서 모델 도구의 개별 값 목록에는 가상 그룹 자체가 없습니다. 엔진은 그룹의 구성원을 모아 `/g` 또는 `/a/g`에 배열로 보여 줍니다. 답안표에서 `[2]`는 길이 2를 뜻하므로, 같은 시험이 그룹의 실제 배열을 선언된 구성원의 값과 따로 비교합니다.
- 배열을 객체로 바꿀 때 확인할 15개는 [폼과 모델의 답](records/inputs/kinds-with-injection/list-to-object.answers.jsonl)에 있습니다. 함께 받는 종류만 보고 이 폼을 닫으면 이미 일치하는 8개도 닫힙니다.
