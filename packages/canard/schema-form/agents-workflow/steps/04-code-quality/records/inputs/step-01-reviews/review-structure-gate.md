# step-01-gate 코드 검토 (fab11bc8b..9b01ffae3)

**판정: 먼저 고칠 것이 있습니다(fix first).** 제품 코드의 동작이나 구조에서 다음 조각을 막는 결함은 찾지 못했습니다. 먼저 고칠 것은 셋이며, 다음 조각의 판정 도구 둘과 사실과 다른 문서 문장 하나입니다. 나머지 일곱은 04단계로 미뤄도 됩니다.

경로는 packages/canard/schema-form 기준이고 줄 번호는 9b01ffae3의 것입니다. `CG`는 src/core/engine/processes/calculate/processes/prepare/utils/compileGraph/utils입니다.

## 다음 조각 전에 고칠 것

### 1. comparePlays의 예외가 필요 없는 비교에도 적용됩니다
- 위치: src/core/engine/__tests__/unanswered-areas/fixtures/comparePlays.ts:55-62, 87-98
- 내용: "폼 옆에 데이터를 더하면 버려지던 입력이 실제 입력이 되어 실패를 한 번 더 보고한다"는 예외를 모든 호출자가 받습니다. 이 이유는 한쪽에만 데이터를 더하는 unrelatedData와 arrayDefaults에만 맞습니다. writesFromExpressions의 두 비교는 양쪽 폼이 같습니다.
- 실행: 예외를 끄면 unrelatedData와 arrayDefaults만 실패하고, writesFromExpressions의 두 시험은 그대로 통과합니다.
- 비용: 조건 안의 쓰기 때문에 엔진이 실패를 한 번 더 보고해도 이 검사는 통과합니다. 이번에 처음으로 실제 폼 3,209개를 비교하게 된 검사입니다.
- 가장 작은 수정: 예외를 인자로 받고, 데이터를 더하는 두 시험만 넘깁니다.

### 2. openAnswerForm이 BudgetExceeded를 삼키는 이유가 사실과 다릅니다
- 위치: src/core/engine/__tests__/fixtures/openAnswerForm.ts:41-46
- 내용: 주석은 "정착하지 않는 폼이며, 뒤따르는 불러오기도 다시 버린다"고 합니다.
- 실행: 이 예외에 닿는 폼은 조건 쓰기 시험의 `outputs 47` 하나이고, 두 번의 재생에서 모두 닿습니다. 불러오기는 실패 없이 정착하여 `{"s":"","o":{"n":1},"r":[]}`를 냅니다. 예외를 빼면 이 시험이 실패합니다.
- 비용: 불러오기 전의 컨텍스트 입력이 한도를 넘는 사실이 두 재생에서 함께 가려집니다. 어느 시험도 이 실패가 맞는지 판정하지 않으며, 주석은 판정할 필요가 없다고 잘못 알려 줍니다.
- 가장 작은 수정: 주석을 사실대로 고치고, 불러오기 전의 이 입력이 실패하는 것이 맞는지 모델에 묻습니다. 컨텍스트를 폼을 만들 때 넘기면 별도 입력과 예외가 모두 필요 없어집니다. 함수가 호출될 때 루트를 읽게 하면 됩니다.

### 3. "값이 달라졌을 때만 다시 판정한다"는 문장이 사실과 다릅니다
- 위치: docs/agents/skills/schema-form-skill/knowledge/expressions.md:99, src/core/engine/processes/calculate/processes/settle/DETAIL.md:25
- 내용: 꺼진 조상이나 바깥 조건이 다시 켜지면, 적힌 경로의 값이 그대로여도 조건을 다시 부릅니다. decideBoundGate.ts:30-36은 전제 조건이 거짓이면 기억한 사실을 지웁니다.
- 실행: 부모를 끄고 켜기를 되풀이하면 `@.isOpen()`의 누적 호출 수는 1, 1, 2, 2, 3입니다. 부모가 꺼진 사이 바깥 상태가 바뀌면, 부모를 켤 때 조각의 필드가 꺼집니다. 문서의 "keeps its last answer"와 다릅니다.
- 비용: 패키지에 실려 나가는 안내서가 틀린 약속을 하고, 다음 조각은 이 계약을 근거로 조건의 읽기를 고칩니다. .changeset/schema-form-engine-and-schema-keys.md:57은 표시 규칙에 대해 "when the field that hosts it takes a new lifetime"을 이미 적고 있습니다.
- 가장 작은 수정: 두 문장에 "조건이 놓인 필드나 그 조건을 둘러싼 조건이 다시 켜질 때"를 더합니다. 이번에 더한 변경 기록의 문장은 "only that state changes"로 한정하므로 맞습니다.

