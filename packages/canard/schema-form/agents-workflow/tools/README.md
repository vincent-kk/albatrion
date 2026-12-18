# 검증 도구

패키지 디렉터리에서 아래 명령을 실행합니다. 새 엔진의 장면은 독립 참조 인터프리터로 판정합니다. 도구와 입력의 위치는 [도구 위치](LOCATIONS.md)에서 확인합니다.

<a id="scene-judge"></a>

## 장면 판정

`zsh tools/step-engine/harness/rungates.sh label`을 실행합니다. `tools/step-engine/out/label-gates.log`와 `tools/step-engine/out/label-gates.json`에서 관측 지점의 차이와 이름 있는 거부를 확인합니다. 거부한 장면은 참조 판정이 있어도 새 엔진의 일치 수에 넣지 않습니다.

<a id="standing-checks"></a>

## 상시 검사

`zsh tools/step-engine/harness/standingChecks.sh label --without-baselines`은 계약 장면, 배열, 주입, 참조, 예산과 레코드 구조를 확인합니다. 같은 이름으로 장면 판정을 실행한 뒤 `zsh tools/step-engine/harness/standingChecks.sh label measure`를 실행하면 장면의 지원 여부와 거부 이름을 고정 분류에 대조합니다. 모든 항목을 실행하려면 [명령어 수](#retired-instructions)와 [호출 수](#call-counts)의 비교 입력을 준비한 뒤 `zsh tools/step-engine/harness/standingChecks.sh label`을 실행합니다.

<a id="boundary-run"></a>

## 합류 전 전체 확인

`unit`, `render`, `react18`, `production`, `storybook` 다섯 프로젝트를 모두 격리 실행합니다. 아래 첫 명령은 `unit`을 선택합니다. 같은 명령에서 프로젝트 이름과 출력 파일을 바꾸어 `render`, `react18`, `storybook`을 각각 실행합니다. `production`은 빌드한 번들로 별도로 실행합니다.

```sh
mkdir -p tools/step-engine/out/boundary
SCHEMA_FORM_SCALE_RANGE=complete yarn test --run --isolate --cache false --allowOnly=false --reporter ./tools/step-engine/bin/project-json-reporter.mjs --project unit --outputFile tools/step-engine/out/boundary/unit.json
NODE_ENV=production SCHEMA_FORM_SCALE_RANGE=complete yarn test --run --isolate --configLoader runner --cache false --allowOnly=false --reporter ./tools/step-engine/bin/project-json-reporter.mjs --project production --outputFile tools/step-engine/out/boundary/production.json
```

중단되었거나 완료된 사례가 없는 프로젝트는 다시 실행합니다. 다섯 보고서의 `testResults`와 `unhandledErrors` 배열을 각각 합치고 `numFailedTests`를 합산한 보고서를 `tools/step-engine/out/boundary/full.json`으로 저장합니다. `python3 tools/step-engine/bin/check-failing-set tools/step-engine/out/boundary/full.json`으로 미등록 실패와 더 이상 실패하지 않는 등록 사례를 양방향으로 확인합니다. 같은 경계에서 [장면 판정](#scene-judge)과 [상시 검사](#standing-checks)를 실행합니다.

<a id="pass-table"></a>

## 통과표

통과표를 만들던 스크립트는 저장소에 없으며 여러 검사의 결과를 한 표에 모으는 대체 명령도 없습니다. 실패 목록 대조, 장면 판정과 상시 검사는 [합류 전 전체 확인](#boundary-run)의 명령으로 각각 확인합니다.

<a id="random-seeds"></a>

## 무작위 시드

`zsh tools/step-engine/harness/rungate.sh 1 2`로 조건 폼의 시드별 연산을 독립 참조와 비교합니다. `zsh tools/step-engine/harness/runfeat.sh inject 1 2`와 `zsh tools/step-engine/harness/runfeat.sh ref 1 2`로 주입과 재귀 입력을 확인합니다. 두 도구는 시드마다 300개 연산을 요청하며, 구성 단계에서 거부된 입력은 거부 이름을 보고합니다.

<a id="reference-differentials"></a>

## 참조 차이 검사

전반부의 고정 로그 다섯 개를 대조하던 스크립트는 저장소에 없습니다. 그 다섯 비교와 같은 범위를 검사하는 명령은 없습니다. 현재 제품의 장면과 무작위 입력은 [장면 판정](#scene-judge), [무작위 시드](#random-seeds)와 [상시 검사](#standing-checks)로 확인합니다.

<a id="call-counts"></a>

## 호출 수

`node --import tsx tools/benchmarks/call-counts/counts.mts leaf-write 64,256,1024 tools/step-engine/out/leaf-write-counts.json`은 현재 제품 엔진의 계산 함수와 컴파일된 수식의 호출을 규모별로 셉니다. 배열 연산도 시나리오 이름으로 선택할 수 있습니다. 호출 수가 같아도 내장 함수나 표면 작업의 명령어 수는 늘 수 있습니다.

`zsh tools/step-engine/harness/fieldVisitorCounts.sh <output-directory> <records-directory> <label>`은 여섯 연산을 각각 너비 64, 256, 1,024에서 측정해, 너비에 따라 호출이 늘어나는 함수가 추가됐는지 검사합니다. 비교하려면 현재 측정 방식에 맞는 기준을 다시 정해야 합니다. 기준 디렉터리에는 시나리오마다 `<label>-counts-<scenario>.json`이 필요합니다.

<a id="retired-instructions"></a>

## 완료된 명령어 수

`INSTR_RATIO_LIMIT=1.03 zsh tools/step-engine/harness/instr.sh label <br9-source-directory> leaf-write=256`으로 현재 소스와 BR9의 완료된 명령어 수 및 호출 스레드 처리 시간을 비교합니다. 기준 번들은 별도 schema-form 패키지에서 빌드하므로 `STEP_ENGINE_BASELINE_PACKAGE_ROOT`로 해당 패키지를 지정합니다. 비교군마다 별도 Node 프로세스에서 준비하고 교대로 측정합니다. [복사 실험](../steps/05-speed/records/inputs/leaf-plateau/REPORT.md)

<a id="elapsed-time"></a>

## 경과 시간

다른 작업 없이 현재 커밋과 재구축 전 고정 태그의 엔진 번들을 비교합니다. 작업 중에는 `yarn workspace @canard/schema-form bench:speed:focus --cell leaf-write=256`을 실행합니다. 같은 명령의 스크립트 이름을 `bench:speed:standard` 또는 `bench:speed:full`로 바꾸면 64·256·1,024 또는 64·256·1,024·4,096 너비를 검사합니다. 정식 실행에는 Work 2 근거를 `--evidence <file>`로 넘깁니다. 같은 실행 코드의 이전 커밋에서 검증했다면 그 커밋을 `--evidence-commit <commit>`으로 적습니다. 후보·기준은 커밋에서 아카이브해 외부 캐시에서 빌드합니다.

각 실행은 패키지의 Git 무시 경로인 `tools/step-engine/out/speed/`에 원본 JSON과 요약 TSV를 나란히 씁니다. 원본 위치는 `--output <file>` 또는 `--output-directory <dir>`로 지정할 수 있습니다. 정식 실행의 TSV는 `agents-workflow/steps/<step>/records/speed-summaries/<date>-<commit>-<mode>.tsv`에도 저장되며 이 사본을 버전 관리에 남깁니다. 마지막 출력 줄에서 경로들을 확인합니다.

패키지에서 `node tools/benchmarks/speed/compare.mjs --old <older.tsv> --new <newer.tsv>`로 셀별 비율 변화와 잡음 폭 이내 여부를 확인합니다. 특정 셀의 원시 라운드가 필요하면 같은 명령에 양쪽 JSON을 지정합니다. 보관한 원본에서 요약을 다시 만들 때는 `node tools/benchmarks/speed/writeSummary.mjs <record.json> <summary.tsv>`를 실행합니다.

<a id="quality"></a>

## 품질

`zsh tools/step-engine/harness/quality.sh label`은 엔진 계산 소스에서 테스트를 제외하고 린트, 소스 규모, 중복, 가져오기와 모델 인용을 `tools/step-engine/out/q-label/`에 기록합니다. 세부 판정은 원자료에서 확인하고 타입은 `yarn typecheck`로 검사합니다.

## 분류 목록

실행 결과의 거부 이름은 `tools/step-engine/lists/refusals.tsv`와 대조합니다. 결정된 동작 차이는 `tools/step-engine/judge-lists/decided-changes.tsv`에서 확인합니다. 필요한 관측 항목이 없는 사례는 미판정으로 기록합니다.
