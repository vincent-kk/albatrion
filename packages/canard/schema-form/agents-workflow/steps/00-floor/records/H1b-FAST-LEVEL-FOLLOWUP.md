**Wall time** — 느린 9개만 표시한 897개 파일·6,012사례는 부분 격리로 27.18 / 27.41 / 27.38초, TSV 대조 포함 최장 27.59초입니다. 최초 import 진단 140.80초는 별도입니다.<br>
**Recommendation** — (b) 느린 파일만 표시하는 안이 11개 결함을 모두 검출했습니다. 경로 목록 없이 무표시 unit 전체를 실행하고, mock·관찰자가 필요한 파일만 격리하며 나머지는 threads에서 공유합니다.<br>
**Largest risk** — 완전 격리와 같은 결과여도 TSV에 있던 24건이 이미 통과해 현행 판정은 빨간색입니다. 기존 거부가 목표 동작을 가리는 문제도 남습니다.

## 1. Expected failures by case

### Method

`v2/step-00-baseline`의 `packages/canard/schema-form`에서 Node v26.15.0, Vitest 4.1.12, 기본 병렬도로 한 번에 한 프로세스만 실행했습니다. 경로는 별도 표시가 없으면 `src/core/engine/` 기준입니다. cold는 매번 새 프로세스와 `--cache false`입니다. OS 캐시는 비우지 않았습니다. 별도 표시가 없으면 profile은 기본값, timeout도 기본값입니다. 표의 시간은 `/usr/bin/time -p`의 real입니다.

```bash
SCHEMA_FORM_TEST_GROUP=behavior node ../../../node_modules/vitest/vitest.mjs \
  --run --project unit src/core/engine/ --cache false \
  --reporter=default --reporter=./tools/step-engine/bin/project-json-reporter.mjs \
  --reporter="$D/diag.mjs" --outputFile="$D/unit.json"
```

`D`는 임시 디렉터리입니다. H1의 모듈 reporter에 pool을 추가하고 진단 실행에서만 importDurations를 저장했습니다. 각 선택은 경로 인수나 옵션과 출력 접두사만 바꿨습니다. H1의 최초 unit JSON에서 펼친 사례 수를 가져와 신규 격리 실행의 전체 경로와 사례로 검증했습니다. scope는 직접 부모가 `__tests__`인 unit behavior 중 1~15사례, 카운터 for·while 및 AJV 직접 import가 없는 파일입니다. H1의 정규식을 그대로 썼고 TSV 필터만 제거했습니다. settled는 그중 `settle/__tests__` 아래입니다. 목록에 있는 사례도 생략 없이 실행했습니다.

### Scoped results

| Run | Files | Cases | Passed | Failed | Wall(s) | Check(s) | Exit |
|---|---|---|---|---|---|---|---|
| scope1 | 526 | 2751 | 1631 | 1120 | 54.67 | 0.17 | 0 |
| scope2 | 526 | 2751 | 1631 | 1120 | 55.72 | 0.16 | 0 |
| scope3 | 526 | 2751 | 1631 | 1120 | 56.8 | 0.19 | 0 |
| settled1 | 251 | 1233 | 511 | 722 | 34.93 | 0.14 | 0 |
| settled2 | 251 | 1233 | 511 | 722 | 33.65 | 0.12 | 0 |
| settled3 | 251 | 1233 | 511 | 722 | 31.88 | 0.12 | 0 |

settle/__tests__의 511개 통과 중 H1 공통 검사에 있던 187개를 제외하면 324개를 되찾았습니다. scope는 H1보다 499개 더 많은 통과 사례를 봅니다. 어느 실행에도 목록 밖 실패나 목록에만 있는 키, timeout이 없었습니다.

문제는 직접 부모 조건입니다. step-reference는 해당 파일이 0개입니다. 세 번 모두 빈 선택을 실패(2)로 처리했습니다. 아래 ref 행은 명시적으로 해당 경로 전체를 제외하려고 `--exclude "src/core/engine/__tests__/step-reference/**"`를 전달했으나 실제로는 전체가 수집된 진단 실행입니다. 0파일 실행의 근거로 사용하지 않았습니다. relaxed는 직접 부모 조건만 완화한 추가 측정입니다.

| Run | Files | Cases | Passed | Failed | Wall(s) | TSV | Extra | ListedPass | Timeout |
|---|---|---|---|---|---|---|---|---|---|
| ref1 | 214 | 1466 | 1103 | 363 | 73.01 | 372 | 0 | 9 | 1 |
| ref2 | 214 | 1466 | 1103 | 363 | 71.74 | 372 | 0 | 9 | 1 |
| ref3 | 214 | 1466 | 1103 | 363 | 72.52 | 372 | 0 | 9 | 1 |
| relaxed1 | 189 | 858 | 640 | 218 | 63.34 | 224 | 0 | 6 | 0 |

P는 목록에 있지만 통과한 키, T는 timeout, F는 미등록 실패입니다. ·는 해당 범위에서 차이가 없거나 선택되지 않았다는 뜻입니다.

