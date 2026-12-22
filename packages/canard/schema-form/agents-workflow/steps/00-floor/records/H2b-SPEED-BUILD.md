**Commands and wall time** — `bench:speed:focus` 5.53초, 잠정 `bench:speed:standard` 118.91초, `bench:speed:full` 미실행입니다.<br>
**Support** — 32개 연산 중 기준 29개 통과·이름 있는 거부 0개·기대와 다른 동작 3개, 후보 24개 통과·이름 있는 거부 8개입니다. 너비 64·256·1,024·4,096의 사전 판정이 모두 같습니다.<br>
**Risk** — 기준과 후보에 같은 스키마와 준비 쓰기를 주어도 결과가 다를 수 있습니다. 현재 `object-write`의 준비 출력부터 다릅니다.

이 기록에 적힌 `bench/speed/`의 도구는 지금 `tools/benchmarks/speed/`에 있습니다. 실행 방법은 [도구 안내](../../../tools/README.md#elapsed-time)를 따릅니다.

## Work order 1 — Record protocol

패키지 루트 기준 `node --test bench/speed/__tests__/record.test.mjs`에서 거부에 시간 삽입, 중복 또는 누락 셀, 마지막 채택 슬롯 누락, 원시 슬롯으로 재현되지 않는 요약을 검사했습니다. 같은 원오류의 중복 수신만 합치고, 이름 없는 오류와 연산 중 오류를 구분하는 검사도 통과했습니다. 레코드에는 05의 명령어 수와 메모리를 위한 필드가 있습니다.

## Work order 2 — Archives and artifacts

`node bench/speed/prepare.mjs --diagnostic`으로 기준 `41c0ce5b08fb5ddfe79538f2b3e32c4c5563d098`와 focus 후보 `639873ae3b60a339fae2418e01de4ad8aaaeb9d7`을 외부 캐시의 별도 Git 아카이브에서 Node `v24.20.0`, Yarn `4.12.0`으로 빌드했습니다. 같은 후보를 지정하여 `--verify-rebuild`로 두 아카이브를 독립 재빌드했고 각 산출물의 해시와 캐시 재검증이 일치했습니다. `git ls-remote --tags origin 'refs/tags/archive/settlement-engine-before-rebuild*'`가 반환한 역참조 커밋은 고정 기준과 같습니다. `node --test bench/speed/__tests__/artifact.test.mjs`에서 원본 앵커, 바인딩 사본 1바이트 손상, 잘못된 커밋 표기, 경로 이탈을 검사했습니다.

## Work order 3 — Engine bindings

`node bench/speed/verify.mjs --check bindings`로 양쪽의 번들 경로와 해시, 별도 PID, Node 실행 파일과 플래그, 쓰기·배열·배치·문맥·검증을 확인했습니다. `benchmarks/distEngine/loadDistEngine.ts`의 번들 사본에 export를 추가하는 방식과 값 순회, `createBenchmarkValidator.ts`의 AJV 옵션 및 오류 변환을 옮겼습니다. 브라우저나 Form을 마운트하지 않고 같은 바인딩 진입점으로 트리를 생성하고 마운트합니다. 제품 파일과 공개 export는 그대로 두었습니다.

## Work order 4 — Catalog and witnesses

`node bench/speed/verify.mjs --check catalog`로 양쪽 128개씩을 사전 검사했습니다. 양쪽 통과는 92개 셀입니다. `node bench/speed/verify.mjs --check counterexamples`는 64 너비에서 정상 판정을 받은 53개 측별 사례에 대해 쓰기를 생략하거나 로드 입력을 바꾸면 단언이 실패함을 확인했습니다.

| Operation | Base | Candidate |
| --- | --- | --- |
| `object-write` | 준비 쓰기 두 번 뒤 독립 수식의 `v0`은 1입니다. 모델 기대값은 2입니다. | 통과 |
| `delivery` | 통과 | `controls.watch` |
| `inject-gated` | `approved=true` 뒤 `receipt`가 출력에 없습니다. 기대값은 `SKU`입니다. | `controls.inject` |
| `ref-gated` | 통과 | `gate` |
| `strategy-switch` | 로드에서 `TERMINAL_STRATEGY_MISMATCH`가 발생합니다. 구조화된 거부 요건을 충족하지 않습니다. | `options.terminal` |
| `terminal-fixed` | 통과 | `options.terminal` |
| `prefix-tuple` | 통과 | `tuple` |
| `trim-tail` | 통과 | `options.omitTrailingEmpty` |
| `loop-discovery` | 통과 | `derivedContainer` |

나머지 23개 연산은 모든 너비에서 양쪽 값과 관측값이 일치했습니다. 세 차이는 각각 `incomparable`과 `base differs from the expectation`으로 기록합니다. 기준의 관측과 기대를 보존하고, 후보가 통과한 `object-write`는 후보 단독 시간을 기록합니다.

`node bench/speed/checkBaseDifferences.mjs`로 공통 샘플러를 거치지 않고 최소 입력을 재현했습니다. `object-write`는 숫자 세 필드에서 전체 객체를 `changed=0, 1, 2` 순서로 쓰면 기본 호출과 명시 `SetValueOption.Overwrite` 모두 기준의 `v0=1`, 후보의 `v0=2`를 냈습니다. [DECISIONS.md](../../../../agents-workflow/behavior/DECISIONS.md)의 초기화와 전체 쓰기 규칙은 입력을 보호하는 초기화와 이미 마운트한 노드의 전체 쓰기를 구분합니다. 이 사례를 직접 명시하는 행은 `decided-changes.tsv`에서 확인하지 못했습니다.

`inject-gated`는 세 필드에서 기준이 승인 변경을 게시했지만 수신 필드를 채우지 않았습니다. 활성 필드에 새로 연결된 핸들러가 즉시 반응한다는 결정이 `receipt='SKU'` 기대를 설명합니다. `strategy-switch`는 스위치와 자식 하나만 남겨도 기준의 마운트 전에 `JSON_SCHEMA_ERROR.TERMINAL_STRATEGY_MISMATCH`가 발생했습니다. 선택된 선언으로 전략을 정하고 그 오류 이름을 사용 중단 예정으로 유지한다는 결정이 차이를 설명합니다.

## Work order 5 — Sampling and slowdown

`node --test bench/speed/__tests__/sampling.test.mjs`에서 ABBA·BAAB 교대, 단독 측 슬롯, 짧은 슬롯의 반복 수 증분, 짝별 비율의 중앙값과 선형 보간 사분위를 확인했습니다. 보간식은 `benchmarks/alternating/utils/summarizeSamples.ts`에서 옮겼습니다.

`node bench/speed/verify.mjs --check slowdown`을 단독 실행했습니다. `commit=256`이 호출하는 `setValue` 한 곳에 981,786회 반복을 넣었습니다. 변경 사본 SHA-256은 `1df880167c5bcb241ef8fa9fe88a4eadc4e299ab15697c15eba04d71e26d0d65`입니다. 변경한 쪽에서 표본마다 호출 1회, 반대쪽에서 호출 0회였으며 원본과 관측값이 같았습니다.

| Slowdown control | Base ms/op | Candidate ms/op | Median R [Q1, Q3] |
| --- | ---: | ---: | ---: |
| Original A/A | 0.08182 | 0.08385 | 1.018 [0.999, 1.026] |
| Candidate copy only | 0.09966 | 2.52860 | 25.785 [24.119, 25.837] |
| Base copy only | 2.56162 | 0.09065 | 0.0353 [0.0352, 0.0374] |
| Restored A/A | 0.08302 | 0.08499 | 1.031 [1.027, 1.058] |

`node bench/speed/run.mjs focus --arms <arms.json> --diagnostic --cell leaf-write=256 --output <record>`의 계측 wall time은 5.53초입니다. `leaf-write=256`의 후보/기준은 0.584 [0.565, 0.617]입니다.

| Focus A/A | Median R [Q1, Q3] |
| --- | ---: |
| `commit=64` | 1.054 [1.019, 1.063] |
| `commit=256` | 1.001 [0.964, 1.048] |
| `context-change=64` | 1.000 [0.992, 1.003] |
| `leaf-write=256` | 1.030 [1.011, 1.036] |

네 셀 모두 중앙값 0.97–1.06, 상대 사분위 범위 10% 이내였습니다. 중앙값의 최대 편차는 5.38%였으므로 잡음 폭 `ε`은 6%입니다.

| Standard A/A | Median R [Q1, Q3] |
| --- | ---: |
| `commit=64` | 1.015 [0.986, 1.016] |
| `commit=256` | 0.979 [0.942, 0.986] |
| `context-change=64` | 1.013 [0.986, 1.043] |
| `leaf-write=256` | 0.986 [0.967, 1.012] |

Standard에서도 네 셀이 재시도 없이 통과했습니다. 중앙값의 최대 편차는 2.06%였으며 `ε`은 6%였습니다.

## Work order 6 — Deferred measurements

지시에 따라 완료 명령어 수와 유지 메모리 계측은 05에 남겨 두었습니다.

## Work order 7 — Comparison and writing

`node --test bench/speed/__tests__/compare.test.mjs`에서 동일 기록의 비율 1, 분모 변경, 누락, 지원 전환 및 잡음에 따른 비교 불가를 검사했습니다. 기준이 기대와 다를 때 후보 단독 시간을 보존하는 경우를 포함해 전체 하네스 단위 검사 11개가 통과했습니다. `node bench/speed/validate.mjs <record>`는 focus와 잠정 standard에서 원시 슬롯으로 요약을 재계산해 종료 0을 반환했습니다. `node bench/speed/compare.mjs --old <record> --new <record>`로 같은 기록을 대조하면 양쪽 측정이 가능한 셀의 `D`는 1입니다.

## Work order 8 — Provisional standard

`node bench/speed/run.mjs standard --arms <arms.json> --provisional <reason> --output-directory agents-workflow/steps/00-floor/records/speed`를 잠정 후보 `2e264a943df5a171df6bd9fb629a0566df840e10`에서 한 번 실행했습니다. 양쪽 캐시가 준비된 상태에서 계측 wall time은 118.91초였습니다. 96개 셀 중 69개는 양쪽을 비교했고, 21개는 한쪽 시간만 보존했으며, 9개는 기준 기대 차이로 `incomparable`입니다. 두 분류는 `object-write`의 세 셀에서 겹칩니다. 후보 거부와 기준 기대 차이가 함께 발생한 여섯 셀에는 양쪽 시간 모두 없습니다. 다른 무효 셀이나 계측 누락은 없었습니다. 잠정 standard 원자료는 커밋하지 않는 실행 결과 폴더 `tools/step-engine/out/speed/`에 있습니다.

아래 값은 각 라운드의 후보/기준 비율을 구한 뒤 얻은 중앙값과 사분위 범위입니다. `—`는 비율이 없는 셀입니다. `object-write`의 후보 단독 중앙값은 64·256·1,024 순서로 0.18555 / 0.61704 / 1.61740ms/op입니다.

| Operation | 64 | 256 | 1,024 |
| --- | ---: | ---: | ---: |
| `commit` | 1.292 [1.254, 1.435] | 3.981 [3.965, 4.119] | 2.853 [2.750, 2.856] |
| `leaf-write` | 0.518 [0.507, 0.531] | 0.600 [0.586, 0.632] | 0.581 [0.571, 0.609] |
| `object-write` | — | — | — |
| `context-change` | 0.549 [0.532, 0.581] | 0.438 [0.430, 0.442] | 0.222 [0.214, 0.228] |
| `subtree-reset` | 0.882 [0.844, 0.957] | 1.359 [1.244, 1.428] | 2.042 [2.004, 2.061] |
| `load-defaults` | 1.441 [1.421, 1.466] | 1.572 [1.533, 1.629] | 1.728 [1.715, 1.759] |
| `load-flat` | 1.752 [1.722, 1.754] | 1.900 [1.894, 1.929] | 2.272 [2.240, 2.378] |
| `load-reused` | 1.598 [1.515, 1.633] | 1.516 [1.516, 1.603] | 1.757 [1.568, 1.789] |
| `load` | 0.636 [0.608, 0.638] | 0.486 [0.477, 0.522] | 0.378 [0.337, 0.399] |
| `batch-write` | 1.105 [1.096, 1.131] | 1.291 [1.276, 1.414] | 1.042 [1.040, 1.051] |
| `delivery` | — | — | — |
| `array-front-insert` | 0.843 [0.839, 1.011] | 1.368 [1.312, 1.373] | 1.432 [1.430, 1.490] |
| `array-push` | 0.812 [0.801, 0.827] | 1.042 [0.999, 1.088] | 1.183 [1.110, 1.198] |
| `array-pop` | 0.695 [0.692, 0.711] | 0.860 [0.839, 0.867] | 0.769 [0.746, 0.832] |
| `array-insert` | 0.828 [0.815, 0.928] | 0.817 [0.757, 0.959] | 0.711 [0.699, 0.724] |
| `array-remove` | 0.814 [0.780, 0.858] | 0.743 [0.697, 0.749] | 0.903 [0.662, 0.929] |
| `array-update` | 0.684 [0.675, 0.745] | 0.820 [0.787, 0.880] | 0.992 [0.989, 1.016] |
| `array-clear` | 0.645 [0.642, 0.670] | 0.673 [0.644, 0.692] | 0.639 [0.563, 0.712] |
| `gate-toggle` | 0.290 [0.272, 0.290] | 0.245 [0.237, 0.250] | 0.205 [0.199, 0.249] |
| `selection-switch` | 0.452 [0.447, 0.472] | 0.335 [0.324, 0.361] | 0.327 [0.308, 0.498] |
| `derived-chain` | 0.143 [0.130, 0.151] | 0.111 [0.110, 0.112] | 0.094 [0.090, 0.097] |
| `inject-fixed` | 0.992 [0.872, 1.063] | 0.994 [0.957, 1.027] | 1.248 [1.217, 1.262] |
| `inject-gated` | — | — | — |
| `ref-gated` | — | — | — |
| `position-read` | 0.371 [0.357, 0.397] | 0.317 [0.306, 0.324] | 0.268 [0.253, 0.271] |
| `strategy-switch` | — | — | — |
| `terminal-fixed` | — | — | — |
| `prefix-tuple` | — | — | — |
| `validate-request` | 1.065 [1.058, 1.082] | 1.054 [1.050, 1.068] | 1.046 [1.034, 1.062] |
| `mixed-order` | 0.507 [0.485, 0.532] | 0.793 [0.786, 0.832] | 1.140 [1.085, 1.143] |
| `trim-tail` | — | — | — |
| `loop-discovery` | — | — | — |

장비는 MacBookPro18,2, Apple M1 Max 10코어, 메모리 64GiB, Darwin 27.2.0 arm64였습니다. Node는 `v24.20.0`, V8은 `13.6.233.17-node.53`이며 두 측에 `--expose-gc --max-old-space-size=4096`을 적용했습니다. 각 셀 전후 load average는 원자료에 있습니다. Work 2 완료 및 문맥 게이트 수리 전 결과이므로 4,096 너비의 시간과 정식 기준선 재현성은 후속 작업에 남습니다.

## Design changes

- 모든 새 도구를 `bench/speed/`에 두었습니다. 공식 계열은 `binding-diagnostic-v1`이며 32개 연산을 유지했습니다. `context-change`는 React prop 변경에서 같은 root의 `setContext` 호출로, `validate-request`는 Form handle에서 root의 직접 검증과 공개 오류 읽기로 바꿨습니다. 로드는 트리 생성과 마운트, 값 읽기를 포함합니다.
- 후보와 고정 기준의 두 아카이브만 빌드합니다. 현재 Node를 사용하고 캐시 키는 커밋·lockfile 해시·레시피 버전·Node 버전으로 구성합니다. 실행 환경과 셀 앞뒤 부하를 보존합니다.
- 준비된 번들 기준 한도는 focus 1분, standard 10분, full 20분입니다. 최초 프로토콜은 5라운드, 슬롯당 최소 0.5ms, 각 표본 앞에 강제 GC 1회입니다. 동일 번들 대조는 핵심 4개 셀에서 재현합니다. 기준 초과 속도에 따른 종료 코드와 목표 비율을 두지 않았습니다.
- 빈 문자열과 자식 배열의 빈 값은 모델의 기본 출력 투영 규칙을 적용했습니다. 이 규칙에 따라 `load`의 재귀 말단, `array-clear`, `inject-gated`, `loop-discovery`의 독립 기대값에 원시 값과 출력의 차이를 반영했습니다.

## Evidence

- **Ran** — 격리 빌드와 독립 재빌드, 원격 기준 태그 커밋 대조, 양쪽 바인딩 확인, 128개 셀씩 사전 확인, 통과 연산 53개 측별 반례, 기준 차이 3개 직접 재현, 하네스 단위 검사 11개, 양방향 감속과 복원 대조, focus와 잠정 standard, 레코드 검증과 자기 비교를 실행했습니다.
- **Read** — H2 설계, 단계의 작업 지시와 모델의 출력 투영, 규모 입력, 게이트·배열의 검증 문서와 기존 번들 로더를 읽었습니다.
- **Not checked** — Work 2 전체 실행, full의 wall time과 4,096 너비 시간, 두 정식 기록의 재현성, 05의 명령어와 메모리를 검증하지 않았습니다.

## Formal baseline

작업 시작 시점의 HEAD `9b5ceab7e57fd36aa5e2903b069db31aef2e6464`를 후보로, `41c0ce5b08fb5ddfe79538f2b3e32c4c5563d098`을 기준으로 고정했습니다. 준비 명령은 **121.36초**였으며 기준 번들은 캐시에서 재사용하고 후보 번들만 새로 빌드했습니다. 이후 세 실행은 준비된 번들을 재사용했습니다.

Work 2 근거는 분기점 전체 실행(H4)의 커밋 `0f4ca7d1edc812d82e41cae20c4485705394b387`입니다. 당시 전체 대조의 미등록 실패 5건과 불안정 통과 7건은 H4에 기록되어 있습니다. 그 커밋과 측정 후보 사이의 변경은 워크플로 문서·ignore 규칙·기대 실패 목록에 한정됩니다. 계측 전에 브랜치가 문서 커밋으로 전진해 `--candidate`에 시작 커밋을 명시했습니다.

| Run | Wall time | Paired | Single-side | Refused | Incomparable | Noise bound |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Standard 1](speed-summaries/2026-12-15T05-42-58-587Z-9b5ceab7e57f-standard.tsv) | 112.12초 | 69 | 21 | 24 | 9 | 6% |
| [Standard 2](speed-summaries/2026-12-15T05-44-56-506Z-9b5ceab7e57f-standard.tsv) | 111.53초 | 69 | 21 | 24 | 9 | 6% |
| [Full](speed-summaries/2026-12-15T05-50-33-125Z-9b5ceab7e57f-full.tsv) | 328.72초 | 92 | 28 | 32 | 12 | 6% |

