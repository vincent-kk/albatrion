# 03. 나머지 기능

## 목표

엔진이 거부하는 나머지 모양을 모두 열고, 모델의 동작을 구현한 코드를 엔진 하나만 남깁니다.

## 범위

01과 02가 맡지 않은 모든 거부 이름을 맡습니다. 이름과 단계의 대응은 [거부 목록](../../../tools/engine-tests/lists/refusals.tsv)에 있습니다. 다음은 이미 엽니다. `omitEmpty`와 `omitTrailingEmpty`, `null`을 받아들이는 객체와 배열, 객체와 배열의 기본값, `prefixItems`만 있는 배열, `items`가 없는 배열, `watch`와 언제나 통째로 입력받는 컨테이너(`options.terminal`)입니다.

02는 폼 전체의 모양을 보는 물음을 하나만 남기고 이 단계에 넘깁니다. 가상 그룹은 조건이 없고 주입이나 `$ref`가 있는 폼에서만 열립니다. 이 단계가 모든 폼에서 열면서 물음을 지웁니다([넘어온 일](CARRIED-OVER.md#폼-전체를-보는-물음을-지웁니다)). 남기면 같은 선언이 폼의 다른 곳에 무엇이 있는지에 따라 열리거나 거부됩니다.

## 작업 순서

조회와 계산은 [03에서 고칠 알고리즘](ALGORITHMS.md)을 따릅니다. 앞 단계가 넘긴 [03으로 넘어온 일](CARRIED-OVER.md)을 먼저 읽습니다. 모델에 답을 묻고 엔진과 견주는 방법, 조각 하나를 하는 순서와 자주 쓰는 명령은 [02의 일하는 방법](../02-gates-with-injection-and-recursion/README.md#일하는-방법)을 그대로 따릅니다. 거기 적힌 `ask.mjs`는 02의 폴더에 있습니다.

이 순서의 이유는 둘입니다. 조건에 따라 바뀌는 터미널과 계산식을 가진 컨테이너는 객체의 원본을 모으고, 나누고, 보호하는 같은 코드를 고치므로 잇달아 하고 설계를 하나로 합니다. 가상 그룹은 값의 계산과 겹치지 않으므로 뒤로 미루어도 다시 고칠 것이 없습니다.

1. **02의 마지막 수정을 확인했습니다.** 모든 기능이 이 코드 위에 섭니다. 돌리지 못했던 묶음(무거운 묶음, 크기 묶음, 스토리북, 프로덕션)에 [목록](../../../tools/engine-tests/lists/failing-tests.tsv)에 없는 실패가 없습니다. 배치 규칙의 [검토](records/inputs/reviews/layout-rule.md)가 찾은 차단 셋을 고쳤습니다. 필요한지 몰랐던 일곱 줄 가운데 여섯은 어느 폼과 시험도 요구하지 않아 지웠고, `installRows`의 한 줄은 `rowsOfArrivingLists.test.ts`가 지킵니다.
2. **통째로 입력받는 컨테이너 가운데 고정된 것(`options.terminal`)을 열었습니다.** 통째인 행과 나뉜 행이 한 튜플에 섞인 배열은 5와 함께 엽니다([규칙](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)). 노드는 읽기가 고른 전략으로 만듭니다. 판정할 폼은 정답표의 `terminals` 묶음과 `terminal-`로 시작하는 이름 있는 폼에 있습니다.
3. **부모가 자식에게 주는 설정(`addressedControl`).** `controls.fields`를 적은 부모의 설정을 대상 필드에 적용합니다. 필드에 직접 적은 설정이 부모의 `controls.fields`를 이깁니다. `active`만은 모두 참이어야 합니다. 부모의 조각에 적은 `controls.fields`도 부모의 것입니다. 출처 `piece-fields`의 216개가 모델의 답을 갖고 있으며, 열 때까지 거부로 셉니다. 조각의 `unsetValue`는 지금 거부하지만 `controls.fields` 안의 것은 이 이름이 가리고 있으므로, 열면서 `controls.unsetValue`로 거부합니다. 그러지 않으면 조용히 무시됩니다.
4. **계산식을 가진 컨테이너와 항목(`derivedContainer`, `derivedItemRoot`).** `derivedContainer`를 열면 호출 수의 시나리오 `loop-discovery`를 비로소 셀 수 있으므로 [`call-counts.tsv`](../02-gates-with-injection-and-recursion/records/inputs/lifted-refusals/call-counts.tsv)에 거부 이름이 적힌 두 칸을 채웁니다. `SCHEMA_FORM_SCALE_RANGE=complete`를 읽는 시험도 이 시나리오 하나뿐입니다(`scaleTable.scaling.test.ts`). 이 시험은 지금 엔진에 없는 계산 단계의 횟수를 세므로, 거부를 풀어도 `measureScenario`가 셀 수 없다는 오류를 던집니다. 호출 수의 시나리오가 같은 것을 확인하면 시험을 지웁니다. `scheduleEquivalence.test.ts`의 여덟 폼은 이 모양이라 거부되며, 열어야 비로소 비교합니다. 제목은 지금 엔진에 없는 계산 순서를 말하므로, 열 때 제목을 폼의 모양으로 바꾸고 기대 실패 목록의 행을 지웁니다.
5. **조건에 따라 방식이 바뀌는 컨테이너(`options.terminal`)와, 통째인 행과 나뉜 행이 섞인 튜플.** 방식이 바뀌어도 필드와 핸들은 그대로입니다.
6. **가상 그룹(`virtualGroup`).** Vincent가 확정한 축소 계약을 따릅니다. 튜플, 순서가 있는 구성원 쓰기, 지우기, 길이 오류 거부, 초기화, 노드 설정과 그룹 자체의 감시를 구현합니다. 조건이 없고 `inject`나 `$ref`가 있는 폼에서는 튜플, 구성원 쓰기와 지우기가 이미 되고, 길이 오류의 거부, 객체 칸의 병합과 초기화가 되지 않습니다([결함](KNOWN-DEFECTS.md)). 그룹의 `default`, `derived`, `inject`와 `required`에 넣은 그룹 이름은 스키마 작성 오류로 처리합니다. 모델 도구는 폼의 루트에 있는 그룹에 쓰고 지우는 입력(`virtual`, `clearVirtual`)에만 답하므로, 나머지는 결정 목록과 [가상 그룹 장면](records/inputs/vgroup-points/REPORT.md)으로 판정합니다.
7. **나머지(`controls.resetInteraction`, `options.propertyOrder`, `forbidding` 등).** 거부 목록에서 이 단계가 맡은 이름이 모두 없어질 때까지 엽니다.
   - `forbidding`은 다른 선언이 있는 필드의 자리에 `false`를 더한 스키마입니다. `{properties: {x: {type: 'string'}}, allOf: [{properties: {x: false}}]}`가 그렇습니다. `false`만 적은 필드는 타입이 없어 `UNKNOWN_JSON_SCHEMA`로 거부하고, `items: false`는 이미 엽니다. 준비 단계의 `buildContribution.ts`가 표시하며, 실패 목록에 49줄이 있습니다. 시험은 `validation.false-schema-*`와 `validation.route-*`입니다.
   - `controls.resetInteraction`은 실패 목록에 58줄이 있습니다. 규칙은 [`calculate`의 계약](../../../src/core/engine/processes/calculate/DETAIL.md)에 있습니다.
8. **미룬 결함을 모두 고칩니다.** [목록](KNOWN-DEFECTS.md)을 비웁니다.
9. **참조 구현을 지웁니다.** 앞의 일을 모두 마치고 엔진이 장면과 정답표를 모두 통과하면 `step-reference`, `differential-probe`와 `wave-reference`를 지웁니다. 여기에 기대던 시험 가운데 새 동작을 확인하는 것은 장면이나 정답표로 옮기고, 옛 규칙만 확인하는 것은 지웁니다. 실패 목록에는 세 폴더 밖의 `DECIDED` 26줄과 `OBSERVATION` 6줄도 있고, 거의 모두 참조 구현과 견주는 시험입니다. 거부를 모두 풀어도 이 줄은 남으므로 이때 함께 정리합니다. 먼저 지우면 남은 결함의 원인을 찾기 어려워집니다.

모양을 열 때마다 그 모양을 쓰는 무작위 폼을 [정답표](../00-floor/WAVE-ENGINE.md#정답표를-다시-뽑는-방법)에, 크기 시나리오를 [호출 수](../../tools/README.md#call-counts)에 더합니다.

## 통과 조건

- [기대 실패 목록](../../../tools/engine-tests/lists/failing-tests.tsv)에 단계가 `03`인 행이 없습니다.
- 스키마가 잘못된 폼 말고는 엔진이 거부하는 폼이 없습니다.
- 02가 남긴 예외 하나가 없어지고, 폼 전체의 모양으로 선언을 열거나 거부하는 표시가 없습니다.
- `antd5`와 `antd6` 플러그인의 `roundFour.rangePanelBrowse.test.tsx`가 모두 통과합니다. 가상 그룹을 거부하여 각각 1개가 실패합니다. 통과하면 [시험 규칙](../../../../../../TESTPOLICY.md#reading-a-red-ci)에서 이 둘을 지웁니다.
- 미룬 결함의 목록이 비어 있고, 모델의 동작을 구현한 코드는 엔진 하나입니다.
- 이월 요청([CARRIED-OVER.md](CARRIED-OVER.md))이 비어 있습니다.
- [파동 엔진의 평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)을 모두 통과합니다. 이 단계를 닫을 때 모든 시험 묶음을 한 번 실행합니다.

## 결정이 필요한 사항

모델과 결정 목록에 답이 없는 폼은 실제 폼과 값으로 Vincent에게 보여 줍니다. 구성원 필드에 둘 데이터를 `period` 그룹에 지정한 사례의 작성 오류 6개는 확정되어 있습니다.

그룹이 꺼진 구성원의 칸에 준 값은 모델의 답을 따릅니다. 모델은 그룹에 쓰는 일을 구성원의 병합으로 다룹니다. `k`가 `on === 1`일 때만 보이는 그룹 `[a, k]`를 `{"a":"x","k":2,"on":0}`으로 열고 `["q", 3]`을 쓰면 전체 값은 `{"a":"q","k":3,"on":0}`이고, `on`을 1로 바꾸면 `k`는 2입니다. [비활성 필드의 보관값](../../behavior/DECISIONS.md#선언-노드-타입과-전략) 결정과 같고, 구성원이 3을 보관한다고 적은 `core/engine/DETAIL.md`와 다르므로 그룹을 열 때 계약을 고칩니다. 가상 그룹에 관한 `core/engine/DETAIL.md`의 절에는 그룹의 `default`, `derived`, `inject`와 없앤 설정인 `unset` 정책도 남아 있으므로, 그룹을 열 때 함께 고칩니다.

어느 동작이 맞는지 정하지 않은 값이 둘 있습니다. 숫자 앞뒤의 특수 공백을 받을지와, 빈칸이 있는 튜플의 자리를 선언한 것으로 볼지입니다. 장면은 [열린 질문](../../behavior/OPEN-QUESTIONS.md)에 있습니다. 두 값에 닿는 기능을 열기 전에 묻습니다.

한 파동에서 필드를 비우는 일과 쓰는 일이 만날 때도 정해져 있지 않습니다. `f`의 `controls.unsetValue`가 참이 되는 파동에 처리기가 `/f`에 5를 주면 비울지 5를 둘지입니다. 모델에는 `unsetValue`가 없습니다.

루트에 준 외부 오류는 그 오류가 가리키는 행을 지운 뒤에도 `globalErrors`에 남습니다. `/rows/1/x`의 오류를 루트에 주고 둘째 행을 지우면 그렇습니다. 소비자가 오류를 교체할 때까지 두는 것이 맞는지 묻습니다.

옛 기대값으로 보이지만 거부 때문에 실행하지 못한 시험이 둘 있습니다. `settle.array-candidate-source-preservation-tail-scope.test.ts`의 `terminal=true` 네 사례는 꺼진 행의 출력을 `{}`나 `[]`로 기대하고, `createMoveReplayScene`의 `terminal-null` 장면은 배열에 없는 셋째 행을 기대합니다. 둘 다 `options.terminal`을 열 때 [컨테이너](../../behavior/DECISIONS.md#입력값-수용) 결정과 맞는지 확인합니다.

## 입력 자료

- [02를 닫는 기록](../02-gates-with-injection-and-recursion/records/CLOSING.md): 연 것, 검토의 결과와 평가하지 않은 것입니다.
- [지원 판정 연구](records/inputs/admission-one/REPORT.md) 및 조합표와 규칙이 있는 [02단계](../02-gates-with-injection-and-recursion/README.md#inputs)
- [가상 그룹 장면](records/inputs/vgroup-points/REPORT.md) · [가상 그룹 조사](records/inputs/vgroup-census/REPORT.md)
- [작업 항목별 테스트 근거](../00-floor/records/WORK-ITEM-COVERAGE.md) · [결정 원본](../../archive/task/decisions.md) · [기록 폴더](records/)
