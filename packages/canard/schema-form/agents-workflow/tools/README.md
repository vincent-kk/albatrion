# 검증 도구

새 엔진의 값은 독립 참조 인터프리터로 판정합니다. 과거 제품 결과가 필요한 `runa.sh`, `runarr.sh`, `tier2.sh`의 제품 기준 실행과 `pass_table.py`의 제품 결과 대조에는 별도 환경에서 `archive/settlement-engine-step-model`을 빌드해 얻은 자료를 사용합니다. `rund.sh`와 교대 실행 벤치마크의 재구축 전 비교는 `archive/settlement-engine-before-rebuild`에서 빌드합니다. 어떤 비교도 브랜치에 옛 구현을 남길 근거가 되지 않습니다.

브랜치의 진입점과 기준 변수는 [도구 위치](LOCATIONS.md)에서 확인합니다. 아래 명령 형식은 [전반부 기록](../records/README.md)의 재현 정보를 보존합니다. `C`는 후보 트리, `label`은 실행 이름, `PKG`는 검증 도구가 사용한 schema-form 패키지입니다. 현재 브랜치에서는 이식된 진입점을 사용합니다.

<a id="scene-judge"></a>

## 장면 판정

지원한 관측 지점의 차이와 이름 있는 거부를 각각 확인합니다. `zsh "$C/harness/rungates.sh" label`을 실행하고 `out/label-gates.log`의 마지막 줄과 `out/label-gates.json`의 판정 및 관측을 읽습니다. 경계 5는 `PKG`에서 `node --import tsx "$C/harness/measure.mts" "$C/out/label-gates.json" 5`로 검사했습니다. 최종 장면 실행은 10초였고 경계 5의 별도 시간은 기록에 없습니다. 거부한 장면은 참조의 판정이 있어도 새 엔진의 일치 수에 넣지 않습니다. 범위를 정하기 전에 스키마를 읽습니다.

<a id="standing-checks"></a>

## 상시 검사

계약 장면, 배열, 주입, 참조, 예산·공용체·타입 비교, 레코드 구조, 명령어 수, 필드별 방문을 함께 확인합니다. `zsh "$C/harness/standingChecks.sh" label`의 출력에 검사별 판정이 있습니다. 최종 기록은 46개 중 46개이며 인계에는 약 10분으로 적혀 있습니다. `harness/instr-base.txt`는 비교 기준을 정합니다. 명령어 검사에는 지정된 7개 항목이 있으며 규모별 작업량이 달라지는 변경에는 더 넓은 비교를 별도로 실행합니다.

<a id="boundary-run"></a>

## 경계 검사

전체 unit과 render에서 의도한 실패의 목록을 대조하고 새 미분류 실패를 검출합니다. 과거에는 `zsh "$C/harness/tier2.sh" label`을 단독으로 실행했고, `ownCopy.sh`, 참조 로그 5개, 테스트 제한 120,000밀리초, 시드, 장면, 배열, 호출 수와 상시 검사 결과를 수집했습니다. 최종 경계는 14:58:47부터 15:38:02까지 약 40분이며 전체 테스트는 330초였습니다. 로그의 `cmp ... DIFFERS`는 프로세스가 성공으로 끝나도 확인합니다. 빌드와 테스트를 겹쳐 실행하면 부하로 시간 초과가 생길 수 있습니다. 이 경계의 일반·배열·조건 시드는 1–32입니다.

<a id="pass-table"></a>

## 통과표

실행 자료에서 명제, 값, 판정, 범위와 시각을 출력합니다. 기록된 명령은 스크립트가 있는 위치에서 실행하는 `python3 pass_table.py "$C" label time-label "$C/out/q-label"`입니다. 필수 자료가 없으면 `NOT MEASURED`를 출력합니다. 별도 실행 시간은 기록에 없습니다. 과거 C3 거리는 unit 테스트 제목만 집계했고 전체 실행은 unit과 render를 고정 기준 하나와 비교했습니다. 새 브랜치의 실패는 제목과 거부 이름을 확인하여 한 단계에 배정합니다.

<a id="random-seeds"></a>

## 무작위 시드

시드별 300개 연산에서 값 차이와 거부를 확인합니다. 과거 명령은 `zsh "$C/harness/rungate.sh" {1..8}`, `zsh "$C/harness/runfeat.sh" inject {1..8}`, `zsh "$C/harness/runfeat.sh" ref {1..8}`, `zsh "$C/harness/runa.sh" {1..8}`, `zsh "$C/harness/runarr.sh" {1..8}`입니다. 절반을 닫을 때는 범위를 1–96으로 넓힙니다. 조건, 주입, 재귀는 독립 참조와, 일반·배열의 과거 제품 비교는 단계 모델 원본 태그의 결과와 대조합니다. 최종 경계에서 8개 시드는 조건 38초, 일반 51초, 배열 42초였습니다. 주입과 재귀의 별도 시간은 여기에 없습니다. 전수 실행의 재귀 시드 96개는 모두 거부되었고, 배열의 타입 불일치 차이는 알려진 3건입니다.

<a id="reference-differentials"></a>

## 참조 차이 검사

독립 참조와의 비교 결과를 고정 기록 5개에 대조합니다. `tier2.sh`가 실행한 항목은 `core-m1/final2.sh`, `core-m1/finalc.sh`, `core-m1/finalc2.sh`, 각 시드 1–8에서 300개 연산을 비교한 `core-m1/diff-arr6c.mts`, `core-m1/p5/runa.sh 1 2 3 4 5 6 7 8`입니다. 최종 시간은 겹쳐 실행한 순서대로 각각 938초, 672초, 508초, 79초, 61초입니다. 고정 `f1` 로그에 대한 `cmp` 판정 5개를 출력합니다. 상시 검사에는 예산과 이전 배치 검증도 있습니다. 고정 로그에는 알려진 차이와 옛 검증용 어댑터를 통해 같은 코어를 검사한 결과가 있으므로 어느 진입점을 실행했는지 확인합니다.

