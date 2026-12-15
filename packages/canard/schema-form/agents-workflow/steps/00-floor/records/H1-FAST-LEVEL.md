**Wall time** — 엔진 공통 검사 237개 파일·1,132개 사례가 cold 21.39 / 21.73 / 21.94초에 모두 통과했습니다. unit behavior 전체는 134.20초입니다.<br>
**Recommendation** — 네 그룹을 유지하고 engine unit behavior 중 직접 배치·15사례 이하·반복 및 AJV 제한·TSV 0행인 파일 목록을 실행합니다. 짧은 변경 파트는 전체를 함께 봅니다.<br>
**Largest risk** — 공통 검사는 결함 11개 중 10개를 잡았습니다. 놓친 revision 오류는 record 전체가 잡았습니다. TSV 경로 제외만으로 정상 사례도 1,137개 빠집니다.

## 1. Behavior measurements

### Scope and clocks

`v2/step-00-baseline`의 `packages/canard/schema-form`에서 Node v26.15.0, Vitest 4.1.12, 기본 병렬도(`availableParallelism() = 10`)로 프로젝트마다 새 프로세스를 순차 실행했습니다. 아래 소스 경로는 별도 표시가 없으면 `src/core/engine/` 기준입니다. `--cache false`를 사용했고 OS 파일 캐시는 비우지 않았습니다. PR profile, 별도 timeout, `NODE_ENV=production`, field recorder를 켜지 않았습니다. production도 `test:behavior`와 같은 환경입니다. 아래는 프로젝트별 명령 형태입니다. `D`는 임시 디렉터리이며 `H1`은 결과 파일의 공통 접두사입니다.

```bash
export SCHEMA_FORM_TEST_GROUP=behavior
export H1="$D/$project"
/usr/bin/time -p -o "$H1.time" node ../../../node_modules/vitest/vitest.mjs \
  --run --project "$project" src/core/engine/ --cache false \
  --reporter=default --reporter=./tools/step-engine/bin/project-json-reporter.mjs \
  --reporter="$D/diag.mjs" --outputFile="$H1.json" > "$H1.log" 2>&1
```

기본 출력에서 Vitest 시간, 저장소 JSON reporter에서 프로젝트·제목·결과·개별 시간, 임시 reporter에서 모듈별 시간을 받았습니다. wall은 `time`의 real이며 프로세스 시작, 탐색, 출력과 종료를 포함합니다. 파일 경로와 프로젝트로 두 결과를 대조했습니다. 임시 `diag.mjs`는 다음과 같습니다.

```js
import { appendFileSync } from 'node:fs'
export default class Timings {
  onTestModuleEnd(m) {
    const { importDurations, ...timings } = m.diagnostic()
    appendFileSync(process.env.H1 + '.ndjson',
      JSON.stringify({ name: m.moduleId, ...timings }) + '\n')
  }
}
```

실제 고유 파일은 993개입니다. `.workload.test` 29개, `.scaling.test` 27개, `.limits.test` 25개를 제외하면 **912개**입니다. 요청서의 scaling 29개, behavior 910개와 차이가 납니다. 예컨대 `settle.array-scaling.test.ts`는 behavior입니다. unit 906개와 TSX 6개의 합집합을 실행 결과에서 확인했습니다. render와 react18이 TSX를 공유하고 production의 owned-inline 8개도 다른 프로젝트와 겹쳐 총 926회입니다. storybook은 behavior에서 설정되지만 엔진 경로에 story가 없습니다.

### Environment split

단위는 초입니다. Files는 프로젝트별 파일, Cases는 테스트, Fail은 실패한 테스트입니다. 구간은 모듈 `duration`(훅 포함 본문) 기준 100 ms 미만 / 100 ms 이상 1초 미만 / 1초 이상 10초 미만 / 10초 이상입니다. 정확히 10초인 파일은 없습니다.

| Project | Files | Cases | Fail | Bins | Wall | Vitest | Transform | Setup | Collect | Tests | Environment | Prepare |
|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| unit · node | 906 | 6124 | 2377 | 824/72/5/5 | 134.20 | 132.37 | 41.83 | 5.51 | 627.30 | 213.94 | 0.057 | 4.355 |
| render · jsdom | 6 | 22 | 13 | 4/2/0/0 | 6.49 | 5.08 | 16.26 | 0.108 | 20.80 | 0.485 | 2.14 | 0.036 |
| react18 · jsdom | 6 | 22 | 13 | 4/2/0/0 | 7.49 | 5.41 | 18.39 | 0 | 23.32 | 0.498 | 1.21 | 0.032 |
| production · jsdom | 8 | 16 | 4 | 8/0/0/0 | 5.64 | 4.22 | 9.91 | 0 | 13.35 | 0.232 | 2.67 | 0.048 |

Vitest 4는 collect를 `import`로 인쇄합니다. prepare는 기본 출력에 없어 `prepareDuration`을 합쳤습니다. 단계 값은 worker 누계이고 transform은 import와 겹칩니다. 단계를 합산해 wall을 추정할 수 없습니다. 공유 transform은 개별 파일에 배분하지 않았습니다.

- 엔진만 순서대로 153.82초입니다. JS가 87.2%, jsdom 세 프로젝트가 19.62초(12.8%)입니다. 약 20분을 분모로 놓으면 unit 11.2%, render 0.54%, jsdom 전체 1.64%에 해당합니다. 패키지 전체를 함께 실행한 wall의 기여율은 알 수 없습니다. 이번 범위에서 20분은 재현되지 않았습니다.
- render 한 파일당 환경 생성 356 ms, 본문 81 ms, 수집 3,467 ms입니다. 환경과 본문만 합치면 환경이 81.5%이지만 수집이 더 큽니다. DOM을 분리해도 JS 전체는 목표의 두 배를 넘습니다.
- unit 906개 중 890개에서 수집이 본문보다 깁니다. 수집만 같은 구간으로 세면 48/779/79/0입니다. 파일당 평균 수집 692 ms가 쌓입니다. 반면 본문은 상위 5개 파일 모두 `__tests__/step-reference`이며 152.63초로 unit 본문의 71.3%입니다. 전 프로젝트 개별 테스트 상위 30개는 144.23초로 개별 시간 합계 213.79초의 67.5%입니다. 본문이 긴 소수와 다수 파일의 반복 import를 함께 줄여야 합니다. 단일 테스트 40.43초 하나만으로도 30초를 넘습니다.
- 실패를 포함한 값입니다. 생성 거부로 일찍 끝나는 테스트는 지원이 열리면 더 걸릴 수 있습니다. 저장소 `check-failing-set`의 키 생성 함수를 재사용해 실행한 프로젝트·경로의 TSV만 대조했습니다. 2,436행 중 실패 2,407개가 일치했고 목록 밖 실패는 없었습니다. unit 29개는 통과했습니다(`validation.false-schema-branch` 20, `departureResolverContext` 3, `scheduleIndependence` 2, `reloadAndDeclarationOrder`, `referenceTemplates`, `callerOperations`, `batchSettlement` 각 1). `scheduleIndependence`의 시작값 75는 5초 timeout으로 실패했습니다. render와 react18에 각각 추가 보고된 미처리 오류 13개는 거부 이름 `options.terminal` 10개와 `gate` 3개입니다. 전체 baseline과 일치한다고 판정하지 않았습니다.

