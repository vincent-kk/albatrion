# A단계 진행 기록

A의 다섯 항목을 Orca 작업자로 한 번에 하나씩, 번호 순서대로 진행합니다. 세션이 끊기면 이 표에서 마지막으로 끝나지 않은 항목부터 다시 시작합니다. 각 항목은 검토가 끝나면 원인별로 커밋하고, 푸시하지 않습니다.

## 정해진 것

- 1번의 원인이 적용의 손실이면 작업자가 원인 한 곳에서 고치고 끝까지 진행합니다. 설계 결정이 필요하면 그때 멈춥니다.
- Claude는 작업자로 쓰지 않습니다(Orca 작업자와 조정자 세션의 하위 에이전트 모두). 조정자 세션은 지시서 작성, 보고서 검토, 커밋만 합니다.
- 작업자: Antigravity(`gemini-4-hydrogen`, high)는 1번 진단과 수리, 6번 비교 수단 복구를 맡습니다. Cursor(자동)는 1번 결과의 독립 검토와 2~4번의 무거운 실행을 맡습니다.
- 무거운 실행(상시 검사, 테스트 파일 재실행, 전체 테스트, 명령어 수 측정)은 겹쳐 돌리지 않습니다.
- 작업자는 커밋하지 않고, 조정자가 검토 후 커밋합니다. 1번의 기록과 수리는 Vincent의 결정으로 한 커밋에 있습니다. `src/helpers/jsonPointer/constants/JSONPointer.ts`의 미커밋 변경은 Vincent가 따로 다루므로 작업자도 조정자도 건드리지 않고, 커밋에 넣지 않습니다. 2번과 4번 실행 결과를 읽을 때 이 변경이 작업 트리에 있다는 점을 함께 봅니다.
- Orca Run은 `run_2b2397a71a8a`입니다. 끊긴 뒤에는 `orca orchestration run-use`로 이 Run을 다시 잡고 `orca orchestration worker-list --environment local`로 작업자 상태를 확인합니다.
- 1번 작업자: Antigravity Dispatch `ctx_b05e9f08c061`, Task `task_541dd2d62ef2`.
- 1번 결과: 원인은 적용 때 `hasCompleteExpressionReads`의 정적 컨텍스트 멤버 체인(`@.enabled`) 판정이 옮겨지지 않은 것입니다. 수리 후 `--without-baselines` 상시 검사 40개 전부 통과. 상시 검사는 모두 44개이고 `--without-baselines`는 `measure`를 포함한 4개를 빼므로, 현재 스크립트로는 40개가 실행됩니다. A단계 문서의 "41개"와 맞지 않는 이유는 확인하지 않았습니다(스크립트는 도구 이식 커밋 `64f25581e` 이후 바뀌지 않았습니다).
- Vincent의 결정: 1번의 첫 수리는 원본을 다시 쓴 것이고 공용 함수 `replaceExpressionPaths`를 넓혔으므로 받지 않습니다. 저장소 밖 원본(체크포인트 커밋 `272b0226d`의 `tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`)을 그대로 되살리고, 새 테스트는 유지합니다. 후속 지시서 `briefs/A1-restore-original.md`, Dispatch `ctx_3ffb8b88e3ea`, Task `task_f2e587a0e417`. 복원 결과는 원본과 논리가 같고, 다른 곳은 `replaceAll`을 정규식 치환으로 바꾼 것과 콜백 매개변수 이름뿐입니다. `replaceExpressionPaths.ts`는 바뀌지 않았습니다. 조정자가 새 테스트와 `gateContextProof`·`gateContextAssertions`를 다시 돌려 통과를 확인했습니다.
- 2번 검토 작업자 지시서: `briefs/A1-review-cursor.md`. Cursor 첫 시작(`ctx_d79e0ca1d8f3`)은 로그인이 없어 실패했고 해제했습니다.
- 4번(A3)을 맡길 때 지시서에 넣을 것: 비교 기준 번들 `STEP_ENGINE_BR9`는 `hook-direct.mjs`를 거쳐 빌드되어, 실험용 `getTemplateKey` 단일 입력 빠른 경로와 Probe 5b의 참조 비교 3종을 포함합니다. 지금 `src/`에는 둘 다 없으므로 `load-defaults` 같은 항목의 명령어 수 비교가 기준보다 불리하게 나올 수 있습니다. 넘치는 항목은 이 차이로 설명되는지 따로 판정하게 합니다(`A1b-REPLACED.md` 7번).
- 지시서는 `briefs/`에 있습니다(`A1-antigravity.md`, 6번용 초안 `A5-antigravity.md`). 6번 초안은 "다른 작업자가 동시에 1번을 진단한다"는 문장을 지우고 씁니다.

## 순서와 상태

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
