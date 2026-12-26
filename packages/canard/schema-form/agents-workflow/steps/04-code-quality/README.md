## 목표

Vincent가 별도로 진행하는 코드 품질 작업에 근거와 완료 기준을 제공합니다.

## 범위

두 번째 품질 검사, 단일 지원 판정 연구, 첫 구조 검토를 입력으로 사용합니다. 과거 자료에 있는 옛 경로 전용 `settle/propagation/react/` 주입 계층과 동일 그래프를 만들던 컴파일러 세 개는 중복의 근거입니다. 00단계에서 제거한 컴파일러 두 개와 병용 코드는 품질 검사를 위해 되살리지 않습니다. 남은 소스의 수정 범위와 순서는 Vincent가 정합니다. 네 컴파일 경로를 하나로 합치는 일은 기능을 여는 방법이므로 [02](../02-gates-with-injection-and-recursion/README.md)에서 합니다.

## 작업 순서

Vincent는 “야 때려쳐 코드품질 따로 한다. 집어치우고, 기능이랑 비효율 속도만 잡아라. 불필요한 방문 등 전반부 단계에서 추가된 비효율만 대상이다.”라고 정했습니다. 아래 기록을 별도 작업의 입력으로 제공합니다.

## 통과 조건

[기대 실패 목록](../../../tools/engine-tests/lists/failing-tests.tsv)에서 단계가 `04`인 행이 있으면 모두 통과해야 합니다.

- 과거 조사에서 위치 1,616곳 중 규칙을 확인할 수 없는 분기가 238개였습니다. 기능 분기 186개와 모양 분기 52개입니다. 남는 모든 분기는 규칙을 가리켜야 합니다.
- 두 번째 검토는 다시 작성할 부분 11곳과 조건절 수정의 원인을 적습니다. 첫 검토는 근원에서 고친 12건, 조건절로 고친 6건, 결정이 반복된 그룹 12개를 셌습니다. 두 번째 검토는 새로 중복한 결정의 그룹 8개를 기록합니다. 남아 있는 수정은 원인에서 규칙을 따르고, 결정은 정의 하나로 구현해야 합니다. BR9 이후 조건절 수정의 새 총계는 없습니다.
- 과거 인벤토리에서 레코드 4개에 필드 243개가 있었고, 분류하지 못한 항목은 `Graph.contractGates` 1개였습니다. 완료 기준은 미분류 필드 0입니다.
- 린트, 파일 한도, 분기 20개를 넘는 함수, 중복, 가져오기 위반과 순환은 각각 0입니다. 린트 밖의 항목을 세는 도구는 이 단계에서 정합니다. 이 수치를 유지하고 위의 구조 항목은 소스 인벤토리에서 따로 확인합니다.

## 남은 일

새 엔진만 남긴 상태에서 분기, 조건절 수정, 중복과 상태를 다시 확인합니다. 옛 경로와 중복 컴파일러는 과거 보고서에서 구조 문제의 근거로만 사용합니다.

엔진을 지키는 검사의 코드도 정리합니다. 경로는 `src/core/engine/` 아래에서 파일 이름으로 찾습니다.

- 폼을 만드는 호출이 `openAnswerForm.ts`와 `judgeModelAnswer.ts`에 겹치고, 쓰지 않는 `reads: []`와 폼의 타입을 여러 파일이 따로 적습니다.
- `stoppedInputs.test.ts`의 준비 한도가 60초라 준비가 느려져도 드러나지 않습니다.
- `rebuiltForms.workload.test.ts`에서 알려진 차이의 원인은 주석이라 틀려도 실패하지 않습니다.
- `stoppedInputs.workload.test.ts`는 모든 폼이 난수 하나를 함께 써서, 폼 하나가 늘면 뒤의 폼에서 멈추는 자리가 바뀝니다.
- `listUncoveredOutputs.ts`와 `stopInputs.ts`는 내보내는 함수와 이름이 다르고, `stopRecordedInputs.ts`와 `listSettlementDifferences.ts`의 보조 함수는 여덟 줄을 넘습니다.
- `scheduleEquivalence.test.ts`의 제목과 `scheduleObservation.ts`의 `certificateSizes`, `substituted`는 지금 엔진에 없는 계산을 말합니다. 제목은 [03](../03-remaining-features/README.md)에서 바꿉니다.

배치를 바꾸는 파동의 코드(`processes/calculate/processes/settle/`)에 남은 중복도 정리합니다.

- 자리의 아래가 읽히기 시작하거나 멈출 때 그 아래의 독자를 대기시키는 일을 `storeSelections.ts`, `relive.ts`와 `revealScope.ts`가 따로 합니다. 하나를 빠뜨리면 조건이 옛 판정으로 남습니다.
- 한 주소의 모든 출현을 나열하는 식이 `twins ?? [state.local[id]]`와 `twins ?? []`의 두 모양으로 일곱 곳에 있습니다. 뒤의 것은 선택이 없는 고정 필드를 건너뛰므로, 바꿔 써도 오류 없이 자리를 빠뜨립니다.
- `relive.ts`의 `readMember`는 `readUnownedValue/readMember.ts`를 다시 적은 것입니다.
- `completeWave.ts`의 `queueUnread`는 기다리는 자식만이 아니라 이미 판정한 자식까지 모두 다시 대기시킵니다.
- `unanswered-areas/`, `rebuiltForms`와 `stoppedInputs`의 시험은 비교한 수를 이름 있는 폼까지 합해 고정합니다. 폼을 더할 때마다 고치는 수라, 비교하는 폼이 줄어도 알아채기 어렵습니다. 무작위 폼의 수만 고정하고 나머지는 목록의 길이에서 구합니다.
- 스키마를 만드는 같은 보조 함수가 `wave/__tests__`의 여러 파일에 있습니다.

## 결정이 필요한 사항

품질 작업의 범위와 순서는 Vincent가 정합니다. 보고서는 해당 판단의 입력입니다.

## 입력 자료

- [두 번째 품질 검사](records/inputs/quality-gate-2/REPORT.md) · [분기 1부](records/inputs/quality-gate-2/branches.tsv) · [분기 2부](records/inputs/quality-gate-2/branches-part-2.tsv) · [필드](records/inputs/quality-gate-2/fields.tsv)
- [지원 판정 연구](../02-gates-with-injection-and-recursion/records/inputs/admission-one/REPORT.md) · [첫 구조 검토](records/inputs/accretion-review/REPORT.md) · [예산 보고 수정](../../records/gates-br9/BR9-report.md)
- 인계 · [결정 원본](../../archive/task/decisions.md) · [기록 폴더](records/)