### Area totals

파일의 물리적 위치로 한 번씩 배정했습니다. 상위 테스트가 여러 하위 기능을 함께 실행하므로 이 표로 함수별 CPU 비용을 알 수 없습니다. 빈 경로는 다음 독립 실행 표에서 구분합니다.

| Project | Area | Files | Cases | Fail | Bins | Tests(s) | Collect(s) | Setup(s) | Env(s) | Prepare(s) |
|---|---|---|---|---|---|---|---|---|---|---|
| unit | `__tests__` | 293 | 1977 | 709 | 258/27/3/5 | 181.288 | 181.948 | 1.762 | 0.019 | 1.399 |
| unit | `behaviors` | 9 | 41 | 36 | 9/0/0/0 | 0.117 | 4.608 | 0.046 | 0.001 | 0.041 |
| unit | `blueprint` | 128 | 979 | 31 | 127/1/0/0 | 2.063 | 29.009 | 0.709 | 0.008 | 0.606 |
| unit | `navigation` | 2 | 13 | 1 | 2/0/0/0 | 0.027 | 1.041 | 0.014 | 0.000 | 0.009 |
| unit | `record` | 3 | 16 | 0 | 3/0/0/0 | 0.020 | 0.293 | 0.015 | 0.000 | 0.014 |
| unit | `settle/__tests__` | 322 | 2061 | 1237 | 287/34/1/0 | 21.047 | 298.630 | 2.080 | 0.020 | 1.553 |
| unit | `settle/blueprintInput` | 2 | 6 | 1 | 2/0/0/0 | 0.019 | 0.583 | 0.012 | 0.000 | 0.014 |
| unit | `settle/propagation/operation` | 2 | 8 | 0 | 1/1/0/0 | 0.126 | 1.168 | 0.010 | 0.001 | 0.010 |
| unit | `settle/propagation/utils` | 1 | 1 | 0 | 1/0/0/0 | 0.022 | 0.805 | 0.006 | 0.000 | 0.005 |
| unit | `settle/publish` | 28 | 131 | 78 | 28/0/0/0 | 0.904 | 23.223 | 0.156 | 0.002 | 0.138 |
| unit | `utils` | 6 | 29 | 0 | 6/0/0/0 | 0.020 | 0.316 | 0.042 | 0.000 | 0.030 |
| unit | `validation` | 56 | 480 | 235 | 48/7/1/0 | 6.278 | 45.410 | 0.338 | 0.003 | 0.271 |
| unit | `validationScheduling` | 2 | 23 | 0 | 2/0/0/0 | 0.024 | 0.043 | 0.010 | 0.000 | 0.009 |
| unit | `write` | 52 | 359 | 49 | 50/2/0/0 | 1.985 | 40.224 | 0.308 | 0.003 | 0.257 |
| render | `__tests__` | 2 | 10 | 5 | 0/2/0/0 | 0.317 | 8.866 | 0.036 | 0.711 | 0.012 |
| render | `blueprint` | 1 | 1 | 0 | 1/0/0/0 | 0.068 | 3.966 | 0.018 | 0.358 | 0.006 |
| render | `write` | 3 | 11 | 8 | 3/0/0/0 | 0.099 | 7.969 | 0.054 | 1.069 | 0.018 |
| react18 | `__tests__` | 2 | 10 | 5 | 0/2/0/0 | 0.318 | 9.887 | 0.000 | 0.403 | 0.011 |
| react18 | `blueprint` | 1 | 1 | 0 | 1/0/0/0 | 0.060 | 4.467 | 0.000 | 0.201 | 0.005 |
| react18 | `write` | 3 | 11 | 8 | 3/0/0/0 | 0.120 | 8.966 | 0.000 | 0.609 | 0.016 |
| production | `blueprint` | 8 | 16 | 4 | 8/0/0/0 | 0.232 | 13.351 | 0.000 | 2.672 | 0.048 |

### Standalone unit runs

1절 명령에서 프로젝트를 unit으로 고정하고 경로만 `src/core/engine/<area>/`로 바꿔 새로 실행했습니다. 미발견은 Vitest가 파일을 찾지 못하고 종료할 때까지의 시간입니다. 검사 통과나 0초로 처리하지 않았습니다. 실패 수는 각 독립 실행 결과이며 시간에 민감한 사례가 있어 최초 실행과 다를 수 있습니다.

| Area | Files | Cases | Fail | Wall(s) | Result |
|---|---|---|---|---|---|
| `__tests__` | 293 | 1977 | 710 | 79.63 | >60 |
| `behaviors` | 9 | 41 | 36 | 4.64 | ≤30 |
| `blueprint` | 128 | 979 | 31 | 8.21 | ≤30 |
| `navigation` | 2 | 13 | 1 | 4.32 | ≤30 |
| `record` | 3 | 16 | 0 | 2.36 | ≤30 |
| `settle/__tests__` | 322 | 2061 | 1237 | 42.91 | ≤60 |
| `settle/blueprintInput` | 2 | 6 | 1 | 2.42 | ≤30 |
| `settle/entries` | 0 | 0 | — | 1.3 | 미발견 |
| `settle/propagation/assets` | 0 | 0 | — | 1.32 | 미발견 |
| `settle/propagation/commit` | 0 | 0 | — | 1.32 | 미발견 |
| `settle/propagation/constants` | 0 | 0 | — | 1.33 | 미발견 |
| `settle/propagation/engine` | 0 | 0 | — | 1.32 | 미발견 |
| `settle/propagation/graph` | 0 | 0 | — | 1.35 | 미발견 |
| `settle/propagation/operation` | 2 | 8 | 0 | 3.76 | ≤30 |
| `settle/propagation/react` | 0 | 0 | — | 1.36 | 미발견 |
| `settle/propagation/solve` | 0 | 0 | — | 1.31 | 미발견 |
| `settle/propagation/types` | 0 | 0 | — | 1.29 | 미발견 |
| `settle/propagation/utils` | 1 | 1 | 0 | 4.42 | ≤30 |
| `settle/publish` | 28 | 131 | 78 | 7.19 | ≤30 |
| `utils` | 6 | 29 | 0 | 1.85 | ≤30 |
| `validation` | 56 | 480 | 235 | 10.26 | ≤30 |
| `validationScheduling` | 2 | 23 | 0 | 1.54 | ≤30 |
| `write` | 52 | 359 | 49 | 9.41 | ≤30 |