세 실행에서 미측정 및 무효 셀은 0개였으며 A/A 대조 네 셀이 허용 범위를 충족했습니다. 단독 시간·거부·비교 불가 집계는 서로 겹칠 수 있습니다. 요약은 약 8.2–10.6KB이며 raw JSON은 `tools/step-engine/out/speed/`에 있습니다.

두 standard의 공통 짝 비율 69개 중 62개는 6% 이내였습니다. 같은 셀에서 `Standard 2 / Standard 1 − 1`이 허용 폭을 넘은 7개를 아래에 표시했습니다. 나머지 27개 셀에는 두 실행 모두 짝 비율이 없습니다. TSV와 raw JSON의 `compare.mjs` 결과에서 셀별 잡음 표시가 모두 일치했습니다.

| Operation | Width | Standard 1 | Standard 2 | Change |
| --- | ---: | ---: | ---: | ---: |
| `array-clear` | 1,024 | 0.669 | 0.736 | +10.02% |
| `array-push` | 256 | 1.014 | 1.078 | +6.34% |
| `array-push` | 1,024 | 1.104 | 1.259 | +14.12% |
| `commit` | 64 | 1.450 | 1.543 | +6.38% |
| `context-change` | 64 | 0.519 | 0.571 | +10.07% |
| `gate-toggle` | 1,024 | 0.197 | 0.211 | +7.06% |
| `position-read` | 1,024 | 0.281 | 0.258 | -8.19% |