<a id="call-counts"></a>

## 호출 수

규모가 늘 때 작업량의 증가율과 새 필드별 방문을 확인합니다. `zsh "$C/harness/counts.sh" label`은 연산 6종을 너비 64, 256, 1,024에서 측정하고 종류별 JSON을 작성한 뒤 배열 도입 전 자료와 비교합니다. 최종 실행은 25초입니다. `zsh "$C/harness/fieldVisitorCounts.sh" output-directory predecessor-records predecessor-label`은 규모에 따라 늘어난 호출을 출력합니다. 별도 실행 시간은 기록에 없습니다. 계수 범위는 엔진 함수, 게시 함수, 수식 호출입니다. 내장 함수나 일부 표면 작업에서는 호출 수가 같아도 명령어가 늘 수 있습니다.

<a id="retired-instructions"></a>

## 완료된 명령어 수

비교군마다 별도 Node 프로세스에서 준비하고 측정합니다. 과거 최종 사본의 직전 기준 비교 명령은 `INSTR_RATIO_LIMIT=1.03 zsh "$C/harness/instr.sh" label "$C/../gates-br9" scenario=size`입니다. 번들 검증과 교대 순서를 유지하며 완료된 명령어와 호출 스레드의 처리 시간, 비율을 출력합니다. 같은 V8 isolate에서는 준비 과정이 `copyTwin` 복사 피드백을 바꿔 동일한 리프 쓰기에서 최대 12% 차이를 만들었습니다. 전체 명령어 실행의 별도 시간은 이 기록에 없습니다. 다른 비교군 번들은 후보 트리 바깥에 둡니다. [복사 실험](../steps/05-speed/records/inputs/leaf-plateau/REPORT.md)

<a id="elapsed-time"></a>

## 경과 시간

다른 작업 없이 현재 커밋과 재구축 전 고정 태그의 엔진 번들을 비교합니다. 작업 중에는 `yarn workspace @canard/schema-form bench:speed:focus --cell leaf-write=256`을 실행합니다. 같은 명령의 스크립트 이름을 `bench:speed:standard` 또는 `bench:speed:full`로 바꾸면 64·256·1,024 또는 64·256·1,024·4,096 너비를 검사합니다. 정식 실행에는 Work 2 근거를 `--evidence <file>`로 넘깁니다. 같은 실행 코드의 이전 커밋에서 검증했다면 그 커밋을 `--evidence-commit <commit>`으로 적습니다. 후보·기준은 커밋에서 아카이브해 외부 캐시에서 빌드합니다.

각 실행은 패키지의 Git 무시 경로인 `tools/step-engine/out/speed/`에 원본 JSON과 요약 TSV를 나란히 씁니다. 원본 위치는 `--output <file>` 또는 `--output-directory <dir>`로 지정할 수 있습니다. 정식 실행의 TSV는 `agents-workflow/steps/<step>/records/speed-summaries/<date>-<commit>-<mode>.tsv`에도 저장되며 이 사본을 버전 관리에 남깁니다. 마지막 출력 줄에서 경로들을 확인합니다.

패키지에서 `node tools/benchmarks/speed/compare.mjs --old <older.tsv> --new <newer.tsv>`로 셀별 비율 변화와 잡음 폭 이내 여부를 확인합니다. 특정 셀의 원시 라운드가 필요하면 같은 명령에 양쪽 JSON을 지정합니다. 보관한 원본에서 요약을 다시 만들 때는 `node tools/benchmarks/speed/writeSummary.mjs <record.json> <summary.tsv>`를 실행합니다.

다른 작업 없이 번들끼리 비교합니다. 과거 `zsh "$C/harness/h2h.sh" label`은 배열 도입 전 번들의 고정 자료와 18개 항목을 대조했습니다. `scenario=size`로 항목을 고를 수 있습니다. 짝별 시간, 비율, 1.10 판정과 항목별 JSON 및 로그를 남깁니다. 최종 세 번은 합계 11분입니다. 항목 안에서 두 비교군이 프로세스를 공유하므로 준비 순서의 영향 가능성이 있으며 확인은 남았습니다. 재구축 전 기준 비교는 태그에서 빌드한 번들과 `rund.sh` 또는 교대 실행 벤치마크를 사용합니다. [속도 단계](../steps/05-speed/README.md)

<a id="quality"></a>

## 품질

테스트를 제외한 전체 settle 소스를 검사합니다. `zsh "$C/harness/quality.sh" "$C" label`은 `out/q-label`에 린트, 소스 규모, 중복, 가져오기와 인용 결과를 기록합니다. 최종 린트는 191초이며 도구 전체 시간은 기록에 없습니다. 원자료를 읽고 타입은 별도로 검사합니다. 규칙 없는 분기나 여러 곳에 구현된 결정은 인벤토리에서 별도로 확인합니다.

## 분류 목록

단계별 이름 있는 거부와 과거 내부 검사 분류를 구분합니다. 결정된 차이에는 결정과 기대값 및 실제 단언이 있고, 내부 구현 단언에는 단언과 소스 줄이 있습니다. `pass_table.py`의 과거 적용 결과와 실제 단언을 함께 확인합니다. 기존 엔진의 내부 단언과 변경 집합 검사는 브랜치에서 제외합니다. 공개 계약으로 옮기는 테스트는 원래 목적을 유지합니다. 필요한 관측 항목이 없는 사례는 미판정으로 기록합니다. 조회 시간은 따로 기록되지 않았습니다.
