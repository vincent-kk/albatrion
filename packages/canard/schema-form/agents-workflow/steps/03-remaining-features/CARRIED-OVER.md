# 03으로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 틀린 값을 내는 결함은 여기가 아니라 [미룬 결함](KNOWN-DEFECTS.md)에 적습니다.

## 자리의 종류를 고르는 방법을 먼저 설계합니다

- 객체와 배열을 겸하는 노드는 조건이 있는 폼에서 `array`로 거부합니다. `type: ['object', 'array']`를 적은 선언 하나뿐인 필드와, 이름과 행을 함께 주는 루트가 그런 노드를 가집니다([계약](../../../src/core/engine/processes/compile/buildNodes/DETAIL.md#컨테이너마다-노드-하나)). 모델은 엽니다. 필드를 노드 둘로 나누면 값이 모두 맞지만, 값의 모양이 바뀔 때 소비자가 쥔 노드가 끝나고 공개 타입 `UnionNode`와 달라집니다. 루트를 둘로 나누면 배열로 연 루트의 행이 보이지 않습니다. 루트를 처음 노드로만 읽는 곳(`createCalculator`)이 있기 때문입니다. 루트의 `oneOf`나 `anyOf` 갈래가 서로 다른 종류를 적은 폼(`{oneOf: [{type: 'object'}, {type: 'string'}]}`)도 같은 까닭으로 `union`이나 `array`로 거부합니다. 겸하는 노드를 선택과 함께 쓰게 하거나, 노드의 계약을 바꿀지 Vincent에게 묻습니다.

**코어를 다시 세워야 할 가능성이 가장 큰 곳입니다.** 모델에서 자리의 종류는 적용된 선언이 받는 종류, 원본의 종류와 `options.terminal`이 함께 정합니다. 엔진은 앞의 둘을 함께 보고 노드를 고르지만(`SelectedFacts.byValue`), 한 `type`에 스칼라와 컨테이너를 함께 적은 선언은 노드 하나라서 값으로 고르지 못하고 `options.terminal`은 보지 않습니다.

남은 거부는 한 선언이 스칼라와 컨테이너를 함께 적은 것(`type: ['object', 'number']`)이고 `array`나 `union`으로 거부합니다. 선언이 둘 이상이거나 `type`을 적지 않은 컨테이너끼리, 그리고 `oneOf`나 `anyOf`의 갈래마다 따로 적은 스칼라와 컨테이너는 종류마다 노드가 있고 값이나 적용된 타입이 고르므로 이미 열립니다([노드가 있는 규칙](../../../src/core/engine/processes/compile/buildNodes/DETAIL.md#컨테이너마다-노드-하나), [고르는 규칙](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md#행과-이름)). 값이 스칼라일 때의 노드는 `SelectedFacts.byValue.rest`가 고르므로, 남은 것은 그런 선언의 자리를 노드 둘로 나눌지 정하는 일입니다.

- **`SelectionPlan.twins`만 바꿔서는 되지 않습니다.** 식이 읽는 경로는 보이는 타입을 따라가지만(`descendLayouts`), `setWorkingContainerRoute.ts`가 단계 도중에 `kind`를 바꾸는데 스냅숏에는 이 열이 없습니다. 조건과 함께 열면, 앞의 배치를 읽어야 할 조건이 새 종류를 읽습니다. 가장 작은 폼 여덟은 [여기](records/inputs/kinds-with-injection/small-forms.answers.jsonl)에 있습니다.
- **객체와 배열을 함께 받는 필드와 `inject`가 함께 있는 폼은 정답표에 없습니다.** 열기 전에 묶음을 만듭니다.
- 여러 타입과 조건에 따른 터미널을 **한 설계**로 다룹니다. 하나씩 열면 같은 코드를 두 번 고칩니다.
- 켜진 채 터미널로 바뀌면 보이던 자식의 원본을 모아 통째 값으로 넘기고, 돌아오면 다시 나눕니다. 나누는 일(`divideRecord`)은 있지만 모아서 상태에 쓰는 단계가 없습니다.
- 같은 노드가 가지에서 잎으로 바뀌면 자식 목록을 `null`로 바꾸는 곳이 없습니다. `linkOutcomeChildren`이 `childRefs`가 없는 읽기를 건너뛰기 때문입니다. `options.terminal`을 열 때 여기부터 고치고, 배치 하나에서 자식이 끝난 뒤 가지가 잎으로 바뀌는 폼의 알림을 시험으로 남깁니다. 코드를 읽어 안 것이며, 그런 폼은 지금 거부되어 돌려 보지 못했습니다.
- 계산식을 가진 컨테이너(`derivedContainer`)를 판정할 답은 표에 있습니다. 모델 도구의 계산식은 객체와 배열을 통째로 읽고 돌려줍니다. 거부를 풀면 정답표의 `givenObjects`와 경계 표의 `container-handlers/formula/`가 바로 비교합니다.
- 언제나 하나의 입력인 필드라도, 다른 선언의 표결이 섞이고 한 형상이 길 65개로 오면 고정 터미널임을 증명하지 않습니다(`WAYS_LIMIT`, [prepare의 계약](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)). 그래서 타입이 없는 자식을 `UNKNOWN_JSON_SCHEMA`로 거부하고, `readOnly`를 적은 객체에 맞지 않는 `LOCK_ON_NON_TERMINAL_OBJECT`를 경고합니다. 길이 64개일 때는 둘 다 없습니다. `options.terminal`을 열면 소비자가 만나므로, 그때 한도를 없애거나 한도를 넘은 필드에 두 검사를 미룹니다.

`options.terminal`의 원인별 수와 재지 않은 것은 [앞선 측정](records/inputs/kinds-bearing/report.md)에 있습니다. 01단계가 끝나기 전의 엔진으로 잰 수이고 그 커밋은 어느 브랜치에도 없으므로, [푸는 패치](records/inputs/kinds-bearing/switches.patch)를 지금 코드에 맞게 옮겨 다시 잽니다.

## 폼 전체를 보는 물음을 지웁니다

가상 그룹은 조건이 없고 처리기나 `$ref`가 있는 폼에서만 열립니다(`Admission.opensVirtualGroups`). 객체와 배열을 겸하는 노드는 조건이 없는 폼에서만 열립니다(`Admission.isUnconditional`). 가상 그룹이 바른 결과를 내는 데 처리기나 참조가 필요하지는 않습니다. 물음을 "조건이 없는가"로만 바꾸어 두 정답표와 폼 묶음에서 재면 그룹이 있는 폼 34개가 새로 열리고 모두 맞습니다. 적용된 타입이 없는 값을 통째로 보이기(`d9e2ad79f`) 전의 엔진에서 잰 수이므로, 물음을 지울 때 다시 잽니다.

- 02에서 물음을 이렇게 바꾸지 않은 것은 가상 그룹 때문입니다. 그룹의 쓰기, 지우기, 길이 오류와 초기화가 없는데 그룹을 열면, 엔진이 하지 못하는 일을 이름으로 거부하지 못합니다. 그 동작을 먼저 만들고 물음을 지웁니다.
- 물음을 지우면 `unrelatedDeclarations` 시험 둘에 남은 거부 목록도 비웁니다.

## 여는 모양이 스키마의 한도에 닿는지 봅니다

서로를 여러 조건 아래에서 부르는 정의는 새 조합이 끝없이 생기므로, 되풀이한 선언이 30,000개를 넘으면 거부합니다(`REPEAT_LIMIT`, [prepare의 계약](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)). 두 정답표의 121,678개 가운데 가장 큰 폼은 527개입니다(`regions-review/gated/30246`). 한 자리에 여러 타입이나 전략이 서면 틀의 조합이 늘어 같은 폼이 더 많이 셉니다. 컨테이너의 여러 타입과 `options.terminal`을 연 뒤에 `createRepeatCounter`가 세는 수를 정답표에서 다시 재고, 한도의 절반을 넘는 폼이 있으면 한도를 올리기 전에 무엇이 늘었는지 봅니다. 한도는 시간과 메모리(선언 하나에 약 0.1ms와 30KB)로 정한 것입니다.

## 기능을 열 때 검사가 보지 못하는 것

- 필드에 직접 적은 `unsetValue`는 조용히 무시됩니다. `f: {type:'object', properties:{x:{type:'number'}}, controls:{unsetValue:true}}`를 `{f:{x:1}}`로 열면 `f`를 비워야 하지만 `{x:1}`이 남습니다. 구현할 때까지 `controls.unsetValue`로 거부할지 정합니다. 조각에 적은 `unsetValue`와 `resetInteraction`은 각각 `controls.unsetValue`와 `controls.resetInteraction`으로 거부합니다. 두 제어 모두 조각을 담은 필드에 적용합니다. 객체의 조각에서 `unsetValue`가 실행되면 기본 선언의 필드까지 객체 전체를 비웁니다.

검사가 통과해도 다음은 틀린 채 지나갈 수 있습니다. 새 기능이 여기에 닿으면 검사를 먼저 넓힙니다.

- **입력을 닫은 뒤에 던진 오류는 폼을 쓸 수 없게 남깁니다.** `settleBaseline` 뒤의 오류는 되돌리지 않기로 했으므로, 원본과 값은 새 값으로 남고 읽기 기록만 앞의 것으로 남습니다. 새로 나타난 필드에는 수명 번호가 없어, 그 뒤의 입력과 폼 전체의 불러오기도 던집니다. 이런 오류를 내는 입력은 찾지 못했습니다. 아주 깊은 값도 연산을 시작하기 전에 복사하다가 거절됩니다. `stopClosedInputs`는 그래서 원본과 값만 견줍니다. 이 단계에서 결과를 모으는 동안 작성자의 함수를 부르게 되면, 되돌리는 범위를 다시 정합니다.
- 새로 연 폼이 `rebuiltForms`에서 다르면 목록에 넣기 전에 모델과 비교합니다. 보이는 값이 같다고 넘기면, 다른 폼에서 값이 달라지는 원인을 놓칩니다.

다음 둘은 이 단계에서 확인합니다.

- **`grantEntries`의 마지막 나누기는 `holdEntry`보다 앞이어야 할 수 있습니다.** 순서가 정하는 표시(`ownRecords`)는 규칙이 객체 전체를 쓸 때만 읽힙니다. 처리기가 객체 전체를 쓰는 폼까지 견주어도 둘을 바꾸었을 때 2,422개 가운데 달라지는 것이 없었습니다. 객체 전체를 쓰는 계산식을 열 때 순서를 지키는 시험을 더하거나, 그때도 차이가 없으면 순서를 정한 주석을 지웁니다.
- **`strategySelection.handlerTargets.test.ts`의 "open and write child"는 규칙과 다른 결과를 기대합니다.** 터미널을 여는 값과 그 아래의 값을 함께 준 반환을 통째로 거부한다고 적혀 있습니다. [결정](../../behavior/DECISIONS.md#모델)의 "선언되지 않은 이름에 쓰는 주입"에 따르면 쓰지 못한 항목만 버리고, 터미널 아래에 쓴 값은 터미널의 값 안에 들어갑니다. 지금은 `options.terminal`로 거부되어 실패 목록에 있습니다. 그 거부를 풀 때 기대값을 바꿉니다.

## 여러 타입을 받는 컨테이너를 열 때

- **이 단계보다 먼저 배포하면 지침에 한계를 적습니다.** 패키지의 지침은 1.0.0을 설명하므로 다음 둘을 쓸 수 있다고 적지만, 엔진은 아직 `UNKNOWN_JSON_SCHEMA`로 거부합니다. 이 단계 전에 배포하면 적힌 문서에 한계를 적고, 둘을 모두 열면 이 항목을 지웁니다.
  - `type: ['object', 'string']`처럼 객체와 글자를 함께 받는 필드. `SKILL.md`는 여러 타입의 컨테이너가 자식 필드와 입력기 하나를 오간다고 적습니다. 한계는 `SKILL.md`와 `troubleshooting.md`에 적습니다.
  - `options.terminal: true`. `knowledge/arrays-and-scale.md`의 "Terminal vs Branch Strategy"에 있는 두 예시가 모두 이 설정을 쓰고, 둘 다 열리지 않습니다. 한계는 `knowledge/arrays-and-scale.md`와 `troubleshooting.md`에 적습니다.
- **리터럴 옆에 객체와 글자가 있는 폼 40개를 엽니다.** 경계 표의 `inferred-kind/const/container-and-string`과 `inferred-kind/enum/container-and-string`입니다. 모델의 답은 표에 있고, 지금은 `union`으로 거부합니다. 리터럴이 컨테이너를 가려서 우연히 열리던 폼이며, 객체에 필드가 있으면 값이 틀렸습니다.
- **판정할 폼이 있습니다.** 한 자리의 주인이 바뀌는 폼 1,277개입니다. 지금은 837개를 `union` 544개, `array` 272개, `options.terminal` 21개로 거부하고, 여는 440개는 모두 맞습니다. 뽑는 방법은 [기록](records/inputs/position-ownership/report.md)에 있고, 모양은 [사례](records/inputs/position-ownership/cases.md)에 있습니다. 일부는 경계 표의 `position-ownership`에 들어 있습니다.
- **노드를 만들 때 전략을 추측하지 않게 합니다.** `bindLifetimeRecord`는 읽기를 손에 든 채로 노드를 먼저 만들고, 뒤이어 진짜 형판과 전략을 붙입니다. 그래서 만드는 순간의 전략은 추측입니다(`fieldNodeFactory`). 조건에 따라 전략이 바뀌는 컨테이너를 열기 **전에** 읽기의 형판과 전략을 만드는 함수에 넘깁니다. 먼저 하지 않으면 추측이 틀린 조합마다 예외가 하나씩 늘어납니다. 실험은 [원칙 검토](../04-code-quality/records/inputs/step-01-reviews/principle-audit.md)의 지적 2이고, 바꾼 내용은 [패치](records/inputs/node-strategy/pass-the-reading.patch)에 있습니다. 앞선 엔진의 것이므로 바꿀 자리를 찾는 데만 씁니다.

## 어느 표도 아직 묻지 않는 폼

처리기와 계산식이 객체, 배열, 글자와 `null`을 읽는 폼에도 모델 도구가 답합니다. 그런데 다음은 표에 폼이 하나도 없어서, 엔진이 틀려도 알려 주는 것이 없습니다. 해당 기능을 열거나 고치기 전에 폼과 답부터 만듭니다.

- **`controls.fields`가 자식에게 준 처리기, 그리고 글자나 컨테이너를 읽는 계산식.** 표에 있는 `controls.fields`의 계산식은 숫자만 읽고, 처리기는 하나도 없습니다.
- **자식의 값으로 스스로 터미널이 되는 객체.** `p: {properties: {a: {type: 'number'}}, allOf: [{controls: {active: './a === 1'}, options: {terminal: true}}]}`입니다. `a`가 1이면 `p`가 터미널이 되어 `a`가 필드가 아니게 되므로, 자기 조건의 근거를 없앱니다. 모델은 숫자 1과 2에 답합니다([답](records/inputs/unasked-forms/terminal-by-its-own-number.answers.jsonl)). 1이면 `p`가 터미널로 남습니다. 글자 `"1"`로 열면 모델 도구가 제한 시간 안에 답하지 않습니다([물을 폼](records/inputs/unasked-forms/terminal-by-its-own-number.open.jsonl)). 순환인지 오래 걸리는 것인지부터 확인하고, `options.terminal`을 열기 전에 세 폼을 표에 넣습니다.

다음은 모델 도구(`tools/model-scenes/Answers.lean`)가 받지 못하므로, 폼보다 도구를 먼저 넓힙니다. 모델은 값을 정하고 있습니다.

- **이름이 `kind`가 아닌 태그.** 모델은 태그의 이름이 `kind`일 때만 갈래를 고르므로(`models/Wave/StepWave/Form/Structure/Kind.lean`의 `accepts`) 표의 태그는 모두 `kind`입니다. 다른 이름의 폼은 이름을 `kind`로 바꾸어 묻고, 엔진에는 두 이름을 모두 돌려 결과가 같은지 견줍니다. 엔진이 이름에 따라 달라지면 결함입니다.
- **읽기가 둘이거나 조건이 있는 계산식.** 도구의 계산식은 주소 하나를 읽어 그대로 주거나 자연수를 더하고 곱합니다. `../a + ../b`나 `../n > 3 ? 1 : 2`는 거절합니다.
- **컨테이너의 안을 보고 달리 쓰는 처리기.** 도구의 처리기는 `when`으로 숫자, 글자, 참과 거짓, `null`만 구별합니다. 길이가 3이 될 때까지 행을 더하는 처리기를 적을 수 없습니다.
- **`reset`.** 도구가 거절합니다. 엔진 안에서만 새로 연 폼과 견줍니다(`resetAnswers.workload.test.ts`).
- **가상 그룹.** 도구의 값 목록에 그룹이 없습니다.
- **`watch`, `if`, 부분 초기화, 검증과 외부 오류, 이벤트.** 도구가 묻는 것은 값과 출력뿐이고, `watch`와 `if`는 받지 않습니다. `if`는 같은 뜻의 조건으로 바꾸어 묻습니다(`if-reading`). 나머지는 02를 닫을 때까지 시험과 검토만 확인했습니다. 이 단계에서 그 기능을 고칠 때 도구가 답할 수 있는 것부터 넓힙니다.
- **자연수가 아닌 수.** 음수와 소수를 거절합니다. `"1.5"`처럼 자연수가 아닌 숫자 글자가 있는 폼에서 곱하는 계산식도 거절합니다.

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

## 옛 엔진의 관찰을 기다리는 시험

`equationGraph.test.ts`의 여섯 시험은 `graphObservation`의 `inspect`(다섯)나 `inspectIndex`(하나)를 채우고 기다리지만, 제품에서 부르는 곳이 없습니다. 참조 구현을 지울 때 새 동작을 확인하는 것이 있는지 보고, 없으면 함께 지웁니다.
