# A단계 진행 기록

A의 다섯 항목을 Orca 작업자로 한 번에 하나씩, 번호 순서대로 진행합니다. 세션이 끊기면 이 표에서 마지막으로 끝나지 않은 항목부터 다시 시작합니다. 각 항목은 검토가 끝나면 원인별로 커밋합니다. 푸시는 Vincent가 말할 때만 하고, 풀 리퀘스트는 올리지 않습니다.

## 가지의 상태

- 작업 가지는 `v2/step-00-baseline`입니다. `1.0.0/step-engine`의 `46f578f52`(풀 리퀘스트 764)에서 갈라졌고, 끝 커밋 `5bcb518d3`까지 원격에 있습니다. 작업 트리에 미커밋 변경은 없습니다.
- 아래 "정해진 것"과 지시서(`briefs/`)에 적힌 가지 이름 `1.0.0/step-engine`은 이 가지를 가리킵니다. 새 지시서에는 `v2/step-00-baseline`을 씁니다.
- 1번 기록 커밋은 `e4eefcdd3`입니다. 1번, 2번, 2b번의 결과는 모두 이 커밋에서 잰 값입니다.

## 1번 뒤에 들어온 커밋

`e4eefcdd3` 뒤로 이 가지에 A단계와 별개인 커밋 18개가 있습니다. `tools/step-engine/`과 `agents-workflow/`는 이 커밋들에서 바뀌지 않았습니다.

| 묶음 | 커밋 | 내용 |
| --- | --- | --- |
| schema-form의 이름과 상수 | `8e581f931`, `ce97158f3`, `37f99bb95`, `fa3f99711`, `7eecb834f` | 엔진 파일의 JSON 포인터 문자열을 `JSONPointer` 상수로 교체, 매개변수 `g`를 `graph`로 변경, 변수와 매개변수를 줄이지 않은 이름으로 변경(파일 408개, 저장소 뿌리 `NAMING_CONVENTIONS.md` 포함), 스키마 타입·전략·속성 문자열을 상수로 교체(파일 436개) |
| winglet | `f904431e1`, `9152d5277`, `0de4ae422`, `47e287b85`, `ac4cabda6`, `6ebc1596d`, `53250e9a1`, `3cbdaf81e`, `5bcb518d3`, `1437e2450` | `@winglet/common-utils`의 `equals` 동작 변경(불투명 객체는 참조 비교, 순환 종료)과 속도 개선, `getOwnProperty`·`removeUndefined` 옵션, `Heap`·`RankedIndexHeap` 추가, `@winglet/react-utils`의 `useSnapshot` 비교 함수 인자, 생성 문서 갱신 |
| schema-form이 winglet을 쓰도록 변경 | `aa3563773`, `1da9800ca` | 프로바이더 컨텍스트를 `useSnapshot`으로 교체하고 자체 비교 함수 삭제. 엔진의 값 도우미 8개(`copyValue`, `dropUndefined`, `isEmptyObject`, `isRecord`, `isSame`, `isSameFact`, `readOwnKey`, `setOwnKey`)와 순위 큐 2개(`pushByRank`, `popLowestRank`)를 지우고 winglet 유틸로 교체(파일 103개). changeset은 `schema-form-value-and-context-comparison.md` |
| schema-form 엔진 수리 | `fbdba8116` | 영역 전환이 큐에 들어 있는 순위를 바꾸면 엔진 큐를 다시 만듭니다 |

이 커밋들이 남긴 것:

