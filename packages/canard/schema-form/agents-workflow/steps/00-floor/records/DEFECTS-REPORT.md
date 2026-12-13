# 정착 엔진 결함 검증

## 원인과 조치

이관 전 실행을 시도했으나 `tools/step-engine/harness/vitest.new.config.mts`가 제거되어 시작 단계에서 종료했습니다. 이에 외부 시험 판정, 보존된 포트 번들, 이관 전 제품 소스를 사용했습니다. 이관 전 제품 소스로 실행한 대상 17건은 모두 통과했습니다.

- A는 시험 이관에서 생긴 관측 결함입니다. 외부 기록의 5건은 새 경로 통과이며 나머지 3건은 C3 통과 기록과 함께 경로 귀속 증거가 없습니다. 예전 `compareSelectedFieldHistory.ts`는 엔진 결과를 직접 비교했고 이관본은 공개 호출의 `SharedNodeConflict`에서 중단했습니다. 공개 오류를 만드는 `publishOutcomeReports.ts`는 도구 사본과 형식 가져오기 경로만 다릅니다.
- `compareSelectedFieldHistory.ts`에서 커밋 뒤 전달되는 충돌 진단을 받으면 다음 연산까지 비교합니다. MODEL의 Selection and facets는 교집합이 비면 진단을 보고하면서 첫 선택 선언의 읽기를 유지합니다. 기존 기대값을 그대로 실행해 8건이 통과했고 별도 `items` 충돌 진단 시험 2건도 통과했습니다.
- B는 보존된 포트에도 있던 엔진 결함입니다. 외부 목록에는 통과로 기록되어 있으나 포트 번들에서 같은 스키마와 쓰기를 실행하면 `after`가 나옵니다. 포트와 이관본의 `readControlFacets.ts`는 모두 값이 없는 수식 키를 버렸습니다. 어댑터와 그 계약에서 명시적인 키를 보존해 MODEL의 Selection and facets에 있는 마지막 선택 키의 우선권을 복구했습니다. 원래 시험 1건과 참조 시험이 통과했습니다.
- B의 변경은 청사진 변환 중 수식이 없는 기여에 상수 시간의 자기 키 검사 한 번을 추가합니다. 명시적인 키가 있을 때만 기여에 한 필드를 저장합니다. A의 변경은 시험 픽스처에 한정됩니다.
- C는 이전 엔진의 기대값입니다. 같은 렌더 시험은 이관 전 제품 소스에서 8건 통과하고 보존된 포트 번들과 현재 엔진에서 각각 8건 실패했습니다. 이전 `boundSuppliedInput.ts`는 차단된 값을 `undefined`로 대체하고 부모의 배열 길이를 유지했으며, 포트와 현재 `boundList.ts`는 첫 차단 위치에서 배열 접두부를 자릅니다.
- MODEL의 Known limits는 깊이 512까지 승인하고 공급자를 보고합니다. 두 구현에서 진단과 최대 깊이는 일치하며, 참조 해석기는 이 한계를 적용하지 않습니다. 깊이 한계 바로 밖의 위치를 배열 길이에 포함하는 동작은 이전 제품에서 확인했습니다. C의 구현과 시험은 그대로 두었습니다.

## 실행 결과

- 네 대상 파일을 두 렌더 프로젝트와 단위 프로젝트로 실행했습니다. 35건 중 10건이 통과했고 남은 25건은 원장과 일치합니다. 이 중 8건이 C입니다.
- `yarn workspace @canard/schema-form test --run src/core/engine/settle` 범위에서는 2,306건 중 959건이 통과했습니다. 실패 1,347건은 원장과 일치하며 미등록과 누락은 각각 0건입니다.
- 타입 검사는 기존 세 진단과 바이트 단위로 일치했고 종료 코드는 2였습니다. 린트는 종료 코드 0이었습니다.
- 장면 판정은 승인 2,146장면, 7,512끝점, 차이 0건입니다. 구성 거절은 `options.terminal` 400건, `controls.injectTo` 11건, `ref` 4건입니다. `measure`의 결과는 이관 당시 로그와 바이트 단위로 일치했고 승인 누락과 잘못된 거절은 각각 0건입니다.
- 상시 검사는 `standingChecks.sh --without-baselines` 전체 항목을 변경 전후에 실행하고 `measure` 결과를 이관 당시와 비교했습니다. 비교 번들이 필요한 `retiredInstructions`, `retiredInstructionsWide`, `perFieldVisitors`는 이 범위에서 제외했습니다.
- 상시 검사 41건은 전후 모두 37건이 통과하고 4건이 실패했습니다. `gateContextAssertions`와 `gateContextCounts`는 구성에서 `gate` 거절을 받았고, `gateContextProof`와 `guardSeedAdmissionProbe`는 기존 조건 검증에 실패했습니다.
- 조건·배열 검사는 `gateAssertions`, `gateArrayAssertions`, `arrayWriteAssertions`, `gateContextAssertions`, `gateDefectAssertions`, `gateGuardAssertions`, `gateSelectionAssertions`, `gateContextProof`, `gateCounts`, `gateArrayCounts`, `gateContextCounts`, `gateGuardCounts`, `gateSelectionCounts`, `guardSeedAdmissionProbe`, `gateWidth`를 실행했습니다.
- 참조·예산 검사는 `referenceCounts`, `referenceDepthOrigins`, `referenceFirstSolve`, `referenceNestedDemand`, `referenceOccurrenceReads`, `referencePropertyDemand`, `referencePropertyRefusal`, `referenceSmoke`, `referenceUnaryReaction`, `budgetReportAssertions`, `measure`를 실행했습니다.
- 주입·재귀·연산 검사는 `checkInjectionLineage`, `injectionContextAssertions`, `injectionCounts`, `injectionPositions`, `checkInjectionCohort`, `ungatedInjectionCohort`, `check`, `check-defaults`, `check-graph`, `check-join`, `check-frontier`, `check-extended`, `check-incremental`, `injectSeeds`, `operationShapes`를 실행했습니다.
- 기본 실패 원장과 00단계 사본에서 시험 9건을 제거했습니다. 수정한 현재 경로는 `removed.tsv`에 없으며, 이동을 기록한 옛 경로는 남아 있습니다. 전체 스위트와 Git 변경 명령은 실행하지 않았습니다.
