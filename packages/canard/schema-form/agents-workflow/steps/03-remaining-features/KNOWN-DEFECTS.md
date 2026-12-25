# 미룬 결함

[평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)에 따라 다음 단계를 막지 않고 미룬 결함의 목록입니다. 여기에 적은 결함은 모두 고쳐야 합니다. 고치는 단계가 02인 것은 [02의 목록](../02-gates-with-injection-and-recursion/KNOWN-DEFECTS.md)에 있습니다. 이 단계에서 참조 구현을 지우기 전에 목록이 비어 있어야 합니다. 비교에 쓰는 참조 구현을 지우면 원인을 찾기 어려워지기 때문입니다.

- 결함마다 재현하는 가장 작은 폼을 [이름 있는 폼](../../../tools/model-scenes/named-forms.mjs)으로 더하고, 그 이름을 적습니다. 정답표의 시험에는 다르게 나오는 폼으로 고정하며, 무작위 폼 가운데 같은 원인으로 다른 것도 함께 적습니다. 그러면 고쳤을 때 시험이 알려 주고, 잊은 결함이 남지 않습니다.
- 모델에 없는 동작(부분 리셋, 구독과 화면)은 재현하는 시험의 경로를 적습니다.
- 고친 결함은 행을 지웁니다.
- 모델이 맞는지 묻고 있는 차이는 여기에 적지 않고 [열린 질문](../../behavior/OPEN-QUESTIONS.md)에 둡니다.

