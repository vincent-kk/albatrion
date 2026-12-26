# 01. 조건 후반부

## 목표

조건만 쓰는데도 거부하는 폼을 엽니다.

## 범위

거부 이름 `position-container`, `position-gated-chain`, `position-reader-inside`, `position-feeds-items`를 맡습니다. 다음은 맡지 않습니다.

- 조건이 주입, `$ref`, 재귀와 함께 있는 폼과, 조건 없이 `allOf`나 `discriminator`만 쓰는 폼은 02에서 엽니다.
- 조건에 따라 통째로 입력받는 방식으로 바뀌는 컨테이너(`options.terminal`)는 03에서 엽니다.

직접 적은 `active`(함수 호출과 `typeof`처럼 읽는 곳을 미리 알 수 없는 식을 포함합니다), 조건이 걸린 `allOf`, `if`, `active`가 있는 `oneOf`와 `anyOf`, 배열 항목 안의 조건, 배열 자리의 값 하나를 읽는 식과 서로를 읽는 조건은 이미 엽니다. 조건, 계산식, `visible` 같은 설정, `watch`와 주입 함수의 루트 조회는 필드가 없는 경로에서도 [같은 값을 읽습니다](../../behavior/DECISIONS.md).

## 작업 순서

조회와 계산은 [01에서 고칠 알고리즘](ALGORITHMS.md)을 따릅니다.

### 먼저 고칠 값

