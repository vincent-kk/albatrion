# H3. `28C-03` 문맥 게이트(`@`) 미노출 원인 진단 보고서

## One-line answer

**1. 엔진(`4bb23ea84`의 브랜치 이식에서 바뀐 `settle/entries`–`createPropagationEngine` 경계)의 결함**이다. 폼과 게이트 계산 코어는 정상이지만, `4bb23ea84`가 `attachEngineBinding`을 폼 생성 시점으로 옮기면서 `settleFieldNodeMount.ts:20`에만 `context: root.runtime.context` 전달을 추가하고 첫 연산이 마운트가 아닌 쓰기(`settleFieldNodeValue`) 경로는 빠뜨려, `createTestTree()` 직후 `root.runtime.context = { mode: 'on' }`을 대입한 첫 쓰기에서 엔진이 빈 문맥 `{}`으로 폼을 할당·평가하고 `publishRuntimeFacts`가 `root.runtime.context`까지 `{}`로 덮어쓴다.

---

## Reproduction

패키지 디렉터리(`packages/canard/schema-form`)에서 단일 테스트 파일과 상시 검사 4건을 실행해 재현했다.

```sh
node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts
```

- 결과: 종료 코드 `1`, 16건 중 8건 통과 / 8건 실패.
- 실패 8건 중 7건은 `tools/step-engine/lists/failing-tests.tsv:2728-2734`에 `REFUSED`(`gate` 6건, `ref` 1건)로 등록된 항목이고, 유일한 미등록 실패가 `28C-03`이다.
- 실패 메시지(`src/core/engine/settle/__tests__/settle.gates.test.ts:190-192`):
  - `AssertionError: expected undefined to be defined`
- 문맥 게이트 상시 검사 4건(`zsh tools/step-engine/harness/standingChecks.sh diag <name>`):
  - `gateContextAssertions`: `pass` (`standing checks run: 1`)
  - `gateContextCounts`: `pass` (`standing checks run: 1`)
  - `gateContextProof`: `pass` (`standing checks run: 1`)
  - `guardSeedAdmissionProbe`: `pass` (`standing checks run: 1`)

---

## Mechanism and fault provenance

### 1. 실행 경로와 원인 메커니즘

1. **생성 시점 바인딩이 빈 문맥 `{}`을 고정함**
   - `settle.gates.test.ts:161-174`는 `createTestTree(schema)`를 호출한다.
   - `src/core/engine/__tests__/fixtures/createTestTree.ts:34,46-47`은 `runtime.context`를 `{}`로 초기화해 루트 레코드를 만든 뒤 즉시 `attachEngineBinding(root)`를 호출한다.
   - `src/core/engine/settle/entries/utils/state/attachEngineBinding.ts:19-23`은 `createPropagationEngine(describeBlueprint(runtime.blueprint), { initialData: runtime.loadSnapshot, context: runtime.context, ... })`를 호출한다.
   - `src/core/engine/settle/propagation/engine/utils/createPropagationEngine.ts:58-72`는 스키마를 컴파일(`compileRoot.ts:65-73`에서 `contextSlot`을 생성해 `graph.contextSlots.push([$.Context, contextSlot])`에 등록하고 `resolveRead.ts:41-47`에서 `@` 읽기를 `contextSlot`으로 해석)한 뒤, `state.context`에 당시 `services.context`인 `{}`을 저장한다.
2. **테스트의 `runtime.context` 대입이 엔진에 전달되지 않음**
   - `settle.gates.test.ts:175`는 `root.runtime.context = { mode: 'on' };`을 실행한다.
   - `root.runtime`은 일반 객체(`FieldNodeRuntime`)이므로 프로퍼티 재대입이 이미 바인딩된 `FormEngine` 내부의 `state.context`를 갱신하지 못한다.