| 이름 | 입력과 모델의 결과 | 엔진의 결과 | 나온 비율 |
| --- | --- | --- | --- |
| `moved-row-with-list-of-two-fragments` | 행의 안쪽 배열을 두 조각이 선언할 때 앞에 행을 넣어도 안쪽 행의 선언되지 않은 키 `v`는 남습니다. | `v`를 잃습니다. | nests 3,000개 중 1개 |
| `list-over-leaving-object` | 객체로 켜져 있던 필드에 배열을 쓰면서 같은 입력으로 필드를 끄면, 뒤에 배열로 켜질 때 행에 값이 없습니다. | 행이 그 입력에 쓴 값 4를 보입니다. | kinds 1,500개 중 1개 |
| `children-of-an-object-shown-as-another-type` (모델에 없습니다. 시험은 `settle.type-conflict-values.test.ts`의 "lists the kept children of an object that shows another type") | 객체가 보관하던 자식의 값은 필드가 다른 타입을 보이는 동안 `inactiveValues`에 나옵니다. 선언의 순서와 관계없고, 충돌 없이 타입만 바뀔 때도 같습니다. | 충돌에서 객체 선언이 뒤에 있거나 타입만 바뀌면 `inactiveValues`에도 `source`에도 나오지 않습니다. 값은 남아 있어 객체가 다시 보이면 돌아옵니다. | 묶음에 없는 모양입니다 |
| `rows-declared-after-leaving` | 배열로 켜져 있던 필드에 배열을 쓰면서 같은 입력으로 필드를 끄면, 뒤에 다른 조각이 행을 선언하며 켜질 때 행에 값이 없습니다. | 행이 그 입력에 쓴 값을 보입니다. `list-over-leaving-object`와 증상은 같지만 그 폼을 고치는 자리를 바꿔도 이 폼은 그대로입니다. | lists 549개 중 1개 |
| `list-over-leaving-number` | 숫자로 켜져 있던 필드에 배열을 쓰면서 같은 입력으로 필드를 끄면, 뒤에 배열로 켜질 때 행에 값이 없습니다. | 행이 그 입력에 쓴 값 4를 보입니다. `list-over-leaving-object`와 증상이 같습니다. | kinds 800개 중 1개 |
| `rows-written-as-conflict-ends` | 충돌을 끝내는 입력으로 받은 배열의 행에서, 조각만 선언하는 `v`는 조각이 적용될 때까지 행의 키이고 적용되면 값이 없습니다. | `v`가 받은 값으로 남습니다. 필드가 숨어 있다가 배열을 받을 때와 같이 읽습니다. | conflicts 1,801개 중 1개 |
| `condition-reads-place-hidden-by-its-fragment` | 조각이 선언하는 `p`가 자신의 `active`로 꺼지면 `p`는 전체 값에 없으므로, `/p === undefined`로 켜지는 `q`가 나타납니다. | 폼을 열 때 조건이 필드가 되기 전의 `p`를 읽고 다시 계산하지 않아 `q`가 꺼져 있습니다. 조건이 `!==`이면 반대로 켜져 있습니다. | arrivals 4,164개 중 6개 |
| `moved-row-onto-null-row`, 무작위 폼 `null-row 890939`의 네 번째 입력 | 앞에 행을 넣거나 빼서 `null` 행이 있던 자리로 옮긴 행도 선언되지 않은 키 `v`를 지킵니다. | `v`를 잃습니다. | types 800개 중 1개 |
| `terminals 53` (정답표의 무작위 폼) | 폼이 열립니다. | `union`으로 거부해야 할 폼에 타입을 적으라는 오류를 냅니다. 객체와 숫자를 함께 받는 `p` 아래에서 조각이 `s`에 `options.terminal`만 적은 모양입니다. | terminals 5,613개 중 21개 |
| `rows-written-as-their-list-hides` | 배열을 쓰면서 같은 입력으로 끄면 직전의 선언으로 나누므로, 직전에 조각이 선언하던 `z`는 필드의 원본입니다. 다시 켤 때 그 조각이 적용되지 않으면 보이지 않습니다. | `z`가 행의 키로 나옵니다. | rows 3,000개 중 1개 |
| `list-without-a-value-shows-a-row` | 객체로 바뀌었던 자리가 다시 배열로 켜져 값이 없으면 행도 없습니다. | 배열의 값은 없는데 행 `/c/0`이 자식으로 남습니다. 폼의 출력은 같습니다. | kinds 2,000개 중 1개 |
| 자기가 읽는 값의 타입을 좁히는 `if` (정답표는 `if`를 다루지 않습니다. 시험은 `readings/referenceSelection.test.ts`의 "can change the output when a fresh load loses the stored union source") | `p`가 `"2"`일 때의 `then`이 `p`를 숫자로 좁히면 `if`가 거짓이 되므로 정착하지 않습니다. 같은 조건을 `active`로 적으면 한도를 넘긴 입력으로 실패합니다. | `if`를 다시 판정하지 않고 `{"p":2}`로 정착합니다. 다른 필드가 타입을 바꿀 때는 다시 판정합니다. `readGuardFact.ts`가 타입을 고르는 `if`에만 공개값 대신 원본을 주는 것(`rawTarget`)이 원인으로 보입니다. 코드를 읽은 판단이며 고쳐서 확인하지 않았습니다. | 묶음에 없는 모양입니다 |
| `condition-reads-below-a-number-of-a-fragment` | 조각이 숫자로 선언하는 `s`에 객체가 있는 값으로 폼을 열면 `s` 아래에는 값이 없으므로, `/s/x === 1`로 켜지는 `q`는 꺼져 있습니다. | `q`가 켜져 있고 조각이 꺼진 뒤에도 남습니다. `s` 자체를 읽는 조건은 맞으므로 `condition-reads-place-hidden-by-its-fragment`와 다른 자리의 결함입니다. 자신의 `active`로 꺼진 객체의 아래를 읽을 때도 같은 증상이 있습니다. | conflicts 5,000개 중 1개 |
| 가상 그룹의 `resetSubtree` (모델에 없습니다. 그룹을 여는 단계에서 시험을 더합니다) | 그룹의 구성원이 불러온 값으로 돌아갑니다. `{a:'x',k:2,z:1}`로 열고 그룹에 `['q',3]`을 쓴 뒤 되돌리면 `['x',2]`입니다. | `['q',3]`이 남고, 되돌렸다는 알림만 갑니다. 그룹의 `children`도 비어 있습니다. | 그룹은 대부분 `virtualGroup`으로 거부하고, `inject`가 있는 일부 폼에서만 열립니다 |
