시작 13:04 · 종료 지시 13:32 [run]

| 호출 | SP4 명령어/출현 [run] | 일반 폼에서 필요한 결과 [read] |
| --- | ---: | --- |
| `readBindingFeature` | 2,639 단독 / 4,337 포함 | 필요합니다. 직접 기여·참조 홀더의 첫 거부를 판정합니다. |
| `bindValueRules` | 2,353 | 필요합니다. 기본값 또는 유도식이 선언된 출현을 바인딩합니다. |
| `drainReachedEquations` | 1,724 | 필요합니다. 기본값마다 Solve를 실행합니다. 전환·분리 후처리는 게이트가 필요합니다. |
| `readPresentation` | 1,623 | 동적 계산은 플래그 식, 부모 선택 또는 재귀 속성의 결합이 있을 때만 필요합니다. |
| `readContributionOptions` | 1,101 | 감시·이탈·투영 옵션의 존재와 첫 거부를 판정합니다. |
| `collectResetScope` 콜백 | 1,018 | 필요합니다. 마운트 로드의 기본값 출현과 초기값 보호 범위를 모읍니다. |
| `readInactiveEntries` | 629 | 비활성 항목이 있는 도착 소유자 또는 계속되는 소유자의 변경에 필요합니다. |
| `readDirectFeature` | 597 | 직접 바인딩에서 오버레이·프래그먼트·선언 적격성을 판정합니다. |
| `readGatedBranch` | 419 | `oneOf` 안에 게이트가 있을 때 경고 위치를 제공합니다. 보호된 BlueprintInput에 있습니다. |

- [run] 계수기 비용과 중복 하위 호출을 제외한 본체 합계는 약 12,100입니다. G0에도 있던 승인·기본값·Solve·로드 작업이 포함되어 있어 신규 낭비 80%의 귀속은 미확정입니다. 계측 (original evidence: out/sp5-probe)
- [read] `bindFieldRules.ts:30`·`buildReading.ts:50`에서 선언으로 동적 표시를 바인딩하고, `compileField.ts:49`·`readBindingFeature.ts:18`에서 승인된 기여를 재선별하지 않습니다. `bindValueRules.ts:22`는 인덱스로 순회하고, `composeSettledOutcome.ts:44`·`publishOutcomeInactiveEntries.ts:13`은 보관 항목이 있는 도착만 읽습니다. 모두 선언 결합 또는 확정된 연산 결과를 사용합니다.
- [run] 표시·기여·비활성 조회 변이에서 각각 257회로 실패했고 수정본은 모두 0회입니다. 기본값 순회 변이는 1,875 → 2,370 명령/출현입니다. 변이는 계측 번들에만 적용했습니다. 변이 기록 (original evidence: out/sp5-probe)
- [run] G0 대비 64/256/1,024필드 비율은 수정 전 **1.007917 / 1.038821 / 1.036244**, **1.007940 / 1.040085 / 1.034644**, 현재 **0.983345 / 1.009442 / 0.996854**, **0.983091 / 1.010170 / 1.007002**입니다.
- [run/read] 256필드 두 번째 실행이 목표를 연산당 19,363명령어(출현당 약 75) 넘었습니다. 기본값·Solve·로드 범위는 필수이며, 보호 범위의 `readGatedBranch` 419와 승인 검사 비용은 남았습니다. 게이트 관련 Solve 후처리의 순비용은 미확정입니다.
- [run] GA 계약 경로 2,146장면·7,512끝점 차이 0, 오라클 180/180, 제품 terminal 400·injectTo 11·ref 4이며 제품 경로의 기존 26차이를 재현했습니다. 경계 5 종료 0, 게이트·주입·일반·배열 시드 각 8개 차이 0, 거부 244시험·381폼 경로 변경 0입니다. GA (original evidence: out/sp5-gates.log)
- [run] 계약 프레임 2/2, fill tsconfig 오류 0입니다. 전체 품질의 ESLint·20분기 초과·중복·import 위반·순환·무효 인용은 모두 0→0입니다. 파일/줄/함수/분기는 711/21,034/711/3,931 → 714/21,119/713/3,943입니다. 함수별 증가는 `composeSettledOutcome` 12→13과 `publishOutcomeInactiveEntries` 6→7입니다.
- [not done yet] SP4 비교는 종료 시 확보한 8/18셀(최대 1.004918)까지입니다. 나머지 10셀과 gate·oneOf 비교, 상시 검사 전체(9건 통과 후 중단), 지정 파일 전체의 BR9 대조를 마치지 못했습니다.
- [not done yet] 최종 일반 tsconfig, 최종 `ownCopy`, 보호 디렉터리의 바이트 동등성 검사는 미실행입니다. 종료 지시에 따라 계측 산출물과 중단된 번들을 보존합니다.
- [read] 이 사본의 기준은 경계에서 `final2`·`finalc`·`finalc2`가 실패한 `gates-sp4`입니다. `gates-sp4r`의 수리는 이 사본에 반영되지 않았습니다. 기준 로그 (original evidence: ../gates-sp4/out/sp4-walls.txt)
