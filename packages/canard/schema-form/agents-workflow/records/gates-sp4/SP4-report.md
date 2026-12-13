시작 11:40 [run] · 최초 중단 12:02 [run] · 재개 12:25 [run] · 종료 13:03 [run]

## JUDGE CHANGE

- [read] JC3는 공유 V8 격리에서 앞쪽 arm의 `copyTwin.ts:9` CloneObject 캐시가 뒤쪽 arm의 명령어 수를 바꾼 실패를 해결합니다. BR9 기존 `leaf-write=256` 비율은 1.1226이었습니다. [원인 기록](../../steps/05-speed/records/inputs/leaf-plateau/REPORT.md)
- [read] `instr.sh:9–89`, `instr.mts:30–125`에서 arm마다 독립 Node 프로세스로 워밍업과 각 슬롯을 실행합니다. 반복 순서, 결과 형식 및 임계값은 유지합니다.
- [run] BR9/BR8 10회 비율 0.998961, 0.998446, 0.999650, 0.999233, 1.000086, 0.999810, 1.000308, 0.999941, 0.998413, 0.999060입니다. 두 arm 모두 1,402,319–1,404,839 명령어입니다.
- [run] 공유 격리 변이에서 BR9 높음/낮음 10/0, BR8 5/5였습니다. 기존 세 비교 셀의 비율은 1.0020, 0.9989, 0.9975입니다. BR9의 `retiredInstructions`는 0.9990으로 통과해 직전 43/44를 44/44로 해소했습니다. 이 실행 뒤 `ownCopy`가 통과했습니다. JC3 (original evidence: out/jc3-proof.log)

## 적용 규칙

- [read] MODEL 123 “`out(p)  = read(p) composed as below, or ⊥ when p is not live`”. MODEL 140 “A live branch composes its live children's outputs and omits absent object properties.” 키 순서는 제품 `assembleObjectValue.ts:62–78` 및 MODEL 41을 따릅니다.
- [read] MODEL 126 “`node.source` publishes the source a field holds regardless of selected kinds”. MODEL 140 “A branch array is assembled from every position of its extent”. 객체의 원본 및 배열 위치 변경은 해당 컨테이너의 재계산 근거입니다.
- [read] MODEL 162 “All other condition, `derived`, flag, `watch` and handler reads use `out(p)` at their read address in the form's published output.” 참조 목록은 MODEL 84의 필드 수명과 86의 배열 위치를 따릅니다.
- [read] `principles.md:19–23`은 값·순서·정체성 보존, 전체와 증분 계산의 동일한 정의, 입력 속성과 무관한 경로, 도달 범위에 비례하는 작업을 요구합니다.

## 폭별 계측

- [run] 64 / 256 / 1,024필드에서 위치별 호출, 키 열거, 복사, 비교, 정렬을 계측했습니다. 게이트의 `placeChild` 70/262/1,030과 `setOwnKey` 73/265/1,033 증가, 양쪽 연산의 전체 자식 목록 재작성·비교를 확인했습니다. 잎 쓰기와 변경 전후 수치 및 규칙은 별도 표에 있습니다. 계측 표 (original evidence: SP4-walks.md)

## 수정 및 검증