## 04단계로 미뤄도 되는 것

### 4. 한 질문을 함수 셋이 나누어 답합니다
- 위치: CG/needsSelection.ts:36-47, CG/hasUnsharedGate.ts, CG/readGateAncestor.ts
- 내용: 남은 질문은 "상속한 조건이 선택으로 정하는 조상에 적혀 있는가" 하나입니다. 선택 주소가 아닌 조상은 자기 조건을 언제나 직접 가지므로 schemaPath 비교는 결과를 바꾸지 않습니다. hasUnsharedGate가 참이면 hasSelectedAncestor도 언제나 참입니다.
- 실행: 정답표 두 개와 unanswered-areas의 폼에서 세 판정을 함께 셌습니다. hasUnsharedGate와 이 질문의 답은 한 번도 다르지 않았고, 선택된 조상 없이 참인 경우도 없었습니다.
- 비용: 같은 조상 사슬을 두 번 오르고, 이름은 비교 방법(unshared)을 말할 뿐 이유를 말하지 않습니다. 증명이 지워진 뒤 readGateAncestor를 부르는 곳은 hasUnsharedGate뿐입니다.
- 가장 작은 수정: 먼저 hasSelectedAncestor와 그 호출을 지우고, 나머지 둘을 `inheritsSelectedGate` 같은 함수 하나로 합칩니다. 02가 그룹, 주입과 재귀를 열면 이 같음을 다시 확인해야 합니다.

### 5. readContributionFeature의 조건 절반은 닿지 않습니다
- 위치: CG/readContributionFeature.ts:30-31
- 내용: `fixedInjections && authoredGate`는 참이 될 수 없습니다. compileGraph.ts:34-40은 authoredGate가 있는 폼을 주입 컴파일 전에 돌려보냅니다. 실행에서도 주입 컴파일이 authoredGate나 gates를 만난 적이 없습니다.
- 비용: 이번에 새로 쓴 REFUSAL_UNBOUND_CONDITION의 설명은 "첫 컴파일"에서만 나온다고 하는데, 이 줄은 주입 컴파일에서도 나온다고 읽힙니다.
- 가장 작은 수정: `contribution.gates.length && !directGates`만 남기고, 별칭 innerContribution을 지웁니다.

### 6. compareStep의 runSettled가 일부 실패를 보지 않습니다
- 위치: src/core/engine/processes/calculate/__tests__/readings/reference/compareStep.ts:201-224
- 내용: 첫 실패 하나만 확인하고 돌아가므로, 같은 입력의 다른 실패와 타입 충돌은 확인하지 않습니다. `/if`로 끝나는 실패를 빼는 조건에는 이유가 없습니다.
- 실행: compareStep을 쓰는 시험 파일 14개에서 `/if` 실패에 닿은 사례는 없었습니다. 아직 거부되는 폼의 사례는 이 함수까지 오지 않으므로 확인되지 않았습니다. 던지는 분기를 쓰는 사례는 `points a nested conjunction failure to the clause that threw` 하나입니다.
- 비용: `if`의 실패가 처음 나오는 날, 이 함수는 실패를 알리지 않는 것을 정답으로 봅니다.
- 가장 작은 수정: `/if` 조건을 지우고, 실패가 여럿이거나 충돌이 함께 있으면 시험을 실패시킵니다.

### 7. tuplesAgree가 튜플 비교와 기억을 함께 합니다
- 위치: src/core/engine/processes/calculate/processes/settle/wave/utils/decision/tuplesAgree.ts:22-37, structures/state/types/settlementWork.ts:8-11
- 내용: 반복문 안에서 세 겹의 표를 만들고 찾습니다. 표 전체를 정착의 끝에 버리는데도 안쪽은 WeakMap이어서, 수명을 정하는 것이 둘로 보입니다.
- 비용: 비교 규칙을 고치는 사람이 표의 관리까지 함께 읽어야 합니다.
- 가장 작은 수정: 두 객체의 답을 찾거나 계산하는 부분을 같은 폴더의 함수로 내리고, 안쪽 표를 Map으로 바꿉니다. 설계가 한 함수를 고른 이유는 bench:growth에 새 이름이 나오기 때문이었으므로 목록도 함께 고칩니다.