- 1번의 "상시 검사 40개 전부 통과"와 조정자의 재확인, `00-floor/README.md`의 "마지막으로 실행해 확인한 값"은 이 커밋들 이전의 값입니다. 이 커밋들 위에서 장면 판정, 비교 기준이 필요한 상시 검사 4개, 전체 테스트를 돌린 기록은 이 폴더에 없습니다.
- 끝 커밋 `5bcb518d3`에서 `@winglet/common-utils`를 다시 빌드한 뒤 `standingChecks.sh resync --without-baselines`를 돌린 결과는 40개 중 33개 통과입니다. 1번이 고친 4개(`gateContextAssertions`, `gateContextCounts`, `gateContextProof`, `guardSeedAdmissionProbe`)는 통과합니다.
- 실패한 7개는 재귀 참조 묶음(`check`, `check-defaults`, `check-graph`, `check-join`, `check-frontier`, `check-extended`, `check-incremental`)이고 원인은 하나입니다. `tools/step-engine/harness/observeReferenceCohort.mjs`는 엔진 소스 세 파일(`flushLayoutProposals.ts`, `installChargedDefault.ts`, `runFixedInjectLayer.ts`)에서 `'refused' in admission`이라는 글자를 찾아 관측 코드를 끼워 넣는데, `7eecb834f`가 이 글자를 `ADMISSION_REFUSED_KEY in admission`으로 바꿨습니다. 도구는 끼워 넣을 자리를 찾지 못해 엔진을 실행하기 전에 `Expected the one refused layer exit`로 멈춥니다.
- 찾는 글자만 새 상수 이름도 받도록 바꾼 임시 사본(`tools/step-engine/out/resync-diag/probe.mjs`, 커밋하지 않는 폴더)으로 7개를 다시 돌리면 장면 수, 연산 수, 거부 수가 기대값과 같게 전부 통과합니다.
- Vincent의 결정으로 `observeReferenceCohort.mjs`의 찾는 글자를 `ADMISSION_REFUSED_KEY in admission`으로 고쳤습니다. 파일마다 정확히 한 곳에서 찾아져야 한다는 조건은 그대로입니다. 고친 뒤 `standingChecks.sh resync2 --without-baselines`는 40개 전부 통과입니다. 같은 방식으로 소스 글자를 찾는 다른 도구가 더 깨졌는지는 이 40개 밖에서 확인하지 않았습니다.
- 실패 목록(`tools/step-engine/lists/failing-tests.tsv`, 3,579행)은 바뀌지 않았습니다. `fa3f99711`이 테스트 파일도 고쳤는데, 목록의 테스트 이름과 파일 경로가 지금도 맞는지는 확인하지 않았습니다.
- `A1b-REPLACED.md`의 "`8929574d1`과 현재 `src/`는 완전히 동일합니다"는 `e4eefcdd3` 시점의 판정입니다. 대조한 7개 파일이 그 뒤에 바뀌었는지는 확인하지 않았습니다.
- 적용 전 엔진 사본(`tools/step-engine/settle`)은 옛 이름과 문자열 그대로입니다. 6번에서 사본과 `src/`를 비교하면 이름·상수 변경과 winglet 교체가 엔진 차이와 함께 나옵니다.

## 정해진 것