직접 파일이 있는 14개 경로 중 13개는 60초 이내입니다. 루트 `__tests__`는 79.63초로 넘었습니다. 이 경로의 재실행에서는 `scheduleIndependence` 시작값 75가 통과하고 25와 `referenceTemplates`의 재귀 형상 사례가 5초 timeout으로 실패했습니다. 실패 수만 비교하면 바뀐 키를 놓칩니다. 파일이 없던 9개 경로는 상위·통합 테스트와 함께 선택해야 합니다.

### Slowest files

| Rank | Project | File | Cases | Tests(ms) | Collect(ms) |
|---|---|---|---|---|---|
| 1 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | 16 | 48379.35 | 257.18 |
| 2 | unit | `__tests__/step-reference/causalBudgetSupplied.test.ts` | 2 | 42149.55 | 245.2 |
| 3 | unit | `__tests__/step-reference/stateReplay.test.ts` | 26 | 23880.52 | 409.14 |
| 4 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | 16 | 20827.15 | 313.34 |
| 5 | unit | `__tests__/step-reference/batchSettlement.test.ts` | 11 | 17395.19 | 263.41 |
| 6 | unit | `__tests__/step-reference/generatedRejectedSources.test.ts` | 15 | 8823.01 | 354.43 |
| 7 | unit | `__tests__/step-reference/referenceTemplates.test.ts` | 3 | 4868.2 | 315.21 |
| 8 | unit | `settle/__tests__/readings/referenceRecursion.test.ts` | 9 | 4773.03 | 1065.33 |
| 9 | unit | `validation/__tests__/reentrantValidator.round-three.test.ts` | 8 | 2454.02 | 928.51 |
| 10 | unit | `__tests__/step-reference/defaultBudget.test.ts` | 5 | 1238.93 | 279.08 |
| 11 | unit | `__tests__/step-reference/causalBudgetCreators.test.ts` | 3 | 892.18 | 264.67 |
| 12 | unit | `blueprint/compileBlueprintExpressions/__tests__/equality.evaluator.test.ts` | 3 | 680.55 | 256.37 |
| 13 | unit | `settle/__tests__/settle.gate-redecide-orders.test.ts` | 4 | 500.85 | 818.31 |
| 14 | unit | `validation/__tests__/validation.route-oracle.test.ts` | 10 | 489.19 | 869.22 |
| 15 | unit | `validation/__tests__/validation.route-matrix.test.ts` | 8 | 475.64 | 945.5 |
| 16 | unit | `__tests__/step-reference/layoutLoopReach.test.ts` | 8 | 396.9 | 290.48 |
| 17 | unit | `settle/__tests__/settle.gate-mode-histories.test.ts` | 21 | 381.43 | 952.55 |
| 18 | unit | `__tests__/step-reference/causalBudgetVolume.test.ts` | 2 | 346.07 | 338.18 |
| 19 | unit | `settle/__tests__/settle.gate-table-histories.test.ts` | 25 | 342.45 | 944.16 |
| 20 | unit | `__tests__/itemless-declarations.fallback.test.ts` | 24 | 314.96 | 806.82 |
| 21 | unit | `validation/__tests__/validation.false-schema-branch.test.ts` | 30 | 288.44 | 858.88 |
| 22 | unit | `settle/__tests__/settle.selection-switch-outputs.test.ts` | 16 | 285.01 | 1199.12 |
| 23 | unit | `__tests__/step-reference/engine-readings/slotOriginals.test.ts` | 24 | 283.13 | 1056.81 |
| 24 | unit | `__tests__/step-reference/engine-readings/injectionAddresses.test.ts` | 30 | 274.7 | 1061.8 |
| 25 | unit | `settle/__tests__/settle.gate-redecide.test.ts` | 18 | 252.88 | 819.55 |
| 26 | unit | `write/utils/report/__tests__/hostileFailure.test.ts` | 9 | 252.07 | 62.52 |
| 27 | unit | `validation/__tests__/validation.route-unbound-reference-issues.test.ts` | 24 | 249.3 | 921.52 |
| 28 | unit | `settle/__tests__/engineContract.frame-arrays.test.ts` | 1 | 247.95 | 627.7 |
| 29 | unit | `settle/__tests__/settle.child-selection-switches.test.ts` | 3 | 239.1 | 932.58 |
| 30 | unit | `__tests__/step-reference/engine-readings/fieldTypeLifetime.test.ts` | 18 | 227.16 | 1165.81 |

### Slowest tests