### 8. publishInactiveRoot의 이름이 새 설명과 어긋납니다
- 위치: src/core/engine/processes/calculate/processes/reflect/utils/outcome/utils/publishInactiveRoot.ts:19-23
- 비용: 9b01ffae3은 루트가 꺼질 수 없다고 정했는데, 이름은 꺼진 루트가 있다고 말합니다. 이름으로 찾는 사람은 지운 기능이 남았다고 읽습니다.
- 가장 작은 수정: `publishAbsentRoot`처럼 "아직 루트가 없음"을 말하는 이름으로 바꿉니다.

### 9. 새 decided 기대값의 근거가 시험에 없습니다
- 위치: src/core/__tests__/boundary-scenes/fixtures/scenes/unionReading.ts:32, 83, 132, supportLimits.ts:142, 197, 252, 근거를 적는 자리는 fixtures/types.ts의 decided 설명
- 내용: decided의 설명은 "앞 파동의 폼을 읽는다"와 "기본값은 한 번 준다"만 듭니다. 이 장면들의 이유는 "조건은 언제나 공개값을 읽는다"(agents-workflow/behavior/DECISIONS.md:37)입니다. second-presented-change 장면은 difference를 지우면서 이유도 함께 지워졌습니다.
- 비용: 값이 결정에서 왔는지 엔진의 출력에서 왔는지 시험만 보고는 알 수 없습니다.
- 가장 작은 수정: decided의 설명에 이 결정을 한 줄 더하고, second-presented-change에 한 줄 주석을 답니다.

### 10. 크기 시나리오 두 개가 같은 폼을 통째로 복사했습니다
- 위치: tools/benchmarks/call-counts/growthScenarios.mts:100-101의 flags-read-rows-in-two-ways와 conditions-read-rows-in-two-ways
- 비용: 두 줄은 visible과 active만 다르므로, 한쪽만 고치면 두 경로의 비교가 조용히 달라집니다.
- 가장 작은 수정: 제어 이름을 받는 도우미 하나로 만듭니다.

## 물으신 것에 대한 답

- **비교의 기억:** 수명의 주인은 하나입니다. settle.ts:14가 버리고, 실패한 입력은 discardInput이 작업 객체를 통째로 바꿉니다. 사본에서 그 줄을 지우니 discardInput.test.ts가 `compared`가 남았다고 알렸습니다.
- **증명의 잔재:** src, tools와 docs에서 옛 이름(exhaustive, hasCompleteReads, readUnsupportedGate 등)을 찾았고 남은 것은 없습니다. agents-workflow의 records와 inputs에는 기록으로 남아 있습니다.
- **루트가 꺼진 폼의 잔재:** 이름(8번)만 남았습니다. 남긴 분기는 첫 불러오기를 위한 것이라는 설계와 맞습니다.
- **captureForm:** committedFlips는 "연산이 읽기 전에 비우는 칸"이라는 목록의 뜻에 맞습니다.
- **applyAnswerStep:** 루트를 찾는 수정은 한 가지 일만 합니다.
- **변경 기록:** 내용은 현재 동작과 맞습니다. 0.16판에서 컨텍스트 함수가 언제 다시 불렸는지는 확인하지 않아, patch가 맞는 등급인지는 판정하지 않았습니다.

## 실행한 것과 읽기만 한 것

- **실행:** 9b01ffae3을 저장소 밖에 풀고 측정 코드를 넣어 돌렸습니다. modelAnswers와 boundaryAnswers의 workload, unanswered-areas 전체, compareStep을 쓰는 파일 14개, 새 시험 두 파일, settle 아래의 behavior 시험 59개 파일과 stoppedInputs입니다. 마지막 두 묶음은 비우는 두 줄(compared, committedFlips)을 지운 사본에서만 돌렸습니다.
- **횟수의 한계:** 측정한 횟수는 중간 저장 값이라 하한입니다. 판정이 갈린 조합은 첫 번째부터 저장하므로 "없음"은 유효합니다.
- **읽기만 함:** 5번의 도달 경로(실행으로도 뒷받침됩니다), 7번부터 10번, 설계 문서와 모듈 문서입니다.
- **하지 않음:** 전체 engine과 behavior 묶음, render, storybook, bench:growth, lint, typecheck, Lean 모델 실행입니다. 값의 정확성은 다른 검토자의 몫으로 두었습니다. 바뀐 기대값을 하나씩 모델에 묻지 않았습니다.
- 작업 트리의 파일은 바꾸지 않았고 커밋도 하지 않았습니다.