- 1번의 원인이 적용의 손실이면 작업자가 원인 한 곳에서 고치고 끝까지 진행합니다. 설계 결정이 필요하면 그때 멈춥니다.
- Claude는 작업자로 쓰지 않습니다(Orca 작업자와 조정자 세션의 하위 에이전트 모두). 조정자 세션은 지시서 작성, 보고서 검토, 커밋만 합니다.
- 작업자: Antigravity(`gemini-4-hydrogen`, high)는 1번 진단과 수리, 6번 비교 수단 복구를 맡습니다. Cursor(자동)는 1번 결과의 독립 검토와 2~4번의 무거운 실행을 맡습니다.
- 계획을 세우거나 작업을 나누는 일만 예외로 Codex(`gpt-6.3-astra`, high)에게 맡깁니다. 그 계획을 실제로 수행하는 작업은 Codex(`gpt-6.2-sol`)나 Antigravity(`gemini-4-hydrogen`)에게 맡깁니다. `00-floor/README.md`의 H 1번(엔진의 빠른 테스트 단계)에서는 측정과 제안이 계획에 해당하고, 정해진 방식을 적용하는 일이 작업에 해당합니다.
- 작업자의 질문 가운데 Vincent가 정해야 하는 것이 아니면 조정자가 합리적인 범위에서 답합니다. H 1번(빠른 테스트 단계)은 측정 결과에 따라 조정자가 방식을 골라 적용까지 진행하고, C의 결정이 남긴 수정(기대값 8개, 참조 인터프리터 두 건, MODEL 문장)도 함께 적용합니다. 테스트 묶음의 이름과 `TESTPOLICY.md`의 원칙도 아래 기준 안에서 조정자가 정합니다.
- 테스트 구동 규칙의 기준(Vincent): 동작을 망가뜨렸을 때 그 자리에서 드러나지 않는 구성은 받지 않으며, 01 이후 단계가 고칠 범위에서는 더욱 그렇습니다. 테스트는 하나도 빠지지 않습니다. 묶음은 계속 늘리지 않고 필요한 만큼만 둡니다. 소속은 파일 이름 규칙으로 정해, 파일 이동이나 구조 변경에도 따라가게 합니다(경로 목록이나 위치에 기대는 규칙은 쓰지 않습니다).
- 작업자는 같은 일을 이어서 할 때만 다시 씁니다. 종류가 다른 일은 새 작업자를 열어 맡깁니다.
- 무거운 실행(상시 검사, 테스트 파일 재실행, 전체 테스트, 명령어 수 측정)은 겹쳐 돌리지 않습니다.
- 작업자는 커밋하지 않고, 조정자가 검토 후 커밋합니다. 1번의 기록과 수리는 Vincent의 결정으로 한 커밋에 있습니다. Vincent가 따로 다루던 `src/helpers/jsonPointer/constants/JSONPointer.ts`의 변경은 `8e581f931`로 커밋되어 있습니다.
- Orca Run은 `run_2b2397a71a8a`입니다. 끊긴 뒤에는 `orca orchestration run-use`로 이 Run을 다시 잡고 `orca orchestration worker-list --environment local`로 작업자 상태를 확인합니다.
- 1번 작업자: Antigravity Dispatch `ctx_b05e9f08c061`, Task `task_541dd2d62ef2`.
- 1번 결과: 원인은 적용 때 `hasCompleteExpressionReads`의 정적 컨텍스트 멤버 체인(`@.enabled`) 판정이 옮겨지지 않은 것입니다. 수리 후 `--without-baselines` 상시 검사 40개 전부 통과. 상시 검사는 모두 44개이고 `--without-baselines`는 `measure`를 포함한 4개를 빼므로, 현재 스크립트로는 40개가 실행됩니다. A단계 문서의 "41개"와 맞지 않는 이유는 확인하지 않았습니다(스크립트는 도구 이식 커밋 `64f25581e` 이후 바뀌지 않았습니다).
- Vincent의 결정: 1번의 첫 수리는 원본을 다시 쓴 것이고 공용 함수 `replaceExpressionPaths`를 넓혔으므로 받지 않습니다. 저장소 밖 원본(체크포인트 커밋 `272b0226d`의 `tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`)을 그대로 되살리고, 새 테스트는 유지합니다. 후속 지시서 `briefs/A1-restore-original.md`, Dispatch `ctx_3ffb8b88e3ea`, Task `task_f2e587a0e417`. 복원 결과는 원본과 논리가 같고, 다른 곳은 `replaceAll`을 정규식 치환으로 바꾼 것과 콜백 매개변수 이름뿐입니다. `replaceExpressionPaths.ts`는 바뀌지 않았습니다. 조정자가 새 테스트와 `gateContextProof`·`gateContextAssertions`를 다시 돌려 통과를 확인했습니다.
- 2번 검토 작업자 지시서: `briefs/A1-review-cursor.md`. Cursor 첫 시작(`ctx_d79e0ca1d8f3`)은 로그인이 없어 실패했고 해제했습니다.
- 4번(A3)을 맡길 때 지시서에 넣을 것: 비교 기준 번들 `STEP_ENGINE_BR9`는 `hook-direct.mjs`를 거쳐 빌드되어, 실험용 `getTemplateKey` 단일 입력 빠른 경로와 Probe 5b의 참조 비교 3종을 포함합니다. 지금 `src/`에는 둘 다 없으므로 `load-defaults` 같은 항목의 명령어 수 비교가 기준보다 불리하게 나올 수 있습니다. 넘치는 항목은 이 차이로 설명되는지 따로 판정하게 합니다(`A1b-REPLACED.md` 7번).
- 지시서는 `briefs/`에 있습니다(`A1-antigravity.md`, 6번용 초안 `A5-antigravity.md`). 6번 초안은 "다른 작업자가 동시에 1번을 진단한다"는 문장을 지우고 씁니다.

## 바닥 단계의 순서와 상태

`00-floor/README.md`의 Work를 위에서부터 한 번에 하나씩 진행합니다. 한 작업이 끝나면 조정자가 검토하고 커밋한 뒤 다음을 시작합니다. 작업자를 겹쳐 돌리지 않습니다.

| 순서 | 작업 | 작업자 | 지시서 · 보고서 | 상태 |
| --- | --- | --- | --- | --- |
| 1 | 테스트 구동 규칙(Work 1) | astra 계획, sol 적용 | `H1`, `H1b`, `H1c` | 끝남(`e6eb2b102`) |
| 1a | `28C-03` 진단과 문맥 수리 | hydrogen | `H3`, `H3b` | 끝남(`8629a33b8`). `yarn test:engine` 종료 코드 0 |
| 1b | 속도 측정 도구(Work 3의 도구) | astra 설계, sol 구현 | `H2`, `H2b` | 끝남(`27765cc31`). 임시 측정 한 번(`d4c2b10ca`) |
| 2 | 분기점: 전체 실행과 기대 실패 목록 확정(Work 2) | sol | `briefs/H4-branch-point-codex-sol.md` · `H4-BRANCH-POINT.md` | 끝남(`ac95af62c`). 미등록 실패 5건은 `H5-BRANCH-POINT-CLOSED.md`에서 닫혀 전체 대조와 `yarn test:engine`이 종료 코드 0 |
| 3 | 정식 속도 기준선(Work 3) | sol(속도 도구를 만든 작업자를 이어 씀) | `briefs/H2c-speed-baseline.md` · `H2b-SPEED-BUILD.md`의 Formal baseline, `speed-summaries/` | 끝남(`dedbd894d`) |
| 4 | 판정 기준을 결정에 맞추기(Work 4) | hydrogen, sol, 검토는 astra | `briefs/H6*`, `briefs/H7*` · `H6-JUDGE.md`, `H7-MODEL-REVIEW.md` | 기대값 8개는 끝남(`d3d944570`). 참조 인터프리터 수리와 모델 문장은 독립 재검토에서 "적용된 문구는 성립하지 않는다"는 판정을 받았고, Vincent의 결정으로 이 단계에서 하지 않습니다. 작업물은 로컬 가지 `wip/step-00-judge-outstanding-invalidations`에 보관. 결정 목록의 원문 대조는 남음 |
| 5 | 이 단계 소유의 실패 386행(Work 5) | astra가 가르고 sol이 적용 | 미작성 | 대기 |
| 6 | 걷어낼 것(Work 7) | sol | 미작성 | 대기 |