- [read] `refreshTwin.ts:29–35`의 전체 계산은 이전 사본 없음 또는 구조 무효화를 다룹니다. `needsFullBuild.ts:23–35`는 배열 범위 변경(MODEL 86/140), 원본·선언 키 변경으로 extras 분류 무효(MODEL 126/140), 컨테이너 자체 또는 비교할 필드 자리 변경, 배열 항목 배치 변경을 검사합니다. 키의 생존 전환만으로 전체 재조립하지 않습니다.
- [read] 첫 게시 `publishSolved.ts:19`에는 비교 대상이 없고, 일반 커밋 `rebuildOutputs.ts:29`에는 변경 자식만 전달됩니다. 수용한 null·비순수 객체와 템플릿 없는 배열은 기존 로컬 값 규칙을 따릅니다(MODEL 140).
- [read] `buildOutput.ts:57–62`와 `patchTwin.ts:22–27`은 내부 사본의 빈 키 자리를 비열거 상태로 둡니다. `buildReading.ts:69` 및 `linkOutcomeChildren.ts:20`은 변경 수명만 갱신합니다. 자식 이름 조회의 열거 순서는 내부 Proxy에서 유지합니다.
- [read] `EngineState.childLayouts`는 연산 스크래치(operation scratch)입니다. 부모별 변경 자리만 기록하도록 기존 Set을 Map으로 바꿨으며 연산 시작에서 비웁니다.
- [run] 동일 GA 장면에서 전체/증분 비교 7,501경계, 출력·엔진 참조 목록 각 14,116건, 레코드 목록·자체 키 순서 13,823건입니다. 미변경 참조 단언은 출력 1,736건, 엔진 목록 4,853건, 레코드 목록 4,560건입니다. 전체 비교 (original evidence: out/sp4-cost/projection-resumed.log)
- [run] 격리 변이 `append-returning-key`, `drop-child-edits`, `forget-child-lookup-order`가 출력 키 순서, 엔진 참조 목록, 레코드 키 순서에서 각각 실패했고 제거한 실행은 종료 0입니다.
- [run] `rungates.sh sp4` 계약 2,146장면·7,512끝점 차이 0, 오라클 180/180, 제품 terminal 400·injectTo 11·ref 4입니다. 경계 5에서 경로 누락과 오거부가 각각 0입니다. GA (original evidence: out/sp4-gates.log) · 경계 (original evidence: out/sp4-standing/measure.log)
- [read/run] 게이트 2,693,772/5,225,362/16,808,970 → 2,216,942/3,042,341/6,997,081. oneOf 1,724,590/3,160,287/9,259,194 → 1,426,223/1,846,425/3,860,619입니다. [기준](../../steps/05-speed/records/inputs/cost4/REPORT.md) · SP4 (original evidence: out/sp4-standing/gateWidth.log)
- [run] 상시 검사 45/45입니다. 폭별로 증가한 계측 함수는 0개입니다. 게이트 증가분 4,780,139 ≤ 5,475,812(0.9603배), oneOf 2,434,396 ≤ 2,737,906(0.9781배)입니다. BR9 기록을 넣으면 호출과 명령어 기준이 모두 실패합니다. 상시 검사 (original evidence: out/sp4-standing-resumed.log) · BR9 검증 실패 (original evidence: out/sp4-cost/baseline-width/expected-failure.log)
- [run] g0 상대 18셀은 BR9 기준 대비 모두 +1% 이내입니다. 두 수준이 있었던 셀은 분리한 BR9로 재측정했습니다. 나머지는 분리 BR9와 기존 두 기록 중 최솟값을 적용한 경우에도 최대 +0.777%였습니다. 18셀 (original evidence: out/sp4-instruction-comparison.tsv)
- [run] 게이트 32·주입 8·일반 8·배열 8 시드가 BR9과 일치했습니다. 거부 코호트 381개 폼·244개 테스트 기록의 경로와 집계가 같습니다. 거부 (original evidence: out/sp4-routes.log)
- [run] 191개 파일을 BR9 전체 기록 및 별도 그룹의 BR9 실행과 대조했습니다. 1,143통과·42실패 → 1,144통과·41실패, 새 실패 0입니다. `settle.gated-default-expansion.scaling.test.ts`의 “reports a budget error when a gate repeatedly demands another default”가 새로 통과했습니다. BR9의 해당 실행은 50초 시간 제한에 걸렸습니다. 파일별 결과 (original evidence: out/sp4-class.log)
- [run] 두 tsconfig 오류 0, 계약 프레임 2/2, 최종 `ownCopy` 통과입니다. `settle/blueprintInput/`과 `settle/types/engineContract/`는 기준본과 바이트가 같습니다. 프레임 (original evidence: out/sp4-frames.log) · 사본 (original evidence: out/sp4-ownCopy.log)
- [run] 품질은 ESLint, 20분기 초과, 6행 중복, import 위반, 순환, 무효 인용 각각 0→0입니다. 파일 705→711, 줄 20,805→21,034, 함수 705→711, 분기 3,894→3,931, 15분기 이상 45→45입니다. 최종 타입 정리 전후 런타임 SHA-256이 같습니다. 품질 (original evidence: out/sp4-quality.log) · 해시 (original evidence: out/sp4-lint-proof/sha.log)
