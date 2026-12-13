# A1 후속: `p5/replaced/` 나머지 7개 교체 파일 대조 보고서

## 요약 및 체크포인트 일치 여부

`tools/step-engine/core-m1/p5/replaced/`에 있던 나머지 7개 파일(`exitFieldNodeChain.mts`, `queueValueEvent.mts`, `hasChangedEndpointValue.mts`, `markAutomaticSources.mts`, `getTemplateKey.mts`, `compareDeliveryEmissions.mts`, `sameIdentity.mts`)을 조사했습니다.

- **체크포인트 비교**: `959384663`, `0e95b7745`, `2a6b927f8`, `272b0226d` 네 커밋 사이에서 `tools/step-engine/core-m1/p5/replaced/`의 7개 파일(및 `hasCompleteExpressionReads.mts`) 차이는 모두 비어 있습니다(`git diff` 출력 없음). 네 체크포인트의 사본은 바이트 단위로 동일합니다.
- **최종 결론**: 7개 모두 **`probe-only`**이며, `hasCompleteExpressionReads.mts`처럼 누락된 동작 변경(`lost`)은 **0건**입니다. 따라서 제품 코드 수리나 추가 테스트 실행은 하지 않았습니다.

| 교체 파일 (`p5/replaced/<name>.mts`) | 대응 `src/` 경로 | 용도 | 판정 | 근거 |
|---|---|---|---|---|
| `exitFieldNodeChain.mts` | `src/core/engine/write/utils/chain/exitFieldNodeChain.ts` | Probe 5b 참조 동일성 단축 실험(`sameModelValue` → `sameIdentity`) | `probe-only` | `p5/hook.mjs`·`harness/hook.mjs`·`harness/hook-direct.mjs`만 교체; `harness/plugin.mts:7-9`가 명시 제외 |
| `queueValueEvent.mts` | `src/core/engine/settle/publish/utils/events/queueValueEvent.ts` | Probe 5b 참조 동일성 단축 실험(`sameModelValue` → `sameIdentity`) | `probe-only` | 위와 동일 (`harness/plugin.mts:7-9` 명시 제외) |
| `hasChangedEndpointValue.mts` | `src/core/engine/settle/publish/utils/readings/hasChangedEndpointValue.ts` | Probe 5b 참조 동일성 단축 실험(`sameModelValue` → `sameIdentity`) | `probe-only` | 위와 동일 (`harness/plugin.mts:7-9` 명시 제외) |
| `sameIdentity.mts` | 없음 (Probe 5b 전용 도우미) | Probe 5b Check A 참조 동일성 + `globalThis.__p5identity` 계측 | `probe-only` | `trace-b.mts:20`·`batch-return.mts:8` 계측기; 제품엔 `isSameDeliveryValue.ts`가 이미 존재 |
| `markAutomaticSources.mts` | `src/core/engine/settle/publish/utils/delivery/markAutomaticSources.ts` (삭제됨) | Probe 5b v1 `automaticWrites` prefix 조회 최적화 | `probe-only` | v1 전용으로 `4bb23ea84`에서 삭제(`removed.tsv:539`); v2는 `publishSourceChanges.ts:21-22`가 직접 귀속 |
| `compareDeliveryEmissions.mts` | `src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts` (삭제됨) | Probe 6d 구 `p5` 코어(`state.form`)용 입력 화면 분기 어댑터 | `probe-only` | `harness/plugin.mts:22`에서 `P1_ARM === 'old'`일 때만 사용; v2 본체는 `compareEngineEmissions.ts`로 이관됨 |
| `getTemplateKey.mts` | `src/core/engine/blueprint/buildNodes/utils/references/getTemplateKey.ts` | Probe 5c R4 단일 입력 빠른 경로 + `globalThis.__p5verifyKey` 계측 | `probe-only` | `fullTemplateKey`와 동일한 `{ key, shape }` 생성(동작 변경 0); 단, `A3`/`05-speed` 기준선 번들 차이 주석 참고 |

---

## 파일별 상세 분석

### 1. `exitFieldNodeChain.mts`

- **대응 경로**: `src/core/engine/write/utils/chain/exitFieldNodeChain.ts`
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `8929574d1`과 현재 `src/`는 완전히 동일합니다(`git diff 8929574d1 HEAD` 비어 있음).
  - 교체본은 `sameModelValue` 가져오기를 `./sameIdentity.mts`로 바꾸고(`8-9`행), 105행의 `const changed = !sameModelValue(runtime.chainInitialOutputValue, root.__outputValue__)`를 `!sameIdentity(...)`로 대체합니다. 나머지 240여 줄은 동일합니다.
