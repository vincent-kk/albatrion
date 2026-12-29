# 03으로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 틀린 값을 내는 결함은 여기가 아니라 [미룬 결함](KNOWN-DEFECTS.md)에 적습니다.

## 자리의 종류를 고르는 방법을 먼저 설계합니다

- `type` 없이 `properties`·`items`·`prefixItems`만 쓴 루트는 `UNKNOWN_JSON_SCHEMA`로 거부합니다. 모델은 초기값 `null`을 유지합니다. 루트의 종류를 정할 때 `undeterminedKinds.test.ts`의 거부 조건도 함께 검토합니다.
- 한 필드의 조건 없는 두 선언이 서로 다른 타입을 적으면, 함께 받을 값이 있어도 `SHARED_NODE_KIND_CONFLICT`로 거부합니다. `allOf: [{properties: {p: {type: 'number'}}}]` 옆에 `anyOf: [{properties: {p: {type: ['number', 'string']}}}]`를 적은 폼이 그렇습니다. 모델은 숫자를 받습니다. `active: true`를 적은 선언도 같습니다.

**코어를 다시 세워야 할 가능성이 가장 큰 곳입니다.** 모델에서 자리의 종류는 적용된 선언이 받는 종류, 원본의 종류와 `options.terminal`이 함께 정합니다. 엔진은 조건이 있는 자리에서는 조건만 보고(`SelectionPlan.twins`, `SelectedFacts.field`), 조건이 없는 자리에서는 값만 보고 종류를 바꾸며, 둘을 함께 쓰는 자리가 없습니다. 거부만 풀면 다음과 같습니다.

| 푼 거부 | 열린 폼 | 틀린 폼 |
| --- | ---: | ---: |
| 객체와 배열을 함께 받는 필드 | 33 | 25 |
| 섞인 타입을 모두 연 것 | 104 | 89 |
| `options.terminal` | 211 | 115 |
| `arrayProperties` | 45 | 0 |

- **`SelectionPlan.twins`만 바꿔서는 되지 않습니다.** 식이 읽는 경로는 보이는 타입을 따라가지만(`descendLayouts`), `setWorkingContainerRoute.ts`가 단계 도중에 `kind`를 바꾸는데 스냅숏에는 이 열이 없습니다. 조건과 함께 열면, 앞의 배치를 읽어야 할 조건이 새 종류를 읽습니다. 가장 작은 폼 여덟은 [여기](records/inputs/kinds-with-injection/small-forms.answers.jsonl)에 있습니다.
- **객체와 배열을 함께 받는 필드와 `inject`가 함께 있는 폼은 정답표에 없습니다.** 열기 전에 묶음을 만듭니다.
- 여러 타입과 조건에 따른 터미널을 **한 설계**로 다룹니다. 하나씩 열면 같은 코드를 두 번 고칩니다.
- 켜진 채 터미널로 바뀌면 보이던 자식의 원본을 모아 통째 값으로 넘기고, 돌아오면 다시 나눕니다. 나누는 일(`divideRecord`)은 있지만 모아서 상태에 쓰는 단계가 없습니다.
- 같은 노드가 가지에서 잎으로 바뀌면 자식 목록을 `null`로 바꾸는 곳이 없습니다. `linkOutcomeChildren`이 `childRefs`가 없는 읽기를 건너뛰기 때문입니다. `options.terminal`을 열 때 여기부터 고치고, 배치 하나에서 자식이 끝난 뒤 가지가 잎으로 바뀌는 폼의 알림을 시험으로 남깁니다. 코드를 읽어 안 것이며, 그런 폼은 지금 거부되어 돌려 보지 못했습니다.
- 계산식을 가진 컨테이너(`derivedContainer`)는 지금의 표로 판정할 수 없습니다. 모델 도구의 계산식이 숫자만 돌려주므로(`Answers.lean`의 `formula`), 객체를 돌려주는 식을 모델 도구가 받아야 합니다.

원인별 수와 재지 않은 것은 [측정](records/inputs/kinds-bearing/report.md)에 있습니다. 01단계가 끝나기 전의 엔진으로 잰 수이고 그 커밋은 어느 브랜치에도 없으므로, [푸는 패치](records/inputs/kinds-bearing/switches.patch)를 지금 코드에 맞게 옮겨 다시 잽니다.

## `null` 갈래에 적은 필드를 정합니다

`{type: 'null'}` 갈래에 `properties`나 조건을 함께 적으면 모델과 엔진의 답이 다릅니다. 모델은 조건 없는 다른 갈래처럼 필드를 줍니다. 엔진은 읽지 않고 `NULL_BRANCH_IGNORED_FOR_FORM`으로 알리며, 소비자 문서도 그렇게 적습니다. Vincent가 정할 일이고, 그때까지 엔진을 바꾸지 않습니다.