3. **비로드 첫 쓰기가 `state.context`(`{}`)로 폼 상태를 할당함**
   - `settle.gates.test.ts:176-181`은 `writeFieldNode(root, { user: null }, FieldNodeWriteKind.CallerReplace, WriteOption.Overwrite)`를 호출한다.
   - `src/core/engine/__tests__/fixtures/writeSettlementFixture.ts:21-23`은 `kind !== FieldNodeWriteKind.Load`이므로 `settleFieldNodeValue`를 호출한다.
   - `src/core/engine/settle/entries/utils/inputs/settleFieldNodeMount.ts:20`은 `load` 연산에 `{ ..., context: root.runtime.context }`를 실어 보내지만, `src/core/engine/settle/entries/utils/inputs/settleFieldNodeValue.ts:31-48`과 `src/core/engine/settle/entries/utils/state/runEngineOperation.ts:21-28`은 `root.runtime.context`를 전달하거나 동기화하지 않는다.
   - `createPropagationEngine.ts:110-118`은 첫 연산이 `OPERATION_KIND_LOAD`가 아닐 때 `allocateForm(state.compiled.graph, { [$.Context]: state.context }, undefined, state.guard)`를 호출해 초기 `Form`을 만든다.
   - `src/core/engine/settle/propagation/operation/utils/allocateForm.ts:93-94`는 `form.stored[slot] = form.solved[slot] = context?.[name]`을 실행하므로 `form.solved[contextSlot]`에 `{ mode: 'on' }` 대신 `{}`이 들어간다.
4. **게이트 판정, `@` 읽기, `guarded` 부재, 문맥 덮어쓰기**
   - `src/core/engine/settle/propagation/graph/utils/compileFormInput/utils/compileSelectionField/bindGateOccurrence.ts:32,78-82`가 컴파일한 게이트 조건(`@ && @.mode === "on"`)은 `Solve` 중 `applySelectedGate` (`src/core/engine/settle/propagation/solve/utils/selection/applySelectedGate.ts:35-54`)에서 결정된다.
   - `graph.readConsumed` (`readConsumed.ts:13-18`, `readBoundFacts.ts:8-20`)는 `readOutput(form, instanceMap[contextSlot])` → `readView(form, id, form.solved[id])` (`readView.ts:15-22`, `parent[contextSlot] === -1`이므로 `form.solved[contextSlot]` 그대로 반환)를 통해 `@` 값으로 `{}`을 읽는다.
   - `evaluateCondition.ts:15-16`이 `@ && @.mode === "on"`을 `false`로 판정하고 `applySelection.ts:23-39` / `settleSelectedFacts.ts:15-29`가 `user.allOf[0]` 기여를 선택하지 않으므로, `admitSubtree.ts:16-24`의 생존 자식 목록에 `guarded`가 포함되지 않는다.
   - 첫 쓰기 커밋 후 `publishOperationOutcome.ts:29-34` → `src/core/engine/settle/publish/utils/outcome/utils/publishRuntimeFacts.ts:14`의 `if (isContextObject(context)) runtime.context = context;`가 `engine.context`(`{}`)로 `root.runtime.context`를 다시 덮어쓴다.
   - 이어지는 `settle.gates.test.ts:182-187`의 `CallerPartial / Merge` 쓰기 `{ user: { mode: 'off' } }`는 `/user`의 `source`와 `extras`를 `{ mode: 'off' }`로 갱신하지만 `form.solved[contextSlot]`은 여전히 `{}`이므로 `user.__childrenByName__.guarded`는 계속 `undefined`다.

### 2. 결함의 출처 (`tools/step-engine/settle/` vs `4bb23ea84` vs `e4eefcdd3` vs 이후 커밋)