엔진은 한 파동에 나타나고 사라지는 자리의 값을 [세 규칙](../../../src/core/engine/processes/calculate/processes/settle/wave/DETAIL.md#첫-읽기)으로 정합니다. 새 모양을 열 때 규칙이 닿으면 그 규칙의 시험에 모양을 더합니다. 보이는 값은 `rowsWithoutField.test.ts`, 나타나는 때는 `waitingChildren.test.ts`, 값을 받는 선언은 `leavingValues.test.ts`입니다.

- 값마다 누가 받는지를 표시하는 [방법](inputs/leaving-values.attempt.patch)은 쓰지 않습니다. 갈래와 함께 코드가 113줄 늘고 정답표의 `nests 803`이 틀립니다. 그 방법을 시도할 때 쓴 폼과 모델의 답은 [따로 적었습니다](inputs/leaving-values.forms.jsonl).
- 행의 조건이 같은 입력에서 함께 나타나는 기본값을 읽는 폼은 [정답표](../00-floor/WAVE-ENGINE.md#정답표를-다시-뽑는-방법)의 `enterings`로 확인합니다.

### 거부하는 폼 열기

1. **조건을 지나 배열의 자리를 읽는 식을 엽니다(`position-gated-chain`).** 배열이나 행에 조건이 있을 때 그 자리의 값을 읽는 조건입니다. `items`가 없는 배열과 `prefixItems`만 있는 배열에서도 조건이 출력 설정으로 다듬은 값을 읽게 합니다.
2. **자리 전체나 자리의 선언되지 않은 키를 읽는 식을 엽니다(`position-container`).** `../rows/0 === undefined`와, 행이 선언하지 않은 `u`를 읽는 `../rows/0/u === 1`입니다.
3. **행이 자기 배열의 자리를 읽는 식을 엽니다(`position-reader-inside`).** 행 안의 식이 `/rows/0/v`를 읽는 폼입니다.
4. **자리의 값이 배열의 모양을 정하는 폼을 엽니다(`position-feeds-items`).** 지금은 계산 순서를 정할 수 없다는 이유로 거부합니다. 모델은 순서를 미리 정하지 않습니다. 파동마다 다시 계산해 정착하거나 파동 한도에서 입력을 버립니다.

모양을 열 때마다 그 모양을 쓰는 무작위 폼을 [정답표](../00-floor/WAVE-ENGINE.md#정답표를-다시-뽑는-방법)에, 크기 시나리오를 [호출 수](../../tools/README.md#call-counts)에 더합니다. 모델이 답을 주지 않는 식은 추측하지 않고 스키마, 초기값과 입력을 적어 보고합니다.

이 단계의 코드가 지키거나 밝혀야 할 것입니다. 00의 평가에서 찾았습니다.

- 모델이 답하지 않는 영역(관계없는 데이터를 더하기, 배열 기본값, 식 안에서 폼에 쓰기, 배열의 `source`)은 `src/core/engine/__tests__/unanswered-areas/`가 정답표의 폼을 바꿔 비교합니다.
- 새로 연 모양이 `rebuiltForms`에서 다르면 목록에 넣기 전에 모델과 비교합니다. 보이는 값이 같은 폼만 보고 넘기면 다른 폼에서 값이 달라지는 원인을 놓칩니다.
- 검사가 통과해도 다음은 틀린 채 지나갈 수 있습니다. 새 기능이 여기에 닿으면 검사를 먼저 넓힙니다.
  - `stoppedInputs`가 쓰는 `captureForm.ts`는 멈춘 직후의 비교에서 다음을 알리지 않습니다. 얼리지 않은 그래프 표의 변경, 선언되지 않은 키의 틀린 캐시(`extrasSrc`, `extrasList`), `ownRecords`, `count`나 `heap`이라는 키를 가진 객체의 내부 변경, `childLayouts`, 연산이 시작되기 전에 저널에 적힌 항목입니다. 이런 것이 남으면 버린 입력이 뒤의 입력의 값을 바꿀 수 있습니다.
  - `stoppedInputs`는 함수의 입구에서만 멈추므로 내보내지 않은 함수와 컴파일된 클로저의 입구에서는 멈추지 않습니다. 첫 입력이 `update`인 폼도 없고, 두 번째 입력부터는 `settleBaseline` 뒤에서도 멈추지 않습니다. 이런 자리에서 던진 오류가 폼을 반쯤 바뀐 채로 남겨도 알 수 없습니다.
- `grantEntries`의 마지막 나누기는 `holdEntry`보다 앞이어야 할 수 있습니다. 순서가 정하는 표시(`ownRecords`)는 규칙이 객체 전체를 쓸 때만 읽히고, 지금은 그런 폼을 거부하므로 바꿔도 달라지는 폼이 없습니다. 객체 전체를 쓰는 계산식이나 조건이 있는 폼의 주입을 열 때(02, 03) 순서를 지키는 시험을 더합니다.
- 행 안의 식이 배열의 자리를 읽게 되면(3번) 위치 셀이 행과 함께 끝납니다. 지금 셀은 행보다 오래 산다고 보고, 지운 행의 셀을 `watch`와 독자 목록에서 빼지 않습니다.
- 조건을 순위가 낮은 읽기보다 먼저 대기시키면 잡아내는 시험이 없습니다. 조건의 읽기를 고칠 때 함께 넣습니다.
- `touchRowReaders`가 부르는 `touchTwinReaders` 한 줄은 지워도 달라지는 시험과 무작위 폼이 없었습니다. 행의 읽기를 고칠 때 필요한 줄인지 밝히고, 필요하면 시험을 더하고 아니면 지웁니다.

## 통과 조건

- [기대 실패 목록](../../../tools/engine-tests/lists/failing-tests.tsv)에 단계가 `01`인 행이 없습니다.
- 정답표와 판정 장면에 위의 거부 이름으로 거부하는 폼이 없습니다.
- [먼저 고칠 값](#먼저-고칠-값)의 폼이 모두 모델과 같고, 미룬 결함의 행이 지워졌습니다.
- [파동 엔진의 평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)을 통과합니다.

## 기록에서 쓰는 이름

입력 자료와 [작업 항목별 테스트 근거](../00-floor/records/WORK-ITEM-COVERAGE.md)는 옛 계산에 맞춘 여덟 작업의 이름을 씁니다. 지금은 다음과 같이 나뉩니다.

| 이름 | 옛 작업 | 지금 |
| --- | --- | --- |
| GB1 | 템플릿 경계를 넘는 읽기의 순위 | 파동 계산에는 순위가 없습니다. 남은 거부는 5번입니다. |
| GB2 | 항목이 자기 값을 읽는 선택 | 엽니다. `discriminator`만 쓰는 폼은 02에서 엽니다. |
| GB3 | 배열 자리의 값 읽기 | 엽니다. |
| GB4 | 컨테이너, 미선언 키와 조건 체인 | 2번과 3번입니다. |
| GB5 | 조건이 있는 순환과 시도 한도 65 | 파동 한도가 대신합니다. |
| GB6 | 구성원이 바뀌는 자리의 되먹임 | 4번과 5번입니다. |
| GB7 | 컨테이너의 전략 전환 | 03입니다. |
| GB8 | 선택이 핸들러를 연결하는 규칙 | 02입니다. |

## 결정이 필요한 사항

지금은 없습니다.

## 입력 자료

옛 계산의 기록이므로 폼의 모양만 참고하고 기대값은 쓰지 않습니다.

- [후반부 분할 보고서](records/inputs/gb-cut/REPORT.md) · [거부 집계](records/inputs/gb-cut/refused.tsv)
- [조건 순환 사례](records/inputs/cyc-open/REPORT.md) · [예산 체크포인트 사례](records/inputs/budget-leaves/REPORT.md)
- [후반부 메모](../../archive/task/payment-3.notes.md) · [위치 규칙](../../archive/task/position-readers-rule-v7.md) · [기록 폴더](records/)