`p: {type: ['object', 'null'], properties: {k: {type: 'number'}}, oneOf: [{type: 'object', properties: {x: {type: 'number'}}, controls: {active: './k === 1'}}, {type: 'null', properties: {z: {type: 'number', default: 3}}}]}`를 `{p: {k: 1, x: 3}}`으로 열면 모델의 `p`는 `{k: 1, x: 3, z: 3}`이고 엔진의 `p`는 `{k: 1, x: 3}`입니다.

## 폼 전체를 보는 물음을 지웁니다

객체와 배열을 함께 받는 필드와 가상 그룹은 조건이 없고 처리기나 `$ref`가 있는 폼에서만 열립니다(`Admission.opensSourceRoutes`). 바른 결과를 내는 데 처리기나 참조가 필요하지는 않습니다. 물음을 "조건이 없는가"로만 바꾸어 두 정답표와 폼 묶음에서 잰 결과입니다. 이런 모양이 있는 서로 다른 폼은 484개이고, 거부하던 118개가 새로 열립니다.

| 모양 | 새로 열린 폼 | 맞은 폼 |
| --- | ---: | ---: |
| 객체와 배열을 함께 받는 필드 | 84 | 83 |
| 가상 그룹(구성원과 비교) | 34 | 34 |

- 틀린 하나는 `recursive-positions/route-/r/0/0/v + 1-false`입니다. 배열에서 객체로 바뀌는 행을 지나 읽는 계산식입니다. 지금도 처리기나 `$ref`가 옆에 있으면 틀리며, [미룬 결함](KNOWN-DEFECTS.md)의 `mixed-position-formula`와 함께 봅니다.
- 02에서 물음을 이렇게 바꾸지 않은 것은 가상 그룹 때문입니다. 그룹의 쓰기, 지우기, 길이 오류와 초기화가 없는데 그룹을 열면, 엔진이 하지 못하는 일을 이름으로 거부하지 못합니다. 그 동작을 먼저 만들고 물음을 지웁니다.
- 물음을 지우면 `unrelatedDeclarations` 시험 둘에 남은 거부 목록도 비웁니다.

## 여는 모양이 스키마의 한도에 닿는지 봅니다

서로를 여러 조건 아래에서 부르는 정의는 새 조합이 끝없이 생기므로, 되풀이한 선언이 30,000개를 넘으면 거부합니다(`REPEAT_LIMIT`, [prepare의 계약](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)). 정답표에서 가장 큰 폼은 3,096개입니다. 한 자리에 여러 타입이나 전략이 서면 틀의 조합이 늘어 같은 폼이 더 많이 셉니다. 컨테이너의 여러 타입과 `options.terminal`을 연 뒤에 `createRepeatCounter`가 세는 수를 정답표에서 다시 재고, 한도의 절반을 넘는 폼이 있으면 한도를 올리기 전에 무엇이 늘었는지 봅니다. 한도는 시간과 메모리(선언 하나에 약 0.1ms와 30KB)로 정한 것입니다.

## 기능을 열 때 검사가 보지 못하는 것

- 필드에 직접 적은 `unsetValue`는 조용히 무시됩니다. `f: {type:'object', properties:{x:{type:'number'}}, controls:{unsetValue:true}}`를 `{f:{x:1}}`로 열면 `f`를 비워야 하지만 `{x:1}`이 남습니다. 구현할 때까지 `controls.unsetValue`로 거부할지 정합니다. 조각에 적은 `unsetValue`와 `resetInteraction`은 각각 `controls.unsetValue`와 `controls.resetInteraction`으로 거부합니다. 두 제어 모두 조각을 담은 필드에 적용합니다. 객체의 조각에서 `unsetValue`가 실행되면 기본 선언의 필드까지 객체 전체를 비웁니다.
- 공개 타입은 조각에 `watch`·`inject`·`fields`·`discriminator`를 허용하지만 엔진은 `UNKNOWN_GROUP_KEY`로 거부합니다. 허용 범위를 맞춥니다.

검사가 통과해도 다음은 틀린 채 지나갈 수 있습니다. 새 기능이 여기에 닿으면 검사를 먼저 넓힙니다.

- **입력을 닫은 뒤에 던진 오류는 폼을 쓸 수 없게 남깁니다.** `settleBaseline` 뒤의 오류는 되돌리지 않기로 했으므로, 원본과 값은 새 값으로 남고 읽기 기록만 앞의 것으로 남습니다. 새로 나타난 필드에는 수명 번호가 없어, 그 뒤의 입력과 폼 전체의 불러오기도 던집니다. 이런 오류를 내는 입력은 찾지 못했습니다. 아주 깊은 값도 연산을 시작하기 전에 복사하다가 거절됩니다. `stopClosedInputs`는 그래서 원본과 값만 견줍니다. 이 단계에서 결과를 모으는 동안 작성자의 함수를 부르게 되면, 되돌리는 범위를 다시 정합니다.
- 새로 연 폼이 `rebuiltForms`에서 다르면 목록에 넣기 전에 모델과 비교합니다. 보이는 값이 같다고 넘기면, 다른 폼에서 값이 달라지는 원인을 놓칩니다.