| File | Title | # | TSV | unit | ref1 | ref2 | ref3 | relaxed1 |
|---|---|---|---|---|---|---|---|---|
| `__tests__/step-reference/batchSettlement.test.ts` | <code>preserves every stored and solved reading across a batch for generated forms beginning at 0</code> | 1 | Y | P | P | P | P | P |
| `__tests__/step-reference/engine-readings/callerOperations.test.ts` | <code>reads context-change-after-marks on the engine using ordinary write calls</code> | 1 | Y | P | P | P | P | P |
| `__tests__/step-reference/engine-readings/departureResolverContext.test.ts` | <code>&#x27;onInactive&#x27; &gt; receives the previous commit of a &#x27;direct property&#x27;</code> | 1 | Y | P | P | P | P | P |
| `__tests__/step-reference/engine-readings/departureResolverContext.test.ts` | <code>&#x27;onInactive&#x27; &gt; receives the previous commit of a &#x27;property in an array item&#x27;</code> | 1 | Y | P | P | P | P | P |
| `__tests__/step-reference/engine-readings/departureResolverContext.test.ts` | <code>&#x27;onInactive&#x27; &gt; receives the previous commit of a &#x27;property supplied by a selected branch&#x27;</code> | 1 | Y | P | P | P | P | P |
| `__tests__/step-reference/referenceTemplates.test.ts` | <code>bounds recursive shape growth through one inherited default declaration</code> | 1 | Y | P | T | T | T | P |
| `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | <code>preserves reload values and explains declaration-order differences for forms beginning at 90</code> | 1 | Y | P | P | P | P | · |
| `__tests__/step-reference/scheduleIndependence.test.ts` | <code>preserves results across schedules for forms beginning at 25</code> | 1 | Y | P | P | P | P | · |
| `__tests__/step-reference/scheduleIndependence.test.ts` | <code>preserves results across schedules for forms beginning at 50</code> | 1 | Y | P | P | P | P | · |
| `__tests__/step-reference/scheduleIndependence.test.ts` | <code>preserves results across schedules for forms beginning at 75</code> | 1 | Y | T | P | P | P | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv6&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv6-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv7&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv7-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv8&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv8-2019&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv8-2019-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv8-2020&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv8-2020-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>keeps a false schema issue deeper in an undefined value in the nearest unbound error list under &#x27;ajv8-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv6&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv6-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv7&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv7-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv8&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv8-2019&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv8-2019-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv8-2020&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv8-2020-separate&#x27;</code> | 1 | Y | P | · | · | · | · |
| `validation/__tests__/validation.false-schema-branch.test.ts` | <code>shows the forbidden index of an inactive item kept in the emitted array under &#x27;ajv8-separate&#x27;</code> | 1 | Y | P | · | · | · | · |

### Exit status

H1처럼 파일 전체를 빼지 않아도 scope와 settled의 **실패 키 집합은 세 번 모두 TSV와 일치**했습니다. 비교 시간은 Python 기동, JSON·TSV 읽기, 키 생성, 누락 검사를 포함합니다. `tools/step-engine/bin/check-failing-set`의 `report_tests`와 `listed_tests`를 `runpy.run_path`로 그대로 호출했습니다. 프로젝트, 패키지 상대 경로, 상위 제목을 ` > `로 잇고 개별 제목을 붙인 문자열, 같은 제목의 1부터 시작하는 출현 번호가 키입니다. 파일 단위 오류도 같은 방식으로 셉니다.

- 이번 실험의 단일 명령은 패키지에서 `zsh "$D/call" trial scope`입니다. 임시 선택 파일을 읽어 Vitest를 실행한 후 비교기의 종료 코드를 반환합니다. scope와 settled 첫 세 행씩은 이 방식입니다. 제품 명령은 6절 제안입니다.
- 0은 **요청한** 프로젝트·파일의 TSV 키 집합과 실패 키 집합이 같고 수집·실행이 완전할 때입니다. Vitest 원시 종료 1을 무시하지 않습니다. 실패가 있으면 1, 없으면 0인지 대조합니다. 1은 차이 또는 실행 이상, 2는 빈 선택입니다. 전체 키 대비 29건이 통과로 바뀐 현상을 단순히 새 실패 0건으로 처리하지 않습니다.
- 미처리 오류, 중단, 누락·중복 파일, 건수 차이, skip은 실패입니다. 실험에서 기준 JSON과 비교한 제목·출현 번호 검사는 시간 표의 별도 비교기 외에 사후에도 수행했습니다. 도입 시에는 수집 목록과 제목도 검증합니다. 목록에 있는 실패가 다른 원인의 실패로 바뀌어도 키가 같을 수 있습니다. 거부명·코드 변화와 timeout은 키 일치와 별도로 검사해야 합니다.

## 2. Repeated imports and isolation

### Module costs

전체 906개를 별도 실행하여 `--experimental.importDurations.limit=20000`과 `onTestModuleEnd(m)`의 `m.diagnostic().importDurations`를 사용했습니다. 파일별 3~1,752항목이므로 상한에 걸린 파일은 없었습니다. 해당 테스트 모듈 자신은 제외했습니다. 각 경로가 진단에 등장한 파일 수를 셌습니다. 직접 import 횟수와 다르며 전이 의존도 포함됩니다. 아래 두 표의 경로는 패키지 기준입니다.

**Self time** 순위는 모듈 자체를 불러오고 실행한 시간의 합입니다. 외부로 분리하지 않은 의존성 시간은 뺍니다.

| Rank | Module | Files | Self(s) | Total(s) |
|---|---|---|---|---|
| 1 | `../../winglet/common-utils/dist/utils/filter/index.mjs` | 873 | 15.296 | 18.834 |
| 2 | `../../winglet/common-utils/dist/utils/object/index.mjs` | 864 | 12.139 | 39.28 |
| 3 | `../../winglet/common-utils/dist/utils/math/index.mjs` | 856 | 9.595 | 13.12 |
| 4 | `src/helpers/jsonPointer/index.ts` | 856 | 9.387 | 102.633 |
| 5 | `src/core/engine/write/index.ts` | 616 | 8.256 | 444.368 |
| 6 | `../../winglet/common-utils/dist/utils/array/index.mjs` | 832 | 8.103 | 10.071 |
| 7 | `src/core/engine/record/index.ts` | 618 | 5.468 | 49.861 |
| 8 | `src/core/surface/index.ts` | 517 | 5.178 | 180.587 |
| 9 | `src/core/engine/blueprint/buildNodes/buildNodes.ts` | 693 | 5.175 | 58.836 |
| 10 | `../../../node_modules/ajv/dist/ajv.js` | 350 | 4.808 | 4.808 |
| 11 | `src/core/engine/__tests__/step-reference/settleInput.ts` | 289 | 4.508 | 44.033 |
| 12 | `src/core/engine/settle/publish/utils/outcome/constants/outcomeSteps.ts` | 616 | 4.382 | 193.335 |
| 13 | `src/core/engine/validation/index.ts` | 620 | 4.182 | 72.522 |
| 14 | `../../winglet/common-utils/dist/utils/object/clone/clone.mjs` | 864 | 4.063 | 6.767 |
| 15 | `src/core/engine/settle/propagation/graph/utils/compileFormInput/utils/compileRoot.ts` | 620 | 4.053 | 84.296 |
| 16 | `src/core/engine/settle/publish/utils/delivery/queuePublishedChanges.ts` | 616 | 3.802 | 8.781 |
| 17 | `src/core/engine/settle/propagation/engine/utils/createPropagationEngine/utils/runOperation.ts` | 618 | 3.735 | 14.961 |
| 18 | `src/core/engine/blueprint/buildNodes/utils/declarations/collectDeclarations.ts` | 693 | 3.611 | 9.649 |
| 19 | `src/core/engine/settle/propagation/engine/utils/createPropagationEngine/utils/buildReading.ts` | 618 | 3.61 | 7.297 |
| 20 | `../../winglet/common-utils/dist/libs/index.mjs` | 863 | 3.605 | 4.99 |

**Total time** 순위는 의존성까지 포함합니다. 같은 시간이 상위 모듈마다 반복되므로 합산해서 절감량을 계산할 수 없습니다. write 진입점의 444.37초 중 자체 비용은 8.26초입니다. 한 파일을 최적화해도 아래 의존성을 매번 불러오면 절감 폭이 작습니다.

| Rank | Module | Files | Self(s) | Total(s) |
|---|---|---|---|---|
| 1 | `src/core/engine/write/index.ts` | 616 | 8.256 | 444.368 |
| 2 | `src/core/engine/index.ts` | 616 | 1.27 | 428.332 |
| 3 | `src/core/engine/write/utils/entry/dispatchSetValue.ts` | 616 | 1.639 | 424.072 |
| 4 | `src/core/engine/settle/entries/index.ts` | 616 | 2.376 | 418.906 |
| 5 | `src/core/engine/settle/index.ts` | 616 | 0.421 | 416.971 |
| 6 | `src/core/engine/settle/propagation/index.ts` | 618 | 0.282 | 213.183 |
| 7 | `src/core/engine/settle/entries/utils/state/attachEngineBinding.ts` | 616 | 0.414 | 212.972 |
| 8 | `src/core/engine/settle/propagation/engine/index.ts` | 618 | 1.002 | 212.901 |
| 9 | `src/core/engine/settle/propagation/engine/utils/createPropagationEngine.ts` | 618 | 3.547 | 211.899 |
| 10 | `src/core/engine/settle/entries/utils/inputs/settleFieldNodeContext.ts` | 616 | 1.487 | 202.072 |
| 11 | `src/core/engine/settle/entries/utils/state/runEngineOperation.ts` | 616 | 0.658 | 199.768 |
| 12 | `src/core/engine/settle/publish/index.ts` | 616 | 1.951 | 198.605 |
| 13 | `src/core/engine/settle/publish/utils/outcome/publishOperationOutcome.ts` | 616 | 0.991 | 194.535 |
| 14 | `src/core/engine/settle/publish/utils/outcome/constants/outcomeSteps.ts` | 616 | 4.382 | 193.335 |
| 15 | `src/core/surface/index.ts` | 517 | 5.178 | 180.587 |
| 16 | `src/core/surface/utils/fieldNodeFactory.ts` | 517 | 1.194 | 173.542 |
| 17 | `src/core/engine/__tests__/fixtures/createDispatchTree.ts` | 212 | 0.236 | 150.09 |
| 18 | `src/core/engine/settle/publish/utils/outcome/steps/closeUnchangedOutcome.ts` | 616 | 0.636 | 145.575 |
| 19 | `src/core/engine/settle/publish/utils/delivery/publishSettlementEvents.ts` | 616 | 1.29 | 144.824 |
| 20 | `src/core/engine/settle/publish/utils/delivery/queuePublishedDelivery.ts` | 616 | 0.916 | 141.171 |

### Options and exact changes

기준은 각 범위의 격리된 forks입니다. imports는 위 진단 실행, unit은 전체, fast는 H1의 고정 237개입니다. noiso는 `--no-isolate`, threads는 `--pool=threads`, shared는 두 옵션을 함께 줬습니다. 실제 pool은 모듈마다 확인했습니다. Collect와 Tests는 병렬 worker 누계입니다.

[Vitest 4.1.12의 isolate 설명](https://github.com/vitest-dev/vitest/blob/v4.1.12/docs/config/isolate.md)과 [실행 최적화 지침](https://vitest.dev/guide/improving-performance)에 따라 일반 pool 두 종류에서 worker 안의 모듈 상태를 공유하는 조합을 측정했습니다. VM pool은 파일마다 새 문맥을 만들며 isolate 옵션이 적용되지 않습니다. Vite 변환 캐시와 watch 재실행은 이번 cold 실행에서 평가한 모듈 상태 공유와 다릅니다. 추가로 확인한 조합은 4절의 부분 격리입니다.

PF/FP/PT/FT/TP/PM/FM은 기준과 실행의 상태 전이 수입니다. F는 timeout을 제외한 실패, T는 timeout, P는 통과, M은 수집되지 않은 키입니다. Fail 열에는 T도 포함됩니다. 기준과 비교한 run마다 미처리 오류는 0개였습니다.

| Run | Files | Cases | Pass | Fail | Wall(s) | Collect(s) | Tests(s) | Diff | PF/FP/PT/FT/TP/PM/FM |
|---|---|---|---|---|---|---|---|---|---|
| imports | 906 | 6124 | 3747 | 2377 | 140.8 | 692.034 | 214.626 | 0 | 0/0/0/0/0/0/0 |
| unit | 906 | 6124 | 3747 | 2377 | 133.33 | 630.172 | 211.419 | 0 | 0/0/0/0/0/0/0 |
| unit-noiso | 906 | 6081 | 3521 | 2560 | 68.1 | 58.411 | 202.820 | 319 | 239/32/4/1/0/15/28 |
| unit-threads | 906 | 6124 | 3736 | 2388 | 134.38 | 460.100 | 276.652 | 11 | 0/0/11/0/0/0/0 |
| unit-shared | 906 | 6104 | 3507 | 2597 | 84.7 | 44.903 | 274.797 | 325 | 252/36/16/1/0/8/12 |
| fast | 237 | 1132 | 1132 | 0 | 22.48 | 150.776 | 6.080 | 0 | 0/0/0/0/0/0/0 |
| fast-noiso | 237 | 1132 | 1079 | 53 | 7.41 | 41.255 | 2.559 | 53 | 53/0/0/0/0/0/0 |
| fast-threads | 237 | 1132 | 1132 | 0 | 16.96 | 107.235 | 6.442 | 0 | 0/0/0/0/0/0/0 |
| fast-shared | 237 | 1132 | 1079 | 53 | 6.19 | 30.759 | 2.887 | 53 | 53/0/0/0/0/0/0 |

<details>
<summary>상태가 달라진 키 전체 (369개, 클릭해서 펼치기)</summary>

모든 키의 project는 unit입니다. 경로와 전체 title, 같은 제목의 occurrence(#)를 적었습니다. P는 통과, F는 timeout 이외 실패, T는 timeout, M은 미수집, ·는 기준과 같습니다. H1 fast와 전체의 공통 키는 기준 상태도 같습니다.

| ID | File |
|---|---|
| 1 | `__tests__/delivery.h5b-observation.test.ts` |
| 2 | `__tests__/step-reference/batchSettlement.test.ts` |
| 3 | `__tests__/step-reference/engine-readings/destroyedArrayOrigins.test.ts` |
| 4 | `__tests__/step-reference/referenceTemplates.test.ts` |
| 5 | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` |
| 6 | `__tests__/step-reference/scheduleIndependence.test.ts` |
| 7 | `blueprint/__tests__/blueprint.owned-inline-path-work.test.ts` |
| 8 | `blueprint/buildNodes/__tests__/blueprint.owned-inline-declaration-counts.test.ts` |
| 9 | `blueprint/effectiveSchema/__tests__/blueprint.unconditional-effective-schema.test.ts` |
| 10 | `blueprint/effectiveSchema/__tests__/schema-merge.mount.test.ts` |
| 11 | `record/utils/__tests__/FieldNodeRevisionLedger.initial-reads.test.ts` |
| 12 | `settle/__tests__/operations/operationAddressTypes.test.ts` |
| 13 | `settle/__tests__/operations/wholeWriteKindReplacement.test.ts` |
| 14 | `settle/__tests__/readings/fragmentItemControls.test.ts` |
| 15 | `settle/__tests__/readings/referenceContainers.test.ts` |
| 16 | `settle/__tests__/readings/referenceDependencies.test.ts` |
| 17 | `settle/__tests__/readings/referenceEffectiveSettings.test.ts` |
| 18 | `settle/__tests__/readings/referenceFailures.test.ts` |
| 19 | `settle/__tests__/readings/referenceProjection.test.ts` |
| 20 | `settle/__tests__/readings/referenceRecursion.test.ts` |
| 21 | `settle/__tests__/readings/referenceSelection.test.ts` |
| 22 | `settle/__tests__/readings/referenceTuplePlaces.test.ts` |
| 23 | `settle/__tests__/readings/typeConflictIntersection.test.ts` |
| 24 | `settle/__tests__/readings/wrongKindContainerSource.test.ts` |
| 25 | `settle/__tests__/settle.array-append-declined.test.ts` |
| 26 | `settle/__tests__/settle.array-append-public.test.ts` |
| 27 | `settle/__tests__/settle.array-clear-histories.test.ts` |
| 28 | `settle/__tests__/settle.array-originals.test.ts` |
| 29 | `settle/__tests__/settle.array-pop-declined.test.ts` |
| 30 | `settle/__tests__/settle.array-pop-public.test.ts` |
| 31 | `settle/__tests__/settle.array-recursion.test.ts` |
| 32 | `settle/__tests__/settle.array-splice-declined.test.ts` |
| 33 | `settle/__tests__/settle.array-tail-verbs.test.ts` |
| 34 | `settle/__tests__/settle.branch-switch-outputs.test.ts` |
| 35 | `settle/__tests__/settle.child-selection-switches.test.ts` |
| 36 | `settle/__tests__/settle.conditional-selection-stability.test.ts` |
| 37 | `settle/__tests__/settle.derive-gate-default-reentry.test.ts` |
| 38 | `settle/__tests__/settle.derive-write-convergence.test.ts` |
| 39 | `settle/__tests__/settle.divergence-readings.test.ts` |
| 40 | `settle/__tests__/settle.extras-normalization-histories.test.ts` |
| 41 | `settle/__tests__/settle.first-load-outputs.test.ts` |
| 42 | `settle/__tests__/settle.fixed-branch-transitions.test.ts` |
| 43 | `settle/__tests__/settle.gate-mode-histories.test.ts` |
| 44 | `settle/__tests__/settle.gate-predicate-outputs.test.ts` |
| 45 | `settle/__tests__/settle.gate-table-histories.test.ts` |
| 46 | `settle/__tests__/settle.gate-table-load-histories.test.ts` |
| 47 | `settle/__tests__/settle.gate-wheel-outputs.test.ts` |
| 48 | `settle/__tests__/settle.host-branch-writes.test.ts` |
| 49 | `settle/__tests__/settle.item-fold-latent-source.test.ts` |
| 50 | `settle/__tests__/settle.item-fold-verbs.test.ts` |
| 51 | `settle/__tests__/settle.misfit-gated-exit.test.ts` |
| 52 | `settle/__tests__/settle.mount-and-verb-outputs.test.ts` |
| 53 | `settle/__tests__/settle.mount-conditional-branches.test.ts` |
| 54 | `settle/__tests__/settle.mount-conditional-guards.test.ts` |
| 55 | `settle/__tests__/settle.mount-static-defaults.test.ts` |
| 56 | `settle/__tests__/settle.observed-constraints.test.ts` |
| 57 | `settle/__tests__/settle.observed-sources.test.ts` |
| 58 | `settle/__tests__/settle.presence-switches.test.ts` |
| 59 | `settle/__tests__/settle.recursive-fill.test.ts` |
| 60 | `settle/__tests__/settle.same-value-controlled-host-write.test.ts` |
| 61 | `settle/__tests__/settle.same-value-host-write.test.ts` |
| 62 | `settle/__tests__/settle.selected-schema-facets.test.ts` |
| 63 | `settle/__tests__/settle.selection-switch-outputs.test.ts` |
| 64 | `settle/__tests__/settle.write-failures-and-deliveries.test.ts` |
| 65 | `settle/__tests__/settle.write-outputs.test.ts` |
| 66 | `settle/propagation/utils/instances/expandPropertyRegion/__tests__/switchRegion.test.ts` |
| 67 | `utils/paths/__tests__/pointerSyntaxCache.test.ts` |

