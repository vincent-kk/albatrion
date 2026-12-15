# H3b. 첫 연산 시점의 폼 할당 문맥 읽기 수리 보고서 (`28C-03`)

## Rule and Document Location

폼의 할당 시점 문맥 규칙은 진입점 프랙탈 계약 문서인 [`src/core/engine/settle/entries/DETAIL.md`](../../../src/core/engine/settle/entries/DETAIL.md#L11-L21)에 기록했습니다.

- **규칙:** 엔진은 연산 종류와 무관하게 첫 연산 시점에 폼을 할당하며, 이때 `runtime.context`가 현재 보유한 값을 읽습니다. 폼이 할당되기 전에는 엔진이 자체 문맥을 보관하지 않고, 폼이 할당된 뒤에는 문맥 연산(또는 문맥을 함께 전달하는 로드)으로만 문맥이 바뀝니다.
- **막는 실패:** 바인딩 부착 시점에 `runtime.context`를 고정하고 마운트 진입점만 최신 값을 전달해, 폼 구성과 첫 연산 사이에 `runtime.context`를 바꾼 뒤 쓰기 같은 비로드 연산으로 시작할 때 예전 문맥으로 폼을 할당·평가하고 게시 단계에서 `runtime.context`를 그 값으로 덮어쓰는 것입니다.

---

## Step 2: Context Reads Before First Operation

`attachEngineBinding`과 `createPropagationEngine`에서 `allocateForm` 및 첫 연산 전까지 엔진 문맥이 읽히는지 경로 전체를 확인했습니다. 입학 판정, 컴파일, 할당 전 초기 평가 중 문맥 값을 읽는 곳은 없습니다.

- `src/core/engine/settle/entries/utils/state/attachEngineBinding.ts:19-23` (수리 전): `createPropagationEngine`의 `MountServices`에 `context: runtime.context`를 전달해 생성 시점의 `runtime.context`를 고정하고 있었습니다.
- `src/core/engine/settle/blueprintInput/utils/describeBlueprint.ts:24-40`, `buildGuard.ts:19-44`: `runtime.blueprint`와 `runtime.validator`만 받으며 `runtime.context`를 읽지 않습니다.
- `src/core/engine/settle/propagation/graph/utils/compileFormInput.ts:37-62`, `compileRoot.ts:38-133`: `FormInput`만 입력으로 받아 입학·컴파일을 수행합니다. `compileRoot.ts:65-73`과 `resolveRead.ts:44`는 `$.Context` 슬롯 좌표(`contextSlot`)만 생성·연결하며 런타임 문맥 값은 읽지 않습니다.
- `src/core/engine/settle/propagation/engine/utils/createPropagationEngine.ts:72,97-99` (수리 전): `state.context`에 `services.context`를 저장만 하고 생성 시점에 평가하지 않았습니다. `engine.context` getter는 연산 완료 후 `publishOutcomeRuntime.ts:19` → `publishRuntimeFacts.ts:14`와 테스트 픽스처 `readFormState.ts:14`(모든 호출이 연산 이후)에서만 읽습니다.
- `src/core/engine/settle/propagation/operation/utils/allocateForm.ts:93-96`: `context?.[name]`을 `form.stored[slot]`과 `form.solved[slot]`에 채운 뒤 `activate`(`activate.ts:14-28`)와 `relive(form, 0)`(`relive.ts:25-61`, `isLiveAt.ts:17-33`, `isEligible.ts:15-30`)을 호출하며, 이 단계들은 수식·게이트를 평가하거나 `contextSlots`를 읽지 않습니다.

---

## Step 3: Repair at Form Allocation

첫 연산이 폼을 할당할 때 한 번만 `runtime.context`를 읽고, 후속 연산 경로에는 추가 검사를 두지 않도록 네 파일을 수정했습니다.

- [`src/core/engine/settle/entries/DETAIL.md`](../../../src/core/engine/settle/entries/DETAIL.md#L11-L21): 규칙과 막는 실패(`entries-first-context`)를 코드 변경 전에 기록했습니다.
- [`src/core/engine/settle/types/engineContract/formInput.ts:31-38`](../../../src/core/engine/settle/types/engineContract/formInput.ts#L31-L38): `MountServices.context`를 선택(`context?: unknown`)으로 두고, 폼 할당 시점의 문맥을 읽는 `readContext?(): unknown`을 추가해 직접 `createPropagationEngine`을 호출하는 기존 테스트·하네스(`context` 전달)와의 호환을 유지했습니다.
- [`src/core/engine/settle/entries/utils/state/attachEngineBinding.ts:19-23`](../../../src/core/engine/settle/entries/utils/state/attachEngineBinding.ts#L19-L23): `context: runtime.context` 캡처를 제거하고 `readContext: () => runtime.context`를 전달합니다.
- [`src/core/engine/settle/entries/utils/inputs/settleFieldNodeMount.ts:20`](../../../src/core/engine/settle/entries/utils/inputs/settleFieldNodeMount.ts#L20): 마운트 전용이던 `context: root.runtime.context` 전달을 제거했습니다.
- [`src/core/engine/settle/propagation/engine/utils/createPropagationEngine.ts:72,110-123`](../../../src/core/engine/settle/propagation/engine/utils/createPropagationEngine.ts#L110-L123):
  - `state.context` 초기값을 `undefined`로 두어 폼 존재 전에는 엔진이 자체 문맥을 보관하지 않게 했습니다(`:72`).
  - `operate`의 첫 비리셋 연산에서 `!state.form`일 때 한 번만 `state.context = services.readContext ? services.readContext() : services.context`를 수행합니다(`:110-113`). 첫 연산이 로드이면 `runOperation` → `mountForm`이 그 `state.context`(또는 명시적 `input.context`)로 `createForm` → `allocateForm`을 호출하고, 로드가 아닌 첫 연산이면 `allocateForm(state.compiled.graph, { [$.Context]: state.context }, undefined, state.guard)`로 폼을 할당합니다(`:114-122`). 이미 폼이 할당된 이후 연산에서는 기존 `!state.form` 분기 하나만 거치며 추가 검사가 없습니다.

---

## Step 4: Verification Proofs (Before and After)

### 1. `28C-03 context slot supplies @ independently of host extras`

- **Command:** `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts -t "28C-03"`
- **Before:** exit `1` (`1 failed | 15 skipped`) — `settle.gates.test.ts:192`에서 `AssertionError: expected undefined to be defined`. `createTestTree`가 `runtime.context = {}`로 바인딩을 붙인 뒤 `root.runtime.context = { mode: 'on' }`을 대입하고 첫 비로드 쓰기(`writeFieldNode`)를 호출해, 폼이 `{}`로 할당되고 `guarded`가 생존하지 않았으며 `publishRuntimeFacts`가 `runtime.context`를 `{}`로 덮어썼습니다.
- **After:** exit `0` (`1 passed | 15 skipped`, `22ms`) — 첫 쓰기 시 `allocateForm`이 `root.runtime.context`(`{ mode: 'on' }`)를 읽어 `guarded`가 정상 입학했습니다.
- **Full file `settle.gates.test.ts` after repair:** `9 passed | 7 failed` (`failing-tests.tsv:2728-2734`의 기존 `REFUSED` 7건만 실패).

### 2. First-write `runtime.context` preservation (and `settle.delivery-watch-index.test.ts` correction)

- **`settle.delivery-watch-index.test.ts` 정정:** `H3-CONTEXT-GATE.md:92`는 이 파일이 오늘 통과한다고 적었으나, `v2/step-00-baseline`에서 실제 실행 시 6건 모두 `createTestTree` → `attachEngineBinding` 단계에서 `JSON_SCHEMA_ERROR: gate at #; not served by the engine yet` 또는 `controls.watch at #; not served by the engine yet`로 거부되어 실패합니다(`tools/step-engine/lists/failing-tests.tsv:2557-2562`에 `REFUSED`로 등재됨). 따라서 코디네이터 지시에 따라 `settle.delivery-watch-index.test.ts`는 수정하지 않고 그대로 두었습니다.
- **추가 단언 위치:** [`src/core/engine/settle/__tests__/operationValueEntry.test.ts:111-133`](../../../src/core/engine/settle/__tests__/operationValueEntry.test.ts#L111-L133)에 `allocates the form with the runtime context current at a first value write` 케이스를 추가했습니다(파일 전체 4케이스로 케이스 상한 이내). `createTestTree`로 `runtime.context = {}` 초기 상태의 트리를 만든 뒤 `root.runtime.context = { locked: true }`를 대입하고 `settleFieldNodeValue`로 첫 쓰기를 실행한 뒤 `root.runtime.context === assigned`와 `flag.isReadOnly === true`를 단언합니다.
- **Command:** `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/operationValueEntry.test.ts`
- **Before:** exit `1` (`2 failed | 2 passed`) — 신규 케이스가 `:131`에서 `AssertionError: expected {} to be { locked: true } // Object.is equality`로 실패(기존 1건 `passes the local value to an updater...`는 미구현 `committed field memory` `OBSERVATION 00` 실패).
- **After:** exit `1` (`1 failed | 3 passed`) — 신규 케이스 통과(`5ms`); 기존 `OBSERVATION 00` 1건만 실패.

### 3. `dispatch.all-failures.test.ts` (`derived`, `visible` `OBSERVATION` 2건)

- **Command:** `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/write/__tests__/dispatch.all-failures.test.ts`
- **Before:** exit `1` (`3 passed | 6 failed`) — `derived`·`visible` 2건이 `:162`에서 `AssertionError: expected [] to have a length of 2 but got +0`으로 실패(생성 시 `runtime.context`가 `undefined`로 고정되어 첫 `dispatchSetValue`가 `{ fail }`을 보지 못해 스파이 `evaluated`가 비었음). 나머지 4건은 `REFUSED`.
- **After:** exit `1` (`5 passed | 4 failed`) — `keeps two distinct derived expression failures`와 `keeps two distinct visible expression failures` 모두 통과(`createDispatchTree` 이후 대입된 `root.runtime.context = { fail }`을 첫 `dispatchSetValue` 할당 시 읽어 `@.fail("a")`, `@.fail("z")`가 스파이를 호출함). 나머지 4건은 여전히 `attachEngineBinding`에서 `REFUSED`:
  - `'guard then budget' preserves all failures in occurrence order`: `REFUSED` (`gate` `01`)
  - `keeps two distinct resetInteraction expression failures`: `REFUSED` (`controls.resetInteraction` `03`)
  - `keeps two distinct unsetOnInactive expression failures`: `REFUSED` (`gate` `01`)
  - `keeps missing injection targets after an earlier conflict`: `REFUSED` (`controls.injectTo` `02`)
- **Removed from `tools/step-engine/lists/failing-tests.tsv`:** 위 `derived`, `visible` `OBSERVATION 00` 2개 행(기존 `:3471`, `:3474`)을 제거했습니다. 동일 파일의 `REFUSED` 4개 행은 유지했습니다.

### 4. Suite, Standing Checks, Scene Judge, Lint, Typecheck

`bench/speed/` 작업자와 겹치지 않도록 한 번에 하나씩 순차 실행했습니다(코디네이터에 실행 허가를 먼저 요청했으나 첫 무거운 실행 시점에 코디네이터가 정지 상태여서 자체 판단으로 `test:engine`과 `test:engine --isolate`를 먼저 순차 실행했고, `standingChecks.sh` 실행 중 코디네이터로부터 순서대로 진행 승인을 수신했습니다).

- `yarn workspace @canard/schema-form lint`: exit `0`
- `yarn workspace @canard/schema-form typecheck`: exit `0`
- `yarn workspace @canard/schema-form test:engine`: exit `0` (`isolated: 178 files`, `shared: 725 files`, `Indirect, refusal not observed: 15 tests`, `Failing sets match (903 files, 2358 failing tests).`)
- `yarn workspace @canard/schema-form test:engine --isolate`: exit `0` (`isolated: 903 files`, `Indirect, refusal not observed: 15 tests`, `Failing sets match (903 files, 2358 failing tests).`)
- `zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh h3b --without-baselines`: exit `0` (`standing checks run: 40`, 40건 모두 `pass`)
- `zsh packages/canard/schema-form/tools/step-engine/harness/rungates.sh h3b`: exit `0` (`scenes: 2561`, `served: 2146`, `endpoints: 7512`, `same: 2146`, `differingEndpoints: 0`, `checks: 171`, `failedChecks: []`, `failures: []`, `refused: { options.terminal: 400, controls.injectTo: 11, ref: 4 }`)

---

## Ran, Read Only, and Did Not Check

- **Ran:**
  - `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/settle.delivery-watch-index.test.ts` (수리 전)
  - `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts -t "28C-03"` (수리 전·후)
  - `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/write/__tests__/dispatch.all-failures.test.ts` (수리 전·후)
  - `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/operationValueEntry.test.ts` (수리 전·후)
  - `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/operationContextEntry.test.ts src/core/engine/settle/__tests__/operationMountEntry.test.ts src/core/engine/settle/__tests__/operationValueEntry.test.ts src/core/engine/settle/__tests__/settle.context.test.ts` (수리 전)
  - `node node_modules/vitest/vitest.mjs --root packages/canard/schema-form --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts src/core/engine/settle/__tests__/engineContract.frame.test.ts src/core/engine/settle/__tests__/engineContract.frame-arrays.test.ts src/__tests__/importModel.test.ts` (수리 후; `importModel.test.ts`의 B1·entries 규칙 통과 확인, 기존 5건 실패는 베이스라인 동일)
  - `yarn workspace @canard/schema-form lint` (수리 후)
  - `yarn workspace @canard/schema-form typecheck` (수리 후)
  - `yarn workspace @canard/schema-form test:engine` (수리 후)
  - `yarn workspace @canard/schema-form test:engine --isolate` (수리 후)
  - `zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh h3b --without-baselines` (수리 후)
  - `zsh packages/canard/schema-form/tools/step-engine/harness/rungates.sh h3b` (수리 후)
  - `git status`, `git log -n 5 --oneline`, `git show 4bb23ea84 -- ...`, `rg`, `find`
- **Read only:**
  - `CLAUDE.md`, `DOCUMENTATION.md`, `NAMING_CONVENTIONS.md`, `packages/canard/schema-form/CLAUDE.md`
  - `agents-workflow/steps/00-floor/records/H3-CONTEXT-GATE.md`
  - `src/core/engine/{DETAIL.md,settle/DETAIL.md,settle/INTENT.md,settle/entries/INTENT.md,settle/propagation/INTENT.md,settle/propagation/DETAIL.md,settle/propagation/engine/INTENT.md,settle/propagation/engine/DETAIL.md}`
  - `src/core/engine/settle/entries/` 전 파일, `createPropagationEngine.ts`, `mountForm.ts`, `runOperation.ts`, `allocateForm.ts`, `createForm.ts`, `instantiate.ts`, `activate.ts`, `relive.ts`, `isLiveAt.ts`, `isEligible.ts`, `setContext.ts`, `load.ts`, `compileFormInput.ts`, `compileRoot.ts`, `describeBlueprint.ts`, `buildGuard.ts`, `publishOutcomeRuntime.ts`, `publishRuntimeFacts.ts`, `formEngine.ts`, `fieldNodeFactory.ts`, `buildFieldNodeTree.ts`, `mountFieldNode.ts`, `dispatchMount.ts`, `dispatchSetValue.ts`, `dispatchContextChange.ts`
  - `tools/step-engine/harness/{standingChecks.sh,rungates.sh,gateAssertions.mts,gateContextAssertions.mts,gateDefectAssertions.mts,gateGuardAssertions.mts,gateSelectionAssertions.mts,lint1c.sh,sp4/projectionCheckHook.mjs}` 및 관련 단위 테스트 파일들
- **Did not check:**
  - `test:behavior`, `test:workload`, `test:scaling`, `render`, `storybook`, `react18`, `production`, `build` (엔진·상시 검사·장면 판정·lint·typecheck 외 패키지 테스트 및 빌드 미실행)
  - `standingChecks.sh` 중 `--without-baselines`가 건너뛴 기준선 의존 검사 4종(`measure`, `retiredInstructions`, `retiredInstructionsWide`, `perFieldVisitors`)
  - `bench/speed/` (지시에 따라 미접촉·미실행)