| Rank | Project | File | Title | ms |
|---|---|---|---|---|
| 1 | unit | `__tests__/step-reference/causalBudgetSupplied.test.ts` | retains the first-refused default for 'R2 shared' | 40434.37 |
| 2 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 75 | 5299.3 |
| 3 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 25 | 4872.7 |
| 4 | unit | `__tests__/step-reference/referenceTemplates.test.ts` | bounds recursive shape growth through one inherited default declaration | 4850.15 |
| 5 | unit | `settle/__tests__/readings/referenceRecursion.test.ts` | bounds recursive shape growth through one inherited default declaration | 4716.17 |
| 6 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 100 | 4651.96 |
| 7 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 50 | 4586.76 |
| 8 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 225 | 4307.99 |
| 9 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | preserves reload values and explains declaration-order differences for forms beginning at 90 | 4028.34 |
| 10 | unit | `__tests__/step-reference/batchSettlement.test.ts` | preserves every stored and solved reading across a batch for generated forms beginning at 60 | 4018.65 |
| 11 | unit | `__tests__/step-reference/batchSettlement.test.ts` | preserves every stored and solved reading across a batch for generated forms beginning at 0 | 3875.85 |
| 12 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | preserves reload values and explains declaration-order differences for forms beginning at 60 | 3812.52 |
| 13 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 200 | 3699.07 |
| 14 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 0 | 3668.08 |
| 15 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | preserves reload values and explains declaration-order differences for forms beginning at 30 | 3630.49 |
| 16 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 250 | 3557.68 |
| 17 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 175 | 3496.33 |
| 18 | unit | `__tests__/step-reference/batchSettlement.test.ts` | preserves every stored and solved reading across a batch for generated forms beginning at 180 | 3367.47 |
| 19 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 125 | 3308.75 |
| 20 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 275 | 3278.05 |
| 21 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | preserves reload values and explains declaration-order differences for forms beginning at 0 | 3269.02 |
| 22 | unit | `__tests__/step-reference/batchSettlement.test.ts` | preserves every stored and solved reading across a batch for generated forms beginning at 240 | 3237.89 |
| 23 | unit | `__tests__/step-reference/scheduleIndependence.test.ts` | preserves results across schedules for forms beginning at 150 | 3228.18 |
| 24 | unit | `__tests__/step-reference/batchSettlement.test.ts` | preserves every stored and solved reading across a batch for generated forms beginning at 120 | 2712.7 |
| 25 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | preserves reload values and explains declaration-order differences for forms beginning at 150 | 2633.73 |
| 26 | unit | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | preserves reload values and explains declaration-order differences for forms beginning at 120 | 2597.07 |
| 27 | unit | `__tests__/step-reference/stateReplay.test.ts` | replays equal whole states for forms beginning at 75 | 2402.73 |
| 28 | unit | `__tests__/step-reference/stateReplay.test.ts` | replays equal whole states for forms beginning at 25 | 2313.12 |
| 29 | unit | `__tests__/step-reference/stateReplay.test.ts` | replays equal whole states for forms beginning at 225 | 2235.59 |
| 30 | unit | `__tests__/step-reference/stateReplay.test.ts` | replays equal whole states for forms beginning at 50 | 2140.3 |

## 2. Selection mechanisms

### Costs

세 PR unit shard는 `scripts/ci/helpers/plan/schemaFormUnit.config.mjs`에서 발견한 전체 unit 파일을 `partitionSchemaFormUnitFiles.mjs`에 넘깁니다. 경로별 본문 추정값(미등록 90 ms)에 1,000 ms를 더해 무거운 순으로 누계가 가장 작은 shard에 놓습니다. 아래 비용은 현재 경로와 키의 교집합입니다. 파일 수에는 스냅샷, import, 문서 참조를 고치는 부수 작업을 포함하지 않았습니다. 어느 안이든 기존 CI의 전체 발견 범위를 유지해야 합니다.

| Mechanism | Files / TSV | selectTestGroup | CI / trade-off |
|---|---|---|---|
| `.fast.test.ts` | 후보 237개 이름 변경, TSV 0행 | fast 단독 선택을 추가하고 behavior에 fast도 포함해야 합니다. 단순히 NAMED_GROUPS에 넣으면 behavior에서 빠집니다. | 비용 키 5개 이동. 파일만 보고 알 수 있으나 unit 후보 중 owned-inline 4개도 production에 계속 잡힙니다. 프로젝트 제한이 필요합니다. |
| `.extended.test.ts(x)` | 나머지 675개 이름 변경, TSV 2,436행 | 무표시를 fast로 한정하고 behavior에 extended를 합쳐야 합니다. 엔진 바깥의 무표시 파일과 storybook은 별도로 제어합니다. | 비용 키 26개 이동. 새 미분류 테스트와 의도된 실패가 즉시 fast로 유입됩니다. |
| Generated manifest | 이름 변경 0, TSV 0행 | `behavior` 유지, unit에 정확한 경로 전달 | 비용 키와 shard 변경 0. 선택기와 검증용 명령만 추가합니다. 목록 누락을 막기 위해 전체 발견 결과와 대조합니다. |
| `related` / `--changed` | 이름 변경 0, TSV 0행 | 기존 behavior 필터 적용 | CI 변경 0. 지정 경로 또는 Git 변경을 가져와 의존 경로를 따라갑니다. 공통 진입점 때문에 선택이 커지고 변경과 무관한 핵심 동작은 보장하지 않습니다. |
| Project + path | 이름 변경 0, TSV 0행 | 변경 없음 | 기존 명령이나 단축 스크립트만 사용합니다. 파트별 본문 전체를 보존하나 상위에 놓인 통합 검증과 목록 대조가 따로 필요합니다. |
| Reclassify by purpose | `__tests__/step-reference/**`의 behavior 216개를 `.model.test.ts(x)`로 옮기면 TSV 382행 | model 추가, behavior에서 제외. 현재의 크기 그룹은 유지하고 이 경로의 기존 대형 파일은 그대로 둡니다. | 비용 키 이동 0. 두 DOM 파일과 엔진 대조 테스트도 옮겨집니다. 작업 단계의 모델 검증이 줄어들므로 커밋 때 model이 필수입니다. 나머지에도 예상 실패와 수집비가 남습니다. |

마지막 안은 모델 경로 전체를 옮길 때의 비용 예시입니다. unit의 해당 214개 파일이 본문 178.05초, 수집 115.14초를 차지합니다. 물리적 위치만으로 모델 전용 테스트와 엔진 대조를 구별할 수 없고, 64필드 미만의 올바른 값 검사를 작업 단계에 남기는 원칙도 바뀝니다. 네 그룹을 유지하고 그 안에서 빠른 선택을 제공하는 편을 권합니다.

### Change selection

`SCHEMA_FORM_TEST_GROUP=behavior node ../../../node_modules/vitest/vitest.mjs related --run --project unit src/core/engine/<source> --cache false`를 위와 같은 reporter로 실행했습니다. 패키지 전체 unit에서 Vitest가 고른 수와 그 안의 엔진 경로 수를 구분했습니다.

| Source | Files | EngineFiles | Cases | EngineCases | Fail | Vitest(s) | Wall(s) |
|---|---|---|---|---|---|---|---|
| `navigation/utils/query/find.ts` | 764 | 617 | 5052 | 4146 | 2585 | 85.57 | 125.8 |
| `settle/propagation/react/utils/readDefault.ts` | 767 | 620 | 5051 | 4145 | 2585 | 84.09 | 124.53 |
| `blueprint/utils/allowedTypes/readAllowedTypes.ts` | 843 | 696 | 5595 | 4689 | 2607 | 90.06 | 130.14 |

세 경우 모두 2분을 넘었습니다. wall과 Vitest 표시 시간의 차이도 약 40초입니다. Vitest의 `filterTestsBySource`는 전체 후보의 변환 의존성을 따라간 다음 관련 경로를 거릅니다. 차이 전체를 탐색 시간으로 단정하지는 않습니다. `--changed`는 Git에서 입력 경로를 얻어 이 필터를 공유하지만 별도 실측하지 않았습니다.

### Environment and part selection