| ID | Title | # | Base | unit-noiso | unit-threads | unit-shared | fast-noiso | fast-shared |
|---|---|---|---|---|---|---|---|---|
| 1 | <code>keeps one constructor per observed node on generic load and write</code> | 1 | P | F | · | F | · | · |
| 1 | <code>keeps one constructor per observed node on static-first load and write</code> | 1 | P | F | · | F | · | · |
| 1 | <code>retains an existing pending previous instead of entering bit-only mode</code> | 1 | P | F | · | F | · | · |
| 1 | <code>retains payloads permanently after the first revision read</code> | 1 | P | F | · | F | · | · |
| 2 | <code>preserves every stored and solved reading across a batch for generated forms beginning at 0</code> | 1 | P | · | T | T | · | · |
| 2 | <code>preserves every stored and solved reading across a batch for generated forms beginning at 60</code> | 1 | P | · | T | T | · | · |
| 3 | <code>keeps item originals when a condition hides and readmits the array</code> | 1 | P | · | · | F | · | · |
| 3 | <code>keeps only the inserted originals inside an item replacing a removed item</code> | 1 | P | · | · | F | · | · |
| 4 | <code>bounds recursive shape growth through one inherited default declaration</code> | 1 | P | T | T | T | · | · |
| 5 | <code>preserves reload values and explains declaration-order differences for forms beginning at 0</code> | 1 | P | · | · | T | · | · |
| 5 | <code>preserves reload values and explains declaration-order differences for forms beginning at 30</code> | 1 | P | · | T | T | · | · |
| 5 | <code>preserves reload values and explains declaration-order differences for forms beginning at 60</code> | 1 | P | · | · | T | · | · |
| 5 | <code>preserves reload values and explains declaration-order differences for forms beginning at 90</code> | 1 | P | · | T | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 0</code> | 1 | P | · | T | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 100</code> | 1 | P | · | T | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 175</code> | 1 | P | · | · | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 200</code> | 1 | P | · | T | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 225</code> | 1 | P | T | T | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 25</code> | 1 | P | T | T | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 250</code> | 1 | P | · | · | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 275</code> | 1 | P | · | · | T | · | · |
| 6 | <code>preserves results across schedules for forms beginning at 50</code> | 1 | P | T | T | T | · | · |
| 7 | <code>escapes each ungated name once while producing both public paths</code> | 1 | P | F | · | F | F | F |
| 7 | <code>reuses one escaped segment across contributions to the same general-path name</code> | 1 | P | F | · | F | F | F |
| 8 | <code>counts collection boundaries and temporary result arrays per fixture node</code> | 1 | P | F | · | F | F | F |
| 9 | <code>unconditional normalization and conservative fallback &gt; preserves collected warnings and their authored order while using the merger</code> | 1 | P | F | · | F | · | · |
| 9 | <code>unconditional normalization and conservative fallback &gt; still merges a nullable singleton and an explicit false nullable hint</code> | 1 | P | F | · | F | · | · |
| 9 | <code>unconditional normalization and conservative fallback &gt; still merges a singleton pattern and retains multiple pattern order</code> | 1 | P | F | · | F | · | · |
| 9 | <code>unconditional normalization and conservative fallback &gt; still merges atomic groups with the original predicate and later value identity</code> | 1 | P | F | · | F | · | · |
| 9 | <code>unconditional normalization and conservative fallback &gt; still merges declarations in total order and keeps required union and later hints</code> | 1 | P | F | · | F | · | · |
| 9 | <code>unconditional normalization and conservative fallback &gt; still merges type intersections in authored conjunctions</code> | 1 | P | F | · | F | · | · |
| 9 | <code>unconditional normalization and conservative fallback &gt; still merges union type arrays without changing static type identity</code> | 1 | P | F | · | F | · | · |
| 10 | <code>removes runtime remerges per cold mount while retaining every static check</code> | 1 | P | F | · | F | · | · |
| 11 | <code>FieldNodeRevisionLedger initial previous reads &gt; counts previous bit reads per shared-empty first ledger</code> | 1 | P | F | · | F | · | · |
| 12 | <code>does not publish the type of an unselected route in a scalar conflict</code> | 1 | P | F | · | F | · | · |
| 12 | <code>uses the static address kind in a named conflict (&#x27;array first&#x27;)</code> | 1 | P | F | · | F | · | · |
| 12 | <code>uses the static address kind in a named conflict (&#x27;object first&#x27;)</code> | 1 | P | F | · | F | · | · |
| 12 | <code>uses the static address kind in an item conflict (&#x27;array first&#x27;)</code> | 1 | P | F | · | F | · | · |
| 12 | <code>uses the static address kind in an item conflict (&#x27;object first&#x27;)</code> | 1 | P | F | · | F | · | · |
| 13 | <code>drops an overwritten position source when the write selects another fold</code> | 1 | P | F | · | · | · | · |
| 13 | <code>keeps an omitted inactive named property across a whole object write</code> | 1 | P | F | · | · | · | · |
| 13 | <code>removes an omitted live array with all its item sources</code> | 1 | P | F | · | · | · | · |
| 13 | <code>reopens a replaced &#x27;object&#x27; item with fresh descendants</code> | 1 | P | F | · | · | · | · |
| 14 | <code>binds the active fragment control to the items positions the fragment declares, as the reference does</code> | 1 | F | P | · | P | · | · |
| 14 | <code>binds the active fragment control to the prefixItems positions the fragment declares, as the reference does</code> | 1 | F | P | · | P | · | · |
| 14 | <code>leaves a position outside the fragment declaration and every position under a fragment that is off untouched, as the reference does</code> | 1 | F | P | · | P | · | · |
| 15 | <code>composes empty containers without erasing the source presence of a supplied object</code> | 1 | F | P | · | P | · | · |
| 15 | <code>forgets inactive item sources inside a reset subtree</code> | 1 | P | F | · | F | · | · |
| 15 | <code>reads an output-trimmed position as absent in both gates and formulas</code> | 1 | F | P | · | P | · | · |
| 15 | <code>reads the same empty object position in a gate, formula and handler</code> | 1 | F | P | · | P | · | · |
| 15 | <code>starts each selected item type with its own source</code> | 1 | P | F | · | F | · | · |
| 15 | <code>stores an empty non-nullable item as null after an inactive array switches folds</code> | 1 | P | F | · | M | · | · |
| 15 | <code>stores an empty non-nullable item as null when automatic writes are disabled</code> | 1 | P | F | · | M | · | · |
| 16 | <code>adds array watch &#x27;../watched&#x27; to the static dependency tuple</code> | 1 | F | · | · | M | · | · |
| 16 | <code>adds array watch [ &#x27;../watched&#x27; ] to the static dependency tuple</code> | 1 | F | · | · | M | · | · |
| 16 | <code>an indirect self-typing loop reports its last complete sweep</code> | 1 | F | P | · | P | · | · |
| 16 | <code>an object reader waits for a descendant admission gate</code> | 1 | F | P | · | P | · | · |
| 16 | <code>an undefined formula result reads held, not a provisional value</code> | 1 | F | P | · | P | · | · |
| 16 | <code>an unread source can loop through a derived copy used by its type selector</code> | 1 | F | P | · | P | · | · |
| 16 | <code>interprets the shared allowed type and keeps the raw input</code> | 1 | F | P | · | P | · | · |
| 16 | <code>retains the held formula when an added array position is trimmed from its watch</code> | 1 | F | P | · | M | · | · |
| 16 | <code>tax and total are settled before the audit handler</code> | 1 | F | P | · | P | · | · |
| 17 | <code>detaches a formula when a later declaration supplies an undefined derived control</code> | 1 | P | M | · | F | · | · |
| 17 | <code>invalid blocks raise the typed subset error and parenthesized objects work</code> | 1 | P | M | · | · | · | · |
| 17 | <code>lets the last present departure setting keep &#x27;before&#x27;</code> | 1 | F | M | · | P | · | · |
| 17 | <code>lets the last present departure setting keep &#x27;fields&#x27;</code> | 1 | F | M | · | P | · | · |
| 17 | <code>recomputes an appearing derived child after a whole write</code> | 1 | F | P | · | P | · | · |
| 17 | <code>restores the ordinary empty output rule when an authored option overrides with undefined</code> | 1 | F | M | · | · | · | · |
| 17 | <code>standalone relative pointer operators address the current or parent node</code> | 1 | F | M | · | · | · | · |
| 17 | <code>treats a present undefined default as the last default contribution</code> | 1 | F | M | · | P | · | · |
| 17 | <code>treats a present undefined unset control as a keep on departure</code> | 1 | F | M | · | P | · | · |
| 18 | <code>bounds an item type selector that reads its own source</code> | 1 | F | · | · | M | · | · |
| 18 | <code>consumes whole-write staleness when a derived expression throws</code> | 1 | F | · | · | M | · | · |
| 18 | <code>keeps the raw-target and ordinary failures of a self-typing gate</code> | 1 | F | M | · | · | · | · |
| 18 | <code>points a nested conjunction failure to the clause that threw</code> | 1 | F | M | · | · | · | · |
| 18 | <code>reports a child-directed formula at its authored control location</code> | 1 | F | M | · | · | · | · |
| 18 | <code>reports one authored fragment condition when it throws for two targets</code> | 1 | F | M | · | · | · | · |
| 19 | <code>admits a nested array at the address of a replaced object</code> | 1 | P | F | · | F | · | · |
| 19 | <code>discards the source at &#x27;/v/0&#x27; when its owner type changes</code> | 1 | P | F | · | F | · | · |
| 19 | <code>discards the source at &#x27;/v/x&#x27; when its owner type changes</code> | 1 | P | F | · | F | · | · |
| 19 | <code>eliminates a whole virtual write when every member equals its working value</code> | 1 | P | F | · | F | · | · |
| 19 | <code>keeps a numeric object key distinct from an enclosing array position during selection</code> | 1 | P | F | · | F | · | · |
| 19 | <code>loads the selected container from its snapshot and clears retained sources in the same reset scope</code> | 1 | P | F | · | F | · | · |
| 19 | <code>omits empty strings by default and keeps an empty value when requested</code> | 1 | F | P | · | P | · | · |
| 19 | <code>publishes a virtual tuple containing live empty values and absent inactive members</code> | 1 | F | P | · | P | · | · |
| 19 | <code>uses the first &#x27;array&#x27; candidate for &#x27;items&#x27; after the &#x27;array&#x27; candidate leaves</code> | 1 | P | M | · | F | · | · |
| 19 | <code>uses the first &#x27;array&#x27; candidate for &#x27;prefixItems&#x27; after the &#x27;object&#x27; candidate leaves</code> | 1 | F | M | · | · | · | · |
| 19 | <code>uses the first &#x27;leaf&#x27; candidate for &#x27;items&#x27; after the &#x27;object&#x27; candidate leaves</code> | 1 | P | M | · | F | · | · |
| 19 | <code>uses the first &#x27;object&#x27; candidate for &#x27;items&#x27; after the &#x27;array&#x27; candidate leaves</code> | 1 | P | M | · | F | · | · |
| 19 | <code>uses the first &#x27;object&#x27; candidate for &#x27;items&#x27; after the &#x27;object&#x27; candidate leaves</code> | 1 | P | M | · | F | · | · |
| 19 | <code>uses the first &#x27;object&#x27; candidate for &#x27;prefixItems&#x27; after the &#x27;array&#x27; candidate leaves</code> | 1 | F | M | · | · | · | · |
| 19 | <code>uses the referenced &#x27;array&#x27; placeholder within the referring resource</code> | 1 | F | M | · | · | · | · |
| 19 | <code>uses the referenced &#x27;object&#x27; placeholder within the referring resource</code> | 1 | F | M | · | · | · | · |
| 20 | <code>a caller write to a stale formula is recomputed</code> | 1 | F | M | · | · | · | · |
| 20 | <code>an intermediate field can leave a live audit write</code> | 1 | F | M | · | · | · | · |
| 20 | <code>bounds recursive shape growth through one inherited default declaration</code> | 1 | F | T | · | T | · | · |
| 20 | <code>gate reattachment continues the existing budget</code> | 1 | F | M | · | · | · | · |
| 20 | <code>keeps supplied derived values through defaults and recomputes after a caller edit</code> | 1 | F | M | · | · | · | · |
| 20 | <code>keeps the caller source and old memory when indirect typing fails</code> | 1 | F | M | · | · | · | · |
| 20 | <code>reuses a recursive declaration while materializing the supplied depth</code> | 1 | F | P | · | P | · | · |
| 20 | <code>self-typing can converge without rewriting its input</code> | 1 | F | M | · | P | · | · |
| 21 | <code>attaches only the declared branch of an explicit discriminator</code> | 1 | P | M | · | · | · | · |
| 21 | <code>chooses between fields and fragment defaults by declaration order</code> | 1 | F | M | · | M | · | · |
| 21 | <code>chooses between node and fields defaults by declaration order</code> | 1 | F | M | · | M | · | · |
| 21 | <code>chooses between node and fragment defaults by declaration order</code> | 1 | F | M | · | M | · | · |
| 21 | <code>does not select shared declarations from a plain oneOf by matching a const</code> | 1 | F | M | · | P | · | · |
| 21 | <code>gates a fields control by its owning declaration (false)</code> | 1 | F | P | · | P | · | · |
| 21 | <code>gates a fields control by its owning declaration (true)</code> | 1 | F | P | · | P | · | · |
| 21 | <code>intersects every active type list while the later default decides</code> | 1 | F | M | · | · | · | · |
| 21 | <code>keeps a rejected initial null absent from the AJV host view</code> | 1 | F | M | · | M | · | · |
| 21 | <code>keeps both branches inactive when the provider cannot compile the predicate</code> | 1 | P | M | · | M | · | · |
| 21 | <code>lets independently satisfied anyOf branches attach together</code> | 1 | P | M | · | · | · | · |
| 21 | <code>lets the supplied AJV predicate read a protected initial null</code> | 1 | F | M | · | M | · | · |
| 21 | <code>narrows its own target while another target stays inactive with flag declared first</code> | 1 | F | P | · | P | · | · |
| 21 | <code>narrows its own target while another target stays inactive with p declared first</code> | 1 | F | P | · | P | · | · |
| 21 | <code>orders a property rule before an allOf rule when the fragment is the first keyword</code> | 1 | F | P | · | M | · | · |
| 21 | <code>orders two injections on the same field by their schema declarations</code> | 1 | F | M | · | M | · | · |
| 21 | <code>reads both enclosing conditions before typing a deep property (false, true)</code> | 1 | F | P | · | P | · | · |
| 21 | <code>reads both enclosing conditions before typing a deep property (true, false)</code> | 1 | F | P | · | P | · | · |
| 21 | <code>reads both enclosing conditions before typing a deep property (true, true)</code> | 1 | F | P | · | P | · | · |
| 21 | <code>rejects an injectTo pair in fields and fragment control groups</code> | 1 | P | M | · | M | · | · |
| 21 | <code>rejects an injectTo pair in node and fields control groups</code> | 1 | P | M | · | M | · | · |
| 21 | <code>rejects an injectTo pair in node and fragment control groups</code> | 1 | P | M | · | M | · | · |
| 21 | <code>selects a discriminator from the accepted finite number</code> | 1 | P | M | · | · | · | · |
| 21 | <code>types a container from its own source before composing children</code> | 1 | F | P | · | P | · | · |
| 21 | <code>types its own empty string with omitEmpty false</code> | 1 | F | P | · | P | · | · |
| 21 | <code>types its own empty string with omitEmpty undefined</code> | 1 | F | P | · | P | · | · |
| 21 | <code>uses a supplied predicate over the host view for 4</code> | 1 | P | M | · | M | · | · |
| 21 | <code>uses a supplied predicate over the host view for 7</code> | 1 | P | M | · | M | · | · |
| 22 | <code>fills an empty fixed position without replacing a supplied fixed position</code> | 1 | F | P | · | P | · | · |
| 22 | <code>gives an absent tuple presence through its fixed defaults like an object</code> | 1 | F | P | · | P | · | · |
| 22 | <code>keeps absent prefix places addressable and emits null for a hole before a value</code> | 1 | F | P | · | P | · | · |
| 22 | <code>preserves fixed identities and allows edits in the declared homogeneous tail</code> | 1 | P | F | · | F | · | · |
| 22 | <code>resets fixed positions by their address in the last load</code> | 1 | P | F | · | F | · | · |
| 23 | <code>flags a conflict when the intersection of all selected type contributions is empty although every pair overlaps, as the reference does</code> | 1 | F | P | · | P | · | · |
| 24 | <code>reads the source of an array root written with an empty object as written, as the reference does</code> | 1 | P | F | · | F | · | · |
| 24 | <code>reads the source of an object root written with an empty array as written, as the reference does</code> | 1 | P | F | · | F | · | · |
| 25 | <code>append admission declines and the general path settles &gt; keeps a misfit through an array edit until a whole write replaces it</code> | 1 | P | F | · | F | · | · |
| 26 | <code>array push readings &gt; appends into an empty root array</code> | 1 | P | · | · | F | F | F |
| 26 | <code>array push readings &gt; appends numbers, undefined and an absent value, then a leaf edit, -0 and NaN</code> | 1 | P | · | · | F | F | F |
| 26 | <code>array push readings &gt; appends to a non-root array without changing its sibling</code> | 1 | P | · | · | F | F | F |
| 26 | <code>array push readings &gt; creates nested object items eagerly and fills only their missing literal defaults</code> | 1 | P | · | · | F | F | F |
| 26 | <code>array push readings &gt; keeps load-snapshot defaults and reset sources across pushes, a remove and a reset</code> | 1 | P | · | · | F | F | F |
| 27 | <code>clear empties the host by host prefix with positional detached reads &gt; matches the predecessor for nested object items beneath an object root</code> | 1 | P | F | · | F | · | · |
| 27 | <code>clear empties the host by host prefix with positional detached reads &gt; matches the predecessor on a static number array, including a refill and a single-item pop</code> | 1 | P | F | · | F | · | · |
| 27 | <code>clear empties the host by host prefix with positional detached reads &gt; matches the predecessor with derive, misfits and latent fields</code> | 1 | P | F | · | F | · | · |
| 27 | <code>clear empties the host by host prefix with positional detached reads &gt; matches the predecessor with gate, misfits and latent fields</code> | 1 | P | F | · | F | · | · |
| 27 | <code>clear empties the host by host prefix with positional detached reads &gt; matches the predecessor with plain object items, misfits and latent fields</code> | 1 | P | F | · | F | · | · |
| 28 | <code>the load snapshot when nested arrays resize &gt; keeps the load data and its nested references when sibling arrays resize</code> | 1 | P | F | · | F | F | F |
| 29 | <code>pop admission declines and the general path settles &gt; keeps a misfit through an array edit until a whole write replaces it</code> | 1 | P | F | · | F | · | · |
| 30 | <code>array pop readings &gt; alternates push and pop, a leaf edit and a reset on their shortcuts</code> | 1 | P | F | · | · | · | · |
| 30 | <code>array pop readings &gt; pops a misfit NaN on the general path, then -0, undefined and numbers down to empty, then pops the empty array as a no-op</code> | 1 | P | F | · | · | · | · |
| 30 | <code>array pop readings &gt; pops a non-root array until its output value is omitted, then pops it as a no-op</code> | 1 | P | F | · | · | · | · |
| 30 | <code>array pop readings &gt; retires a nested object item and keeps its detached reads and latent-free runtime</code> | 1 | P | F | · | · | · | · |
| 30 | <code>array pop readings &gt; takes the same path for remove(N-1) and declines every other position</code> | 1 | P | F | · | · | · | · |
| 31 | <code>BLUEPRINT-030 recursive array item expansion &gt; accepts object-property-only self recursion and grows it from supplied input as the reference does</code> | 1 | P | F | · | F | F | F |
| 32 | <code>positional readers outside the static admission recompute the shifted tail &gt; a derive</code> | 1 | P | F | · | F | · | · |
| 32 | <code>splice admission declines and the general path settles &gt; keeps a misfit through an array edit until a whole write replaces it</code> | 1 | P | F | · | F | · | · |
| 33 | <code>appends and removes the last item of an object array</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; appends nested items, retaining prefix paths and filling only new descendants</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; clears all tail slots through the tail path and handles wrong-kind append through the general route</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; falls back for a middle removal that shifts descendant paths</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; falls back for push onto a gated-out prefix</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; pops the only gated-out slot through the tail path, returning its latent source</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; removes the last item and preserves detached reads and prefix state</code> | 1 | P | F | · | F | · | · |
| 33 | <code>array verbs at the tail of a root array &gt; retains gated descendants and the gate evaluation order</code> | 1 | P | F | · | F | · | · |
| 33 | <code>returns the complete retained source of a gated-out object item from update, remove and pop</code> | 1 | P | F | · | F | · | · |
| 34 | <code>branch-switch constant-factor regression records &gt; encodes no unrelated inactive path while the outgoing branch is pending</code> | 1 | P | F | · | · | F | F |
| 34 | <code>branch-switch constant-factor regression records &gt; keeps the pending-exit path count while two exits wait at one path</code> | 1 | P | F | · | · | F | F |
| 35 | <code>child selection through public writes &gt; settles if-then branches under an escaped key with automatic writes disabled=false</code> | 1 | P | F | · | · | · | · |
| 35 | <code>child selection through public writes &gt; settles if-then branches under an escaped key with automatic writes disabled=true</code> | 1 | P | F | · | · | · | · |
| 36 | <code>conditional child selection stays stable through public writes &gt; N=5 retains the mount output</code> | 1 | P | · | · | F | F | F |
| 36 | <code>conditional child selection stays stable through public writes &gt; a single union branch never prepares a plan</code> | 1 | P | · | · | F | F | F |
| 36 | <code>conditional child selection stays stable through public writes &gt; if-then with automatic writes disabled=false enters the plan function only on the first write and pre-publication never</code> | 1 | P | · | · | F | F | F |
| 36 | <code>conditional child selection stays stable through public writes &gt; if-then with automatic writes disabled=false never prepares a plan</code> | 1 | P | · | · | F | F | F |
| 36 | <code>conditional child selection stays stable through public writes &gt; if-then with automatic writes disabled=true enters the plan function only on the first write and pre-publication never</code> | 1 | P | · | · | F | F | F |
| 36 | <code>conditional child selection stays stable through public writes &gt; if-then with automatic writes disabled=true never prepares a plan</code> | 1 | P | · | · | F | F | F |
| 37 | <code>one write converges when a gate opens, a default fills and a later derived rule re-enters &gt; re-enters derive after transition fills even when an earlier round was terminal</code> | 1 | P | F | · | F | F | F |
| 38 | <code>derived writes converge in the operation that triggers them &gt; falls back for reads not proven complete rather than guessing from an empty dependency list</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; falls back for recursive templates with per-occurrence paths</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; includes disabled gates and the rules they can introduce</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; keeps ancestor injectTo edges when derived writes a descendant</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; loads both supplied values in a derived cycle without exhausting the budget</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; preserves deferred errors and committed values</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; preserves values, shape, errors, deliveries, write rounds and iterations for terminal writes</code> | 1 | P | · | · | F | · | · |
| 38 | <code>derived writes converge in the operation that triggers them &gt; runs every writing round of a dependency chain</code> | 1 | P | · | · | F | · | · |
| 39 | <code>divergence from the load baseline through public writes &gt; a flat first read after one edited field is divergent</code> | 1 | P | F | · | F | F | F |
| 39 | <code>divergence from the load baseline through public writes &gt; a nested edit and restore is not divergent</code> | 1 | P | F | · | F | F | F |
| 39 | <code>divergence from the load baseline through public writes &gt; a second sweep of branchless nodes reads the same divergence</code> | 1 | P | F | · | F | F | F |
| 39 | <code>divergence from the load baseline through public writes &gt; an unchanged repeated read and a NaN field stay as they were read</code> | 1 | P | F | · | F | F | F |
| 40 | <code>extras normalization histories settle as the reference does &gt; preserves frozen-input observations and references across extras normalization</code> | 1 | P | F | · | F | F | F |
| 40 | <code>extras normalization histories settle as the reference does &gt; retains full observations and deliveries with declared child=false</code> | 1 | P | F | · | F | F | F |
| 40 | <code>extras normalization histories settle as the reference does &gt; retains full observations and deliveries with declared child=true</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; T12 explicit caller input selects the else branch on the ordinary commit</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; T3 builds the fields and kind once in authored order (missing validator=false)</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; T6 leaves container-valued scalar defaults on the ordinary path (undefined)</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; T6 leaves container-valued scalar defaults on the ordinary path ({})</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; assembles independent leaf defaults once while keeping authored order</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; loads two static number fields</code> | 1 | P | F | · | F | F | F |
| 41 | <code>first loads publish their outputs, checked against the reference &gt; static-first load captures the final filled output as the baseline</code> | 1 | P | F | · | F | F | F |
| 42 | <code>fixed-width branch transitions publish five children and stay stable, checked against the reference &gt; does not sort noninteger entering required candidates in the oneOf-80 write</code> | 1 | P | F | · | · | F | F |
| 42 | <code>fixed-width branch transitions publish five children and stay stable, checked against the reference &gt; full evaluation preserves the fixed branch transition and repeated references</code> | 1 | P | F | · | · | F | F |
| 42 | <code>fixed-width branch transitions publish five children and stay stable, checked against the reference &gt; publishes a membership-changing oneOf-80 selection without enumerating the private view</code> | 1 | P | F | · | · | F | F |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; &#x27;S3 late latent key enables the earlie…&#x27;</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; &#x27;S4 two distinct dependencies on one h…&#x27;</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; &#x27;S5 nested dependency&#x27;</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; &#x27;S6 unrelated key has no host wheel&#x27;</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; &#x27;S6 validator if gate keeps its confir…&#x27;</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; S3 late publishes its output after a changed projected read</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; S6 validator selection settles through verify and shadow modes as the reference does</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; a batch of those leaves the published state of a fresh load</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; active selects through verify and shadow modes as the reference does</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; after the rows are cleared and one is pushed, the form equals a fresh load</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; anyOf preserves multi-active declarations and warnings</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; clear then push leaves the published state of a fresh load</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; discriminator selects through verify and shadow modes as the reference does</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; if selects through verify and shadow modes as the reference does</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; move leaves the published state of a fresh load</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; oneOf preserves multi-active declarations and warnings</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; remove leaves the published state of a fresh load</code> | 1 | P | F | · | F | · | · |
| 43 | <code>gate modes and arrangements settle as the reference does &gt; swap by two writes leaves the published state of a fresh load</code> | 1 | P | F | · | F | · | · |
| 44 | <code>unified gate predicates &gt; runs the discriminator tag table against per-gate shadow evaluation</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; selection &#x27;branch-only discriminator key copy an…&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; selection &#x27;relocated absolute reads retain host …&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; selection &#x27;same-name different-kind entries and …&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; selection &#x27;wrong-kind ancestors, hidden extras a…&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; table &#x27;array-item oneOf with independent occ…&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; table &#x27;nested oneOf under /a&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; table &#x27;root measurement oneOf-5, first write…&#x27;</code> | 1 | P | F | · | F | · | · |
| 45 | <code>gate table histories settle as the reference does &gt; table &#x27;root measurement oneOf-8, first write…&#x27;</code> | 1 | P | F | · | F | · | · |
| 46 | <code>gate table load and reset histories settle as the reference does &gt; load/reset fixture 10</code> | 1 | P | F | · | F | · | · |
| 46 | <code>gate table load and reset histories settle as the reference does &gt; load/reset fixture 14</code> | 1 | P | F | · | F | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; S1 keeps K=3 gated fields stable in one selection</code> | 1 | P | F | · | · | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; S1 keeps K=5 gated fields stable in one selection</code> | 1 | P | F | · | · | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; a load with 10 or 20 unrelated fields settles the same gated default</code> | 1 | P | F | · | · | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; a write among 10 root-hosted gated fields opens the written field only</code> | 1 | P | F | · | · | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; a write among 3 root-hosted gated fields opens the written field only</code> | 1 | P | F | · | · | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; a write among 5 root-hosted gated fields opens the written field only</code> | 1 | P | F | · | · | · | · |
| 47 | <code>gate wheels and features publish their readings, checked against the reference &gt; does not parse ungated declarations for diagnostics in a branchless form</code> | 1 | P | F | · | · | · | · |
| 48 | <code>host lifetime preparation &gt; does not recheck gate expressions or budget membership on repeated writes</code> | 1 | P | F | · | F | F | F |
| 48 | <code>host lifetime preparation &gt; does not republish static declaration IDs with 0 fixed siblings</code> | 1 | P | F | · | F | F | F |
| 48 | <code>host lifetime preparation &gt; does not republish static declaration IDs with 1 fixed siblings</code> | 1 | P | F | · | F | F | F |
| 48 | <code>host lifetime preparation &gt; does not republish static declaration IDs with 3 fixed siblings</code> | 1 | P | F | · | F | F | F |
| 48 | <code>host lifetime preparation &gt; keeps previously published children, __childrenByName__ and value unchanged</code> | 1 | P | F | · | F | F | F |
| 49 | <code>array item fold selection &gt; items reads later-fold latent source while the slot has no live node</code> | 1 | P | F | · | · | · | · |
| 50 | <code>array verbs with item folds &gt; &#x27;items&#x27; push, insert, remove and update use the active fold, later=false</code> | 1 | P | F | · | F | · | · |
| 50 | <code>array verbs with item folds &gt; &#x27;items&#x27; push, insert, remove and update use the active fold, later=true</code> | 1 | P | F | · | F | · | · |
| 51 | <code>misfits of array children that exit behind a closed gate &gt; M27 clears the active misfit paths and keeps the departed child misfit frozen</code> | 1 | P | F | · | F | F | F |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; 82C-01 collects gate identities without quadratic array membership</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; 82C-01 fills nested mounts without sorting entered records</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; WRITE-087 reuses inactive array and entry references on unrelated commits</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; keeps a gated-out final star child out of the published children</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; nested bulk has no split release, shadow read or split registration in table mode</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; removes and inserts through the general slot path of an item-template array</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; removes and inserts through the general slot path of an tuple array</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; skips the item-count-wide revival scan when a defaulted object item reassembles its host</code> | 1 | P | F | · | F | · | · |
| 52 | <code>mounts and array verbs publish their outputs, checked against the reference &gt; verify mode compares epoch members against an independent path shadow</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T10 pins public mount route entry with a required value</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T12 a reused root and listener-triggered input cannot reuse mount preparation</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T13 mounts and switches the branch as the reference does</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T4 matches missing=false kind=a else=false including synchronous listeners</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T4 matches missing=false kind=a else=true including synchronous listeners</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T4 matches missing=false kind=b else=true including synchronous listeners</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T5 preserves first writes, schema events, identities and selected IDs across both flips</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T8 binds independent nested hosts and integer/escaped names in ordinary order</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T8 unsupported hosts fall back without extra commits</code> | 1 | P | F | · | F | · | · |
| 53 | <code>conditional branches selected at the first mount &gt; T8 unsupported hosts fall back without extra commits</code> | 3 | P | F | · | F | · | · |
| 54 | <code>conditional guards evaluated at the first mount &gt; T4 crossing baseline and selected constraints remain runtime validation outcomes</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T4 valid validator keeps guard execution and requested validation in mode 0</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T4 valid validator keeps guard execution and requested validation in mode 2</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T6/T8 parent edges preserve nested default verdict changes (negated=false)</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T6/T8 parent edges preserve nested default verdict changes (negated=true)</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T8 unaffected sibling anyOf forces whole-tree fallback</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T8 unaffected sibling array forces whole-tree fallback</code> | 1 | P | F | · | F | F | F |
| 54 | <code>conditional guards evaluated at the first mount &gt; T8 unaffected sibling oneOf forces whole-tree fallback</code> | 1 | P | F | · | F | F | F |
| 55 | <code>first mount with static defaults &gt; delivers listener payloads after all nodes and global state are final</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; finishes every revision before any queued delivery can be observed</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches control-default fallback without spending an extra commit</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches dependent and control-default fallback</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches explicit null, undefined and wrong-kind fallback inputs</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches finite recursive-array fallback and retains stable diagnostics</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches flat defaults, integer and escaped names, required and subsequent writes</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches gate fallback</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches literal null and wrong-kind defaults with ordered warning records</code> | 1 | P | · | · | F | · | · |
| 55 | <code>first mount with static defaults &gt; matches undefined-control-default fallback without spending an extra commit</code> | 1 | P | · | · | F | · | · |
| 56 | <code>compares an empty selected enum as present</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected const conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected exclusiveMaximum conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected exclusiveMinimum conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected maxItems conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected maxLength conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected maxProperties conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected maximum conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected minItems conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected minLength conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected minProperties conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected minimum conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>compares the selected multipleOf conjunction</code> | 1 | P | F | · | F | · | · |
| 56 | <code>publishes empty enum and crossed bounds when two gated constraints conflict</code> | 1 | P | F | · | F | · | · |
| 57 | <code>compares held source and misfit for &#x27;item conflict, array first&#x27;</code> | 1 | P | F | · | F | · | · |
| 57 | <code>compares held source and misfit for &#x27;item conflict, object first&#x27;</code> | 1 | P | F | · | F | · | · |
| 57 | <code>compares held source and misfit for &#x27;named conflict, object first&#x27;</code> | 1 | P | F | · | F | · | · |
| 58 | <code>presence changes across branch switches &gt; keeps actual multi-round dynamic key order instead of authored admission order</code> | 1 | P | · | · | F | · | · |
| 58 | <code>presence changes across branch switches &gt; matches full presence traversal across a sibling switch</code> | 1 | P | · | · | F | · | · |
| 58 | <code>presence changes across branch switches &gt; switches between branches declaring the same child without collecting presence or a schema event</code> | 1 | P | · | · | F | · | · |
| 59 | <code>92C-04 게이트 없는 객체 순환 &gt; 원본 undefined 아래에서 참조 holder가 처음 반복되는 자리까지만 연다</code> | 1 | P | F | · | F | · | · |
| 59 | <code>92C-04 게이트 없는 객체 순환 &gt; 원본 {} 아래에서 참조 holder가 처음 반복되는 자리까지만 연다</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; a detached host and a changed key set</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; a misfit under the written host declines; a misfit outside it does not</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; a root same-value write is admitted after an ignored detached write</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; a static control form admits the same write</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; derive</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; expression</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; gate</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; ignored detached writes create no latent source and permit subsequent same-value admission</code> | 1 | P | F | · | F | · | · |
| 60 | <code>same-value admission declines and the general path settles &gt; keeps same-value records through load, batch, and a visit with writes</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; changes every key of an object host, nested object and array included</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; changes one key of an object host with the nested object kept by reference</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; falls back on a merge that adds or clears a key</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; falls back on an explicit undefined and on an undeclared key</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; gives a nested object the same content in a new reference</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; keeps the defaulted leaf and its default source across same-value writes</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; keeps the reduced host by reference and refreshes only on a changed output</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; merges one key, a nested key and the same value</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; overwrites an object host through the input binding</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; writes -0 and a nullable null over equal source values, then a NaN that leaves a misfit path</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; writes an array of objects of the same length with one nested change and a hole</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; writes an array of the same length: same reference, one item, every item, then other lengths</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; writes the root whole with one key changed and then its own value back</code> | 1 | P | F | · | F | · | · |
| 61 | <code>whole and merge writes that repeat or change values of a host or the root &gt; writes the same reference back to an object host, setValue(getValue())</code> | 1 | P | F | · | F | · | · |
| 62 | <code>publishes selected facets in authoring order (1 then 3)</code> | 1 | P | F | · | F | F | F |
| 62 | <code>publishes selected facets in authoring order (3 then 1)</code> | 1 | P | F | · | F | F | F |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; H1 keeps static siblings while the selected branch switches</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; SETTLE-045 reads a root sibling through the bound evaluation location</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; a write whose gates sit on a nested host keeps no decision after the computation</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; active reuses each pure occurrence input array and call object across writes</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; does not enumerate the previous sibling shape on a steady switch</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; if reuses each pure occurrence input array and call object across writes</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; keeps gate evaluation and revisits a child when its gate input changes</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; performs no full parsing from the first actual oneOf write with diagnostics=false</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; performs no full parsing from the first actual oneOf write with diagnostics=true</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; performs no full parsing from the first actual siblings-0 write</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; prepares a unique-kind terminal write and publishes the re-entered branch defaults</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; real relocated child with newly gated host=false keeps its output</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; real relocated child with newly gated host=true keeps its output</code> | 1 | P | F | · | F | · | · |
| 63 | <code>child selection switches publish the selected branch, checked against the reference &gt; reuses static siblings and the unchanged child shape without full-list work</code> | 1 | P | F | · | F | · | · |
| 64 | <code>write deliveries and failures through public entries &gt; preserves automatic delivery of a derived target</code> | 1 | P | F | · | F | · | · |
| 64 | <code>write deliveries and failures through public entries &gt; preserves values, delivery payloads and a stable status on singleton input writes</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; admits a static array replacement that retains the item count</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; does not enter any empty phase on first or later singleton writes</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; falls back after a nested array count changes, retaining earlier marked siblings</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; falls back for missing keys and wrong-kind hosts without losing preceding writes</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; falls back for partial writes and preserves omitted keys</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps appearance fills and array finalization when their inputs exist</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps path bookkeeping for automatic</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps path bookkeeping for batch</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps path bookkeeping for load</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps path bookkeeping for visit</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps path bookkeeping while correcting an existing misfit</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; keeps the general index during a gated write</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; needs no dirty paths for an eligible nested root write</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; nested bulk write publishes every changed leaf</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; removes fixed writable, latent, wrong-kind and effective-type work on normal scalar writes</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; retains child selection and fills for a branchless shape change</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; retains gate visits, appearance fills and exit when a declaration changes</code> | 1 | P | F | · | F | · | · |
| 65 | <code>published values after public writes, checked against the reference &gt; retains general checks and derived writes when their inputs exist</code> | 1 | P | F | · | F | · | · |
| 66 | <code>keeps the lowest-ranked queued occurrence first after expanding a recursive property</code> | 1 | P | F | · | F | F | F |
| 67 | <code>runtime pointer syntax ownership &gt; caps FIFO ownership at 256 addresses and refills an evicted address</code> | 1 | P | F | · | F | · | · |
| 67 | <code>runtime pointer syntax ownership &gt; reuses one decoded array on a hit and keeps reserved literals distinct</code> | 1 | P | F | · | F | · | · |

</details>

### Why results differ

- **격리한 threads**에서 전체는 통과 11개가 5초 제한을 넘었습니다. 전부 생성 이력이나 재귀 확장에 몰렸고 파일이나 사례가 사라지지 않았습니다. 같은 H1 fast는 상태가 같았습니다. timeout을 늘려 차이를 지우지 않았습니다.
- **공유 실행**에서 `vi.mock` 파일은 계수가 0이 되거나 참조용 함수가 실행되는 사례가 있습니다. 예를 들어 `switchRegion`은 순위 관측을 위해 구현을 감싸고, `referenceSelection` 계열은 다른 테스트 모듈을 import한 뒤 step을 대조기로 바꿉니다. 이미 평가된 구현 또는 테스트 모듈을 재사용하면 모의 함수가 늦게 적용되거나 사례가 다시 등록되지 않을 수 있습니다. 기존 실패가 통과로 바뀌거나 사례 자체가 사라진 결과도 회귀 신호입니다.
- **관찰 상태**도 파일 경계를 넘습니다. setup의 `engineObservers`는 Set과 WeakSet을 두고 엔진 생성을 감쌉니다. `followStepReference`와 `readEngineSettlement`는 여기에 관찰자를 연결합니다. forks 공유에서 직접 mock이 없는 파일 중 178건이 비교 횟수 0을 보고했습니다. 스냅샷과 이벤트 관찰도 달라졌습니다. 저장소에서 지적한 ‘대조기가 실행되지 않은 검사’에 해당합니다. 등록과 호출이 다른 인스턴스를 볼 가능성이 있습니다.
- 위 설명은 소스와 실패 메시지에서 추론했습니다. 각 전역 변수·timer의 원인까지 분리한 실험은 없습니다. 격리 해제 시 발생한 timeout 이외의 차이는 모두 4절의 격리 대상에 속했습니다. 어느 한 번의 실행 순서에도 의존하지 않는다는 보장은 없습니다.

## 3. Generated sweeps and recursive growth

### Classification

파일명과 시간 순위로 후보를 정하지 않았습니다. 기본 behavior에서 생성기·seed sampler·PR 분기·operation stream과 테스트 모듈의 재수입을 따라갔습니다. 아래 ID는 바로 뒤 표의 행 번호입니다.

- 1~8은 seed 등급별 표본이나 PR에서 줄이는 전 조합을 반복합니다. 9~16은 생성 폼의 일련번호 범위나 전체 생성 corpus를 순회합니다. 17~24는 seed를 늘리며 입력·이력을 만들거나 의사난수 연산열을 반복합니다. 이 24개를 sweep으로 셌습니다. 고정한 한 반례, 손으로 고른 짧은 스케줄 예시, 정해진 리터럴 조합과 일반 필드 순회는 포함하지 않습니다.
- 25~27은 별도입니다. 기본값이 재귀 템플릿을 반복 생성하여 첫 거부 경계에 이르는 장면입니다. `causalBudgetSupplied`는 R2 두 사례, `referenceTemplates`는 별칭과 재귀를 포함한 세 사례입니다. `referenceRecursion`은 후자와 `ruleLifetimeAndFormulaRecovery`를 재수입해 실제 엔진과 비교합니다. 생성 범위 sweep과 재귀 소진을 분리해 24개만 뺀 수치와 27개를 뺀 수치를 함께 측정했습니다.
- 모든 단독 실행은 파일 한 개를 인수로 주고 발견한 경로까지 대조했습니다. PR은 `SCHEMA_FORM_TEST_PROFILE=pr`만 추가했습니다. T는 전체 Fail 중 timeout입니다. 상태가 다르면 PR에 남은 검사가 동등하다는 뜻으로 해석할 수 없습니다.

### Exclusion check

이 프로젝트에서 `--run --project unit src/core/engine/ --exclude <file1> --exclude <file2> …`만 적용한 실행은 **실패한 선택 실험**입니다. 27개 제외를 전달했는데 실제로는 906개를 모두 실행해 137.09초가 걸렸습니다. `--exclude`를 반복해서 주되, 대상의 여집합을 동일 명령의 양의 경로 인수로 전달하고 JSON의 전체 경로가 일치하는지 대조했습니다. 이 결과만 아래 표로 사용했습니다. 선택 파일은 실험 시 임시로 생성한 인수이며 장기 보관할 경로 목록이 아닙니다.

strictcut은 24개를 뺀 882개, trimmed는 27개를 뺀 879개, trimmedpr은 후자의 PR profile입니다. 세 실행 모두 남은 키의 상태가 기본 격리 실행과 일치했습니다. 검사 실패를 포함한 비교입니다.

| ID | File | TSV | Wall(s) | Pass | Fail | T | PR(s) | Pass | Fail | T |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `__tests__/batchDeclarativeWrites.test.ts` | 3 | 4.42 | 0 | 3 | 0 | 4.39 | 0 | 3 | 0 |
| 2 | `__tests__/declarativeWriteRoutingModel.test.ts` | 1 | 4.33 | 0 | 1 | 0 | 4.35 | 0 | 1 | 0 |
| 3 | `__tests__/retainedSourceEventModel.test.ts` | 2 | 4.37 | 0 | 2 | 0 | 4.38 | 0 | 2 | 0 |
| 4 | `__tests__/virtualArrayModel.round-five.test.ts` | 1 | 4.42 | 0 | 1 | 0 | 4.31 | 0 | 1 | 0 |
| 5 | `__tests__/virtualStorageModel.round-five.test.ts` | 1 | 4.43 | 0 | 1 | 0 | 4.31 | 0 | 1 | 0 |
| 6 | `__tests__/virtualTopologyModel.round-five.test.ts` | 1 | 4.32 | 0 | 1 | 0 | 4.43 | 0 | 1 | 0 |
| 7 | `settle/__tests__/settle.gate-redecide-orders.test.ts` | 3 | 4.75 | 1 | 3 | 0 | 4.64 | 1 | 3 | 0 |
| 8 | `__tests__/batchCallerReviewModel.test.ts` | 3 | 4.36 | 0 | 3 | 0 | 4.4 | 0 | 3 | 0 |
| 9 | `__tests__/step-reference/scheduleIndependence.test.ts` | 3 | 45.56 | 16 | 0 | 0 | 16.45 | 16 | 0 | 0 |
| 10 | `__tests__/step-reference/stateReplay.test.ts` | 0 | 22.44 | 26 | 0 | 0 | 8.88 | 26 | 0 | 0 |
| 11 | `__tests__/step-reference/batchSettlement.test.ts` | 1 | 17.23 | 11 | 0 | 0 | 4.77 | 11 | 0 | 0 |
| 12 | `__tests__/step-reference/reloadAndDeclarationOrder.test.ts` | 1 | 20.17 | 16 | 0 | 0 | 9.98 | 16 | 0 | 0 |
| 13 | `__tests__/step-reference/frontEndParity.test.ts` | 0 | 2.61 | 2 | 0 | 0 | 2.78 | 2 | 0 | 0 |
| 14 | `__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts` | 14 | 5.19 | 0 | 14 | 0 | 5.24 | 0 | 14 | 0 |
| 15 | `__tests__/step-reference/generatedRejectedSources.test.ts` | 0 | 9.66 | 15 | 0 | 0 | 9.74 | 15 | 0 | 0 |
| 16 | `settle/__tests__/readings/scheduleEquivalence.test.ts` | 14 | 4.95 | 0 | 14 | 0 | 4.65 | 0 | 14 | 0 |
| 17 | `settle/__tests__/engineContract.frame.test.ts` | 0 | 3.94 | 1 | 0 | 0 | 3.86 | 1 | 0 | 0 |
| 18 | `settle/__tests__/engineContract.frame-arrays.test.ts` | 0 | 4.23 | 1 | 0 | 0 | 3.95 | 1 | 0 | 0 |
| 19 | `settle/propagation/operation/utils/__tests__/occurrenceTable.test.ts` | 0 | 3.57 | 2 | 0 | 0 | 3.84 | 2 | 0 | 0 |
| 20 | `settle/propagation/operation/utils/__tests__/outputTwins.test.ts` | 0 | 3.69 | 6 | 0 | 0 | 3.76 | 6 | 0 | 0 |
| 21 | `settle/__tests__/operationGeneratedContexts.test.ts` | 1 | 4.93 | 0 | 1 | 0 | 5.22 | 0 | 1 | 0 |
| 22 | `settle/__tests__/operationReplay.test.ts` | 1 | 4.48 | 0 | 1 | 0 | 4.81 | 0 | 1 | 0 |
| 23 | `settle/__tests__/operations/branchUnionSequence.test.ts` | 6 | 4.9 | 0 | 6 | 0 | 5.57 | 0 | 6 | 0 |
| 24 | `settle/__tests__/settle.array-empty-item-state.test.ts` | 5 | 4.86 | 10 | 5 | 0 | 4.77 | 10 | 5 | 0 |
| 25 | `__tests__/step-reference/causalBudgetSupplied.test.ts` | 0 | 42.86 | 2 | 0 | 0 | 42.61 | 2 | 0 | 0 |
| 26 | `__tests__/step-reference/referenceTemplates.test.ts` | 1 | 6.74 | 3 | 0 | 0 | 6.78 | 3 | 0 | 0 |
| 27 | `settle/__tests__/readings/referenceRecursion.test.ts` | 8 | 9.38 | 1 | 8 | 0 | 9.49 | 1 | 8 | 0 |

| Run | Files | Cases | Pass | Fail | Wall(s) | Collect(s) | Tests(s) | Errors |
|---|---|---|---|---|---|---|---|---|
| strictcut | 882 | 5961 | 3641 | 2320 | 124.7 | 614.277 | 93.723 | 0 |
| trimmed | 879 | 5947 | 3635 | 2312 | 84.04 | 593.844 | 40.773 | 0 |
| trimmedpr | 879 | 5947 | 3635 | 2312 | 83.13 | 585.234 | 40.959 | 0 |

### PR profile

`createSeedSampler`가 클래스별 첫 quota개만 받습니다. `selectGeneratedSeeds`는 구간마다 클래스 중 하나라도 새로 채우는 seed를 보존합니다. 실제 helper와 생성기를 임시 스크립트에서 호출한 결과는 다음과 같습니다. 이 숫자는 선택된 입력 수입니다. 해당 run이 첫 실패에서 멈추면 모두 처리하지 못합니다.

| ID | Default → PR | Effect |
|---|---|---|
| 1 | 두 형태에 10,000 범위 → 각 정책당 250, caller-only는 클래스당 20 → 2 | 같은 정책의 다른 순서를 줄입니다. |
| 2 | 기본 3,000과 추가 축별 360 → 96종 × 20 | 각 차원의 중복 추출을 제한합니다. |
| 3 | 각 retained case 4 → 1, 혼합 48 → 4 | 두 sequence 등급당 두 개입니다. |
| 4·5·6 | 1,000 → 300, 3,000 → 600, 3,000 → 600 | history, 12종 × 50, 15종 × 40입니다. |
| 7 | 순서별 300 범위 → 등급별 10 | 게이트 유형별 나머지 순서를 줄입니다. |
| 8 | 400 → 146개 순서, 38,400 → 14,016개 이력 | 파일 내부의 PR 전용 조합 필터입니다. |
| 9·10 | 380 → 67, 380 → 69 | 전자는 스케줄, 후자는 초기 게이트 상태까지 층화합니다. |
| 11·12 | 380 → 30, 420 → 90 | batch와 reload 구간이며 reload는 저장 지점이 표시된 seed도 남깁니다. |
| 16 | 확장 구간 300~379의 80 → 4 | 고정 장면 외 생성 corpus만 줄어듭니다. |
| 13~15·17~27 | 위 sampler가 적용되지 않습니다. | 800개 누락 타입 검사, 거부 입력, 직접 반복과 재귀 소진은 남습니다. |

1~8의 범위와 quota는 소스에서 확인했습니다. 9~12·16은 원본 분류식과 범위를 사용해 선택 수를 별도 계산했습니다. 사례 제목에 sampler label이 포함되면 PR에서 키도 바뀝니다. 기본·PR 단독 실행에서 ID 2~7의 제목 7개가 표본 수에 따라 달라졌고 공통 키의 상태 차이는 없었습니다. 기존 TSV를 PR 결과에 그대로 적용하는 데 제약이 있습니다. 27개 파일의 개별 실행 시간을 더하면 기본 256.79초, PR 192.36초입니다. 이 합계에는 기동 비용이 27번 들어갑니다.

### Rename impact and lost assertions

생성 범위는 필드 수, 동일 장면의 폭별 추세, 큰 폼의 한도 소진과 독립적입니다. 현행 정책에서 이 중 작은 폼은 behavior이며 생성 반복만으로 workload·scaling·limits에 넣을 수 없습니다. 재귀의 공급 깊이 또는 필드 수가 기존 경계에 도달하는 경우에는 해당 기존 그룹의 기준을 우선해야 합니다. 이번에는 필드 recorder를 켜지 않았습니다.

| Move | Files | Cases | TSV | CI cost keys |
|---|---:|---:|---:|---:|
| 1~24 | 24 | 163 | 61 | 7 |
| 1~27 | 27 | 177 | 70 | 7 |
| 9~12·14~15·25~27 | 9 | 112 | 28 | 0 |

1~27을 모두 늦추면 가상 그룹과 retained source의 순서별 동등성, 배치·게이트 수명, front-end 거부, 스케줄 재사용, 재생 이후의 문맥, 발생 테이블의 열 길이, 쌍 레코드의 동일성과 배열 프레임까지 매 편집 시점에서 빠집니다. 특히 16·19·20은 01·05 작업과 직접 겹칩니다. 별도의 이름 그룹을 추가하지 않고 6절의 아홉 파일만 표시하는 방식을 우선 비교했습니다.

아홉 파일도 대가가 있습니다. 9~12는 실행 순서와 재생 후 전체 상태·reload 선언 순서·batch 중간 값에 대한 비교를 포함합니다. 같은 파일의 단일 사례 중 이동 행의 편집기 판정, 삽입 후 기존 형제 보존, 같은 값의 서로 다른 reset 원본, 중간 쓰기 복구 전 발생한 반응, batch push 직후 읽기도 빠집니다. 14~15의 잘못된 원본·메타데이터 타입을 거부하는 결과와 엔진 대조, 25~27의 첫 거부 경로와 횟수, 별칭 지역성, 공급 깊이와 수식 복구 검증도 빠집니다. 해당 작업을 할 때는 이 파일도 즉시 실행하고, 독립된 값 검증은 무표시 파일에 남기는 것이 도입 조건입니다. 이 실험에서는 한 파일의 일부만 실행하지 않았습니다.

## 4. Combined runs

### Keep every discovered test, split execution

핵심은 **그룹 소속과 격리 방식을 분리**하는 것입니다. 우선 파일명으로 검사할 집합을 확정합니다. 이 집합 전체를 실행하되 worker 간에 상태가 섞여 결과가 달라질 수 있는 파일만 별도 프로세스에서 기본 격리로 실행합니다. 나머지는 두 번째 프로세스에서 같은 pool에 `--no-isolate`를 붙입니다. 두 명령은 순차 실행했습니다.

격리 대상은 파일 자신이 `vi.mock`, `vi.doMock`, `vi.unmock`, `vi.hoisted`, `vi.resetModules`를 호출하거나 이들과 연결된 관찰 도구를 쓰는 경우입니다. 실험에서는 전체 import 진단에서 `followStepReference.ts`, `readEngineSettlement.ts`, `compareStrategyHistory.ts`, `countDeliveryWork.ts`로 끝나는 의존성이 나타났는지 확인했습니다. 앞의 둘은 setup의 engineObservers에 직접 관찰자를 등록합니다. 뒤의 둘은 자체 mock을 사용합니다. 이 판정으로 2절의 시간 제한 외 모든 상태 차이를 격리 쪽에 배정했습니다. 생각하지 못한 상태 공유가 있을 수 있으므로 격리 대조 실행을 계속 유지해야 합니다.

| Selection | Files | Isolated | Shared | Basis |
|---|---:|---:|---:|---|
| allfiles | 906 | 118 | 788 | 전체 behavior |
| kept | 879 | 114 | 765 | 3절의 27개 제외 |
| scope | 526 | 53 | 473 | 1절의 H1 규칙 1~3 |
| plain | 897 | 116 | 781 | 3절의 9개만 제외하는 파일명 안 |

실험에서는 격리 진단에서 얻은 의존 정보를 미리 계산했습니다. 다음은 분류를 재현하는 절차입니다. 두 결과의 교집합은 비어야 하고 합집합은 최초 발견 집합과 같아야 합니다.

```python
import re
from pathlib import Path

hooks = ('/followStepReference.ts', '/readEngineSettlement.ts',
         '/compareStrategyHistory.ts', '/countDeliveryWork.ts')
calls = re.compile(r'vi\.(mock|doMock|unmock|hoisted|resetModules)\s*\(')
isolated = {p for p in selected if calls.search(Path(p).read_text())
            or any(dep.endswith(hooks) for dep in imports[p])}
shared = selected - isolated
```

이 진단 전체를 편집할 때마다 다시 수행하면 시간 목표를 놓칩니다. 측정값은 신규 Vitest 프로세스 두 개와 결과 통합·기준 상태 대조까지입니다. 사전 분류와 최초 전체 진단 140.80초는 포함하지 않습니다. 표의 Check는 그 뒤의 TSV 대조 추가 시간입니다. 도입 시 격리 대상은 이동에 따라 깨지는 경로표 대신 mock 등록·관찰자 import를 따라 다시 산출하고 새 파일이나 분석이 불확실한 파일은 우선 격리합니다. 파일명으로 정한 실행 대상은 어떤 경우에도 줄이지 않습니다. 이 정적 분석기와 자동 무효화 비용은 아직 측정하지 않았습니다.

### Results

pilot은 forks, t1~t3는 threads입니다. Diff는 동일 파일의 격리 기준과 키별 상태가 다른 개수입니다. Exit는 TSV 대조 결과입니다. 기본 격리에서 plain은 86.18초였으며 남은 사례의 결과 차이는 없었습니다.

| Run | Files | Cases | Pass | Fail | Iso(s) | Reuse(s) | Wall(s) | Diff | Check(s) | Exit |
|---|---|---|---|---|---|---|---|---|---|---|
| kept-pilot | 879 | 5947 | 3635 | 2312 | 18.28 | 12.81 | 31.49 | 0 | 0.18 | 1 |
| kept-t1 | 879 | 5947 | 3635 | 2312 | 14.46 | 12.26 | 27.11 | 0 | 0.18 | 1 |
| kept-t2 | 879 | 5947 | 3635 | 2312 | 13.95 | 12.08 | 26.43 | 0 | 0.18 | 1 |
| kept-t3 | 879 | 5947 | 3635 | 2312 | 13.99 | 12.42 | 26.8 | 0 | 0.18 | 1 |
| scope-pilot | 526 | 2751 | 1631 | 1120 | 10.62 | 9.77 | 20.71 | 0 | 0.15 | 0 |
| scope-t1 | 526 | 2751 | 1631 | 1120 | 8.59 | 8.55 | 17.46 | 0 | 0.16 | 0 |
| scope-t2 | 526 | 2751 | 1631 | 1120 | 8.32 | 8.39 | 17.01 | 0 | 0.14 | 0 |
| scope-t3 | 526 | 2751 | 1631 | 1120 | 8.28 | 8.29 | 16.88 | 0 | 0.14 | 0 |
| plain-pilot | 897 | 6012 | 3658 | 2354 | 18.68 | 13.15 | 32.24 | 0 | 0.19 | 1 |
| plain-t1 | 897 | 6012 | 3658 | 2354 | 14.49 | 12.29 | 27.18 | 0 | 0.19 | 1 |
| plain-t2 | 897 | 6012 | 3658 | 2354 | 14.43 | 12.57 | 27.41 | 0 | 0.18 | 1 |
| plain-t3 | 897 | 6012 | 3658 | 2354 | 14.58 | 12.39 | 27.38 | 0 | 0.18 | 1 |
| allfiles-pilot | 906 | 6124 | 3745 | 2379 | 23.5 | 66.1 | 90.01 | 2 | 0.18 | 1 |

전체 906개를 부분 격리한 forks 시도도 90.01초였고, `referenceTemplates`의 “bounds recursive shape growth through one inherited default declaration”과 `scheduleIndependence`의 “preserves results across schedules for forms beginning at 25”(각 #1)가 통과에서 timeout으로 바뀌었습니다. 이 안은 채택하지 않습니다.

세 번의 threads 실행 모두 kept·scope·plain 각각에서 기본 격리 기준의 전체 키와 상태가 일치했습니다. scope는 비교 포함 17초 안팎이지만 01~03에서 필요한 참조 대조를 통째로 잃습니다. kept 중앙값 26.80초에서 plain 중앙값 27.38초로 0.58초를 더 쓰면 18개 파일·65사례를 되찾습니다. plain을 우선 권합니다. kept와 plain의 Exit 1은 동일한 기존 통과 24건 때문입니다.

### Coverage of upcoming changes

각 셀은 파일 / 사례 / 통과입니다. H1과 scope는 좁은 규칙의 비교용이며 최종 권고에서 위치 규칙을 사용하지 않습니다.

| Area | Unit | H1 | Scope | Kept | Plain |
|---|---|---|---|---|---|
| settle 전체 | 355 / 2207 / 891 | 71 / 205 / 205 | 278 / 1322 / 553 | 344 / 2147 / 869 | 354 / 2198 / 890 |
| `settle/__tests__` | 322 / 2061 / 824 | 59 / 187 / 187 | 251 / 1233 / 511 | 313 / 2009 / 810 | 321 / 2052 / 823 |
| `__tests__/step-reference` | 214 / 1466 / 1103 | 0 / 0 / 0 | 0 / 0 / 0 | 205 / 1361 / 1013 | 206 / 1363 / 1015 |

### Reproduction

부분 격리 실험의 단일 명령은 임시 디렉터리에서 준비한 `zsh "$D/pair" plain plain-t1 threads`입니다. 같은 이름의 결과를 덮어쓰지 않도록 실행마다 결과 접두사(plain-t1)를 바꿨습니다. 이 파일들은 저장소에 추가하지 않았습니다. 아래는 선택과 대조를 재현하는 핵심 코드입니다. `selected`는 현재 unit에서 발견한 906개 중 3절의 해당 ID를 제외한 경로입니다. 도입 시에는 파일명 그룹으로 결정합니다. `imports[p]`는 2절에서 파일별로 수집한 모듈 경로들입니다.

```bash
export SCHEMA_FORM_TEST_GROUP=behavior
for lane in isolated reuse; do
  opts=()
  if [[ "$lane" = reuse ]]; then opts+=(--no-isolate); fi
  node ../../../node_modules/vitest/vitest.mjs --run --project unit --cache false \
    --pool=threads "${opts[@]}" $(cat "$D/plain-$lane") \
    --reporter=default --reporter=./tools/step-engine/bin/project-json-reporter.mjs \
    --reporter="$D/diag.mjs" --outputFile="$D/$lane.json"
  echo $? > "$D/$lane.exit"
done
```

각 실행의 종료·중단·누락 검사 후 `testResults`는 이어 붙이고 `numFailedTests` 등 건수는 합산합니다. 아래 판정 전에 합친 결과의 파일 경로와 수, 수집된 사례를 기준과 대조합니다. 로그를 단순히 첫 실패에서 잘라내면 이 판정을 할 수 없습니다.

```python
import runpy

checker = runpy.run_path('tools/step-engine/bin/check-failing-set')
failed, statuses = checker['report_tests'](merged)
actual = {key for key, _ in failed}
expected = {key for key in checker['listed_tests']()
            if key.project == 'unit' and key.file in selected}
raise SystemExit(int(actual != expected))
```

## 5. Fault injection

H1과 같은 한 줄 치환 11개를 **plain 897개 전체**에 각각 적용했습니다. 선택 및 격리 분류를 고정하고 변경 전의 격리 실행 plainbase와 대조했습니다. 한 번에 한 파일만 바꾸고 다음 실험 전마다 `git restore -- <file>`로 복구한 뒤 `git status --porcelain -- src/`를 확인했습니다.

실험 전부터 TSV 대조는 1이므로 종료 코드만 보고 검출이라 하지 않았습니다. 기준의 6,012개 키가 모두 있고 이전에 통과한 사례가 새로 실패한 경우만 검출로 셌습니다. P→F는 새 실패, F→P는 예상과 반대로 사라진 실패입니다. New는 새 실패 중 TSV에도 없던 키의 수입니다. Wall은 4절과 같은 시계이고 Check는 TSV 대조 추가 시간입니다. 표에는 대표적인 검출 사례 하나를 표시합니다.

| ID | Source | Fault | P→F | F→P | New | Wall(s) | Check(s) | Witness |
|---|---|---|---|---|---|---|---|---|
| 1 | `blueprint/utils/allowedTypes/readAllowedTypes.ts` | nullable 적용 조건 반전 <code>schema.nullable === true</code> → <code>schema.nullable === false</code> | 9 | 1 | 9 | 27.23 | 0.20 | `blueprint/utils/allowedTypes/__tests__/readAllowedTypes.test.ts` <code>validates the seven names, duplicates and empty lists before copying the authored types</code> #1 |
| 2 | `navigation/utils/query/find.ts` | 첫 일치 대신 두 번째 반환 <code>findNodes(origin, pointer)[0]</code> → <code>findNodes(origin, pointer)[1]</code> | 522 | 0 | 518 | 27.27 | 0.18 | `navigation/__tests__/navigation.test.ts` <code>detached navigation reads &gt; does not escape a detached subtree through a relative parent step</code> #1 |
| 3 | `behaviors/arrayBehavior/utils/projection/omitTrailingEmptyArray.ts` | 마지막 빈 원소 한 개를 보존 <code>end &gt; 0</code> → <code>end &gt; 1</code> | 1 | 0 | 1 | 27.2 | 0.18 | `behaviors/arrayBehavior/__tests__/array.trailing-empty-projection.test.ts` <code>trailing empty projection &gt; VALUE-034 trims trailing empty strings, arrays, objects and nil</code> #1 |
| 4 | `settle/propagation/utils/instances/expandPropertyRegion/switchRegion.ts` | 순위 변경 시 힙 재구성 누락 <code>form.rank[id] !== rank</code> → <code>form.rank[id] === rank</code> | 1 | 0 | 1 | 27.25 | 0.19 | `settle/propagation/utils/instances/expandPropertyRegion/__tests__/switchRegion.test.ts` <code>keeps the lowest-ranked queued occurrence first after expanding a recursive property</code> #1 |
| 5 | `settle/propagation/react/utils/readDefault.ts` | 기본값 인덱스를 한 칸 이동 <code>return template.defaults[localIndex];</code> → <code>return template.defaults[localIndex + 1];</code> | 235 | 1 | 235 | 27.89 | 0.19 | `settle/__tests__/settle.scalar-default-fill.test.ts` <code>matches the scalar default fill</code> #1 |
| 6 | `settle/propagation/react/utils/runInjectLayer/selectFiring.ts` | 변경된 주입값의 발화 조건 반전 <code>!isDeepSame(form.seenValue[id], value)</code> → <code>isDeepSame(form.seenValue[id], value)</code> | 85 | 0 | 85 | 27.54 | 0.19 | `settle/__tests__/settle.virtual-handler-write.test.ts` <code>refuses only a handler write of the wrong shape to a virtual group, reports it once and degrades the form</code> #1 |
| 7 | `settle/publish/utils/readings/isSameDeliveryValue.ts` | NaN 동등성 반전 <code>Number.isNaN(previous) &amp;&amp; Number.isNaN(current)</code> → <code>Number.isNaN(previous) &amp;&amp; !Number.isNaN(current)</code> | 4 | 0 | 4 | 27.04 | 0.20 | `settle/publish/__tests__/isSameDeliveryValue.test.ts` <code>66C-01 SETTLE-043 sameValue judges delivery changes &gt; keeps identity semantics for watched objects rebuilt with equal content</code> #1 |
| 8 | `write/utils/entry/dispatchBatch.ts` | 최외곽 배치의 전달 조건 반전 <code>if (!activeRuntime.batchDepth) publishSettlementEvents(activeRoot);</code> → <code>if (activeRuntime.batchDepth) publishSettlementEvents(activeRoot);</code> | 7 | 0 | 7 | 27.49 | 0.19 | `settle/publish/__tests__/refreshRequestCause.test.ts` <code>delivers the original request cause for command</code> #1 |
| 9 | `validation/utils/route/routeValidationIssues.ts` | 비활성 분기 필터 반전 <code>isOffUnionBranchIssue(</code> → <code>!isOffUnionBranchIssue(</code> | 129 | 0 | 109 | 27.28 | 0.18 | `validation/__tests__/validation.route-active-union.test.ts` <code>filters explicit active anyOf array branches</code> #1 |
| 10 | `validationScheduling/utils/constants.ts` | 프레임 대기 상한 1 ms 증가 <code>VALIDATION_FRAME_TIMEOUT_MS = 100</code> → <code>VALIDATION_FRAME_TIMEOUT_MS = 101</code> | 6 | 0 | 6 | 27.1 | 0.18 | `validationScheduling/__tests__/scheduleValidationSlot.test.ts` <code>validation scheduling environment and fallback race &gt; IR-6 (f) reads missing frame support on every call and uses a macrotask</code> #1 |
| 11 | `record/utils/FieldNodeRevisionLedger.ts` | 전역 오류 revision에 개별 오류 슬롯 사용 <code>return this.counts[6];</code> → <code>return this.counts[5];</code> | 1 | 0 | 1 | 26.86 | 0.18 | `record/utils/__tests__/FieldNodeRevisionLedger.test.ts` <code>FieldNodeRevisionLedger counters &gt; maps all 18 event bits to independent counters and bit getters</code> #1 |

**11개 모두 검출했습니다.** H1에서 놓친 11번은 `FieldNodeRevisionLedger.test.ts` 한 사례가 잡았습니다. 3번과 4번도 한 사례뿐이었습니다. 새 실패가 모두 TSV 밖에 있던 것은 아닙니다. 2번의 522개 중 4개와 9번의 129개 중 20개는 TSV에는 남아 있지만 이미 통과하는 사례입니다. 이들이 다시 실패해도 TSV에서 그 키만 보면 정상으로 보입니다. 이 때문에 24건 정리가 중요합니다. 모든 결함에 TSV 밖 새 실패도 최소 1건씩 있었습니다. 선택한 11개에 대한 결과이며 임의의 모든 결함을 보장하지 않습니다.

마지막 복원 직후 `git status --porcelain`의 실제 출력은 0행이었습니다.

```text
```

## 6. Revised recommendation

**(b)에 해당합니다.** 원래 906개를 그대로 돌려 60초 이내이면서 결과가 바뀌지 않는 설정은 찾지 못했습니다. 좁은 수동 목록은 필요하지 않습니다. 생성 범위와 재귀 확장 비용이 큰 아홉 파일에만 그룹 단어를 붙이고, 나머지 무표시 unit 897개(파일 99.0%, 사례 98.2%)를 함께 돌리는 안입니다. TSV가 있는 파일도 남겨 해당 파일의 정상 동작을 볼 수 있습니다. 조건을 쓰는 곳은 파일을 작성하고 그룹을 정하는 때입니다. 실행할 때는 파일명을 읽습니다. 이동이나 API 변경에 따라 느린 파일을 경로 목록으로 다시 선정하지 않습니다.

한 줄 편집 때의 목표는 검출입니다. 부분 격리 결과가 완전 격리와 조금이라도 다르면 해당 경계를 다시 격리하고, 새 구조에서 검사 결과를 보존하지 못하면 느리더라도 완전 격리로 돌아갑니다. 위 시간은 현재 트리와 실행 순서에서 측정했습니다. 간접 import와 새 observer를 빠뜨리지 않는 분류기는 후속 과제입니다.

### Minimal groups

현재의 서로 다른 실행 시점 세 개를 보존하려면 아래 세 그룹이면 됩니다. 두 그룹으로 줄이려면 scaling까지 조각 커밋으로 앞당기거나 현재 조각 커밋 검사를 늦춰야 합니다. 측정한 범위를 넘어서는 변경이라 권하지 않습니다. 그룹 이름은 제안입니다.

| Group | Name | Placement | Stage |
|---|---|---|---|
| behavior | 무표시 | 작은 폼에서 값·진단·수명·동일성을 보여 주는 기본 검사는 항상 여기에 둡니다. | 엔진 편집 직후 무표시 unit 전체, 작업 단계에서 영향받은 프로젝트 전체 |
| workload | `*.workload.test.ts(x)` | 폭별 추세를 제외하고 64~256필드의 단일 작업, 현행 limits의 소진 검사, 또는 아래의 대규모 참조 재생을 여기에 둡니다. | 해당 기능·모델·예산을 고치는 즉시 해당 파일, 조각 커밋에 전부 |
| scaling | `*.scaling.test.ts(x)` | 한계 소진 자체가 목적이 아닌 256필드 초과 또는 여러 폭을 비교하는 시나리오는 모든 폭을 함께 둡니다. | 속도 측정 전, 기존 폭 경계 이동 시, trunk 합류와 pre-release에 전부 |

CI의 기존 전체 범위와 pre-release의 전체 입력은 유지합니다. PR의 기존 표본 범위를 더 줄이지 않습니다. workload라는 기존 이름에 한도 도달 작업까지 합치면 명령 변경이 작습니다. `selectTestGroup`은 최종적으로 workload·scaling 두 단어만 제외하고 behavior를 선택하며, 기존 limits 명령의 호출자는 workload로 전환합니다. JS/DOM과 부분 실행은 프로젝트와 경로 인수이며 새 그룹이 아닙니다.

**대규모 참조 재생**은 한 파일이 100개 이상 생성 seed의 전체 연산 이력을 참조 step과 재생·대조하거나, 재귀 참조의 자기 확장 기본값을 최초 거부까지 전개하는 경우입니다. 100은 이번 생성기와 짧은 사례를 구분하는 제안값입니다. 단순 생성·컴파일, 일반 엔진 연산만의 반복, 손으로 고른 짧은 이력은 자동 승격하지 않습니다. 느린지와 관계없이 한 파일에 섞여 있는 작은 단일 동작의 올바른 값은 먼저 무표시 검사로 유지해야 합니다. 빠른 검사가 파일을 나눠야 비로소 충족되는 부분은 후속 작업이며 이번 측정으로 확인하지 않았습니다.

- 엔진 현재 아홉 파일의 이름만 먼저 표시하면 TSV **28행**, CI 경로 비용 키 **0개**입니다. H1의 경로 목록은 버립니다. 새 파일은 어느 경로로 이동해도 무표시이면 기본 실행됩니다. 엔진의 전체 범위가 바뀌면 명령의 최상위 경로만 바꿉니다.
- 패키지 전체의 limits 27개(엔진 25개), TSV 29행, 비용 키 0개도 workload로 통합하면 총 **36개 이름·57행·비용 키 0개**입니다. 이는 현재 파일을 통째로 표시할 때의 비용입니다. 새로 분리할 작은 사례의 수와 제목 변경 비용은 별도입니다. 기존 workload 37개와 scaling 35개는 유지합니다.
- limits와 같은 기본 이름의 workload가 5곳 있으며, 아홉 파일 중 `referenceTemplates`와 `referenceRecursion`도 이미 workload 형제가 있습니다. 충돌하는 이름은 역할을 나타내는 앞부분을 분리하고 그룹 단어는 하나로 둡니다. 예를 들어 `referenceTemplates.recursiveGrowth.workload.test.ts`입니다. `referenceRecursion`이 다른 테스트 모듈을 수입하는 경로, snapshot, CI 및 문서 참조도 같이 검토해야 합니다. 기본 glob이 발견하는 파일이 모두 남는지 이동 전후 대조합니다. 비용 키가 그대로여도 정렬과 shard 배정은 달라질 수 있습니다.
- TSV는 파일 경로를 키에 포함합니다. 그룹 소속은 이동해도 유지되지만 이동한 실패 파일의 TSV는 여전히 수정해야 합니다. 격리 분기는 실행 방식만 결정하며 누구를 검사할지 결정하지 않습니다.

### Work-item coverage

S는 `settle`, P는 `settle/propagation`, G는 `settle/propagation/graph/utils/compileFormInput/utils`입니다. 소스 영역은 01~05 README와 현재 트리에서 찾은 예상 변경 범위입니다. 실행 파일과 수치는 아래 표에서 모두 **포함**된 파일의 전체 통과/실패 수입니다. 제목·소스·작업 설명으로 연결한 가장 가까운 근거이며, 한 파일의 통과 수가 그 작업의 인수 조건을 전부 충족했다는 뜻은 아닙니다.

`step-reference`의 참조 판정만 통과한 상태와 실제 `engine-readings` 통과를 구별해야 합니다. 예컨대 GB7의 strategySelection.transitions는 참조 32건은 통과했지만 엔진 27건은 모두 실패했습니다. 거부로 중단된 사례는 목표 동작의 증거가 없습니다. 미지원 기능을 열기 전에 표의 빈틈을 무표시 사례나 독립 장면 검사로 채우고 해당 변이가 실패하는지 확인해야 합니다. 04에는 순서가 확정된 별도 코드 변경 목록이 없어 품질 기준을 한 행으로 묶었습니다.

### Reading one exit code

`yarn test:behavior --project unit src/core/engine/`를 묶어 실행하는 `yarn test:engine` 하나를 제안합니다. 두 명령은 도입 후의 형태입니다. 현재 checkout에서 후자는 정의되어 있지 않습니다. 실행기는 무표시 파일을 발견하고, 격리 방식만 나눠 두 실행 결과를 합친 뒤 **실행 전 발견한 파일 전체**에 해당하는 TSV 키와 양방향 대조합니다. 새로 추가된 실패뿐 아니라 통과로 바뀐 키와 누락도 1입니다. 누락을 숨길 수 있으므로 보고서에 나타난 파일만으로 기대 목록의 범위를 정하지 않습니다. 첫 단계부터 `check-failing-set`의 전체 3,579행을 부분 결과와 직접 비교해도 안 됩니다.

무표시 후보에 해당하는 TSV 2,378행 중 **24건이 이미 통과**합니다. 이대로는 새 결함이 없어도 1입니다. 1절의 P 중 `validation.false-schema-branch` 20건, `departureResolverContext` 3건, `callerOperations` 1건입니다. 목록을 리뷰로 바로잡은 뒤에만 정식 초록 신호로 쓸 수 있습니다. 통과를 무조건 허용하면 그 사례가 다시 실패할 때 검출하지 못합니다. 지원을 여는 단계마다 바뀐 키의 거부 원인과 올바른 값을 검토하고 같은 변경에서 기대 실패 행을 정리해야 합니다. 실제 TSV를 자동 재작성하거나 실행 때마다 기준을 새 결과로 덮지 않습니다.

| Step | Areas | Included(P/F) | Gap |
|---|---|---|---|
| 01 GB1 템플릿 횡단 순위 | P/graph, P/solve | `settle/__tests__/activeAliases.round-three.9.test.ts` 1/0<br>`settle/__tests__/settle.array-declarations.test.ts` 5/6 | 길이 2→3→2와 push 직후 플래그를 GB1 장면에서 확인 |
| 01 GB2 자기 항목 선택 | G/compileSelectionField, P/solve | `__tests__/gate-binding-oracle/gateBindingOracle.directed.test.ts` 11/1<br>`settle/__tests__/settle.gated-rows-inactive-values.test.ts` 18/3 | 두 번째 하차 행의 종류와 코드가 갈리는 GB2 장면 추가 |
| 01 GB3 위치 스칼라 | G/resolveRead, P/utils/positions, P/solve | `settle/__tests__/derive.array-declarations.test.ts` 3/1<br>`__tests__/step-reference/tupleTemplateMoves.test.ts` 6/0<br>`__tests__/step-reference/engine-readings/tupleTemplateMoves.test.ts` 0/6 | 동일·교차 배열과 중첩 이동, 이전 등록 해제 확인 |
| 01 GB4 위치 컨테이너 | G/resolveRead, P/utils/readings, P/solve | `__tests__/step-reference/formOutputReaders.test.ts` 3/0<br>`settle/__tests__/operationArrayEntry.test.ts` 2/3 | 빈 객체·null·길이 불변 수수료와 미선언 키를 별도 대조 |
| 01 GB5 순환 체크포인트 | P/solve, P/commit, P/utils/journal, P/engine, S/publish | `__tests__/step-reference/layoutLoopReach.test.ts` 8/0<br>`settle/__tests__/readings/scheduleEquivalence.test.ts` 0/14<br>`settle/__tests__/operationDirectEntry.test.ts` 2/0 | 화물 정지·동일 핸들 복귀와 65번째 시도 거부는 GB5 장면으로 확인 |
| 01 GB6 위치 피드백 | P/utils/positions, P/solve | `__tests__/step-reference/layoutLoopReach.test.ts` 8/0<br>`settle/__tests__/settle.requirements-termination.test.ts` 1/8 | 정확한 −9→7→11→−9 증거 부족. GB6 위치 변경과 인덱스 0만 참가하는 사례 필요 |
| 01 GB7 전략 전환 | G/compileSelectionField, P/solve, P/engine | `__tests__/step-reference/strategySelection.transitions.test.ts` 32/0<br>`__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts` 0/27<br>`settle/__tests__/operations/strategyOpeningRollback.test.ts` 0/2 | 빈 note와 재개방 기본값, 한 연산 내 왕복을 대조 |
| 01 GB8 핸들러 연결 | G, P/react | `__tests__/step-reference/settlementSequence.test.ts` 11/0<br>`__tests__/step-reference/engine-readings/fieldTypeLifetime.test.ts` 10/8<br>`__tests__/step-reference/liveRuleAttachment.test.ts` 1/0<br>`__tests__/step-reference/engine-readings/liveRuleAttachment.test.ts` 0/1 | SKU 재연결 및 체크포인트를 GB8 장면과 비교 |
| 02.1 단독·조합 거부 | S/entries, G | `settle/__tests__/operationMountEntry.test.ts` 1/0<br>`settle/__tests__/settle.array-recursion.test.ts` 3/0<br>`settle/__tests__/settle.recursive-gate.test.ts` 0/1 | 장면 판정의 주입 11개·참조 4개 거부명을 별도 고정 |
| 02.2 GI·GR·GIR 판정 | G, S/entries | `blueprint/__tests__/blueprint.recursive-gates.test.ts` 2/0<br>`__tests__/step-reference/engine-readings/injectionTargetAvailability.test.ts` 14/0 | 조합 전체와 첫 거부명 순서는 admission-one 및 장면 판정 필요 |
| 02.3 역간선과 셸 순위 | P/graph, P/utils/instances | `settle/propagation/utils/instances/expandPropertyRegion/__tests__/switchRegion.test.ts` 1/0<br>`__tests__/step-reference/recursivePropertyOrder.test.ts` 1/0 | 스택·힙 순서와 미사용 기능 비용 0은 별도 계측 |
| 02.4 조건부 주입 | G, P/react, P/commit | `__tests__/step-reference/settlementSequence.test.ts` 11/0<br>`__tests__/step-reference/liveRuleAttachment.test.ts` 1/0<br>`__tests__/step-reference/engine-readings/liveRuleAttachment.test.ts` 0/1<br>`settle/__tests__/derive.injectTo.test.ts` 8/5<br>`settle/__tests__/operationDirectEntry.test.ts` 2/0 | 기본값 뒤 공통 스냅샷 및 실패 후 GI 상태를 GB8로 대조 |
| 02.5 조건부 재귀 | G, P/utils/install, P/solve | `settle/__tests__/settle.recursive-gate.test.ts` 0/1<br>`blueprint/__tests__/blueprint.recursion-gated-branch.test.ts` 1/0<br>`__tests__/step-reference/mixedRecursiveFrontier.test.ts` 1/0 | 공급 깊이와 GIR 조합은 limits + 장면 판정 필요 |
| 03.1 오버레이 | blueprint/effectiveSchema, G, S/publish | `blueprint/buildNodes/__tests__/gatedOverlayKinds.test.ts` 8/0<br>`settle/publish/__tests__/effectiveSchemaPublication.test.ts` 1/0 | 참조 옆 옵션 순서와 게시 이유를 확인 |
| 03.2 가상 그룹 | blueprint/buildNodes, P/react, S/publish | `blueprint/buildNodes/__tests__/virtualMemberDefaults.test.ts` 6/0<br>`settle/__tests__/settle.virtual-write.test.ts` 0/11<br>`__tests__/step-reference/virtualGroups.test.ts` 3/0 | 축소 계약에서 금지한 각 키의 작성 오류와 그룹 감시를 별도로 고정 |
| 03.3 고정 terminal | G, P/operation, P/engine | `__tests__/step-reference/terminalContainers.test.ts` 5/0<br>`__tests__/step-reference/engine-readings/terminalContainers.test.ts` 0/5<br>`__tests__/step-reference/engine-readings/terminalArrayVerbs.test.ts` 1/1 | 생성 거부 해제 뒤 연산·초기화·수명까지 통과해야 함 |
| 03.4 주소 제어 | S/blueprintInput, G, S/publish | `settle/__tests__/derive.injectTo.test.ts` 8/5<br>`settle/__tests__/derive.array-declarations.test.ts` 3/1 | 직접 선언과 fields 동시 지정 우선순위 확인 |
| 03.5 생략 옵션 | behaviors/arrayBehavior, P/utils/readings, G | `behaviors/arrayBehavior/__tests__/array.trailing-empty-projection.test.ts` 3/0<br>`__tests__/gate-binding.fixed-start.test.ts` 0/5<br>`settle/__tests__/settle.array-carryover.test.ts` 2/3 | 두 true 옵션의 투영과 실제 설치 범위를 분리 대조 |
| 03.6 공용체 | G, P/operation, P/solve | `settle/__tests__/operations/branchUnionComposition.test.ts` 0/3<br>`settle/__tests__/operations/branchUnionSequence.test.ts` 0/6 | 좁히기 뒤 저장 원본·수명·선택 확인 |
| 03.7 파생 컨테이너 | G, P/solve, P/commit | `settle/__tests__/derive.fragment-array-derived.test.ts` 0/11<br>`__tests__/step-reference/defaultsAndWriteBaselines.test.ts` 16/0 | derivedItemRoot와 도달 예산 별도 확인 |
| 03.8 감시 | G, P/utils/positions, S/publish | `settle/__tests__/settle.watch-values-after-remove.test.ts` 0/1<br>`__tests__/step-reference/watchDependencies.test.ts` 3/0<br>`__tests__/step-reference/engine-readings/watchDependencies.test.ts` 0/3 | 가상 그룹 자체 감시 증거 부족. 이동·재연결 테스트 추가 |
| 03.9 nullable 객체 | G, P/operation | `behaviors/__tests__/nullableBranch.null-load.test.ts` 0/5<br>`__tests__/step-reference/nullAncestorInjection.test.ts` 1/0 | null에서 자식 복귀 시 원본 비교 |
| 03.10 nullable 배열 | G, P/operation | `behaviors/__tests__/nullableBranch.null-load.test.ts` 0/5 | null→목록의 소속 전환 검증 추가 |
| 03.11 prefix 전용 튜플 | G, P/utils/instances | `__tests__/step-reference/engine-readings/untemplatedTupleTail.test.ts` 0/2<br>`__tests__/step-reference/tupleTemplateMoves.test.ts` 6/0<br>`__tests__/step-reference/engine-readings/tupleTemplateMoves.test.ts` 0/6 | 재등장 기본값 및 템플릿 없는 꼬리 확인 |
| 03.12 나머지 거부 | G, S/entries | `__tests__/itemless-declarations.fallback.test.ts` 11/13<br>`__tests__/itemless-declarations.observations.test.ts` 0/21 | 실제 공개 진입점의 성공과 첫 거부 재집계 필요 |
| 04 분기·중복·상태·인용 검토 | engine 전체, G와 P/react 중심 | 없음 | 독립 품질 작업. 기능 검사는 대체 불가. 품질 도구와 소스 인벤토리로 판정 |
| 05.1 도달 범위별 증가율 | P/solve, P/operation, P/commit | `settle/__tests__/settle.delivery-watch-index.test.ts` 0/6 | 4폭 호출 계수와 scaling 필요 |
| 05.2 일반 로드의 추가 방문 | S/blueprintInput, G, P/solve, P/operation, P/engine | `settle/__tests__/operationMountEntry.test.ts` 1/0 | 9개 방문을 SP5와 비교하는 상시 검사 필요 |
| 05.3 쌍 복사·동일성 | P/commit | `settle/propagation/operation/utils/__tests__/outputTwins.test.ts` 6/0<br>`settle/publish/__tests__/effectiveSchemaPublication.test.ts` 1/0 | leaf-write 256 단독 명령어 측정 필요 |
| 05.4 배열 고정비·초기 판정 | G, P/react, P/operation | `settle/__tests__/engineContract.frame-arrays.test.ts` 1/0<br>`settle/__tests__/settle.scalar-default-fill.test.ts` 1/0 | 18개 번들 비교와 첫 판정·기본값 할당 계측 필요 |
| 05.5 문맥·기본값 시간 | P/operation, P/react | `settle/__tests__/operationGeneratedContexts.test.ts` 0/1<br>`settle/__tests__/settle.scalar-default-fill.test.ts` 1/0 | context-change 256, load-defaults 1024 교대 측정 필요 |
| 05.6 재구축 전 대비 시간·메모리 | engine 전체 | `settle/__tests__/engineContract.frame.test.ts` 1/0<br>`record/__tests__/record.test.ts` 9/0 | 별도 번들 대조·장기 보유 메모리 측정 필요 |

### Decisions for Vincent

- **선택 기준**은 무표시 unit 전체를 권합니다. 897개가 879개보다 작업 항목의 증거를 더 많이 보존합니다.
- **그룹 이름과 개수**는 behavior·workload·scaling 세 개를 권합니다. 현행 실행 시점을 유지하면서 limits와 workload의 중복을 줄입니다.
- **속도 기준**은 매 편집 30초 목표, 60초 상한을 권합니다. 결과 보존과 핵심 검증이 시간보다 우선합니다.
- **격리**는 관찰·mock 경계를 우선 격리하고, CI와 변경 단계에서 완전 격리 결과에 대조하기를 권합니다. 공유 실행의 오판이 실제 관측됐습니다.
- **목록 처리**는 달라진 통과 키를 검토한 후 TSV에서 정리하고 거부 코드와 timeout도 별도로 판정하기를 권합니다. 실행 결과에서 자동 승인하면 기존 실패 속의 회귀를 놓칩니다.
- **적용 범위**는 엔진 unit부터 권합니다. 패키지 전체 그룹 통합은 다른 프로젝트의 경로 이동과 소비 명령 검토 후 결정합니다.
- **아홉 파일의 작은 사례**는 이동 전에 무표시 파일로 분리하고 변이로 확인하기를 권합니다. 그때까지 해당 기능 작업에서는 원본 파일 전체를 함께 실행합니다.

## Evidence and limits

- **Ran** — 엔진 unit 격리 기준과 import 진단, 네 가지 pool·격리 조합의 전체 및 H1 fast, H1 규칙 1~3과 하위 범위, 기본·PR 단독 27개씩, 제외 조합, 부분 격리와 11개 결함 실험을 순차 실행했습니다. 원본 helper를 사용해 PR 선택 seed 수도 대조했습니다. 빌드 의존성을 다시 만들 필요는 없었습니다.
- **Read** — TESTPOLICY, H1, Vitest 프로젝트 및 CI 분할, 실패 비교기, 01~05 작업 목록, 엔진 구현과 테스트, Vitest 문서를 확인했습니다. 이름 변경과 TSV·비용 키 수는 경로 대조 결과이며 실제 이름 변경은 하지 않았습니다.
- **Not checked** — DOM·Storybook, CI의 실제 재배치, 전체 패키지 테스트, 기준 장면과 상시 검사, 계수기·벤치마크·메모리, 제안한 명령의 설치 및 자동 의존성 재분류, 다른 장비·순서에서의 안정성, 01~05의 신규 기능 구현은 검증하지 않았습니다. H1, 테스트, fixture, 정책, 설정, 실패 목록과 CI 파일은 수정하지 않았습니다.
