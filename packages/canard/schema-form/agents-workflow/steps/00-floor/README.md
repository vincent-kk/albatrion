# 00. 바닥 다지기

이 단계가 닫히기 전에는 01 이후의 단계를 시작하지 않습니다. 2026-12-13에 저장소 밖에서 지은 점화식v2 엔진을 이 가지에 적용했고, 그 적용이 남긴 미해결 항목 전부가 이 문서에 있습니다. 적용 작업은 끝나지 않은 채 중지됐습니다.

## Goal

이 가지에서 점화식v2 엔진이 유일한 엔진으로 정상 동작하고, 실패하는 테스트 하나하나가 "어느 단계가 살리는가"로 설명되며, 설명되지 않는 실패가 0인 상태를 만듭니다.

## 현재 상태 (중지 시점, 12-13 20시 14분)

- 커밋된 것은 없습니다. 기준 커밋은 `8929574d1`이고, 변경은 전부 작업 트리에 있습니다(삭제 1,383, 수정 약 190, 미추적 약 6,200).
- 엔진은 `src/core/engine/settle/` 아래에 있습니다. v1의 계산부(`settle/solve`, `operation`, `react`, `commit`)는 지워졌습니다.
- v2가 받지 못하는 폼은 폼을 만들 때 `JSONSchemaError`(코드 `UnknownJsonSchema`, `details.refusal`에 거부 이름)를 던집니다.
- 마지막으로 실행해 확인한 값: 타입 검사는 기존 진단 3개 그대로, 린트 통과, 장면 2,146개와 끝점 7,512개에서 차이 0, 거부 장면 400 / 11 / 4.
- 전체 테스트는 한 번 돌렸습니다(통과 8,905, 실패 3,587, 건너뜀 70). **그 뒤에 파일을 더 지우고 고쳤으며, 최종 상태에서는 전체 테스트를 돌리지 않았습니다.**

## Work (위에서부터, 하나씩 닫습니다)

### A. 먼저 풀어야 하는 것: 적용이 엔진을 깨뜨렸는지

1. **상시 검사 4개가 실패합니다.** 이식 직후에는 46개가 통과했고, 지금은 `standingChecks.sh --without-baselines`의 41개 중 37개가 통과합니다. `gateContextAssertions`와 `gateContextCounts`는 폼 컨텍스트를 읽는 조건의 폼이 구성 시점에 `gate`로 거부됩니다. `gateContextProof`와 `guardSeedAdmissionProbe`는 자체 조건 검증에 실패합니다. 원인은 확인되지 않았습니다. 확인할 가설은 "엔진을 폼 구성 시점에 컴파일하게 되면서, 그 시점에 없는 폼 컨텍스트에 의존하는 폼을 거부하게 됐다"입니다. 원인을 찾던 작업은 원인 보고 전에 중지됐고, 소스를 바꾸지 않았습니다.
2. **1번이 적용의 손실이면 실패 목록의 `REFUSED` 2,665행과 `REFUSED-INDIRECT` 453행 중 잘못 거부된 것이 있습니다.** 해당 테스트 파일을 다시 돌려 목록을 바로잡습니다.
3. **비교 기준이 필요한 상시 검사 3개(`retiredInstructions`, `retiredInstructionsWide`, `perFieldVisitors`)는 적용 뒤에 돌리지 않았습니다.**
4. **최종 상태에서 전체 테스트를 한 번 돌리고 `tools/step-engine/bin/check-failing-set`을 통과시킵니다.** 목록 밖의 실패가 0이어야 합니다.
5. **적용 전 엔진과의 비교 수단이 사라졌습니다.** `tools/step-engine/harness/vitest.new.config.mts`가 지워져, 도구 폴더에 남은 적용 전 엔진 사본(`tools/step-engine/settle`)으로 테스트를 돌릴 수 없습니다. 1번의 원인을 가르려면 이 수단을 되살리거나 v1 태그와 비교합니다.

### B. 이 단계가 소유한 실패 (목록의 단계 `00`, 395행)

| 분류 | 행 | 닫는 방법 |
|---|---|---|
| `OBSERVATION` | 284 | v1의 내부 표식과 계측을 읽던 테스트입니다. 같은 뜻의 v2 관측이 있으면 옮기고, 없으면 무엇을 잃는지 적고 Vincent에게 묻습니다. |
| `DECIDED` | 95 | 정해진 동작 변경입니다. `tools/step-engine/judge-lists/decided-changes.tsv`의 줄에 맞춰 기대값을 고쳐 씁니다. |
| `DEFECT` | 8 | 아래 C의 1번입니다. |
| `STRUCTURE` | 7 | 없어진 옛 폴더 경로를 여는 테스트입니다. 지금 구조로 고칩니다. |
| `TIMEOUT` | 1 | 부하 없이 다시 돌려 확인합니다. |

`BASELINE` 66행(단계 06)은 적용 전 가지에서도 실패하던 것입니다.

### C. Vincent의 결정이 필요한 것

1. **자기 참조 배열의 깊이 한계.** 600겹 입력을 깊이 512에서 끊을 때, 마지막 배열이 v1에서는 `[undefined]`(자리는 남김)이고 v2에서는 `[]`(잘라냄)입니다. 진단과 깊이는 같습니다. 모델 문서는 정하지 않았습니다. `engineDiagnostics.scaling.test.tsx`의 8개가 여기에 걸려 있습니다.
2. **두 단계에 걸친 실패 504행**(`01 or 03` 278, `02 or 03` 226)의 소유 단계.
3. **`agents-workflow/behavior/OPEN-QUESTIONS.md`의 기존 질문들.**