```bash
export SCHEMA_FORM_TEST_GROUP=behavior
node ../../../node_modules/vitest/vitest.mjs --run --cache false --project render src/core/engine/
node ../../../node_modules/vitest/vitest.mjs --run --cache false --project unit src/core/engine/
node ../../../node_modules/vitest/vitest.mjs --run --cache false --project unit src/core/engine/blueprint/
```

DOM 전체는 첫 명령에서 프로젝트를 react18과 production으로도 바꿔 실행합니다. JS 파트만 빠르게 보는 용도라면 60초 안에 드는 경로는 그대로 실행할 수 있습니다. 단, `settle/entries/`처럼 직접 파일이 없거나 상위 검증에 의존하면 해당 경로만으로는 변경을 판단할 수 없습니다. 예컨대 mount는 `settle/__tests__/operationMountEntry.test.ts`에서 봅니다. 기존 실패가 있는 파트는 목록의 같은 프로젝트·경로 키와 대조해야 하며, 이번처럼 목록에만 있는 키도 따로 조사합니다. **파트별 전체 검사와 공통 fast를 함께 권합니다.** 예상 실패가 없는 짧은 파트는 두 목록의 경로 합집합을 한 번 실행합니다. TSV 행이 있는 파트라면 fast의 종료 코드를 보존하도록 별도로 실행합니다. 두 실행의 합이 60초를 넘을 수 있으므로 매 편집의 시간 기준은 공통 검사에 적용합니다. 파트 검사는 바꾼 코드의 깊이를, fast는 경계를 넘는 영향을 맡습니다. `related`는 의존 대상 조사에만 선택적으로 사용합니다.

## 3. Membership rule

작성 시 아래 조건을 모두 만족하면 파일 전체가 후보입니다. 기존의 64필드 미만 원칙을 먼저 적용합니다.

1. engine의 unit behavior이고 파일의 **직접 부모가 `__tests__`**입니다. 중간 디렉터리를 둔 모델·이력 모음은 제외합니다. 빠른 검사에 넣기 위해 파일을 옮기지 않습니다.
2. 파일당 등록 사례 1~15개입니다. `each`는 펼친 행, 중첩은 곱으로 셉니다. 기존 spec-document 상한을 동일하게 적용합니다. 개수를 정할 수 없는 새 생성형 테스트는 behavior에 둡니다.
3. 테스트 파일 본문에 카운터 기반 `for (;;)`나 `while` 반복, AJV 또는 schema-form AJV 플러그인의 직접 import가 없습니다. 고정 사례 순회(`for…of`)와 주입한 validator는 허용합니다. 필드 수가 작아도 반복 비용과 실제 validator 초기화가 커지는 경우를 가려냅니다. 이 규칙은 fixture의 간접 호출까지 판별하지 못하므로 시간 검사도 둡니다.
4. 해당 경로의 TSV 행이 어느 프로젝트에도 없어야 합니다. **이번 실행의 통과 여부로 선택하지 않습니다.** 새 실패는 계속 실행돼 빨간 결과를 내야 합니다. 지원이 열려 마지막 기대 실패 행이 정식으로 제거되면 같은 규칙으로 재편입합니다. 자동으로 TSV를 고치지 않습니다.

사후 기준은 파일 본문 500 ms, 전체 cold wall 목표 30초·상한 60초입니다. 같은 환경에서 세 번 검증해 최댓값을 기록합니다. 초과 시 원인과 테스트 배치를 검토하며 느려졌다는 이유만으로 자동 제외하지 않습니다. 이번 unit에서 TSV 제외 후 432개, 위치 조건 후 288개, 사례 상한 후 272개, 반복·import 조건 후 237개입니다. 마지막 단계에서 `reentrantValidator.round-three`(2.45초), `equality.evaluator`(681 ms)도 제외됩니다.

## 4. Prototype and cold runs

기존 unit behavior JSON을 한 번 입력으로 사용했습니다. 아래 `prototype.py`로 목록을 재생성해 실제로 사용한 목록과 바이트 단위로 대조했습니다. 목록은 패키지 상대 경로 한 줄에 하나, LF 포함 SHA-256 `2367d549236d8dd97f071d4ab333e9cabebbad66908ceaf288d55faec8d49a12`입니다.

```python
from pathlib import Path
import csv, json, re, sys

with open('tools/step-engine/lists/failing-tests.tsv') as source:
    listed = {r['file'] for r in csv.DictReader(source, delimiter='\t')}
root = Path('src/core/engine')
expected = {p for p in root.rglob('*.test.ts')
            if not re.search(r'\.(workload|scaling|limits)\.test\.', p.name)}
report = json.loads(Path(sys.argv[1]).read_text())
counts = {Path(s['name']).relative_to(Path.cwd()): len(s['assertionResults'])
          for s in report['testResults'] if s['project'] == 'unit'}
assert report['runReason'] != 'interrupted' and counts.keys() == expected
assert all(counts.values())
repeat = re.compile(r'\b(?:for|while)\s*\([^)]*;|\bwhile\s*\(')
adapter = re.compile(r"""from\s+['"](?:ajv|@canard/schema-form-ajv)""")
for p, n in sorted(counts.items()):
    if p.parent.name != '__tests__' or str(p) in listed or n > 15:
        continue
    source = p.read_text()
    if not repeat.search(source) and not adapter.search(source):
        print(p)
```

```bash
python3 "$D/prototype.py" "$D/unit.json" > "$D/members"
test -s "$D/members" && SCHEMA_FORM_TEST_GROUP=behavior \
  node ../../../node_modules/vitest/vitest.mjs --run --project unit \
  --cache false $(cat "$D/members")
```

현재 경로에 공백은 없습니다. 측정 시 1절의 reporter와 `time`을 동일하게 붙였습니다. 전체 실행을 매번 선행하면 이점이 사라지므로 결과 목록을 고정하고 전체 behavior 시점에만 재생성합니다. 도입 시에는 새 파일과 사례 변경을 별도로 확인하고, 정규식이 주석이나 중첩 구문을 오인할 수 있으므로 TypeScript 구문과 등록 사례를 대조하는 방식을 권합니다. 빈 목록, 누락·중복 경로, 실행 제목과 횟수의 차이, skip, 미처리 오류, 비정상 종료는 실패입니다. 경로별 기대 실패가 0행이므로 전체 3,579행을 전제하는 검사기를 fast에 직접 실행할 필요가 없습니다.

