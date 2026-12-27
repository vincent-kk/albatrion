# 01. 조건 후반부

## 목표

조건만 쓰는데도 거부하는 폼을 엽니다.

## 범위

배열의 자리를 읽는 식을 거부하던 네 이름(`position-container`, `position-gated-chain`, `position-reader-inside`, `position-feeds-items`)을 맡았고 모두 열었습니다. 다음은 맡지 않습니다.

- 조건이 주입, `$ref`, 재귀와 함께 있는 폼과, 조건 없이 `allOf`나 `discriminator`만 쓰는 폼은 02에서 엽니다.
- 조건에 따라 통째로 입력받는 방식으로 바뀌는 컨테이너(`options.terminal`)는 03에서 엽니다.

직접 적은 `active`(함수 호출과 `typeof`처럼 읽는 곳을 미리 알 수 없는 식을 포함합니다), 조건이 걸린 `allOf`, `if`, `active`가 있는 `oneOf`와 `anyOf`, 배열 항목 안의 조건, 배열의 자리를 읽는 식과 서로를 읽는 조건을 엽니다. 조건, 계산식, `visible` 같은 설정, `watch`와 주입 함수의 루트 조회는 필드가 없는 경로에서도 [같은 값을 읽습니다](../../behavior/DECISIONS.md).

## 작업 순서

이 단계가 고른 조회와 계산은 [01의 알고리즘](ALGORITHMS.md)에 있습니다.

### 먼저 고칠 값

