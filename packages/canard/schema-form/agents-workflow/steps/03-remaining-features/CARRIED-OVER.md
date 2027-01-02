# 03으로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 틀린 값을 내는 결함은 여기가 아니라 [미룬 결함](KNOWN-DEFECTS.md)에 적습니다.

## 02의 마지막 수정을 확인합니다

**이 단계의 첫 일입니다.** 02를 닫은 뒤의 수정([#769](https://github.com/vincent-kk/albatrion/pull/769))은 아래 셋을 마치지 못하고 올렸습니다. 이 단계의 기능은 모두 이 코드 위에 서므로, 기능을 열기 전에 마칩니다. 나중에 하면 결함이 새 기능 때문인지 이 수정 때문인지 가릴 수 없습니다.

마친 것은 다시 하지 않습니다. 기본 묶음, 화면 묶음(React 19와 18), 플러그인 일곱, 규칙 검사와 타입 검사에 목록에 없는 실패는 `roundFour.rangePanelBrowse` 둘뿐이고, 정답표 206,054개에서 다른 것은 가상 그룹 58개입니다.

### 1. 돌리지 못한 시험

첫 기능을 고치기 전의 코드에서 한 번 돌려 기준으로 삼습니다. `packages/canard/schema-form`에서 실행하고, 실패는 [기대 실패 목록](../../../tools/engine-tests/lists/failing-tests.tsv)과 비교합니다.

- `yarn build`
- `yarn test:workload`, `yarn test:scaling`
- `yarn test:behavior --project storybook`, `yarn test:production`

무거운 묶음은 아래 2의 규칙이 들어오기 전에는 목록에 없는 실패가 없었습니다.

### 2. 검토받지 못한 규칙

"배치는 그 단계 전에 보이던 값이 고릅니다"라는 [규칙](../../../src/core/engine/processes/calculate/processes/settle/wave/DETAIL.md)은 코덱스 검토가 끝난 뒤에 들어왔습니다. 모델과 값을 비교했을 뿐 다른 사람이 읽지 않았습니다. `readShownSource`, `resolveSelection`, `applySelection`, `findWaitingList`, `completeWave`를 보입니다. 모델이 답하지 않는 다음을 묻습니다.

- 파동의 한도에서 멈춘 입력이 아무것도 남기지 않는지 봅니다. 배치를 다시 묻는 일(`askLayout`)과 맡겨 둔 값(`parkedValues`)이 대상입니다.
- 이름을 한 단계 먼저 보였다가 배열이나 글자로 바뀌는 동안 노드, 구독과 입력기의 커서가 이어지는지 봅니다. 시험은 타입이 충돌하는 경우만 확인합니다.
- 숨은 이름의 처리기가 이제 한 번 실행됩니다. 모델의 답과 같지만, 처리기가 폼 밖에 하는 일도 한 번 늘어납니다.

### 3. 필요한지 확인하지 못한 일곱 줄

아래 줄은 하나씩 빼도 폼 23,061개의 결과가 같았고, 이 수정과 관련된 단위 시험 62개도 실패하지 않았습니다. 위의 규칙이 같은 폼을 먼저 풀어 남은 줄로 보이지만 추정입니다. 기본 묶음 전체와 두 정답표로는 확인하지 않았습니다.

| 파일 (`settle/` 아래) | 빼 볼 줄 |
| --- | --- |
| `wave/utils/entry/completeWave.ts` | `isLateRow`인 자리에 `keepPortion`을 부르는 줄 |
| `wave/utils/entry/grantField.ts` | 값을 받은 뒤 `closeNames`를 부르는 줄 |
| `wave/utils/structure/settleFlips.ts` | `closeNames` 앞의 `isContinuing` |
| `wave/utils/structure/selection/applySelection.ts` | `closeNames` 앞의 `state.snapshot.live[next]` |
| `wave/utils/entry/grantEntries.ts` | `readGiven`. 대신 `given.get(id)?.value`를 넘깁니다 |
| `utils/install/installValue/installRows.ts` | `loadedContainers.add(list)` |
| `wave/utils/structure/storeSelections/returnNames.ts` | 배열뿐 아니라 어느 자리가 골라졌어도 객체로 돌아가게 한 조건 |

한 줄씩 빼고 기본 묶음과 두 정답표를 모두 돌립니다. 달라지는 폼이 있으면 가장 작은 폼으로 단위 시험을 더하고, 없으면 그 줄을 지웁니다. `closeNames`의 세 줄은 한 수리의 부분이므로 함께 뺀 것도 견줍니다.

## 통째로 입력받는 컨테이너를 엽니다

자리의 종류는 적용된 선언이 받는 종류, 원본의 종류와 `options.terminal`이 함께 정합니다. 앞의 둘은 이미 함께 봅니다. 한 선언이 여러 종류를 적은 필드와 폼 자신도 종류마다 [자리](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md#노드의-자리)를 두고 값이 고릅니다. `options.terminal`은 아직 보지 않습니다. 조건에 따라 통째로 입력받는 컨테이너도 같은 방법으로, 노드의 자리를 하나 더 두고 노드가 이어지게 하는 길을 먼저 봅니다.

- 켜진 채 터미널로 바뀌면 보이던 자식의 원본을 모아 통째 값으로 넘기고, 돌아오면 다시 나눕니다. 나누는 일(`divideRecord`)은 있지만 모아서 상태에 쓰는 단계가 없습니다.
- 계산식을 가진 컨테이너(`derivedContainer`)를 판정할 답은 표에 있습니다. 모델 도구의 계산식은 객체와 배열을 통째로 읽고 돌려줍니다. 거부를 풀면 정답표의 `givenObjects`와 경계 표의 `container-handlers/formula/`가 바로 비교합니다.
- 언제나 하나의 입력인 필드라도, 다른 선언의 표결이 섞이고 한 형상이 길 65개로 오면 고정 터미널임을 증명하지 않습니다(`WAYS_LIMIT`, [prepare의 계약](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)). 그래서 타입이 없는 자식을 `UNKNOWN_JSON_SCHEMA`로 거부하고, `readOnly`를 적은 객체에 맞지 않는 `LOCK_ON_NON_TERMINAL_OBJECT`를 경고합니다. 길이 64개일 때는 둘 다 없습니다. `options.terminal`을 열면 소비자가 만나므로, 그때 한도를 없애거나 한도를 넘은 필드에 두 검사를 미룹니다.

`options.terminal`의 원인별 수와 재지 않은 것은 [앞선 측정](records/inputs/kinds-bearing/report.md)에 있습니다. 01단계가 끝나기 전의 엔진으로 잰 수이고 그 커밋은 어느 브랜치에도 없으므로, [푸는 패치](records/inputs/kinds-bearing/switches.patch)를 지금 코드에 맞게 옮겨 다시 잽니다.

## 폼 전체를 보는 물음을 지웁니다

가상 그룹은 조건이 없고 처리기나 `$ref`가 있는 폼에서만 열립니다(`Admission.canHoldVirtualGroups`). 가상 그룹이 바른 결과를 내는 데 처리기나 참조가 필요하지는 않습니다. 물음을 "조건이 없는가"로만 바꾸어 두 정답표와 폼 묶음에서 재면 그룹이 있는 폼 34개가 새로 열리고 모두 맞습니다. 적용된 타입이 없는 값을 통째로 보이기(`d9e2ad79f`) 전의 엔진에서 잰 수이므로, 물음을 지울 때 다시 잽니다.

- 02에서 물음을 이렇게 바꾸지 않은 것은 가상 그룹 때문입니다. 그룹의 길이 오류, 객체 칸의 병합과 초기화가 없는데 그룹을 열면, 엔진이 하지 못하는 일을 이름으로 거부하지 못합니다. 그 동작을 먼저 만들고 물음을 지웁니다.
- 물음을 지우면 `unrelatedDeclarations` 시험 둘에 남은 거부 목록도 비웁니다.

## 여는 모양이 스키마의 한도에 닿는지 봅니다

서로를 여러 조건 아래에서 부르는 정의는 새 조합이 끝없이 생기므로, 되풀이한 선언이 30,000개를 넘으면 거부합니다(`REPEAT_LIMIT`, [prepare의 계약](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)). 두 정답표의 폼 가운데 가장 큰 것은 약 3,100개입니다. 한 자리에 여러 타입이나 전략이 서면 틀의 조합이 늘어 같은 폼이 더 많이 셉니다. 컨테이너의 여러 타입과 `options.terminal`을 연 뒤에 `createRepeatCounter`가 세는 수를 정답표에서 다시 재고, 한도의 절반을 넘는 폼이 있으면 한도를 올리기 전에 무엇이 늘었는지 봅니다. 한도는 시간과 메모리(선언 하나에 약 0.2ms와 40KB)로 정한 것입니다.

## 기능을 열 때 검사가 보지 못하는 것

- 필드에 직접 적은 `unsetValue`는 조용히 무시됩니다. `f: {type:'object', properties:{x:{type:'number'}}, controls:{unsetValue:true}}`를 `{f:{x:1}}`로 열면 `f`를 비워야 하지만 `{x:1}`이 남습니다. 구현할 때까지 `controls.unsetValue`로 거부할지 정합니다. 조각에 적은 `unsetValue`와 `resetInteraction`은 각각 `controls.unsetValue`와 `controls.resetInteraction`으로 거부합니다. 두 제어 모두 조각을 담은 필드에 적용합니다. 객체의 조각에서 `unsetValue`가 실행되면 기본 선언의 필드까지 객체 전체를 비웁니다.

검사가 통과해도 다음은 틀린 채 지나갈 수 있습니다. 새 기능이 여기에 닿으면 검사를 먼저 넓힙니다.

- 새로 연 폼이 `rebuiltForms`에서 다르면 목록에 넣기 전에 모델과 비교합니다. 보이는 값이 같다고 넘기면, 다른 폼에서 값이 달라지는 원인을 놓칩니다.

다음 둘은 이 단계에서 확인합니다.

- **`grantEntries`의 마지막 나누기는 `holdEntry`보다 앞이어야 할 수 있습니다.** 지금 `grantEntries`는 나누기를 먼저 합니다. 처리기가 객체 전체를 쓰는 폼까지 견주어도 둘을 바꾸었을 때 2,422개 가운데 달라지는 것이 없었습니다. 객체 전체를 쓰는 계산식을 열 때 순서를 지키는 시험을 더하거나, 그때도 차이가 없으면 순서를 정한 주석을 지웁니다.
- **`strategySelection.handlerTargets.test.ts`의 "open and write child"는 규칙과 다른 결과를 기대합니다.** 터미널을 여는 값과 그 아래의 값을 함께 준 반환을 통째로 거부한다고 적혀 있습니다. [결정](../../behavior/DECISIONS.md#모델)의 "선언되지 않은 이름에 쓰는 주입"에 따르면 쓰지 못한 항목만 버리고, 터미널 아래에 쓴 값은 터미널의 값 안에 들어갑니다. 지금은 `options.terminal`로 거부되어 실패 목록에 있습니다. 그 거부를 풀 때 기대값을 바꿉니다.

## `options.terminal`을 열 때 더 볼 것

- **이 단계보다 먼저 배포하면 지침에 한계를 적습니다.** 패키지의 지침은 1.0.0을 설명하므로 `options.terminal: true`를 쓸 수 있다고 적지만, 엔진은 아직 `UNKNOWN_JSON_SCHEMA`로 거부합니다. `knowledge/arrays-and-scale.md`의 "Terminal vs Branch Strategy"에 있는 두 예시가 모두 이 설정을 씁니다. 이 단계 전에 배포하면 그 문서와 `troubleshooting.md`에 한계를 적고, 열면 이 항목을 지웁니다.
- **판정할 폼이 있습니다.** 한 자리의 주인이 바뀌는 폼 1,277개입니다. 뽑는 방법은 [기록](records/inputs/position-ownership/report.md)에 있고, 모양은 [사례](records/inputs/position-ownership/cases.md)에 있습니다. 일부는 경계 표의 `position-ownership`에 들어 있습니다. 기록의 `union`과 `array` 거부는 02에서 없어졌고, `options.terminal` 거부만 남아 있습니다.
- **노드를 만들 때 전략을 추측하지 않게 합니다.** `bindLifetimeRecord`는 읽기를 손에 든 채로 노드를 먼저 만들고, 뒤이어 진짜 형판과 전략을 붙입니다. 그래서 만드는 순간의 전략은 추측입니다(`fieldNodeFactory`). 조건에 따라 전략이 바뀌는 컨테이너를 열기 **전에** 읽기의 형판과 전략을 만드는 함수에 넘깁니다. 먼저 하지 않으면 추측이 틀린 조합마다 예외가 하나씩 늘어납니다. 실험은 [원칙 검토](../04-code-quality/records/inputs/step-01-reviews/principle-audit.md)의 지적 2이고, 바꾼 내용은 [패치](records/inputs/node-strategy/pass-the-reading.patch)에 있습니다. 앞선 엔진의 것이므로 바꿀 자리를 찾는 데만 씁니다.

## 어느 표도 아직 묻지 않는 폼

처리기와 계산식이 객체, 배열, 글자와 `null`을 읽는 폼에도 모델 도구가 답합니다. 그런데 다음은 표에 폼이 하나도 없어서, 엔진이 틀려도 알려 주는 것이 없습니다. 해당 기능을 열거나 고치기 전에 폼과 답부터 만듭니다.

- **`controls.fields`가 자식에게 준 계산식 가운데 글자나 컨테이너를 읽는 것.** 표에 있는 것은 숫자만 읽습니다. 처리기는 `controls.fields`에 적을 수 없습니다(`UNKNOWN_GROUP_KEY`).
- **자식의 값으로 스스로 터미널이 되는 객체.** `p: {properties: {a: {type: 'number'}}, allOf: [{controls: {active: './a === 1'}, options: {terminal: true}}]}`입니다. `a`가 1이면 `p`가 터미널이 되어 `a`가 필드가 아니게 되므로, 자기 조건의 근거를 없앱니다. 모델은 숫자 1과 2에 답합니다([답](records/inputs/unasked-forms/terminal-by-its-own-number.answers.jsonl)). 1이면 `p`가 터미널로 남습니다. 글자 `"1"`로 열면 정착하지 않습니다([폼](records/inputs/unasked-forms/terminal-by-its-own-number.open.jsonl)). 숫자 1로 읽혀 터미널이 되고, 터미널에서는 원본 `"1"`이 보여 조건이 꺼집니다. 파동의 한도를 1에서 24까지 바꾸어 물어도 모두 정착하지 않는다고 답합니다. 도구가 한도 64로 다시 묻는 동안 제한 시간을 넘기므로 이 폼은 표에 넣지 못합니다. `options.terminal`을 열 때 앞의 두 폼은 표에 넣고, 이 폼은 한도 오류로 입력을 버리는지 시험으로 확인합니다.

다음은 모델 도구(`tools/model-scenes/Answers.lean`)가 받지 못하므로, 폼보다 도구를 먼저 넓힙니다. 모델은 값을 정하고 있습니다.

- **이름이 `kind`가 아닌 태그.** 모델은 태그의 이름이 `kind`일 때만 갈래를 고르므로(`models/Wave/StepWave/Form/Structure/Kind.lean`의 `accepts`) 표의 태그는 `shared-definitions-review`의 `k` 120곳 말고는 모두 `kind`입니다. 다른 이름의 폼은 이름을 `kind`로 바꾸어 묻고, 엔진에는 두 이름을 모두 돌려 결과가 같은지 견줍니다. 엔진이 이름에 따라 달라지면 결함입니다.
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