| Run | Wall(s) | Files | Cases | Fail | Collect(s) | Tests(s) | MaxFile(ms) | MaxTest(ms) |
|---|---|---|---|---|---|---|---|---|
| broad | 23.25 | 272 | 1328 | 0 | 151.991 | 10.336 | 2456.4 | 1018.08 |
| fast1 | 21.39 | 237 | 1132 | 0 | 143.571 | 5.997 | 252.41 | 186.58 |
| fast2 | 21.73 | 237 | 1132 | 0 | 146.254 | 5.911 | 252.65 | 185.49 |
| fast3 | 21.94 | 237 | 1132 | 0 | 147.845 | 6.008 | 259.71 | 195.63 |

`broad`는 위치·TSV·15사례까지만 적용한 비교군으로 한 번 측정했습니다. fast는 같은 경로 237개와 같은 테스트 제목·출현 횟수를 전부 실행했고 세 번 모두 종료 코드 0, skip·미처리 오류 0이었습니다. 중앙값 21.73초는 unit 전체보다 112.47초 짧습니다. 전체 unit 파일의 26.2%, 사례의 18.5%, 통과 사례의 30.2%입니다. 이 비율은 코드 커버리지와 다릅니다.

| Exclusion | Files | Cases | Passed |
|---|---:|---:|---:|
| TSV가 가리키는 파일 | 474 | 3514 | 1137 |
| 남은 파일 중 직접 부모가 다른 파일 | 144 | 920 | 920 |
| 남은 파일 중 15사례 초과 | 16 | 362 | 362 |
| 남은 파일 중 반복·AJV | 35 | 196 | 196 |
| 합계 | 669 | 4992 | 2615 |

가장 큰 손실은 TSV와 같은 파일에 들어 있는 정상 사례 1,137개입니다. 특히 `settle/__tests__`는 2,061개 중 187개만 남습니다. 마지막 35개를 더 실행해도 비교군의 wall은 30초 안이었습니다. 196개를 더 확인하는 대신 최장 파일이 2.46초로 늘어납니다. 파일당 상한과 편집 횟수를 고려해 fast를 기본으로 제안하되, 작은 파트는 그 파트 전체도 실행하는 편이 좋습니다.

## 5. Coverage

### Physical placement

분수는 선택 / unit behavior입니다. 예시는 영역당 최대 두 개이며 파일명은 4절 목록 재생성 명령에서 확인할 수 있습니다. 직접 파일이 0개인 경로에서 상위 테스트의 효과를 직접 검증으로 세지 않았습니다.

| Area | Files | Cases | Examples |
|---|---|---|---|
| `__tests__` | 15/79 | 63/511 | `ancestorWholeOverResolver.test.ts`, `authoredOptions.type.test.ts` |
| `__tests__/step-reference` | 0/214 | 0/1466 | 없음 |
| `behaviors` | 1/9 | 3/41 | `array.trailing-empty-projection.test.ts` |
| `blueprint` | 92/128 | 548/979 | `blueprint.additionalItems.test.ts`, `blueprint.child-targets-differential.test.ts` |
| `navigation` | 1/2 | 11/13 | `navigation.test.ts` |
| `record` | 1/3 | 9/16 | `record.test.ts` |
| `settle/__tests__` | 59/322 | 187/2061 | `activeAliases.round-three.9.test.ts`, `loop-order.test.ts` |
| `settle/blueprintInput` | 1/2 | 3/6 | `positionSites.test.ts` |
| `settle/entries` | 0/0 | 0/0 | 없음 |
| `settle/propagation/assets` | 0/0 | 0/0 | 없음 |
| `settle/propagation/commit` | 0/0 | 0/0 | 없음 |
| `settle/propagation/constants` | 0/0 | 0/0 | 없음 |
| `settle/propagation/engine` | 0/0 | 0/0 | 없음 |
| `settle/propagation/graph` | 0/0 | 0/0 | 없음 |
| `settle/propagation/operation` | 0/2 | 0/8 | 없음 |
| `settle/propagation/react` | 0/0 | 0/0 | 없음 |
| `settle/propagation/solve` | 0/0 | 0/0 | 없음 |
| `settle/propagation/types` | 0/0 | 0/0 | 없음 |
| `settle/propagation/utils` | 1/1 | 1/1 | `switchRegion.test.ts` |
| `settle/publish` | 10/28 | 14/131 | `batchEndpoint.test.ts`, `batchFailures.test.ts` |
| `utils` | 4/6 | 22/29 | `getCommittedDeclarationKey.test.ts`, `foldAllowedTypes.test.ts` |
| `validation` | 19/56 | 76/480 | `createValidatorCopy.context.test.ts`, `validation.cache.test.ts` |
| `validationScheduling` | 1/2 | 8/23 | `scheduleValidationSlot.test.ts` |
| `write` | 32/52 | 187/359 | `batchEffectiveView.test.ts`, `batchEnable.round-four.test.ts` |

### Functional witnesses

표의 파일명은 엔진 안에서 찾을 수 있는 basename입니다. 실행한 사례의 관찰값과 소스 경로를 대조한 결과이며, 분기 커버리지를 계측하지 않았습니다.

| Function | Members | Observation |
|---|---|---|
| Construction / refusal | `operationMountEntry.test.ts`, `emptyReference.test.ts`, `readAllowedTypes.test.ts` | mount 입력 보존, 빈 참조와 중복 type의 UnknownJsonSchema 거부. 아직 미지원인 모든 기능의 refusal name은 검증하지 않습니다. |
| Gates / conditions | `settle.gate-predicate.test.ts`, `settle.static-commit.test.ts` | if guard 오류와 degraded 상태, 분기 전환 시 required 갱신 |
| Arrays | `settle.array-append-public.test.ts`, `array.trailing-empty-projection.test.ts`, `dispatch.push-length.test.ts` | push 후 편집, 빈 꼬리 제거, 거부 시 길이 |
| Injection | `operationMountEntry.test.ts`, `operationDirectEntry.test.ts`, `settle.virtual-handler-write.test.ts` | injectTo 쓰기, 잘못된 대상 오류, 루프 예산과 체크포인트 |
| References / recursion | `blueprint.recursion.test.ts`, `settle.array-recursion.test.ts`, `switchRegion.test.ts` | 순환 그래프, 재귀 배열 확장, 속성 확장 후 큐 최저 순위 |
| Derived | `settle.derive-exit-dependency.test.ts`, `settle.derive-gate-default-reentry.test.ts` | 의존 필드 이탈과 재진입 뒤 재계산 |
| Defaults | `settle.scalar-default-fill.test.ts`, `settle.derive-gate-default-reentry.test.ts` | 누락값 채움과 파생값 반영 |
| Virtual groups | `virtualMemberDefaults.test.ts`, `settle.virtual-handler-write.test.ts`, `navigation.test.ts` | 튜플 길이, 잘못된 쓰기 격리, 별칭 동일성 |
| Writes / batches | `batchCallerWriteCoercion.test.ts`, `operationResetEntry.test.ts`, `batchEndpoint.test.ts` | Merge 사이 updater 관찰값, reset 원본, 외곽 배치 전달 |
| Validation routing | `validation.route-active-union.test.ts`, `validation.route-work.test.ts` | 활성 분기 issue 귀속과 병합 요청 |
| Validation scheduling | `scheduleValidationSlot.test.ts`, `validation.cadence.test.ts` | 프레임과 타이머 중 한 번만 실행, 자동 검증 시점 |
| Navigation | `navigation.test.ts` | 상대·절대·와일드카드 경로와 순회 중단 |
| Record publication | `record.test.ts`, `effectiveSchemaPublication.test.ts`, `isSameDeliveryValue.test.ts`, `batchEndpoint.test.ts` | 첫 기준값 유지, 동일 스키마 참조, NaN 동등성, 전달 양끝값 |