- **용도와 근거**:
  - `272b0226d:tools/step-engine/core-m1/p5/hook.mjs:3-9`, `harness/hook.mjs:3-9`, `harness/hook-direct.mjs:3-9`는 모두 이를 "Probe 5b"로 명시합니다.
  - 반면 외부 최종 테스트 환경인 `272b0226d:tools/step-engine/harness/plugin.mts:7-9`는 *"The three identity comparisons of p5/replaced/ are NOT replaced here: identity equals the structural comparison only on endpoints the core published (probe 5b, rule 2a), and with routing the same modules also serve the product's roots."*라고 적어 교체 대상에서 제외했습니다.
  - 모델 상으로도 `DECISIONS.md:80`과 `MODEL.md:23`은 공개 경계에서 값을 구조적으로 비교(`sameModelValue`)하되 변경되지 않은 객체는 참조를 유지해 `sameModelValue.ts:20`의 `before === after` 단축 경로를 타게 합니다. 반면 배치가 초기 값으로 되돌아가는 경우(`batch-return.mts:14`)에는 `sameModelValue`만이 구조적 동등성을 유지합니다.
- **판정**: **`probe-only`**

### 2. `queueValueEvent.mts`

- **대응 경로**: `src/core/engine/settle/publish/utils/events/queueValueEvent.ts` (참고: `tools/step-engine/settle/publish/utils/`에는 `events/` 사본이 없고 `src/`를 사용함)
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `8929574d1`과 현재 `src/`는 완전히 동일합니다.
  - 교체본은 `sameModelValue` 대신 `./sameIdentity.mts`를 가져와 33–37행의 `__deliveryPreviousValue__`·`__deliveryPreviousOutputValue__` 비교 두 곳을 `sameIdentity(...)`로 바꿉니다.
- **용도와 근거**:
  - `sameIdentity.mts:1-4`, `p5/hook.mjs:3-9`, `harness/plugin.mts:7-9`가 모두 Probe 5b 단축 비교 실험으로 규정하며, `harness/plugin.mts`에서 제외되었습니다.
  - `publishReadingFields.ts:9-10,24-26`이 v2의 미변경 객체 참조 유지 계약을 보장하므로, 변경이 없을 때는 현재 `src/`의 `sameModelValue`도 `before === after`(`sameModelValue.ts:20`)에서 즉시 종료합니다.
- **판정**: **`probe-only`**

### 3. `hasChangedEndpointValue.mts`

- **대응 경로**: `src/core/engine/settle/publish/utils/readings/hasChangedEndpointValue.ts` (참고: `tools/step-engine/settle/publish/utils/readings/`에는 이 파일 사본이 없고 `src/`를 사용함)
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `8929574d1`과 현재 `src/`는 완전히 동일합니다.
  - 교체본은 `sameModelValue` 대신 `./sameIdentity.mts`를 가져와 14행의 `!sameModelValue(node.__deliveryPreviousValue__, node.__value__)`를 `!sameIdentity(...)`로 바꿉니다.
- **용도와 근거**: `exitFieldNodeChain.mts`·`queueValueEvent.mts`와 동일한 Probe 5b 세 모듈 중 하나이며 `harness/plugin.mts:7-9`에서 제외되었습니다.
- **판정**: **`probe-only`**

### 4. `sameIdentity.mts`

- **대응 경로**: 없음 (`p5/replaced/` 아래에만 존재; 위 Probe 5b 교체 파일 세 개만 `./sameIdentity.mts`로 가져옴)
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `src/core/engine/settle/publish/utils/readings/isSameDeliveryValue.ts`가 이미 `previous === current || (Number.isNaN(previous) && Number.isNaN(current))`을 구현하고 있습니다(`queuePublishedChanges.ts:157` 사용).
  - `p5/replaced/sameIdentity.mts`는 같은 참조 비교를 수행하면서 `globalThis.__p5identity`가 설정된 경우(`trace-b.mts:20`, `batch-return.mts:8`) `sameModelValue`를 병행 실행해 `checks`, `mismatches`, `cases` 스택을 수집합니다.
- **용도와 근거**: 파일 주석(`1-6`행)이 Probe 5b Check A 전용 계측·비교 도우미임을 명시합니다.
- **판정**: **`probe-only`**

### 5. `markAutomaticSources.mts`

