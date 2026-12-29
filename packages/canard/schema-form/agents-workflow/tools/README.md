# 검증 도구

패키지 디렉터리에서 아래 명령을 실행합니다. 계산 결과의 기준은 [Lean 모델](../../models/README.md)입니다. 도구와 입력의 위치는 [도구 위치](LOCATIONS.md)에서 확인합니다.

<a id="scene-judge"></a>

## 판정 장면

[scenes.json](../../tools/model-scenes/scenes.json)에 장면마다 스키마, 초기값, 입력과 Lean 모델이 낸 결과가 있습니다. `src/core/engine/__tests__/modelScenes.test.ts`가 이 장면을 엔진에서 실행해 비교하고, `src/core/engine/__tests__/wave-reference/`는 모델 정의를 옮긴 참조 인터프리터입니다. 둘 다 `yarn test:engine`에서 실행됩니다. 모델에서 결과를 다시 뽑는 명령은 [파동 엔진 규격](../steps/00-floor/WAVE-ENGINE.md#판정-장면을-다시-뽑는-방법)에 있습니다.

<a id="engine-tests"></a>

## 엔진 시험

`yarn test:engine`은 엔진 단위 시험을 실행하고 [기대 실패 목록](../../tools/engine-tests/lists/failing-tests.tsv)과 양방향으로 비교합니다. 목록 밖의 실패와, 목록에 있는데 통과한 사례를 모두 실패로 처리합니다.

<a id="boundary-run"></a>

## 합류 전 전체 확인

`unit`, `render`, `react18`, `production`, `storybook` 다섯 프로젝트를 모두 격리 실행합니다. 아래 첫 명령은 `unit`을 선택합니다. 같은 명령에서 프로젝트 이름과 출력 파일을 바꾸어 `render`, `react18`, `storybook`을 각각 실행합니다. `production`은 빌드한 번들로 별도로 실행합니다.

```sh
mkdir -p benchmarks/.results/boundary
SCHEMA_FORM_SCALE_RANGE=complete yarn test --run --isolate --cache false --allowOnly=false --reporter ./tools/engine-tests/bin/project-json-reporter.mjs --project unit --outputFile benchmarks/.results/boundary/unit.json
NODE_ENV=production SCHEMA_FORM_SCALE_RANGE=complete yarn test --run --isolate --configLoader runner --cache false --allowOnly=false --reporter ./tools/engine-tests/bin/project-json-reporter.mjs --project production --outputFile benchmarks/.results/boundary/production.json
```

한 프로젝트를 여러 부분으로 나누어 실행해도 됩니다. 폴더를 하나씩 적으면 거기 없는 폴더의 시험이 말없이 빠지므로, 끝나면 `python3 tools/engine-tests/bin/list-missing-files <보고서>...`로 셉니다. 저장소의 시험 파일 가운데 어느 보고서에도 결과가 없는 파일을 적으며, 그 파일들을 마지막 부분으로 실행합니다. 명령줄의 `--exclude`는 프로젝트마다 제외 목록이 따로 있어 듣지 않습니다. 모든 프로젝트를 실행했으면 0개이고, `production`을 빼면 그 프로젝트의 두 파일만 남습니다.

중단되었거나 완료된 사례가 없는 프로젝트는 다시 실행합니다. 다섯 보고서의 `testResults`와 `unhandledErrors` 배열을 각각 합치고 `numFailedTests`를 합산한 보고서를 `benchmarks/.results/boundary/full.json`으로 저장합니다. `python3 tools/engine-tests/bin/check-failing-set benchmarks/.results/boundary/full.json`으로 미등록 실패와 더 이상 실패하지 않는 등록 사례를 양방향으로 확인합니다.

<a id="call-counts"></a>

## 호출 수

`yarn bench:growth`는 폼의 크기를 64에서 256으로 키우고, 입력 하나에 함수마다 가장 많이 실행된 구간의 횟수를 비교합니다. 정해진 수의 필드만 바꾸는 입력에서 크기를 따라 늘어나는 함수와, 불러오기나 행 옮기기에서 정렬(n log n)보다 빠르게 늘어나는 함수를 찾습니다. 이미 아는 것은 [growing-functions.tsv](../../tools/benchmarks/call-counts/growing-functions.tsv)에 있으며, 목록에 없는 함수가 나오거나 목록의 함수가 더 늘어나지 않으면 실패합니다. 목록은 늘어나는 양도 적습니다. 양은 필드나 행이 하나 늘 때 세는 입력 두 번에 더 실행되는 횟수이며, 적힌 양의 1.25배보다 커지거나 그만큼 작아지면 실패하고 고칠 줄을 출력합니다. 한 번 보던 행을 두 번 보거나 두 번 보던 행을 세 번 보면 이 폭을 넘고, 행의 수와 관계없는 호출은 양에 들지 않습니다. 일부러 줄였으면 목록의 숫자를 낮춥니다. `--sizes`로 크기를 바꾸면 이름만 비교합니다. 엔진이 거부하는 모양도 거부 이름으로 목록에 있어 열리면 알려 줍니다.

다음 경우에만 `yarn bench:growth --sizes 256,1024`나 [경과 시간](#elapsed-time)으로 더 크게 잽니다.

- 64와 256의 결과로 판단이 서지 않습니다.
- 객체를 통째로 복사하거나 키를 모두 나열하는 코드(`{ ...value }`, `Object.keys`)를 바꿨습니다. 자바스크립트 실행기 안에서 하는 일은 횟수에 나타나지 않으므로 시간으로 재야 합니다.
- [속도 단계](../steps/05-speed/README.md)에서 정식으로 잽니다.

`node --import tsx tools/benchmarks/call-counts/counts.mts leaf-write 64,256,1024 benchmarks/.results/leaf-write-counts.json`은 현재 제품 엔진의 계산 함수와 컴파일된 수식의 호출을 규모별로 셉니다. 배열 연산도 시나리오 이름으로 선택할 수 있습니다. 호출 수가 같아도 내장 함수나 표면 작업의 명령어 수는 늘 수 있습니다.

<a id="elapsed-time"></a>

## 경과 시간

다른 작업 없이 현재 커밋과 재구축 전 고정 태그의 엔진 번들을 비교합니다. 작업 중에는 `yarn workspace @canard/schema-form bench:speed:focus --cell leaf-write=256`을 실행합니다. 같은 명령의 스크립트 이름을 `bench:speed:standard` 또는 `bench:speed:full`로 바꾸면 64·256·1,024 또는 64·256·1,024·4,096 너비를 검사합니다. 정식 실행에는 그 커밋의 값을 검증한 결과 파일을 `--evidence <file>`로 넘깁니다. 파일에 커밋의 해시 전체가 적혀 있어야 합니다. 같은 실행 코드의 이전 커밋에서 검증했다면 그 커밋을 `--evidence-commit <commit>`으로 적습니다. 후보·기준은 커밋에서 아카이브해 외부 캐시에서 빌드합니다.

각 실행은 패키지의 Git 무시 경로인 `benchmarks/.results/speed/`에 원본 JSON과 요약 TSV를 나란히 씁니다. 원본 위치는 `--output <file>` 또는 `--output-directory <dir>`로 지정할 수 있습니다. 정식 실행의 TSV는 `agents-workflow/steps/<step>/records/speed-summaries/<date>-<commit>-<mode>.tsv`에도 저장되며 이 사본을 버전 관리에 남깁니다. 마지막 출력 줄에서 경로들을 확인합니다.

패키지에서 `node tools/benchmarks/speed/compare.mjs --old <older.tsv> --new <newer.tsv>`로 셀별 비율 변화와 잡음 폭 이내 여부를 확인합니다. 특정 셀의 원시 라운드가 필요하면 같은 명령에 양쪽 JSON을 지정합니다. 보관한 원본에서 요약을 다시 만들 때는 `node tools/benchmarks/speed/writeSummary.mjs <record.json> <summary.tsv>`를 실행합니다.

## 거부 이름

실행 결과의 거부 이름은 [거부 목록](../../tools/engine-tests/lists/refusals.tsv)과 대조합니다.