`settle/entries`는 operationDirectEntry와 operationMountEntry에서 검증합니다. `positionSites.test.ts`가 blueprintInput의 항목 위치를 봅니다. `createPropagationEngine`에서 graph의 compileFormInput으로, mountForm에서 operation의 createForm으로 이어집니다. operation의 settle이 solve의 propagate와 react를 호출하고 resetSubtree와 write는 commit으로 이어집니다. 위 mount·파생·배치 사례가 최종 출력을 확인합니다. 이 연결은 소스에서 읽었으며 각 내부 단계의 모든 경로가 실행됐다는 뜻은 아닙니다.

제외 범위는 DOM·production 중복 실행, 엔진 바깥 공개 소비자, 전체 참조 모델의 시드·스케줄 조합과 차등 검증 모음, 복잡한 검증기 통합, TSV 파일 안에 섞인 정상 사례, workload·scaling·limits입니다. 엔진 입력과 참조를 한 사례에서 함께 비교하는 직접 테스트는 일부 남습니다.

## 6. Fault injection

각 실험 전에 `git status --porcelain -- src/`가 비어 있고 바꿀 문자열이 한 번만 있는지 확인했습니다. 그 한 줄만 치환한 뒤 237개 파일과 원래 1,132개 사례가 모두 실행됐는지 대조했습니다. Fail은 실패한 사례 수이며 Witness는 대표 사례 하나입니다. fast가 통과하면 결함을 둔 채 해당 영역 unit behavior 전체를 독립 실행해 1절의 독립 실행과 실패 키를 비교했습니다. 매번 `git restore -- <file>`로 해당 파일만 복원하고 src 상태를 확인했습니다.

| ID | Source | Change | Fail | Wall(s) | Witness |
|---|---|---|---|---|---|
| 1 | `blueprint/utils/allowedTypes/readAllowedTypes.ts` | nullable 적용 조건 반전 `schema.nullable === true` → `schema.nullable === false` | 3 | 22.24 | `readAllowedTypes.test.ts` validates the seven names, duplicates and empty lists before copying the authored types |
| 2 | `navigation/utils/query/find.ts` | 첫 일치 대신 두 번째 반환 `findNodes(origin, pointer)[0]` → `findNodes(origin, pointer)[1]` | 136 | 28.81 | `navigation.test.ts` navigation over the committed shape > returns the starting node for an empty, null or omitted relative pointer |
| 3 | `behaviors/arrayBehavior/utils/projection/omitTrailingEmptyArray.ts` | 마지막 빈 원소 한 개를 보존 `end > 0` → `end > 1` | 1 | 23.12 | `array.trailing-empty-projection.test.ts` trailing empty projection > VALUE-034 trims trailing empty strings, arrays, objects and nil |
| 4 | `settle/propagation/utils/instances/expandPropertyRegion/switchRegion.ts` | 순위 변경 시 힙 재구성 누락 `form.rank[id] !== rank` → `form.rank[id] === rank` | 1 | 22.69 | `switchRegion.test.ts` keeps the lowest-ranked queued occurrence first after expanding a recursive property |
| 5 | `settle/propagation/react/utils/readDefault.ts` | 기본값 인덱스를 한 칸 이동 `return template.defaults[localIndex];` → `return template.defaults[localIndex + 1];` | 53 | 22.7 | `settle.scalar-default-fill.test.ts` matches the scalar default fill |
| 6 | `settle/propagation/react/utils/runInjectLayer/selectFiring.ts` | 변경된 주입값의 발화 조건 반전 `!isDeepSame(form.seenValue[id], value)` → `isDeepSame(form.seenValue[id], value)` | 11 | 23.16 | `settle.virtual-handler-write.test.ts` refuses only a handler write of the wrong shape to a virtual group, reports it once and degrades the form |
| 7 | `settle/publish/utils/readings/isSameDeliveryValue.ts` | NaN 동등성 반전 `Number.isNaN(previous) && Number.isNaN(current)` → `Number.isNaN(previous) && !Number.isNaN(current)` | 1 | 23.39 | `isSameDeliveryValue.test.ts` 66C-01 SETTLE-043 sameValue judges delivery changes > keeps identity semantics for watched objects rebuilt with equal content |
| 8 | `write/utils/entry/dispatchBatch.ts` | 최외곽 배치의 전달 조건 반전 `if (!activeRuntime.batchDepth) publishSettlementEvents(activeRoot);` → `if (activeRuntime.batchDepth) publishSettlementEvents(activeRoot);` | 1 | 23.43 | `refreshRequestCause.test.ts` delivers the original request cause for command |
| 9 | `validation/utils/route/routeValidationIssues.ts` | 비활성 분기 필터 반전 `isOffUnionBranchIssue(` → `!isOffUnionBranchIssue(` | 19 | 22.88 | `validation.route-active-union.test.ts` filters explicit active oneOf array branches |
| 10 | `validationScheduling/utils/constants.ts` | 프레임 대기 상한 1 ms 증가 `VALIDATION_FRAME_TIMEOUT_MS = 100` → `VALIDATION_FRAME_TIMEOUT_MS = 101` | 4 | 22.6 | `scheduleValidationSlot.test.ts` validation scheduling environment and fallback race > IR-6 keeps the scheduling host cancellation after its globals are torn down |
| 11 | `record/utils/FieldNodeRevisionLedger.ts` | 전역 오류 revision에 개별 오류 슬롯 사용 `return this.counts[6];` → `return this.counts[5];` | 0 | 23.46 | 범위 2.59초 추가 실패 1건 `FieldNodeRevisionLedger.test.ts` FieldNodeRevisionLedger counters > maps all 18 event bits to independent counters and bit getters |

