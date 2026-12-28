# 02로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 [설계](DESIGN.md)와 [고칠 결함](KNOWN-DEFECTS.md)에 들지 않는 것입니다. 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다.

## 기능을 열 때 검사가 보지 못하는 것

검사가 통과해도 다음은 틀린 채 지나갈 수 있습니다. 새 기능이 여기에 닿으면 검사를 먼저 넓힙니다. 03도 같습니다.

- **입력을 닫은 뒤에 던진 오류는 폼을 쓸 수 없게 남깁니다.** `settleBaseline` 뒤의 오류는 되돌리지 않기로 했으므로, 원본과 값은 새 값으로 남고 읽기 기록만 앞의 것으로 남습니다. 새로 나타난 필드에는 수명 번호가 없어, 그 뒤의 입력과 폼 전체의 불러오기도 던집니다. 이런 오류를 내는 입력은 찾지 못했습니다. 아주 깊은 값도 연산을 시작하기 전에 복사하다가 거절됩니다. `stopClosedInputs`는 그래서 원본과 값만 견줍니다. 03에서 결과를 모으는 동안 작성자의 함수를 부르게 되면, 되돌리는 범위를 다시 정합니다.
- 새로 연 폼이 `rebuiltForms`에서 다르면 목록에 넣기 전에 모델과 비교합니다. 보이는 값이 같다고 넘기면, 다른 폼에서 값이 달라지는 원인을 놓칩니다.
- **숨은 행에 쓰는 처리기는 켜진 필드의 `source`를 낡게 할 수 있습니다.** 배열의 자리가 숫자를 보이는 동안 처리기가 그 아래의 행에 쓸 수 있습니다. `markSourceAncestors`는 부모를 따라 오르므로 같은 주소에 켜진 숫자의 `source`를 다시 만들라고 표시하지 않습니다. 코드를 읽고 짐작한 것이며, 지금은 그런 폼이 열리지 않아 확인하지 못했습니다. 설계의 6번에서 확인합니다.
- **`grantEntries`의 마지막 나누기는 `holdEntry`보다 앞이어야 할 수 있습니다.** 순서가 정하는 표시(`ownRecords`)는 규칙이 객체 전체를 쓸 때만 읽힙니다. 지금은 조건이 있는 폼에서 그런 쓰기를 거부하므로, 둘을 바꾸어도 폼 448개 가운데 달라지는 것이 없었습니다. 설계의 6번에서 순서를 지키는 시험을 더합니다. 03에서 객체 전체를 쓰는 계산식을 열 때도 같습니다.
- **처리기가 통째로 준 값이 밀어낸 원본은 아직 적지 않습니다.** 조건과 주입을 함께 쓰는 폼을 거부하므로 지금은 틀린 값이 없지만, 그런 폼을 열면 숨은 필드가 다시 나타날 때 어느 원본을 가질지 정할 수 없습니다. 객체가 있던 자리에 객체를 통째로 주면 숨은 필드의 원본은 남습니다. 같은 파동의 앞선 쓰기가 그 객체를 지웠거나, 배열을 통째로 주었으면 끊깁니다. `b`가 `{"a":1}`이고 `on === 1`일 때만 보이는 `b.h`가 3을 보관할 때, 처리기가 `b`에 `{"a":2}`를 준 뒤 `on`을 1로 바꾸면 모델의 답은 `{"a":2,"h":3}`입니다. 앞의 처리기가 `b`를 지우고 뒤의 처리기가 같은 값을 주면 `{"a":2}`입니다. 나무의 세 가지(서 있는 것, 만든 것, 통째로 준 것)는 그대로 두고, 밀어낸 원본을 `foldWrite`와 `makeContainer`에서 적고 `editWithin`에서 줄이며 숨은 필드의 몫을 `installField`에서 `parkPortions`와 `grantField`까지 보냅니다. 자리마다의 이유는 [파동의 제안](../../../src/core/engine/processes/calculate/processes/settle/wave/DETAIL.md#파동의-제안)에 있습니다. 설계의 6번에서 더합니다.
- **조건과 참조가 있는 폼에서 처리기를 부르는 순서는 아직 엔진에서 보지 못했습니다.** 같은 이름을 여러 선언이 적으면 적용된 선언 중 첫 자리를 씁니다(`readHandlerPlaces`). 조건과 주입을 함께 쓰는 폼, 그리고 주입이 있고 참조 양쪽에 같은 이름이나 조각을 적은 폼을 `controls.inject`로 거부하므로, 조각이 꺼질 때 순서가 바뀌는 규칙은 단위 시험으로만 확인했습니다. 모델의 답이 있고 엔진이 거부하는 폼 230개는 수신함의 `1.0.0/step-02-handler-order/refused.answers.jsonl`에 있습니다. 설계의 6번에서 열면 비교하고, 열린 폼을 `handler-order` 출처로 정답표에 더합니다.
- **`inheritsSelectedGate`는 지금 열리는 폼으로만 확인했습니다.** "상속한 조건이 선택으로 정하는 조상에 적혀 있는가"를 묻습니다. 늘 거짓이면 값이 틀리고, 늘 참이면 값은 그대로입니다. 설계의 6번과 7번을 연 뒤에 다시 확인합니다.
- **펼친 재귀 객체의 키 순서가 파동에서 틀릴 수 있습니다.** 파동은 규칙이 읽는 객체에서 바뀐 자식의 자리만 고칩니다. 재귀 속성을 펼치면 기록에 있던 이름이 필드가 되어 순서가 달라지므로 전체를 다시 만들어야 하는데, 지금은 추가 키를 읽어 둔 선언이 펼치기 전의 것이라는 데서 알아냅니다(`needsFullBuild`). 조건과 재귀를 함께 열면 배치 단계가 스냅숏의 출력을 먼저 만들면서(`renewSnapshot`) 추가 키를 새 선언으로 읽어 둘 수 있고, 그러면 옛 순서 위에 자리만 고칩니다. 코드를 읽고 짐작한 것이며, 지금은 그런 폼이 열리지 않아 확인하지 못했습니다. 설계의 7번에서 조건이 통째로 읽는 재귀 객체를 펼치는 폼으로 확인합니다.
- **`strategySelection.handlerTargets.test.ts`의 "open and write child"는 규칙과 다른 결과를 기대합니다.** 터미널을 여는 값과 그 아래의 값을 함께 준 반환을 통째로 거부한다고 적혀 있습니다. [결정](../../behavior/DECISIONS.md#모델)의 "선언되지 않은 이름에 쓰는 주입"에 따르면 쓰지 못한 항목만 버리고, 터미널 아래에 쓴 값은 터미널의 값 안에 들어갑니다. 지금은 `controls.inject`로 거부되어 실패 목록에 있습니다. 설계의 6번에서 조건과 주입을 함께 열 때 기대값을 바꿉니다. 그때 `options.terminal`이 거부하면 03에서 바꿉니다.
- **`inject.md`의 재귀 문장은 조건이 끝내는 재귀를 말하지 않습니다.** 처리기가 여는, `null`로 끝나는 재귀는 구조 한도에 걸립니다. `next`에 옆의 필드를 읽는 조건(`active: '../v === 1'`)이 있으면 모델은 정착하고, 바깥의 필드를 읽는 조건이면 정착하지 않습니다. 지금은 조건과 주입을 함께 쓰는 폼을 거부하므로 소비자 문서에 적지 않았습니다. 설계의 6번과 7번을 연 뒤에 엔진에서 확인하고 `docs/agents/skills/schema-form-skill/knowledge/inject.md`의 "Cycles"에 더합니다.

## 참조 양쪽에서 같은 자식에 적은 설정

대상 `D`가 `n`, `m` 순서로 자식을 선언하고 `m`에 기본값 2를 적습니다. `p`는 `D`를 참조하면서 `m`을 첫 자식으로 선언하고 기본값 3을 적습니다. 모델은 각 선언 안의 자식 순번을 비교해 순번이 큰 대상의 2를 씁니다. 엔진은 [참조 양쪽의 같은 자식 결정](../../behavior/DECISIONS.md)에 따라 사용처의 3을 씁니다. 대상에서 `n`을 빼면 순번이 같아 양쪽 모두 3입니다. 모델이 이 결정을 반영할 때까지 아래 폼을 정답표에서 뺍니다. 다음 여섯 폼은 첫 로드의 `/p/m`이 모델 2, 엔진 3입니다.

- `overlay-02/review/hand/r120/plain`
- `overlay-02/review/hand/r120/unrelated-piece`
- `overlay-02/review/hand/r120/same-type`
- `overlay-02/review/hand/r120/loaded`
- `overlay-02/review/drawn/refs/120`
- `ref-order/child`

`ref-order/child-piece`는 사용처의 `m`에 `allOf: [{ default: 8 }]`도 있습니다. 첫 로드의 `/p/m`은 모델 2, 엔진 8입니다.

아래 폼도 같은 자식 앞에 다른 속성을 둔 위치만으로 순위가 달라집니다. `target-later`는 대상에서, `place-later`는 사용처에서 `f` 앞에 `k`가 있습니다. 첫 로드에서 처음 달라지는 값을 적었습니다. `output`은 폼 전체의 출력입니다.

| 위치 | 모델 | 엔진 | 폼 |
| --- | --- | --- | --- |
| `/o/f` | `1` | `2` | `ref-order/both/default/target-later`, `ref-order/chain-two/default/target-later`, `ref-order/inside/default/target-later`, `ref-order/inside-two/default/target-later`, `ref-order/both/controls.default/target-later`, `ref-order/chain-two/controls.default/target-later`, `ref-order/inside/controls.default/target-later`, `ref-order/inside-two/controls.default/target-later` |
| `/o/f` | `5` | `8` | `ref-order/target-piece/default/place-later` |
| `/o/f` | `7` | `8` | `ref-order/both-pieces/default/target-later` |
| `/o/f` | `1` | `8` | `ref-order/second-piece/default/target-later` |
| `/o/f` | `1` | `3` | `ref-order/chain-three/default/target-later`, `ref-order/chain-three/controls.default/target-later` |
| `/o/f` | `1` | `5` | `ref-order/chain-place/default/target-later`, `ref-order/place-ref-own/default/target-later`, `ref-order/chain-place/controls.default/target-later`, `ref-order/place-ref-own/controls.default/target-later` |
| `/o/f` | `2` | `3` | `ref-order/inside-both/default/target-later`, `ref-order/inside-both/controls.default/target-later`, `ref-order/both/derived/target-later`, `ref-order/chain-two/derived/target-later`, `ref-order/inside/derived/target-later`, `ref-order/inside-two/derived/target-later` |
| `/o/f` | `1` | `7` | `ref-order/inside-piece/default/target-later` |
| `/o/f` | `7` | `2` | `ref-order/piece-inside/default/target-later` |
| `/o/f` | `6` | `9` | `ref-order/target-piece/derived/place-later` |
| `/o/f` | `8` | `9` | `ref-order/both-pieces/derived/target-later` |
| `/o/f` | `2` | `9` | `ref-order/second-piece/derived/target-later` |
| `/o/f` | `2` | `4` | `ref-order/chain-three/derived/target-later` |
| `/o/f` | `2` | `6` | `ref-order/chain-place/derived/target-later`, `ref-order/place-ref-own/derived/target-later` |
| `/o/f` | `3` | `4` | `ref-order/inside-both/derived/target-later` |
| `/o/f` | `2` | `8` | `ref-order/inside-piece/derived/target-later` |
| `/o/f` | `8` | `3` | `ref-order/piece-inside/derived/target-later` |
| `output` | `{}` | `{"o":{"f":""}}` | `ref-order/both/omitEmpty/target-later`, `ref-order/target-piece/omitEmpty/place-later`, `ref-order/both-pieces/omitEmpty/target-later`, `ref-order/second-piece/omitEmpty/target-later`, `ref-order/chain-two/omitEmpty/target-later`, `ref-order/inside/omitEmpty/target-later`, `ref-order/inside-two/omitEmpty/target-later`, `ref-order/piece-inside/omitEmpty/target-later` |
| `output` | `{"o":{"f":""}}` | `{}` | `ref-order/inside-both/omitEmpty/target-later` |
| `output` | `{"o":{"f":["a"]}}` | `{"o":{"f":["a",""]}}` | `ref-order/both/omitTrailingEmpty/target-later`, `ref-order/target-piece/omitTrailingEmpty/place-later`, `ref-order/both-pieces/omitTrailingEmpty/target-later`, `ref-order/second-piece/omitTrailingEmpty/target-later`, `ref-order/chain-two/omitTrailingEmpty/target-later`, `ref-order/inside/omitTrailingEmpty/target-later`, `ref-order/inside-two/omitTrailingEmpty/target-later`, `ref-order/piece-inside/omitTrailingEmpty/target-later` |
| `output` | `{"o":{"f":["a",""]}}` | `{"o":{"f":["a"]}}` | `ref-order/inside-both/omitTrailingEmpty/target-later` |
| `/out` | `1` | `2` | `ref-order/inside/inject/target-later`, `ref-order/inside-two/inject/target-later` |
| `/out` | `2` | `3` | `ref-order/inside-both/inject/target-later` |
| `/out` | `1` | `5` | `ref-order/place-ref-own/inject/target-later` |

검토 자료 `review-presentation/forms.answers.jsonl`에도 같은 차이가 있습니다. 처음 값이 달라지는 입력과 위치입니다.

| 폼 | 입력 | 위치 | 모델 | 엔진 |
| --- | --- | --- | --- | --- |
| `F as B, a plain default in the target too` | 로드 | `/o/f` | 3 | 8 |
| `n before m` | 로드 | `/p/m` | 2 | 3 |
| `recursion-settings 6` | 로드 | `/t/x` | 7 | 6 |
| `recursion-settings 9` | 로드 | `/t/x` | 5 | 7 |
| `recursion-settings 38` | 로드 | `/t/x` | 8 | 4 |
| `recursion-settings 41` | 로드 | `/t/x` | 5 | 3 |
| `recursion-settings 42` | 첫 입력 | `/t/x` | 3 | 5 |
| `recursion-settings 49` | 로드 | `/t/kids/0/x` | 6 | 4 |
| `recursion-settings 50` | 두 번째 입력 | `/t/x` | 6 | 11 |
| `recursion-settings 54` | 로드 | `/t/next/next/x` | 6 | 7 |
| `recursion-settings 64` | 로드 | `/t/kids/0/x` | 9 | 3 |
| `recursion-settings 73` | 로드 | `/t/kids/0/kids/0/x` | 6 | 7 |
| `recursion-settings 81` | 로드 | `/t/x` | 8 | 5 |
| `recursion-settings 85` | 로드 | `/t/kids/0/x` | 1 | 8 |
| `recursion-settings 89` | 로드 | `/t/x` | 8 | 4 |
| `recursion-settings 102` | 로드 | `/t/x` | 2 | 1 |
| `recursion-settings 108` | 첫 입력 | `/t/x` | 9 | 2 |
| `recursion-settings 111` | 로드 | `/t/x` | 1 | 4 |