### D. 검증되지 않은 주장

1. **지운 v1 내부 테스트 파일 702개.** "공개 동작을 검사하던 부분은 v2용 테스트로 옮겼다"는 보고를 표본으로도 확인하지 않았습니다. 목록은 `records/removed.tsv`입니다.
2. **결함 수리 두 건**(`compareSelectedFieldHistory.ts`의 비교 도구 수정, `readControlFacets.ts`의 `derived: undefined` 규칙)은 작업자의 실행 결과만 있고 독립 검수가 없습니다.
3. **v1 잔재 제거**(파일 118개와 재수출 4개, `records/v1-leftovers.tsv`). 설계도의 능력 깃발 7개가 지워졌는지 확인하지 않았습니다.
4. **빌드와 공개 선언 검증**(`build`, `build:verify:types`)을 돌리지 않았습니다.
5. **속도.** v2 단독의 속도를 v1 태그나 기준엔진 태그와 비교한 적이 없습니다.
6. **옮겨 온 보고서의 숫자 838건**은 저장소 안에 독립된 근거가 없습니다(`agents-workflow/records/RAW-CLAIM-GAPS.tsv`).

### E. 구조와 이름 (지금 고치지 않기로 함, 04의 입력)

1. `core/engine > settle > propagation > engine`: 안쪽 `engine` 폴더는 조립 함수 하나(`createPropagationEngine`)뿐인데 계산 단계들 옆에 놓여 있습니다.
2. `settle/blueprintInput`(1,451줄)은 설계도를 엔진 입력으로 다시 적는 한 겹입니다. v2를 저장소 밖에서 격리해 짓느라 생겼습니다.
3. `settle/propagation/assets/ARRAYS.md`는 계산부 내부 문서가 아니라 동작 원칙이고, 같은 내용이 모델 문서와 결정 기록에도 있습니다.
4. `tools/step-engine/`은 밖의 복사본을 그대로 옮긴 모양입니다. 판정 명령이 쓰는 파일은 걷어내기 전 조사에서 729개 중 225개였고, 그 뒤 174개를 지웠습니다. 남은 `core-m1`(55개)과 `harness`(107개)가 전부 쓰이는지는 대조하지 않았습니다. `tools/step-engine/settle`(734개)은 `src/`와 겹치는 사본입니다.
5. 패키지 밖 파일 하나가 바뀌었습니다: 저장소 뿌리 `TESTPOLICY.md`의 필드 수 계측 문장.

### F. 문서

1. 이 폴더의 단계 문서들(01~06)은 "기준선은 태그", "이전 기록은 최소한"이라는 결정 전에 쓰였습니다.
2. `behavior/DECISIONS.md`는 원문에서 옮기며 결정이 뭉개진 곳이 있었습니다(선언 우선순위 한 건을 찾아 고침). 원문 `archive/task/decisions.md`와 한 줄씩 대조하지 않았습니다.
3. 모델 문서, 모듈 문서, 패키지 `CLAUDE.md`가 v2 단독 상태를 말하는지 확인하지 않았습니다. "실패는 의도이고 고치는 길은 해당 단계뿐"이라는 예외도 `CLAUDE.md`에 아직 없습니다.
4. changeset이 없습니다.

### G. 정리 (Vincent의 지시가 있어야 함)

12-13에 이전 기록을 선별해 지웠습니다(중간 검토, 지시서, 단위 보고서, 실행된 계획의 입력, 기준점 사본). 남긴 것은 결정 원문, 규칙의 마지막 판, 이전 작업 기록 한 장, 단계 문서와 실패 목록, 도구입니다. `tools/step-engine/settle`(적용 전 엔진 사본)은 A가 닫히면 지웁니다. `agents-workflow/records/`의 `REMOVABLE.md`, `GIT-REFS.md`, `MOVE-MANIFEST.tsv`, `RAW-CLAIM-GAPS.tsv`, `DOCUMENT-SOURCES.tsv`는 밖 폴더와 임시 가지를 지울 때 보는 목록이고 커밋하지 않습니다.

커밋, 임시 가지 43개와 워크트리와 태그 `archive/settlement-engine-with-model-readings`의 삭제(`agents-workflow/records/GIT-REFS.md`), 저장소 밖 폴더의 삭제(`agents-workflow/records/REMOVABLE.md`).

## Gates

- A의 다섯 항목이 닫히고, 상시 검사가 전부 통과하거나 통과하지 못하는 검사마다 사유가 적혀 있습니다.
- 최종 상태의 전체 테스트에서 `check-failing-set`이 0으로 끝납니다.
- 목록에 단계 `00`으로 남은 행이 0입니다.
- 타입 검사는 기존 진단 3개 이하, 린트 통과, 장면 2,146 / 7,512 / 0.
- `build`와 `build:verify:types`가 통과합니다.

## Debts

이 단계는 실패 3,579행(목록 `tools/step-engine/lists/failing-tests.tsv`)을 물려받아, 01·02·03의 거부 행만 남기고 넘깁니다. E의 항목은 04로, 속도는 05로 넘깁니다.

## Inputs

- [적용 보고](records/CUT-REPORT.md) · [배치 보고](records/LAYOUT-REPORT.md) · [검수표](records/VERIFY.md)
- [원인 미상 535건의 분류](records/TRIAGE-OTHER.md) · [결함 수리 보고](records/DEFECTS-REPORT.md)
- [지운 경로](records/removed.tsv) · [내용만 바꾼 파일](records/changed-in-place.tsv) · [v1 잔재](records/v1-leftovers.tsv)
- [이 단계의 실패 목록](records/failing-tests.md)