아래는 full의 후보/기준 비율 중앙값입니다. `—`는 비율이 없는 셀입니다. 양쪽 ms/op와 Q1·Q3, 거부 또는 비교 불가 사유는 full TSV에 있습니다.

| Operation | 64 | 256 | 1,024 | 4,096 |
| --- | ---: | ---: | ---: | ---: |
| `array-clear` | 0.608 | 0.645 | 0.585 | 0.600 |
| `array-front-insert` | 0.880 | 1.385 | 1.464 | 2.011 |
| `array-insert` | 0.912 | 0.766 | 0.693 | 0.781 |
| `array-pop` | 0.754 | 0.846 | 0.828 | 0.660 |
| `array-push` | 0.828 | 1.016 | 1.121 | 1.054 |
| `array-remove` | 0.827 | 0.746 | 0.846 | 0.707 |
| `array-update` | 0.700 | 0.859 | 0.995 | 0.935 |
| `batch-write` | 1.127 | 1.278 | 1.051 | 1.012 |
| `commit` | 1.401 | 4.357 | 2.630 | 3.607 |
| `context-change` | 0.576 | 0.439 | 0.226 | 0.070 |
| `delivery` | — | — | — | — |
| `derived-chain` | 0.133 | 0.113 | 0.091 | 0.085 |
| `gate-toggle` | 0.268 | 0.234 | 0.202 | 0.228 |
| `inject-fixed` | 0.872 | 0.993 | 1.297 | 1.470 |
| `inject-gated` | — | — | — | — |
| `leaf-write` | 0.489 | 0.618 | 0.592 | 0.718 |
| `load` | 0.628 | 0.504 | 0.383 | 0.316 |
| `load-defaults` | 1.474 | 1.601 | 1.725 | 1.834 |
| `load-flat` | 1.702 | 1.881 | 2.199 | 2.304 |
| `load-reused` | 1.565 | 1.537 | 1.797 | 1.819 |
| `loop-discovery` | — | — | — | — |
| `mixed-order` | 0.506 | 0.812 | 1.067 | 1.550 |
| `object-write` | — | — | — | — |
| `position-read` | 0.363 | 0.320 | 0.280 | 0.238 |
| `prefix-tuple` | — | — | — | — |
| `ref-gated` | — | — | — | — |
| `selection-switch` | 0.433 | 0.359 | 0.351 | 0.307 |
| `strategy-switch` | — | — | — | — |
| `subtree-reset` | 0.898 | 1.279 | 2.061 | 3.467 |
| `terminal-fixed` | — | — | — | — |
| `trim-tail` | — | — | — | — |
| `validate-request` | 1.070 | 1.047 | 1.024 | 0.889 |