다음 둘은 이 단계에서 확인합니다.

- **`grantEntries`의 마지막 나누기는 `holdEntry`보다 앞이어야 할 수 있습니다.** 순서가 정하는 표시(`ownRecords`)는 규칙이 객체 전체를 쓸 때만 읽힙니다. 처리기가 객체 전체를 쓰는 폼까지 견주어도 둘을 바꾸었을 때 2,422개 가운데 달라지는 것이 없었습니다. 객체 전체를 쓰는 계산식을 열 때 순서를 지키는 시험을 더하거나, 그때도 차이가 없으면 순서를 정한 주석을 지웁니다.
- **`strategySelection.handlerTargets.test.ts`의 "open and write child"는 규칙과 다른 결과를 기대합니다.** 터미널을 여는 값과 그 아래의 값을 함께 준 반환을 통째로 거부한다고 적혀 있습니다. [결정](../../behavior/DECISIONS.md#모델)의 "선언되지 않은 이름에 쓰는 주입"에 따르면 쓰지 못한 항목만 버리고, 터미널 아래에 쓴 값은 터미널의 값 안에 들어갑니다. 지금은 `options.terminal`로 거부되어 실패 목록에 있습니다. 그 거부를 풀 때 기대값을 바꿉니다.

## 여러 타입을 받는 컨테이너를 열 때

- **판정할 폼이 있습니다.** 한 자리의 주인이 바뀌는 폼 1,277개입니다. 지금은 837개를 `union` 544개, `array` 272개, `options.terminal` 21개로 거부하고, 여는 440개는 모두 맞습니다. 뽑는 방법은 [기록](records/inputs/position-ownership/report.md)에 있고, 모양은 [사례](records/inputs/position-ownership/cases.md)에 있습니다. 일부는 경계 표의 `position-ownership`에 들어 있습니다.
- **타입이 적용되지 않은 객체와 배열은 다른 값을 통째로 보이지 못합니다.** 적용된 선언에 타입이 하나도 없으면 필드는 받은 값을 바꾸지 않고 보입니다([결정](../../behavior/DECISIONS.md)의 "맞는 갈래가 없는 판별 키"). `properties`에는 `title`만 있고 꺼진 조각이 `p`를 배열로 선언하는 폼을 `{"p":"t"}`로 열면 모델은 `"t"`를 보이고, 엔진은 값이 없다고 합니다. 객체나 배열이 다른 값과 한 자리를 쓰게 되면 `readSelectedFacts.ts`의 `readShownKinds`에서 컨테이너를 따로 두는 줄을 지웁니다. 모델이 답한 폼 90개는 [여기](records/inputs/untyped-containers/forms.answers.jsonl)에 있습니다.
- **노드를 만들 때 전략을 추측하지 않게 합니다.** `bindLifetimeRecord`는 읽기를 손에 든 채로 노드를 먼저 만들고, 뒤이어 진짜 형판과 전략을 붙입니다. 그래서 만드는 순간의 전략은 추측입니다(`fieldNodeFactory`). 조건에 따라 전략이 바뀌는 컨테이너를 열기 **전에** 읽기의 형판과 전략을 만드는 함수에 넘깁니다. 먼저 하지 않으면 추측이 틀린 조합마다 예외가 하나씩 늘어납니다. 실험은 [원칙 검토](../04-code-quality/records/inputs/step-01-reviews/principle-audit.md)의 지적 2이고, 바꾼 내용은 [패치](records/inputs/node-strategy/pass-the-reading.patch)에 있습니다. 앞선 엔진의 것이므로 바꿀 자리를 찾는 데만 씁니다.

## `options.propertyOrder`를 열 때

`$ref`의 대상을 먼저 놓는 [결정](../../behavior/DECISIONS.md)보다 `options.propertyOrder`에 적은 순서가 우선합니다. 화면에 보이는 필드의 순서를 먼저 만듭니다. Vincent가 화면은 반드시 바꾸고 값의 키는 되도록 함께 바꾸기로 정했습니다. 같은 목록의 "`options.propertyOrder`가 바꾸는 순서"에 예가 있습니다. 배치 순서 하나로 화면과 값의 키를 함께 정할 수 있는지, 비용이 얼마인지 재고 값의 키를 바꿀지 정합니다. 정한 것은 그 결정에 적습니다.

소비자 문서는 지금 결정과 반대로, 이 설정이 출력의 키만 정렬하고 화면의 필드는 옮기지 않는다고 적습니다. 설정을 여는 커밋에서 다음을 함께 고칩니다.

- 사이트의 [schema-reference.mdx](../../../../../../documents/docs/canard/schema-form/schema-reference.mdx)와 [한국어 번역](../../../../../../documents/i18n/ko/docusaurus-plugin-content-docs/current/canard/schema-form/schema-reference.mdx)
- [`jsonSchema.ts`](../../../src/core/engine/foundations/types/jsonSchema.ts)에 있는 `propertyOrder`의 문서 주석
- 변경 기록 [schema-form-engine-and-schema-keys.md](../../../../../../.changeset/schema-form-engine-and-schema-keys.md). 0.x의 `propertyKeys`와 달리 화면의 순서를 바꾸지 않는다고 적은 문장이 있습니다. 그전에 배포되어 이 파일이 없으면 변경 기록을 새로 더합니다.

이 단계에서 정하고 시험으로 남길 것은 다음과 같습니다.

- **목록에 있지만 그런 필드가 없는 이름.** 화면에 아무것도 보이지 않는 것으로 합니다. 소비자 문서도 이 설정이 없는 값을 만들지 않는다고 적습니다.
- **순서가 바뀔 때의 노드.** 노드는 그대로이고 자리만 옮겨야 합니다. 조건이 목록을 가진 조각을 켜고 끄는 폼으로 확인합니다.
- **배치 순서를 함께 쓰는 것.** 엔진은 이벤트, 보관한 자식과 `inactiveValues`의 순서도 배치 순서로 정합니다(`orderByLayout`). 화면의 순서를 배치 순서로 만들면 이 순서들도 함께 바뀌므로, 그래도 되는지 확인합니다.

## 타입 충돌을 언제 다시 알리는지 정합니다

이미 알린 타입 충돌이 그대로인데, 충돌하는 선언을 데려오는 조각만 바뀌면 다시 알리는지를 어느 문서도 정하지 않았습니다. 소비자에게는 `setValue`가 같은 이유로 한 번 더 던지는지의 차이입니다. 지금은 같은 뜻의 스키마를 쓰는 방법에 따라 다릅니다.

```js
// D의 k는 배열이고 E의 k는 객체입니다. 조각 셋이 목록 p의 행을 데려옵니다.
allOf: [
  { controls: { active: './a === 1' }, properties: { p: { type: 'array', items: D } } },
  { controls: { active: './b === 1' }, properties: { p: { type: 'array', items: E } } },
  { controls: { active: './d === 1' }, properties: { p: { type: 'array', items: E } } },
]
// 처음 값: { a: 1, b: 0, d: 0, p: [{ k: [1] }] }
```

| 차례로 병합한 값 | `D`와 `E`를 `$ref`로 쓴 폼 | 그 자리에 풀어 쓴 폼 |
| --- | --- | --- |
| `d: 1` | `/p/0/k`의 충돌로 던짐 | 던짐 |
| `b: 1` | 던지지 않음 | 다시 던짐 |
| `d: 0` | 던지지 않음 | 다시 던짐 |

`$ref`로 쓰면 두 조각이 데려온 `E`가 선언 하나라서 달라진 것이 없고, 풀어 쓰면 선언이 둘이라서 읽기가 바뀝니다. 값은 두 폼이 같습니다. 보고에는 처음 생긴 충돌인지 적는 `isNew`가 있습니다. `collectOutcome.ts`가 계산하지만 읽는 곳이 없습니다. 충돌이 이어지는 동안 한 번만 알리기로 하면 이 값으로 정하고, 조각이 바뀔 때마다 알리기로 하면 이 값을 지우고 `$ref`로 쓴 폼도 알리게 합니다.

정할 때 견줄 폼은 `boundary-answers/shared-targets-review.jsonl`의 `shared-targets-review/standing-conflict/`에 일곱 쌍이 있습니다. 한 쌍은 `$ref`로 쓴 폼과 `written/`이 붙은 풀어 쓴 폼이며, 충돌이 이어지는 동안 둘의 값은 같고 알리는 횟수만 다릅니다.

## 필드가 보여 주는 `properties`를 정합니다

여러 선언이 한 객체의 자식을 적어도 `node.jsonSchema.properties`는 순위가 가장 높은 선언의 것 하나입니다. `{ $ref: D, properties: { q } }`는 `D`의 `x`를 자식으로 가지면서 `q`만 보여 줍니다. 모든 선언의 이름을 모아 보여 줄지는 정하지 않았습니다. 제품 코드에는 이 값을 읽는 곳이 없습니다.

## 옛 엔진의 관찰을 기다리는 시험

`equationGraph.test.ts`의 다섯 시험은 `graphObservation.inspect`를 채우고 기다리지만, 제품에서 부르는 곳이 없습니다. 참조 구현을 지울 때 새 동작을 확인하는 것이 있는지 보고, 없으면 함께 지웁니다.