### Miss and combined check

공통 검사가 11개 중 10개를 검출했습니다. 인위적으로 선택한 결함의 결과이며 전체 결함 검출률로 일반화할 수 없습니다. 3·4·7·8번은 각각 한 사례만 실패했습니다. 8번은 write에서 바꾼 오류를 공통 검사 중 settle/publish의 사례가 잡았습니다.

11번은 `record.test.ts`가 보지 않는 이벤트별 카운터 getter입니다. 직접 검증하는 `FieldNodeRevisionLedger.test.ts`가 18비트를 순회하는 카운터 반복문 때문에 빠졌습니다. 이 파일은 broad에 포함되지만 broad에 결함을 넣어 실행하지는 않았습니다. 결함이 있는 상태에서 record 전체는 기본 3개 파일·16사례의 0건 실패에서 1건 실패로 바뀌었습니다.

그래서 **공통 검사 + 변경 파트 전체**를 record에서 추가로 검증했습니다. fast와 record 경로를 중복 없이 합친 239개 파일·1,139사례는 cold 24.89 / 21.33 / 21.12초에 전부 통과했습니다. 11번을 다시 주입하니 같은 사례가 21.45초에 실패했습니다. 합집합의 시간은 이 파트에서만 확인했습니다.

마지막 복원 직후 패키지에서 실행한 `git status --porcelain`의 실제 출력은 0행입니다.

```text
```

## 7. TESTPOLICY.md draft

### Groups

기존 네 그룹은 그대로 둡니다. 한 파일은 한 그룹에 속하며 아래 행은 behavior 안에서 반복하는 선택 범위를 나타냅니다. 이 선택을 추가해도 behavior의 모든 값 검증과 기존 그룹의 실행 시점은 유지합니다.

| Level | File name | Holds |
|---|---|---|
| engine-fast | 기존 `name.test.ts` 유지 | engine unit behavior 중 아래 규칙을 충족한 파일 전체. 새 프로세스에서 30초 목표, 60초 상한. |

### Placing a new test

먼저 기존 필드 수와 목적에 따라 배치합니다. 엔진의 `__tests__` 바로 아래 unit behavior이며 펼친 사례가 1~15개이고 카운터 반복문·while·AJV 계열 직접 import·기대 실패 행이 없으면 fast 목록에도 넣습니다. 파일 이동이나 사례 분할로 조건을 맞추지 않습니다. 선택 파일의 일부만 실행하지 않습니다. 구조상 해당하지 않는 경우 원래 그룹에 둡니다.

전체 behavior 실행에서 발견한 파일·사례와 목록을 대조하고, 기대 실패가 사라진 파일은 목록 갱신과 함께 다시 판정합니다. 새 실패를 감추려고 목록에서 빼지 않습니다. 파일 본문이 500 ms를 넘거나 cold 3회 중 한 번이라도 전체가 60초를 넘으면 원인을 조사합니다. 핵심 기능을 검증하는 마지막 파일이 빠지는 경우 대체 사례를 먼저 정합니다.

### Commands

```bash
yarn test:engine-fast
SCHEMA_FORM_TEST_GROUP=behavior node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/write/
SCHEMA_FORM_TEST_GROUP=behavior node ../../../node_modules/vitest/vitest.mjs --run --project render src/core/engine/
```

첫 명령은 제안하는 스크립트입니다. 선택 경로를 검증한 뒤 unit으로 실행하고, 모든 사례가 통과해야 성공합니다. 도입 전에는 4절의 임시 목록 명령을 사용합니다.

### When each group runs

| Stage | Runs |
|---|---|
| 엔진 한 줄 편집 직후 | engine-fast. 바꾼 파트의 전체 behavior가 짧으면 함께 실행합니다. |
| 작업 단계 | 기존대로 영향받은 behavior 전체. 상위 통합 테스트와 해당 DOM 프로젝트를 포함합니다. |
| 조각 커밋 | 영향받은 behavior + workload + limits. |
| trunk 합류, 속도 측정 전, pre-release, 기존 필드 수 경계 이동 시 | scaling을 포함한 네 그룹 전체. CI 각 tier의 기존 범위도 유지합니다. |

## 8. Decisions for Vincent

- **이름**은 `engine-fast`를 권합니다. 엔진 범위와 반복 실행 목적이 드러납니다.
- **시간**은 cold 30초를 목표로 하고 60초를 상한으로 권합니다. 장비 편차를 고려해 파일 본문 500 ms도 별도로 살핍니다.
- **구현**은 기존 네 그룹 위에 생성한 경로 목록과 실행 스크립트만 추가하기를 권합니다. 이름·TSV·CI 비용 키를 그대로 쓸 수 있습니다.
- **범위**는 우선 engine unit에 한정하기를 권합니다. 다른 패키지나 DOM에는 같은 비용 분포를 확인하지 않았습니다.
- **배치 기준**은 명시한 구조와 사례 수를 우선 적용하고 간접 fixture 비용을 전체 실행에서 확인하기를 권합니다. 단일 측정의 시간순으로 목록을 바꾸면 재현성이 떨어집니다.
- **기대 실패**는 경로 단위 제외를 권합니다. 전체 대조에서 통과로 바뀐 29건은 담당 단계에서 검토한 뒤 TSV 갱신 여부를 결정해야 합니다.
- **실행 시점**은 편집 직후를 추가하고 기존 단계는 유지하기를 권합니다. 빠른 검사만으로 상위 모델과 DOM까지 판정할 수 없습니다.

## Evidence and limits

- **Ran** — 엔진 behavior 네 프로젝트, unit 파트별 경로, 세 소스의 related, 목록 생성·대조, 후보 반복 실행과 단일 결함 실험을 수행했습니다. 의존성 재빌드는 필요하지 않았습니다.
- **Read** — 저장소와 패키지 지침, TESTPOLICY, 프로젝트 glob, CI 분할 코드, 실패 비교기와 TSV, 핵심 테스트와 구현의 연결을 읽었습니다. 이름 변경 비용은 현재 경로의 교집합으로 산출했습니다.
- **Not checked** — 패키지 전체 20분 재현, Storybook 실행, 전체 TSV 검증, 실제 변경 기반 `--changed`, CI 재분할 실행, 네 그룹 전체·다른 워크스페이스·lint·typecheck·build, 필드 수 재계측, 분기 커버리지와 다른 기기의 시간은 확인하지 않았습니다. 새 스크립트와 정책은 제안입니다.