- **대응 경로**: `src/core/engine/settle/publish/utils/delivery/markAutomaticSources.ts` (`4bb23ea84`에서 삭제됨, `agents-workflow/steps/00-floor/records/removed.tsv:539`)
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `8929574d1` 버전은 `context.changedSource`마다 `automaticWrites.keys()` 전체를 돌며 `path === written || isDescendantPath(path, written)`를 검사했습니다.
  - 교체본은 주석(`// Probe 5b: ...`)과 함께 `path`의 `/` 경계 접두사를 위로 잘라 `automaticWrites.has(prefix)`를 조회하는 성능 최적화로 바꿉니다.
  - 현재 `src/`(및 `tools/step-engine/settle/`)에서는 `markAutomaticSources` 자체가 v1 `automaticWrites`와 함께 폐기됐으며, `src/core/engine/settle/publish/utils/outcome/utils/publishSourceChanges.ts:21-22`가 엔진의 `SettledOutcome.sourceChanges`에서 `attribution === 'automatic'`을 읽어 $O(1)$로 `delivery.sourceKinds.set(node.path, FieldNodeWriteKind.Automatic)`를 기록합니다.
- **용도와 근거**: `p5/entries.mts:53`와 구 `router.mts` 경로가 v1 `markAutomaticSources`를 호출하던 시절의 Probe 5b 최적화이며, 최종 v2 게시 경로(`publishOperationOutcome` → `publishSourceChanges`)는 이 함수를 쓰지 않습니다.
- **판정**: **`probe-only`**

### 6. `compareDeliveryEmissions.mts`

- **대응 경로**: `src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts` (`4bb23ea84`에서 삭제됨, `agents-workflow/steps/00-floor/records/removed.tsv:535`)
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `8929574d1` 버전은 v1 `SettlementRecord`의 `published.fields`·`readStoredSource`·`collectInputRefreshCauses`를 읽었습니다.
  - 교체본(`Probe 6d`)은 `state.form`을 가진 구 `p5` 코어 루트에 대해 `CoreMember`, `form.stored`/`form.kind` 기반 `readStored`/`collectCauses`를 실행하고, 그 외 루트는 절대 경로로 가져온 v1 `productCompare`에 위임합니다.
  - `272b0226d:tools/step-engine/harness/plugin.mts:22,29`를 보면 `p5/replaced/compareDeliveryEmissions.mts`는 `P1_ARM === 'old'`일 때만 쓰였고, 계약 엔진 경로(`P1_ARM !== 'old'`)는 `harness/compareDeliveryEmissions.mts`를 거쳐 `compareEngineEmissions.ts`를 호출했습니다.
  - 현재 `src/`에서는 v1 `compareDeliveryEmissions.ts`가 삭제되고, `src/core/engine/settle/publish/utils/delivery/queuePublishedDelivery.ts:20`이 v2 전용 `compareEngineEmissions(context)`(`src/core/engine/settle/publish/utils/delivery/compareEngineEmissions.ts`)를 직접 호출합니다.
- **용도와 근거**: 구 `p5` 코어(`state.form`)용 Probe 6d 호환 어댑터이며, 계약 엔진의 실제 로직은 이미 `compareEngineEmissions.ts`로 적용돼 있습니다.
- **판정**: **`probe-only`** (계약 엔진의 대응 기능은 `compareEngineEmissions.ts`에 존재)

### 7. `getTemplateKey.mts`

- **대응 경로**: `src/core/engine/blueprint/buildNodes/utils/references/getTemplateKey.ts`
- **의미적 차이 (`8929574d1` 및 현재 `src/` 대비)**:
  - `8929574d1`과 현재 `src/`는 완전히 동일합니다(`git diff 8929574d1 HEAD` 비어 있음).
  - 교체본은 `fullTemplateKey`에 기존 구현을 그대로 두고, `inputs.length === 1`이고 `!input.gates.length && !input.isAdmissionOnly && !input.isDeclaredInFragment && typeof schema.$ref !== 'string'`일 때 `locations`·`gates.map`·`Set`·`sort` 할당 없이 같은 `{ key, shape }` JSON 문자열을 조립하는 빠른 경로를 추가합니다. 또한 `globalThis.__p5verifyKey`가 설정되면 `fullTemplateKey`와 비교해 `fast`/`mismatches`를 셉니다.