- **원인은 `4bb23ea84`(이 브랜치로 엔진을 옮긴 커밋)이다.**
  - **이동 전 원본(`tools/step-engine/settle/` 및 `8929574d1`):**
    - `tools/step-engine/settle/entries/utils/state/readEngineBinding.ts:15-16`은 첫 진입 호출 때 `if (state === undefined) return attachEngineBinding(root, root.runtime.loadSnapshot);`으로 지연 바인딩을 수행했고, `tools/step-engine/settle/entries/utils/inputs/settleFieldNodeMount.ts:17-18`의 `load` 입력에는 `context` 필드가 없었다(`8929574d1`의 `createTestTree.ts`, `attachRecordSettlement.ts`, `runRecordOperation.ts`도 동일하게 첫 연산 시점에 `runtime.context`를 읽었음).
  - **커밋 `4bb23ea84`의 변경:**
    - 미지원 폼을 생성 시점에 거부하기 위해 `attachEngineBinding(root)`를 `fieldNodeFactory.ts:260`과 `createTestTree.ts:47`로 앞당겼고, 이로 인해 `createTestTree()` 뒤에 `root.runtime.context = ...`를 적던 마운트 테스트를 살리려고 `settleFieldNodeMount.ts:20`에는 `context: root.runtime.context` 전달을 새로 추가했다. 그러나 첫 연산이 마운트가 아닌 `settleFieldNodeValue` 경로에는 같은 처리를 두지 않았다.
  - **커밋 `e4eefcdd3` 및 이후 커밋(`git log e4eefcdd3..HEAD -- src/core/engine`):**
    - `e4eefcdd3`은 `hasCompleteExpressionReads.ts`만 복원해 `@ && @.mode === "on"`을 `gate` 거부에서 통과시켰을 뿐이며(`28C-03`의 기존 결함을 드러낸 계기), 이후 커밋 8건(`8e581f931`..`e6eb2b102`)은 상수·이름 정리, winglet 교체, 큐 재구성, 테스트 그룹 스크립트로 본 결함과 무관하다.

---

## Reference interpreter, scene judge, and standing checks

- **독립 참조 인터프리터 (`src/core/engine/__tests__/step-reference/step.ts`, `settleInput.ts:154-159`):**
  - `stepInput`은 `kind: 'load'`나 `kind: 'context'`에서만 `operation.context`를 설치하고 일반 쓰기에서는 `previous?.context ?? {}`를 유지한다.
  - `{ kind: 'load', value: undefined, context: { mode: 'on' } }` → `{ path: '', value: { user: null } }` → `{ path: '', merge: true, value: { user: { mode: 'off' } } }` 순서로 실행한 결과, 최종 생존 경로는 `['', '/user', '/user/guarded']`, `/user` 읽기의 `value`/`output`/`keptSource`는 `{ mode: 'off' }`로 **테스트의 기대값과 완전히 일치한다**.
- **엔진 직접 대조:**
  - `createTestTree(schema)` 뒤 `settleFieldNodeContext(t2.root, { mode: 'on' })` 또는 `root.runtime.context = { mode: 'on' }` 후 `settleFieldNodeMount`를 거쳐 같은 두 쓰기를 실행하면 `user.source` = `{ mode: 'off' }`, `user.extras` = `{ mode: 'off' }`, `user.__childrenByName__.guarded.isActive === true`가 된다.
- **장면 판정(`tools/step-engine/judge/scenes.mjs`, `tools/step-engine/judge/gates-def/run.mts`) 및 상시 검사 4건:**
  - `scenes.mjs`에는 문맥(`@`)을 읽는 장면이 0건이며 모든 장면이 문맥 없는 `load(data)`로 시작한다.
  - 허용된 문맥 게이트는 상시 검사 `gateContextAssertions.mts`(KA1, KD8, KL2, KO1, KO2), `gateContextCounts.mts`, `gateContextProof.mts`, `guardSeedAdmissionProbe.mts`가 검증하며, 이 검사들은 모두 `buildFieldNodeTree({ context })` + `mountFieldNode` + `setContext`/`applyAction` 경로를 사용해 4건 모두 통과한다.

---

## Other tests affected by the same cause