엔진은 한 파동에 나타나고 사라지는 자리의 값을 [세 규칙](../../../src/core/engine/processes/calculate/processes/settle/wave/DETAIL.md#첫-읽기)으로 정합니다. 새 모양을 열 때 규칙이 닿으면 그 규칙의 시험에 모양을 더합니다. 보이는 값은 `rowsWithoutField.test.ts`, 나타나는 때는 `waitingChildren.test.ts`, 값을 받는 선언은 `leavingValues.test.ts`입니다.

- 값마다 누가 받는지를 표시하는 [방법](inputs/leaving-values.attempt.patch)은 쓰지 않습니다. 갈래와 함께 코드가 113줄 늘고 정답표의 `nests 803`이 틀립니다. 그 방법을 시도할 때 쓴 폼과 모델의 답은 [따로 적었습니다](inputs/leaving-values.forms.jsonl).
- 행의 조건이 같은 입력에서 함께 나타나는 기본값을 읽는 폼은 [정답표](../00-floor/WAVE-ENGINE.md#정답표를-다시-뽑는-방법)의 `enterings`로 확인합니다.

### 거부하던 폼 열기

네 모양을 한 규칙으로 엽니다. 주소를 있는 필드와 행을 따라 갈 수 있는 데까지 가고, 나머지는 거기 보이는 값 안에서 걷습니다([위치 읽기](../../../src/core/engine/processes/calculate/processes/settle/DETAIL.md)). 이름은 시험과 기록에서 모양을 가리킬 때 씁니다.

1. **조건을 지나 배열의 자리를 읽는 식(`position-gated-chain`).** 배열이나 행에 조건이 있을 때 그 자리의 값을 읽는 조건입니다. `items`가 없는 배열과 `prefixItems`만 있는 배열에서도 조건이 출력 설정으로 다듬은 값을 읽습니다.
2. **자리 전체나 자리의 선언되지 않은 키를 읽는 식(`position-container`).** `../rows/0 === undefined`와, 행이 선언하지 않은 `u`를 읽는 `../rows/0/u === 1`입니다.
3. **행이 자기 배열의 자리를 읽는 식(`position-reader-inside`).** 행 안의 식이 `/rows/0/v`를 읽는 폼입니다.
4. **자리의 값이 배열의 모양을 정하는 폼(`position-feeds-items`).** 모델처럼 순서를 미리 정하지 않습니다. 파동마다 다시 계산해 정착하거나 파동 한도에서 입력을 버립니다.

모양을 열 때마다 그 모양을 쓰는 무작위 폼을 [정답표](../00-floor/WAVE-ENGINE.md#정답표를-다시-뽑는-방법)에, 크기 시나리오를 [호출 수](../../tools/README.md#call-counts)에 더합니다. 모델이 답을 주지 않는 식은 추측하지 않고 스키마, 초기값과 입력을 적어 보고합니다.

### 닫기 전에 고칠 것

이 단계가 여는 폼의 결함과, 이 단계가 만든 비용입니다. 고치면 행을 지우고, 결함 목록에 있는 것은 그 행도 함께 지웁니다. 닫을 때 비어 있어야 합니다.

| 고칠 것 | 근거 |
| --- | --- |
| 배열이 가진 자리에서 기다리는 원본 | 배열이 자리를 가지는 동안 필드의 원본은 묶어서 따로 둡니다. 그 원본이 객체나 배열이면 첫 배치의 조건이 그 아래를 읽지 못합니다. 행의 값을 자기 칸(`held`)에 두어 원본이 제자리에 남게 합니다. 준비한 것은 [옮길 때 달라질 곳](../04-code-quality/records/inputs/one-owner/step-01-rows-move.md)에 있습니다. |
| 한 행 안의 배열 전체를 읽으면 다른 행의 배열도 출력을 만드는 것 | `produced`가 인스턴스가 아니라 템플릿의 표시입니다([검토](../05-speed/records/inputs/step-01-undo-cost/report.md)). |
| 시험이 모르는 갈래 여섯 | `readStanding`의 `replaced`, `isDeclaredPlace`, `isShownParent`, `isOffered`의 `findLiveTwin`, `findFormer`의 조건과 `hasForgotten`입니다. 함께 빼도 달라지는 폼과 시험이 없습니다([검토](../04-code-quality/records/inputs/step-01-reviews/review-structure-end.md) 3절). |
| 끝난 행이 보이던 것을 따로 적는 기록(`retired`) | 스냅숏에서 읽을 수 있습니다. 근거는 위와 같습니다. |

## 통과 조건

- [기대 실패 목록](../../../tools/engine-tests/lists/failing-tests.tsv)에 단계가 `01`인 행이 없습니다.
- 정답표와 판정 장면에 위의 거부 이름으로 거부하는 폼이 없습니다.
- [먼저 고칠 값](#먼저-고칠-값)의 폼이 모두 모델과 같고, 미룬 결함의 행이 지워졌습니다.
- [닫기 전에 고칠 것](#닫기-전에-고칠-것)이 비어 있습니다.
- [파동 엔진의 평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)을 예외 없이 통과합니다.

## 기록에서 쓰는 이름

입력 자료와 [작업 항목별 테스트 근거](../00-floor/records/WORK-ITEM-COVERAGE.md)는 옛 계산에 맞춘 여덟 작업의 이름을 씁니다. 지금은 다음과 같이 나뉩니다.

| 이름 | 옛 작업 | 지금 |
| --- | --- | --- |
| GB1 | 템플릿 경계를 넘는 읽기의 순위 | 파동 계산에는 순위가 없습니다. 거부도 없앴습니다. |
| GB2 | 항목이 자기 값을 읽는 선택 | 엽니다. `discriminator`만 쓰는 폼은 02에서 엽니다. |
| GB3 | 배열 자리의 값 읽기 | 엽니다. |
| GB4 | 컨테이너, 미선언 키와 조건 체인 | 1번과 2번으로 열었습니다. |
| GB5 | 조건이 있는 순환과 시도 한도 65 | 파동 한도가 대신합니다. |
| GB6 | 구성원이 바뀌는 자리의 되먹임 | 3번과 4번으로 열었습니다. |
| GB7 | 컨테이너의 전략 전환 | 03입니다. |
| GB8 | 선택이 핸들러를 연결하는 규칙 | 02입니다. |

## 결정이 필요한 사항

지금은 없습니다.

## 입력 자료

옛 계산의 기록이므로 폼의 모양만 참고하고 기대값은 쓰지 않습니다.

- [후반부 분할 보고서](records/inputs/gb-cut/REPORT.md) · [거부 집계](records/inputs/gb-cut/refused.tsv)
- [조건 순환 사례](records/inputs/cyc-open/REPORT.md) · [예산 체크포인트 사례](records/inputs/budget-leaves/REPORT.md)
- [후반부 메모](../../archive/task/payment-3.notes.md) · [위치 규칙](../../archive/task/position-readers-rule-v7.md) · [기록 폴더](records/)