- **용도와 근거**:
  - 파일 주석(`1-7`행)과 `trace-b.mts:21-23`이 명시하듯 **Probe 5c R4** 성능 실험 및 검증 카운터(`__p5verifyKey`)이며, `fullTemplateKey`와 완전히 같은 값을 반환하므로 **기능·동작 변경이 없습니다**.
  - 단, 외부 연구(`272b0226d`)에서는 `p5/hook.mjs`뿐만 아니라 `harness/plugin.mts:16`, `harness/hook.mjs:18`, `harness/hook-direct.mjs:14`도 이 빠른 경로를 로드했으며, 현재 `tools/step-engine/harness/bundle-build.mjs:19-22` 역시 `--baseline`(즉 `STEP_ENGINE_BR9` 빌드)에 `hook-direct.mjs`를 적용합니다. 반면 현재 `src/core/engine/blueprint/buildNodes/utils/references/getTemplateKey.ts`에는 이 빠른 경로가 없습니다.
  - 따라서 동작 누락(`lost`)에는 해당하지 않으나, **항목 A3(`retiredInstructions`) 및 05단계(`05-speed`)에서 `STEP_ENGINE_BR9` 대비 `load-defaults` 명령어·시간을 비교할 때 기준선 번들만 단일 입력 빠른 경로를 탄다는 점**을 별도로 인지해야 합니다(Probe 5b의 `sameIdentity` 3종도 `hook-direct.mjs` 경유 `STEP_ENGINE_BR9`에는 포함됨).
- **판정**: **`probe-only`** (동작 변경 0건, Probe 5c R4 성능 실험; 속도 편입 여부는 05단계 범위)

---

## 수리 내역 및 `failing-tests.tsv` 영향

- 7개 모두 `lost`가 아니므로 코드 수리는 수행하지 않았습니다.
- `tools/step-engine/lists/failing-tests.tsv`에서 이 7개 파일 미이식으로 인해 발생한 `REFUSED`·`REFUSED-INDIRECT` 행은 없습니다.

---

## 실행·열람·미확인 구분

- **직접 실행한 것**:
  - `git show 272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/<name>.mts` (7개 파일 전체), `hook.mjs` (`p5` 및 `harness`), `harness/hook-direct.mjs`, `harness/plugin.mts`, `harness/compareDeliveryEmissions.mts`, `harness/bundle-build.mjs`, `harness/vitest.new.config.mts`, `harness/makeConfig.mts`, `harness/ownCopy.sh`, `harness/tier2.sh`, `harness/counts.sh`, `harness/run.sh`, `harness/runa.sh`, `harness/rund.sh`, `harness/register-direct.mjs`, `p5/{entries.mts,compileBlueprint.mts,keys-a.mts,rund5b.sh,runb.sh,runb-core.sh}`.
  - `git diff 959384663 272b0226d`, `git diff 0e95b7745 272b0226d`, `git diff 2a6b927f8 272b0226d` (`tools/step-engine/core-m1/p5/replaced/` 전체).
  - `git show 8929574d1:...` 및 `git diff 8929574d1 HEAD` (`exitFieldNodeChain.ts`, `queueValueEvent.ts`, `hasChangedEndpointValue.ts`, `getTemplateKey.ts`, `markAutomaticSources.ts`, `compareDeliveryEmissions.ts`).
  - `rg` 검색(`agents-workflow/`, `tools/step-engine/`, `src/core/engine/`), `ls` (`settle/publish/utils/`).
- **읽기만 한 것**:
  - `src/core/engine/` 내 `exitFieldNodeChain.ts`, `queueValueEvent.ts`, `hasChangedEndpointValue.ts`, `getTemplateKey.ts`, `resolveReference.ts`, `compareEngineEmissions.ts`, `queuePublishedDelivery.ts`, `queuePublishedChanges.ts`, `shouldRequestInputRefresh.ts`, `publishSourceChanges.ts`, `publishLifetimeReadings.ts`, `installLifetimeReading.ts`, `publishReadingFields.ts`, `sameModelValue.ts`, `isSameDeliveryValue.ts`.
  - `agents-workflow/steps/00-floor/records/{A1-CAUSE.md,removed.tsv,v1-leftovers.tsv,VERIFY.md,A-PROGRESS.md}`, `agents-workflow/records/HISTORY-OUTSIDE.md`, `agents-workflow/steps/05-speed/README.md` 및 `records/inputs/{cost4/REPORT.md,cost4/call-differences.md,gates-sp5/SP5-report.md,time-sp4s/REPORT.md}`, `tools/step-engine/{baselines/build.mjs,baselines/check-bundle.mts,harness/instr.sh,harness/bundle-build.mjs,harness/profileCell.mts,core-m1/p5/{trace-b.mts,batch-return.mts,compare-b.mts,calls-b.mts,calls-c.mts}}`.
- **확인하지 않은 것**:
  - 전체 테스트 스위트, `standingChecks.sh`, `rungates.sh`, `typecheck`, `lint`, `instr.sh`(무거운 실행 및 번들 명령어 측정) — `lost` 항목이 없으므로 지시대로 실행하지 않았습니다.