Work 6(구조와 이름)은 Vincent가 직접 합니다.

분기점에서 남은 것(`H4-BRANCH-POINT.md`): 완전 격리 전체 실행은 다섯 프로젝트 12,557사례이고 약 7분입니다. 기대 실패 목록은 3,520행이며 두 단계에 걸친 행은 없습니다. 목록 밖 실패 5건은 목록에 넣지 않았습니다. 넷은 코드 정리 커밋 뒤에 계약 검사가 어긋난 것이고(`publicSurface`의 `JSONPointer.Index` 삭제, `dependencyDirection`의 `REACT-009` 상수 import 4건, `fieldIdConstruction`의 정적 검색이 `COLON_DELIMITER`를 인식하지 못함, `agentsSnippets`의 문서 예제 원문 불일치), 하나는 5초 제한 근처의 시간 초과(`scheduleIndependence` seed 225)입니다. 제한 시간 5초에 4~5초가 걸려 부하에 따라 통과와 시간 초과를 오가는 사례 7건은 목록에 그대로 두었습니다.

## A단계의 순서와 상태 (이전 구성)

아래 표는 바닥 단계 문서를 다시 쓰기 전의 A 항목입니다. 3~6번은 위 표의 2번과 Work 7로 옮겨졌습니다.

| 순서 | 항목 | 작업자 | 보고서 | 상태 |
| --- | --- | --- | --- | --- |
| 1 | A1 상시 검사 4개의 원인 진단과 수리 | Antigravity | `A1-CAUSE.md` | 끝남. Vincent의 결정으로 수리 코드와 새 테스트도 1번 기록 커밋에 합쳤습니다(전체 테스트 전 커밋. 5번에서 목록 밖 실패가 나오면 새 커밋으로 고칩니다) |
| 2 | A1 결과의 독립 검토 | Cursor | `A1-CAUSE.md`에 덧붙임 | 끝남: 판정 FAIL이나 고칠 것은 주석 하나(발견 3). 발견 1·2는 원본에서 물려받은 한계로 두기로 함. 주석 수정(Hydrogen Dispatch `ctx_4844343bee8d`)도 끝남 |
| 2b | A1 후속: 교체 파일 7개(`exitFieldNodeChain`, `queueValueEvent`, `hasChangedEndpointValue`, `markAutomaticSources`, `getTemplateKey`, `compareDeliveryEmissions`, `sameIdentity`)가 브랜치에 옮겨졌는지 대조, 빠졌으면 원본대로 수리 | Antigravity | `A1b-REPLACED.md` | 끝남: 7개 모두 실험·계측용(`probe-only`), 빠진 동작 0건, 제품 코드 수리 없음. Vincent의 결정에 따라 이 기록은 1번 기록 커밋에 `--amend`로 합쳤습니다(검증 원칙 6번의 이번 한 번 예외) |
| 3 | A2 `REFUSED`·`REFUSED-INDIRECT` 테스트 파일 재실행과 목록 정정 | Cursor | `A2-REFUSED.md` | 대기 |
| 4 | A3 비교 기준이 필요한 상시 검사 4개(`measure` 포함, 단독 실행) | Cursor | `A3-BASELINES.md` | 대기 |
| 5 | A4 전체 테스트와 `check-failing-set` | Cursor | `A4-FULL-RUN.md` | 대기 |
| 6 | A5 적용 전 엔진과의 비교 수단 복구 | Antigravity | `A5-COMPARE.md` | 대기 |

## Last Updated

항목의 상태가 바뀌거나 작업자 배정이 바뀔 때 고칩니다.
