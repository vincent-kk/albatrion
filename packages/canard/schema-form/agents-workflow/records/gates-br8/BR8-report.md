시작 08:34 · 종료 09:14 · 계약 추가 `participants[].kind?: string` · 계약 프레임 2/2 통과 [run]

# BR8

- **run** BR7의 `copyDeclaredInput.ts:33`이 선언 객체를 복사할 때 `undefined` 키를 제거했습니다. 53번은 `[{}]` 대 `[{}]`, 66번은 `{}` 대 `{}`로 `write.ts:40`에서 동등 판정을 받아 조기 종료됐습니다. 수정 지점은 BR8의 `copyDeclaredInput.ts:28–35`입니다. 수정 전 추적 (original evidence: scratchBR8/write-trace.log)
- **read/run** MODEL 63·276·280 순서에 따라 명시적 키를 판단 시점까지 입력 복사에 보존합니다. 기존 설치가 해당 소스를 지우며 객체 읽기에서 누락을 표현합니다. 루트 교체와 항목 `update`가 이 복사를 공유합니다. 루트 병합과 삽입·추가도 기존 규칙에 따라 검증했습니다. 배열 단언 (original evidence: harness/arrayWriteAssertions.mts)
- **run** 53 객체 대응의 세 경로 모두 `/row/name`은 `'' → undefined`입니다. 66 객체 대응은 값 `undefined` 그대로, 소스 `{z:1} → undefined`, misfit `true → false`입니다. 두 공개 경로는 배열 사례와 객체 대응에서 본문의 원래 제품 이벤트를 전달합니다. 배열·객체·루트·병합의 지우기와 새 항목의 기본값을 포함해 9개 사례가 통과했습니다.
- **run** 27 `/rows/1/active`, 91 `/rows/2`, 94 `/rows/0`에서 계약·참조의 값, 출력, misfit이 일치합니다. 세 형태 모두 misfit은 계약·참조 `true`, 제품 `false`이며 공개 전달은 일치합니다. 재생 (original evidence: scratchBR8/after.jsonl)
- **read/run** 예산 소진 시 템플릿 좌표에서 컴파일된 선언의 `schemaPath`를 가져옵니다. `readLoopParticipant.ts`에 템플릿별 고정 선언, 조건, 선택된 선언을 조회하는 진단 경로의 가드를 추가했습니다. 스택을 제외한 장면 A, 제품으로 거부된 게이트 루프, 계약에서 실행한 주입 사이클의 보고서가 일치합니다. 예산 단언 (original evidence: harness/budgetReportAssertions.mts)
- **run** `drop-undefined-before-equality`, `blank-compiled-loop-schema-path`, `short-array-range` 변이는 각각 검증을 실패시켰고 원본을 복원했습니다. 변이 기록 (original evidence: out/br8-mutations.log)
- **read/run** 두 배열 생성기에 2% 구간을 추가해 기존 난수 호출 순서를 유지했습니다. `tier2.sh`에서 `runa.sh`와 `runarr.sh`는 각각 기존 1–8 호출과 추가 9–32 호출을 가집니다. zsh 구문과 실제 시드 확장을 검사했습니다.
- **run** `runarr` 1–96에서 93개 시드 차이 0입니다. 53과 66은 각각 38 → 0과 15 → 0입니다. 27·91·94의 제품 차이 기록은 기존과 동일하게 76·12·8입니다. 기존 96개 비교 기록에서 53과 66만 바뀌었고 이전·신규의 변경 행 57개를 모두 남겼습니다. 변경 행 (original evidence: out/br8-array-record-changes.tsv)
- **run** `runa` 1–96 모두 차이 및 키 순서 차이 0이고 기존 비교 기록과 같습니다. 배열 스윕의 90개 시드에서 명시적 키 571개가 추가됐습니다. 분리해 실행한 참조 차등 샘플러는 항목 4,000개에 해당 키 284개를 추가했고 난수 순서가 일치했습니다.

## 검증

- **read** BR7 경계 기록에 종료 행이 생겼고 `DIFFERS`는 0개입니다.
- **run** GA 2,561장면·8,779끝점 중 계약 2,146장면·7,512끝점 차이 0, 오라클 180/180입니다. 제품 경로 terminal 400, injectTo 11, ref 4입니다. GA (original evidence: out/br8-ga-run.log)
- **run** `measure.mts` 경계 5 종료 0, 경로 누락과 오거부 각 0입니다. `standingChecks.sh br8` 재실행에서 43/43 통과입니다. BR7 대비 일곱 명령어 비율은 0.9998–1.0027이고 방문 횟수 검사도 통과했습니다. 첫 실행의 방문 검사에는 BR7이 아직 정규 위치에 기록을 쓰지 않았습니다. 상시 검사 (original evidence: out/br8-standing.log)
- **run** BR4 증인 28개에서 27개 통과 및 95번의 기존 실패와 경로가 일치합니다. `refusals.sh br8`은 225개 시험·381개 폼에서 BR7과 거부 계수 및 경로 차이 0입니다. 증인 (original evidence: out/br8-witnesses.tsv) · 거부 (original evidence: out/br8-refusals.txt)
- **run** 지정 배열 13파일·97시험에서 86개 통과, 기존 실패 11개입니다. 배열 (original evidence: out/br8-array-tests.log)
- **run** `rungate` 시드 1–32와 `runfeat inject` 1–8은 계약 경로에서 차이 0입니다. `diff-types` 12모드와 `diff-rec`·`diff-inj`는 재귀 시드 4개의 재시도를 포함해서 112개 결과가 차이 0입니다.
- **run** BR7 전체 기록과 229개 시험 파일을 대조했습니다. 완료한 1,455개에서 1,386통과·69기존 실패로 상태 차이 0, 새 통과 0입니다. 파일별 대조 (original evidence: out/br8-class-compare-br7.log)
- **run** 두 tsconfig 오류 0, 계약 프레임 2/2, `ownCopy: pass`입니다. `blueprintInput/`은 바이트 단위로 같습니다. `types/engineContract/`에는 위 선택 멤버 한 개만 추가했습니다.
- **run/read** 품질의 파일 701 → 702, 줄 20,677 → 20,693, 함수 699 → 700, 분기 3,893 → 3,890, 15분기 이상 함수 45 → 45입니다. 기존 함수별 분기는 증가하지 않았습니다. 구조 표시 파일 12개는 이름이 같습니다. ESLint·20분기 초과·중복·import 위반·순환·무효 인용은 각각 0입니다. 품질 대조 (original evidence: out/br8-quality-delta.log)
- **not done yet** `batchDeclarativeWrites.test.ts`의 일반 필드·가상 쌍 두 시험에서 58초 제한 안에 최종 판정을 받지 못했습니다. 두 시험에서 확인된 폼 3,000개는 모두 제품 경로였습니다. 재시도 (original evidence: out/br8-batch-declarative-node24.log)
- **not done yet** 지시대로 작업자는 경계의 차등 다섯 개를 실행하지 않았습니다. 참조 배열 생성기를 바꾼 뒤 `f1-diff-arr6c.log`의 경계 고정 기록 비교와 변경 시 재생성은 남아 있습니다. 일반 배열·평면 스윕의 기존 비교 기록은 위에 대조했습니다.