`src/` 전체에서 `active: ...@` 게이트와 `runtime.context = ...` 대입을 검색하고 `tools/step-engine/lists/failing-tests.tsv`와 대조했다.

### 동일 원인(`runtime.context = ...` 직접 대입 후 비로드 첫 쓰기)에 영향받는 테스트

| 파일 | 대입·호출 방식 | 현재 상태 | 비고 |
| --- | --- | --- | --- |
| `src/core/engine/settle/__tests__/settle.gates.test.ts:175` | `createTestTree` → `runtime.context = ...` → `writeFieldNode` | **미등록 실패** (`expected undefined to be defined`) | 본 진단 대상 (`28C-03`) |
| `src/core/engine/write/__tests__/dispatch.all-failures.test.ts:140` | `createDispatchTree` → `runtime.context = ...` → `dispatchSetValue` | `failing-tests.tsv:3471,3474` `OBSERVATION 00` (`derived`, `visible`) / `:3473` `REFUSED gate 01` (`unsetOnInactive`) | 동일 원인이 `OBSERVATION 00`으로 이미 기록됨; `unsetOnInactive`는 `@.fail("a")` 호출이 열리면 같은 문제 노출 |
| `src/core/engine/write/__tests__/dispatch.gate-failures.test.ts:157` | `createDispatchTree` → `runtime.context = ...` → `dispatchSetValue` | `failing-tests.tsv:3481-3482` `REFUSED overlay 03`, `REFUSED gate 01` | 01단계에서 `@.fail()`이 열리면 동일 원인으로 실패 예정 |
| `src/core/engine/settle/__tests__/settle.array-scaling.test.ts:81` | `createTestTree` → `runtime.context = ...` → `writeSettlementFixture` | `failing-tests.tsv:2375` `REFUSED gate 01` (`(@).observe((#))`) | 01단계에서 `@` 호출이 열리면 동일 원인으로 실패 예정 |
| `src/core/engine/settle/__tests__/operationContextEntry.test.ts:52` | `createDispatchTree` → `runtime.context = initial` → `dispatchSetValue` | `failing-tests.tsv:1960` `OBSERVATION 00` (`committed field memory`) | 첫 `dispatchSetValue`가 `{ label: 'old' }` 대신 `{}`으로 실행됨(`DisableAutomaticWrites`라 출력 단언에서는 가려짐) |
| `src/core/engine/settle/__tests__/settle.delivery-watch-index.test.ts:63` | `createTestTree` → `runtime.context = { version: 1 }` → `writeFieldNode` → `changeFieldNodeContext` | **통과 (오염 은폐)** | 첫 `writeFieldNode`가 `{ version: 1 }`을 `{}`로 덮어쓰나 직후 `changeFieldNodeContext({ version: 2 })`만 단언해 통과 |

### 그 밖의 문맥 게이트(`@`) 테스트 요약

- `runtime.context = ...` 뒤 `loadFieldNodeAtMount` / `settleFieldNodeMount` / `dispatchMount`를 호출하는 17개 파일(`settle.controls-context.test.ts`, `settle.error-gate-exits.test.ts`, `settle.gate-result-reuse.test.ts`, `settle.selection-switch-outputs.test.ts`, `settle.exit-layers.test.ts`, `operationDiagnostics.test.ts`, `batchFailures.test.ts` 등)과 `fieldNodeFactory(..., { context })` + `setContext`를 쓰는 `settle.context.test.ts`(5건 중 3건 통과, 2건은 `resetInteraction`/`fields`로 `REFUSED`)·`surface.onInactive.test.ts`(문맥 종료 테스트 통과)는 본 원인의 영향을 받지 않는다.
- `settle.presence-context-change.test.ts`, `settle.presence-readers.test.ts`, `settle.presence-star-name.test.ts`는 괄호 문맥 표현식 `(@).on`이 `hasCompleteExpressionReads`에서 아직 거절되므로 `REFUSED gate 01` 상태이며, `mountPresenceTree.ts:18`이 `dispatchMount`를 호출하므로 본 결함과는 무관하다.

---

## Fix specification (and design decision point)

`DECISIONS.md`와 `MODEL.md`는 생성 시점 `context` 전달과 공개 `setContext` 연산만 규정하며, `attachEngineBinding` 이후 첫 연산 전에 내부 `root.runtime.context`를 직접 재대입했을 때 엔진이 이를 동기화해야 하는지는 명시하지 않는다. 수리 방향은 아래 둘 중 하나를 선택해야 한다.

### 선택지 A (권장): `settle/entries`–`createPropagationEngine` 경계에서 첫 연산까지 `runtime.context` 동기화 (`settleFieldNodeMount.ts:20`과 일관화)

- **위치:**
  - `src/core/engine/settle/types/engineContract/formEngine.ts` (`OperationInput` 중 비로드 첫 연산이 될 수 있는 `write` / `update` / `array`, 또는 `FormEngine`의 선택적 초기 문맥 동기화)
  - `src/core/engine/settle/entries/utils/state/runEngineOperation.ts:21-28`
  - `src/core/engine/settle/propagation/engine/utils/createPropagationEngine.ts:110-118`
- **내용:**
  - 아직 첫 연산이 실행되지 않아 `state.form === undefined`인 동안(`runtime.commitNumber === undefined`이고 `operation.kind !== 'load' && operation.kind !== 'context'`), `runEngineOperation`이 `runtime.context`를 엔진에 함께 전달해 `createPropagationEngine.operate`가 `allocateForm`을 호출하기 전에 `state.context`를 `runtime.context`로 맞춘다(`settleFieldNodeMount.ts:20`이 `load`에서 이미 하는 것과 동일한 동작).
  - 첫 연산이 끝나 `state.form`이 할당된 이후에는 기존 모델(`MODEL.md:96`)대로 `settleFieldNodeContext`(`setContext`)만 문맥을 변경한다.
- **이점:** `28C-03` 테스트 본문을 고치지 않고 통과시키며, `dispatch.all-failures.test.ts`의 `OBSERVATION 00` 2건과 `settle.delivery-watch-index.test.ts`의 잠재 오염, 앞으로 열릴 `dispatch.gate-failures.test.ts`·`settle.array-scaling.test.ts`를 함께 해소한다.

### 선택지 B: `OBSERVATION 00` 기준에 맞춰 테스트 픽스처만 수정

- **위치:** `src/core/engine/settle/__tests__/settle.gates.test.ts:175` (및 동일 패턴 5개 테스트 파일)
- **내용:** 엔진은 그대로 두고, `root.runtime.context = { mode: 'on' }` 대신 `settleFieldNodeContext(root, { mode: 'on' })` (또는 `settleFieldNodeMount` 선행)를 호출하도록 픽스처를 바꾼다. `TRIAGE-OTHER.md:14`와 `failing-tests.tsv:3471,3474`의 기존 `OBSERVATION` 판정과 일관되지만, `settleFieldNodeMount.ts:20`이 `root.runtime.context`를 읽는 동작과의 비대칭은 남는다.

### 검증 체크

- **수리 전 실패 / 수리 후 통과 확인:**
  - `node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts -t "28C-03"`
  - (선택지 A 시) `node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/write/__tests__/dispatch.all-failures.test.ts` 내 `derived` / `visible` 2건 변화 확인
- **회귀·정책 검증:**
  - `yarn test:engine`
  - `zsh tools/step-engine/harness/standingChecks.sh <label> --without-baselines`
  - `zsh tools/step-engine/harness/rungates.sh <label>`
  - `yarn lint`, `yarn typecheck`

---

## Ran, read only, and did not check

- **Ran:**
  - `node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts` (16건 중 8건 통과, 8건 실패, `28C-03`에서 `expected undefined to be defined` 재현)
  - `zsh tools/step-engine/harness/standingChecks.sh diag {gateContextAssertions,gateContextCounts,gateContextProof,guardSeedAdmissionProbe}` (4건 모두 `pass`)
  - `node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/settle/__tests__/settle.context.test.ts src/core/engine/settle/__tests__/activeAliases.round-three.8.test.ts src/core/engine/settle/__tests__/settle.presence-context-change.test.ts`
  - `node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/surface/__tests__/surface.onInactive.test.ts`
  - `$TMPDIR` 임시 스크립트(`node --import tsx`)로 `step-reference`의 `step(...)`과 엔진(`settleFieldNodeContext` / `settleFieldNodeMount` 경로 포함)의 `28C-03` 출력 대조 후 스크립트 삭제
  - `git log`, `git show`, `rg`, Python 대조 스크립트로 이력(`4bb23ea84`, `8929574d1`, `e4eefcdd3`, `e4eefcdd3..HEAD`)과 `failing-tests.tsv` 교차 집계 확인
- **Read only:**
  - `CLAUDE.md`, `DOCUMENTATION.md`, `NAMING_CONVENTIONS.md`, 패키지 `CLAUDE.md`, `AGENTS.md`
  - `agents-workflow/steps/00-floor/{README.md,records/H1c-APPLY.md,records/A1-CAUSE.md,records/A-PROGRESS.md,records/TRIAGE-OTHER.md,records/failing-tests.md}`, `agents-workflow/behavior/DECISIONS.md`, `src/core/engine/assets/MODEL.md`, `src/core/engine/DETAIL.md`, `src/core/engine/settle/{DETAIL.md,entries/DETAIL.md}`
  - `src/core/engine/settle/` 내 `attachEngineBinding.ts`, `readEngineBinding.ts`, `runEngineOperation.ts`, `settleFieldNodeMount.ts`, `settleFieldNodeValue.ts`, `settleFieldNodeContext.ts`, `settleFieldNodeFormReset.ts`, `settleFieldNodeSubtreeReset.ts`, `createPropagationEngine.ts`, `mountForm.ts`, `runOperation.ts`, `compileRoot.ts`, `resolveRead.ts`, `allocateForm.ts`, `installContext.ts`, `setContext.ts`, `bindSelectionGate.ts`, `bindGateOccurrence.ts`, `evaluateCondition.ts`, `applySelectedGate.ts`, `applySelection.ts`, `decide.ts`, `readConsumed.ts`, `readBoundFacts.ts`, `readOutput.ts`, `readView.ts`, `settleSelectedFacts.ts`, `admitSubtree.ts`, `publishOperationOutcome.ts`, `publishRuntimeFacts.ts`
  - `tools/step-engine/settle/` 내 `attachEngineBinding.ts`, `readEngineBinding.ts`, `settleFieldNodeMount.ts`, `settleFieldNodeValue.ts`, `settleFieldNodeContext.ts`, `createPropagationEngine.ts`
  - `tools/step-engine/harness/{gateContextAssertions,gateContextCounts,gateContextProof,guardSeedAdmissionProbe}.mts`, `tools/step-engine/judge/{scenes.mjs,gates-def/run.mts,gates-def/engines.mts}`
  - `src/core/engine/__tests__/step-reference/{step.ts,settleInput.ts,types.ts}`, `createTestTree.ts`, `createDispatchTree.ts`, `writeSettlementFixture.ts`, `src/core/surface/utils/fieldNodeFactory.ts`, `src/core/engine/record/types/runtime.ts`, 및 본문 표에 언급한 문맥 테스트 파일들
- **Did not check:**
  - `yarn test:engine` 전체 실행(다른 작업자의 `bench/speed/` 작업 간섭 방지 지시에 따라 미실행)
  - `rungates.sh`, `standingChecks.sh --without-baselines` 전체, `yarn test`, `yarn lint`, `yarn typecheck`
  - 어떤 코드·테스트·기대 실패 목록 파일도 수정하지 않음
