# A1 원인 분석 및 수리 보고서

## 요약

실패한 상시 검사 4건(`gateContextProof`, `guardSeedAdmissionProbe`, `gateContextAssertions`, `gateContextCounts`)의 원인은 **단일 원인(적용 손실, application loss)**입니다.

1. **원인**: v2 엔진을 `8929574d1` 위에 적용하는 커밋(`4bb23ea84`)에서, 저장소 밖 연구(`gates-b6`, `agents-workflow/records/HISTORY-OUTSIDE.md:1275`)가 `core-m1/p5/replaced/hasCompleteExpressionReads.mts`에 반영했던 **정적 컨텍스트(`@`) 멤버 체인 판정**이 `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts`로 이식되지 않았습니다.
2. **동작 경로**:
   - `JSON_POINTER_PATH_REGEX`(`src/core/engine/blueprint/utils/expressions/regex.ts:94`)는 `@.enabled`에서 `@`만 일치시키고 `.enabled`는 JavaScript 접근으로 남깁니다.
   - `hasCompleteExpressionReads`(`src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts:24`)는 `replaceExpressionPaths(source, () => '0')` 결과에 대해 `ALLOWED_EXPRESSION_CHARACTERS = /^[\s\d.()+\-*/%<>=!&|?:~]*$/`를 검사하므로, `'0.enabled === 0'`에 남은 식별자 문자 `enabled` 때문에 `false`를 반환했습니다.
   - 이로 인해 `compileBlueprintExpressions.ts:121-125`가 `hasCompleteReads`를 `false`로 고정하고, `describeExpression.ts:22`가 `exhaustive: false`를 전달하며, `readUnsupportedGate.ts:15`와 `readSelectionGateFeature.ts:10`이 컨텍스트 조건 게이트를 `gate`로 거부했습니다.
3. **가설 판정**: "엔진을 폼 구성 시점에 컴파일하게 되면서 그 시점에 없는 폼 컨텍스트에 의존하는 폼을 거부하게 됐다"는 가설은 **기각**됩니다. `attachEngineBinding.ts:20`은 구성 시점에도 `context: runtime.context`를 전달하며, 거부는 컨텍스트 값의 유무가 아니라 `hasCompleteExpressionReads`가 정적 `@` 멤버 체인에 `false`를 반환해 `exhaustive: false`가 된 데서 발생합니다(실제로 폼을 구성하지 않는 `gateContextProof.mts`부터 동일 원인으로 실패했습니다).

---

## 상시 검사 4건별 원인·근거·분류

### 1. `gateContextProof`

- **분류**: 적용 손실 (application loss)
- **근거**:
  - `tools/step-engine/harness/gateContextProof.mts:4-13`은 `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts`를 직접 가져와 `@.enabled === true` 등 허용 5건에 대해 `true`, `@.decide()` 등 거절 10건에 대해 `false`를 검증합니다.
  - 수리 전 실행(`zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh a1_diag gateContextProof`):
    - 결과: `gateContextProof FAIL (.../a1_diag-standing/gateContextProof.log)`
    - 로그: `AssertionError [ERR_ASSERTION]: @.enabled === true` (`false !== true`, `gateContextProof.mts:13:11`).
  - `git show 8929574d1:...hasCompleteExpressionReads.ts`와 `git show archive/settlement-engine-before-rebuild:...hasCompleteExpressionReads.ts`, `git show archive/settlement-engine-step-model:...hasCompleteExpressionReads.ts`는 모두 수정 전 본문과 동일하며, `agents-workflow/records/HISTORY-OUTSIDE.md:1275`와 `agents-workflow/steps/00-floor/records/VERIFY.md:23`에서 이 변경이 저장소 밖 작업의 `core-m1/p5/replaced/hasCompleteExpressionReads.mts`에 있었음을 확인했습니다.

### 2. `guardSeedAdmissionProbe`

- **분류**: 적용 손실 (application loss)
- **근거**:
  - `tools/step-engine/harness/guardSeedAdmissionProbe.mts:7-16`은 `workload(seed)`(`tools/step-engine/core-m1/p5/trace-gate-workload.mts:51,54,58`)의 스키마를 `blueprint` → `describeBlueprint` → `compileRoot(input, true)`로 검증합니다. 해당 스키마의 `#/properties/labels/items/controls/active`, `#/properties/rows/items/controls/active`, `#/properties/box/controls/active`는 모두 `'@.enabled === true'`입니다.
  - `compileBlueprintExpressions.ts:124` → `describeExpression.ts:22`가 `exhaustive: false`를 만들고, `readUnsupportedGate.ts:15`가 `!gate.condition.expression.exhaustive`로 `gate` 거부를 반환합니다.
  - 수리 전 실행(`zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh a1_diag guardSeedAdmissionProbe`):
    - 결과: `guardSeedAdmissionProbe FAIL (.../a1_diag-standing/guardSeedAdmissionProbe.log)`
    - 로그(seed 1, 2, 3, 5, 7 동일): `{"seed":1,"gated":"gate","unproven":{"#/properties/labels/items/controls/active":[{"context":true}],"#/properties/rows/items/controls/active":[{"context":true}],"#/properties/box/controls/active":[{"context":true}]}}` 및 `AssertionError` (`standingChecks.sh` Python 단언 실패).

### 3. `gateContextAssertions`

- **분류**: 적용 손실 (application loss)
- **근거**:
  - `tools/step-engine/harness/gateContextAssertions.mts:19-20,34`는 `controls: { active: '@.enabled === true' }`를 가진 스키마로 `buildFieldNodeTree`를 호출합니다.
  - `fieldNodeFactory.ts:246` → `attachEngineBinding.ts:18-27` → `createPropagationEngine` → `compileRoot` → `readUnsupportedGate.ts:15`에서 `exhaustive: false`로 인해 `engine.unsupported = 'gate'`가 반환되어 구성 시점에 `JSONSchemaError`를 던집니다.
  - 수리 전 실행(`zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh a1_diag gateContextAssertions`):
    - 결과: `gateContextAssertions FAIL (.../a1_diag-standing/gateContextAssertions.log)`
    - 로그: `JSON_SCHEMA_ERROR: gate at #; not served by the engine yet` (`details: { schemaPath: '#', refusal: 'gate', guidance: 'not served by the engine yet' }`).

### 4. `gateContextCounts`

- **분류**: 적용 손실 (application loss)
- **근거**:
  - `tools/step-engine/harness/gateContextCounts.mts:23-25`는 `controls: { active: '@.enabled === true' }`를 포함한 너비 64/256/1,024 폼으로 `buildFieldNodeTree`를 호출합니다.
  - `gateContextAssertions`와 동일한 경로(`attachEngineBinding.ts:24`)에서 `gate` 거부가 발생했습니다.
  - 수리 전 실행(`zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh a1_diag gateContextCounts`):
    - 결과: `gateContextCounts FAIL (.../a1_diag-standing/gateContextCounts.log)`
    - 로그: `JSON_SCHEMA_ERROR: gate at #; not served by the engine yet` (`gateContextCounts.mts:25:18`).

---

## 수리 내역

저장소 이력에 남아 있던 외부 연구 원본(`272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`)을 `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts`로 복원했습니다. `src/core/engine/blueprint/utils/expressions/replaceExpressionPaths.ts`의 이전 수정은 완전히 되돌려 변경 사항이 없습니다(`git diff` 비어 있음).

| 파일 | 변경 내용 및 적응 사유 |
|---|---|
| `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts` | `272b0226d` 원본 본문과 주석(`\u0000`/`\u0001` 표식, `CONTEXT_OR_STRING`, `[<>]{2,3}=`)을 로직 변경 없이 복원. 새 위치의 컴파일·정적 검사 규칙에 맞춰 `tsconfig` 대상 `lib`에 없는 `.replaceAll(PATH_READ, '0')`만 `PATH_READ_PATTERN` 정규식 치환으로 바꾸고, `pointerIsolation.test.ts`의 변수명 규약(`raw literal operator comparison`)에 따라 콜백 매개변수명을 `read`로 변경 |
| `src/core/engine/blueprint/utils/expressions/replaceExpressionPaths.ts` | 변경 없음(이전 수정 원복 완료) |
| `src/core/engine/blueprint/compileBlueprintExpressions/__tests__/hasCompleteExpressionReads.test.ts` | 정적 `@` 멤버 체인 허용 및 호출·계산 키·대입·증감·주변 이름 거절 회귀 테스트 유지(원본 복원 후 수정 없이 전량 통과) |

- 독립 검토 지적(소견 3)을 반영해 `CONTEXT_READ`, `PATH_READ`, `PATH_READ_PATTERN` 세 표식에 각각의 역할 주석을 분리해 달았습니다.

---

## 검증 결과

원본 복원 및 최종 적응 후 실행한 결과입니다.

- **개별 상시 검사 4건 (`zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh a1orig <probe>`)**:
  - `gateContextProof`, `guardSeedAdmissionProbe`, `gateContextAssertions`, `gateContextCounts`: **4건 모두 통과** (`standing checks run: 1`).
- **상시 검사 전체 (`zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh a1orig --without-baselines`)**:
  - 종료 코드 0, 실행 40건 중 **40건 모두 통과** (`standing checks run: 40`).
  - 기준선 비교가 필요한 `measure`, `retiredInstructions`, `retiredInstructionsWide`, `perFieldVisitors` 4건은 `--without-baselines` 옵션으로 제외됨(항목 A3 대상).
- **장면 판정 (`zsh packages/canard/schema-form/tools/step-engine/harness/rungates.sh a1orig`)**:
  - 종료 코드 0.
  - 제공 장면 `2,146` / 끝점 `7,512` / 차이 `0`, 명시 검사 `171`건 실패 `0`.
  - 거부 건수 변화 없음: `options.terminal: 400`, `controls.injectTo: 11`, `ref: 4`.
- **타입 검사 (`yarn workspace @canard/schema-form typecheck`)**:
  - 종료 코드 2, 기존 진단 3개 그대로(`src/__tests__/agents-examples/plugin-packages.test.tsx:19`, `:54`, `src/core/engine/validation/__tests__/validation.plugin-retry.test.ts:24`), 신규 진단 0개.
- **린트 (`yarn workspace @canard/schema-form lint`)**:
  - 종료 코드 0, 출력 없음.
- **`src/core/engine/blueprint` 테스트 (`yarn workspace @canard/schema-form test --run src/core/engine/blueprint`)**:
  - 140개 파일 중 **121개 파일(962건) 통과**(신규 `hasCompleteExpressionReads.test.ts` 2/2 및 `utils/expressions/__tests__/` 포함), 19개 파일(43건) 실패. 실패한 19개 `(project, file)` 쌍은 모두 `tools/step-engine/lists/failing-tests.tsv`에 이미 등록된 항목이며 미등록 신규 실패는 0건입니다.
- **`src/__tests__/pointerIsolation.test.ts`**:
  - 기존 `core/engine/settle/...` 위반 34건 외 `hasCompleteExpressionReads.ts` 위반 0건 확인.

---

## `tools/step-engine/lists/failing-tests.tsv` 영향 (A2 재실행 대상)

`tools/step-engine/lists/failing-tests.tsv` 전체에서 `refusal name == gate`인 행은 다음과 같습니다.

- `REFUSED` (`gate`): 250개 파일, 925행
- `REFUSED-INDIRECT` (`gate`): 30개 파일, 167행 (합계 277개 고유 파일)

이 중 소스 자체에 정적/선택적 컨텍스트 멤버 접근 패턴(`@.`, `@?.`, `@[`)을 직접 포함하는 `gate` 거부 파일은 **30개(123행: `REFUSED` 95행, `REFUSED-INDIRECT` 28행)**이며, A2에서 우선 재실행 대상으로 분류합니다. (공유 픽스처를 통해 간접적으로 `@.` 게이트를 사용하는 파일이 있을 수 있으므로, 아래 30개 외의 `REFUSED`·`REFUSED-INDIRECT` `gate` 파일도 A2에서 함께 재실행해야 합니다.)

- `src/__tests__/e2e/expressionContextAccess.test.tsx` (`REFUSED-INDIRECT=6`)
- `src/__tests__/e2e/expressionMountFailure.test.tsx` (`REFUSED-INDIRECT=4`)
- `src/__tests__/e2e/refDependencyLifecycle.round-two.test.tsx` (`REFUSED=2`)
- `src/__tests__/e2e/terminal-root-errors.render.test.tsx` (`REFUSED=2`)
- `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` (`REFUSED=2, REFUSED-INDIRECT=4`)
- `src/core/engine/__tests__/differential-probe/modelOrders.test.ts` (`REFUSED=7`)
- `src/core/engine/__tests__/step-reference/engine-readings/declarationFailures.test.ts` (`REFUSED=15`)
- `src/core/engine/__tests__/step-reference/engine-readings/departureResolverContext.test.ts` (`REFUSED=6`)
- `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.render.test.tsx` (`REFUSED=6, REFUSED-INDIRECT=2`)
- `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts` (`REFUSED=5`)
- `src/core/engine/settle/__tests__/operationContextEntry.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/__tests__/operationGeneratedContexts.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/__tests__/readings/equationGraph.test.ts` (`REFUSED=3`)
- `src/core/engine/settle/__tests__/readings/heldLoopKinds.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/__tests__/settle.array-declarations.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/__tests__/settle.context.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/__tests__/settle.derive-selection.test.ts` (`REFUSED=9`)
- `src/core/engine/settle/__tests__/settle.error-gate-exits.test.ts` (`REFUSED=2`)
- `src/core/engine/settle/__tests__/settle.exit-layers.test.ts` (`REFUSED=6`)
- `src/core/engine/settle/__tests__/settle.gate-result-reuse.test.ts` (`REFUSED=3`)
- `src/core/engine/settle/__tests__/settle.gates.test.ts` (`REFUSED=7`)
- `src/core/engine/settle/__tests__/settle.pending-exit-key.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/__tests__/settle.scoped-condition-reports.test.ts` (`REFUSED=2`)
- `src/core/engine/settle/__tests__/settle.selection-switch-outputs.test.ts` (`REFUSED=2`)
- `src/core/engine/settle/__tests__/settle.write-failures-and-deliveries.test.ts` (`REFUSED=1`)
- `src/core/engine/settle/publish/__tests__/operationDiagnostics.test.ts` (`REFUSED=2`)
- `src/core/engine/write/__tests__/dispatch.all-failures.test.ts` (`REFUSED=2`)
- `src/core/engine/write/__tests__/dispatch.gate-failures.test.ts` (`REFUSED=1`)
- `src/core/surface/__tests__/surface.onInactive.test.ts` (`REFUSED=4`)
- `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` (`REFUSED-INDIRECT=12`)

---

## 실행·열람·미확인 구분

- **직접 실행한 것**:
  - 수리 전: `standingChecks.sh a1_diag {gateContextAssertions,gateContextCounts,gateContextProof,guardSeedAdmissionProbe}`, `hasCompleteExpressionReads.test.ts` (실패 재현).
  - 원본 복원 후: `standingChecks.sh a1orig {gateContextProof,guardSeedAdmissionProbe,gateContextAssertions,gateContextCounts}`, `standingChecks.sh a1orig --without-baselines` (40/40 통과), `rungates.sh a1orig` (2,146 / 7,512 / 0, 거부 400 / 11 / 4), `yarn workspace @canard/schema-form typecheck` (기존 3건), `yarn workspace @canard/schema-form lint` (통과), `yarn workspace @canard/schema-form test --run src/core/engine/blueprint` (121/140 파일 통과, 실패 19파일은 전부 `failing-tests.tsv` 기등록), `src/__tests__/pointerIsolation.test.ts` (수정 파일 위반 0건), `failing-tests.tsv` 집계 Python 스크립트.
- **읽기만 한 것**:
  - `272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`, `8929574d1`, `archive/settlement-engine-before-rebuild`, `archive/settlement-engine-step-model`의 `hasCompleteExpressionReads.ts` 및 `regex.ts` (`git show`).
  - `agents-workflow/records/HISTORY-OUTSIDE.md`, `agents-workflow/steps/00-floor/README.md`, `records/{CUT-REPORT,DEFECTS-REPORT,LAYOUT-REPORT,VERIFY,A-PROGRESS}.md`, `src/core/engine/assets/MODEL.md`, `agents-workflow/behavior/DECISIONS.md`, `src/core/engine/settle/` 내 `attachEngineBinding.ts`, `compileRoot.ts`, `readUnsupportedGate.ts`, `readSelectionGateFeature.ts`, `describeExpression.ts`, `trace-gate-workload.mts`.
- **확인하지 않은 것**:
  - 전체 테스트 스위트(`yarn workspace @canard/schema-form test --run`) — 지시대로 실행하지 않음(항목 A4 담당).
  - 기준선 필요 상시 검사 4건(`measure`, `retiredInstructions`, `retiredInstructionsWide`, `perFieldVisitors`) — `--without-baselines`로 제외됨(항목 A3 담당).
  - `build` / `build:verify:types` 및 `failing-tests.tsv`에 속한 개별 `REFUSED`·`REFUSED-INDIRECT` 파일들의 실제 재실행(항목 A2 담당).

## 독립 검토 (Cursor)

**판정: FAIL.** 원인 설명과 원본 복원의 충실도, 상시 검사 4건의 수리 전후 동작은 보고서와 맞습니다. 실패로 적은 항목은 원본 `272b0226d`와 같은 증명 한계 두 가지와, 적응으로 새로 생긴 상수에 문서 주석이 없는 것입니다. 증명 함수의 허용 문자 목록을 이번 수리에서 좁히거나 넓히지 않는 쪽을 권합니다. 주석만 나누면 됩니다.

임시 스크립트에서 원본 본문(`replaceAll`, 콜백 매개변수 `path`)을 현재 트리의 `replaceExpressionPaths`와 함께 실행했습니다. 아래에 적은 입력 전부에서 현재 함수와 반환값이 같았습니다. 따라서 증명 구멍은 이번 적응이 만든 차이가 아닙니다.

### 발견

1. **원본에서 물려받음. 문법적으로 성립하지 않는 식을 증명이 true로 받아들입니다.** `hasCompleteExpressionReads.ts:31`의 허용 문자는 `?.`와 숫자를 포함합니다. 선택적 체인이 이름에서 멈추면 그 잔여가 그대로 남습니다.
   - 입력 `@?.5`. 반환 `true`. 치환 골격 `0?.5`. `new Function('dependencies', 'return !!(dependencies[0]?.5)')`는 `Unexpected token ')'`로 실패했습니다.
   - 입력 `@.a?.5`. 반환 `true`. 골격 `0?.5`. 같은 방식으로 컴파일하면 같은 구문 오류입니다.
   - 입력 `@.a[0]!(1)`. 반환 `true`. 골격 `0!(1)`. 컴파일 오류는 `Unexpected token '!'`입니다. 호출 검출(`hasCompleteExpressionReads.ts:28`)은 숫자, 점, 닫는 괄호 바로 뒤의 `(`만 보므로, 그 사이의 `!`를 통과시킵니다.
   - 같은 철자라도 콜론이 있으면 유효한 삼항 연산입니다. `@?.5:0`과 `@.a?.5:0`은 `true`이고 `new Function`으로 컴파일됩니다. `@.a?.5:0`은 `(@.a) ? .5 : 0`입니다. `@.a ? .5 : 0`도 `true`이고 컴파일됩니다.
   - 제품 경로에서는 이 true가 게이트의 `exhaustive`로 기록되지 않습니다. `createDynamicFunction.ts:39-48`이 구문 오류를 던지고, `compileBlueprintExpressions.ts:99-101`이 그 예외를 다시 던진 뒤에야 `hasCompleteExpressionReads`가 호출됩니다(`compileBlueprintExpressions.ts:121-124`).
   - **수정 지시:** 이번 복원에서 허용 문자 목록이나 `?.` 처리를 바꾸지 마십시오. `?.` 다음에 숫자가 오면 거절하는 수정은 유효한 `@.a?.5:0`까지 거절합니다. 술어 자체가 컴파일되지 않는 입력을 거절해야 한다면, 원본 `272b0226d`와 달라지는 별도 결정이 필요하고 그 결정은 실제 파서여야 합니다.

2. **원본에서 물려받음. 읽기 전용으로 컴파일되는 식을 증명이 false로 거절합니다.** 잘못된 허용은 아니고, 허용 범위가 원본 문자 목록보다 좁습니다.
   - `` `${@.a}` ``는 `false`, 골격은 `` `${0}` ``입니다. `` `${@.enabled === true}` ``는 `false`, 골격은 `` `${0 === 0}` ``입니다. 중괄호 안의 읽기는 추출되지만 백틱과 `$`, `{`, `}`가 허용 문자 밖에 있습니다. 두 식 모두 `new Function`으로 컴파일됩니다.
   - `1_000 + @.a`, `@.a[1_000]`, `@.count <= 1_000`은 `false`입니다. 골격은 각각 `1_000 + 0`, `0[1_000]`, `0 <= 1_000`입니다. `_`가 허용 문자와 키 패턴에 없습니다. `1_000`과 `@.count <= 1_000`은 컴파일됩니다.
   - **수정 지시:** 이번 복원에서 템플릿과 숫자 구분자를 받아들이도록 패턴을 넓히지 마십시오. 그것도 원본과 달라집니다. 나중에 고친다면 키와 숫자 리터럴에 `_`를 넣고, 템플릿은 내부가 이미 허용된 뒤에만 구분자를 지워야 합니다.

3. **문서 주석 규칙. 새 상수 `PATH_READ_PATTERN`에 주석이 없고, `PATH_READ`는 `CONTEXT_READ`와 주석 하나를 나눕니다.** `.claude/rules/seiri_code-comments.md`는 문서 형식이 적용되고 도구가 보여줄 선언마다 그 선언의 주석을 요구합니다. TypeScript에서 블록 주석은 바로 다음 선언에만 붙습니다. `hasCompleteExpressionReads.ts:3-6`의 주석은 `CONTEXT_READ`에만 붙고, `PATH_READ`와 `PATH_READ_PATTERN`에는 붙지 않습니다. 같은 파일의 다른 상수는 각자 주석을 가집니다. `PATH_READ`가 주석을 나누는 형태는 `272b0226d`에도 있습니다. `PATH_READ_PATTERN`은 이번 적응에서 추가된 선언입니다.
   - **수정 지시:** 세 상수를 나누고 각각 현재 역할을 한 줄로 적으십시오. 과거 철자나 `replaceAll`을 주석에 넣지 마십시오.

```typescript
/** Sentinel written for an extracted `@` until its static member chain is removed. */
const CONTEXT_READ = '\u0000';

/** Sentinel written for every extracted path other than `@`. */
const PATH_READ = '\u0001';

/** Global matcher for every PATH_READ sentinel still in the stripped expression. */
const PATH_READ_PATTERN = new RegExp(PATH_READ, 'g');
```

### 요구한 입력의 실제 반환

호출, 대입, 계산 키, 주변 이름, 주석은 아래 입력에서 거절되었습니다. `@.constructor`와 `@.__proto__`, `@ .a`, `**`, 양쪽이 경로인 `??`는 읽기 전용 정적 식으로 허용된 것이어서 발견으로 보지 않습니다. `@.constructor()`와 `@["constructor"]("code")`는 `false`입니다.

| 입력 | 반환 | 골격 또는 비고 |
| --- | --- | --- |
| `@.constructor` | true | `0`. 정적 읽기이며 컴파일됩니다. |
| `@.__proto__` | true | `0`. 정적 읽기이며 컴파일됩니다. |
| `@["__proto__"]` | true | `0`. |
| `@ .a` | true | `0`. 공백은 체인 패턴이 허용하고, 컴파일됩니다. |
| `` `${@.a}` `` | false | `` `${0}` ``. 발견 2. |
| `` `${@.enabled === true}` `` | false | `` `${0 === 0}` ``. 발견 2. |
| `"@.enabled"` | true | `0`. 문자열 안의 `@`는 코드 읽기가 아닙니다. |
| `'@.enabled'` | true | `0`. |
| `/@/` | false | 골격이 `/@/` 그대로입니다. 새 테스트가 이 거절을 고정합니다. |
| `/@.enabled/` | false | 골격이 그대로입니다. |
| `@.a?.(x)` | false | `0?.(x)` |
| `@.a[0](1)` | false | `0(1)` |
| `@.a.b = 1` | false | `0 = 1` |
| `@.a ** 2` | true | `0 ** 2`. 곱셈 문자가 거듭제곱도 허용합니다. 컴파일됩니다. |
| `@.a ?? b` | false | `0 ?? b`. `b`는 주변 이름입니다. |
| `@.a ?? @.b` | true | `0 ?? 0`. 컴파일됩니다. |
| `@?.5` | true | 발견 1. |
| `@.a[1_000]`, `1_000 + @.a`, `@.count <= 1_000` | false | 발견 2. |
| 소스에 실제 U+0000 또는 U+0001 | false | 함수 첫머리에서 거절합니다. 문자열 안에 있어도 같습니다. |
| 소스 글자가 `\` `u` `0` `0` `0` `0`인 `"\u0000" + @.enabled` | true | 이스케이프 철자는 문자열 안에 있고, `@.enabled`는 정적 읽기입니다. |
| `"a\"@.b"` | true | `0`. 이스케이프된 따옴표 뒤의 `@`는 문자열 안에 있습니다. |
| `'it\'s @.x'` | true | `0`. |
| `"a\"" + @.decide()` | false | 문자열은 닫히고 뒤의 호출은 거절됩니다. |
| `"foo\\" + @.decide()` | false | 백슬래시로 끝난 문자열 뒤의 호출도 거절됩니다. |

`() => @.enabled`는 `false`입니다. 골격 `() => 0`은 허용 문자만으로 이루어지지만, `=` 앞의 문자가 `<`, `>`, `!`가 아니어서 대입 검출에 걸립니다. 이 식은 컴파일되고, 본문을 호출하지 않은 채 함수 객체를 반환합니다. 거절은 안전한 방향입니다.

### 충실도

`272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`와 현재 `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts`의 차이는 다음 두 가지입니다.

- `PATH_READ`를 문자열로 `replaceAll`하던 호출이, 모듈 상수 `PATH_READ_PATTERN`(`new RegExp(PATH_READ, 'g')`)에 대한 `replace`가 되었습니다.
- 콜백 매개변수가 `path`에서 `read`로 바뀌었습니다.

가져오기 경로 문자열 `../../utils/expressions/replaceExpressionPaths`는 원본과 같습니다. `git status`와 `git diff`에서 `src/core/engine/blueprint/utils/expressions/replaceExpressionPaths.ts`는 변경되지 않았습니다.

### 원인

수리 전 로그 `tools/step-engine/out/a1_diag-standing/`은 파일을 되돌리지 않고 읽었습니다.

- `gateContextProof.log`: `AssertionError`, 메시지 `@.enabled === true`, `false !== true`, `gateContextProof.mts:13`.
- `gateContextAssertions.log`: `JSON_SCHEMA_ERROR: gate at #`, `refusal: 'gate'`, `attachEngineBinding.ts:24`.
- `gateContextCounts.log`: 같은 게이트 거부, `gateContextCounts.mts:25`.
- `guardSeedAdmissionProbe.log`: 시드 1, 2, 3, 5, 7이 모두 `gated: "gate"`이고, 세 컨트롤 경로의 `context: true`가 `unproven`에 있습니다.

수리 후 `zsh tools/step-engine/harness/standingChecks.sh a1rev <이름>` 네 번은 각각 `pass`와 `standing checks run: 1`이었습니다. `JSON_POINTER_PATH_REGEX`(`regex.ts:93-94`)는 `@`만 경로로 잡고 `.enabled`는 남깁니다. 복원 전에는 그 식별자 때문에 완전 읽기가 거절되고, 복원 후에는 같은 네 검사가 통과합니다. 원인 설명은 맞습니다.

`agents-workflow/records/HISTORY-OUTSIDE.md`의 gates-b6 문단은 정적 컨텍스트 멤버 체인과 호출, 계산 키, 대입, 증감 거절을 적습니다. `agents-workflow/steps/00-floor/records/VERIFY.md`의 해당 긴 줄은 그 동작을 설명하지 않고, 삭제된 경로 목록 안에 `hasCompleteExpressionReads.mts` 파일 이름만 포함합니다.

### 저장소 규칙

루트 `CLAUDE.md`의 검증 원칙에 비추면, 기존 단언을 약화하지 않았고 새 테스트는 단언을 추가합니다. 수리는 `@.enabled` 한 철자가 아니라 정적 멤버 체인 판정 자체입니다. `replaceExpressionPaths.ts`는 과제 범위 밖에 두고 수정하지 않았습니다. 변경은 아직 커밋되지 않았으므로, 가장 넓은 테스트 뒤에 커밋하라는 조항은 아직 적용 전입니다. 패키지 `CLAUDE.md`에 대해 새 테스트는 그 프랙탈의 `__tests__`에 있고, 공개 내보내기를 추가하지 않습니다. `PATH_READ_PATTERN`은 호출마다 만들지 않고 모듈에 한 번 둡니다. 주석 규칙은 발견 3입니다.

### 테스트, 린트, 타입 검사

`yarn workspace @canard/schema-form test --run src/core/engine/blueprint`는 종료 코드 1, 파일 140개 중 121개 통과, 19개 실패, 테스트 962건 통과, 43건 실패입니다. 보고서의 121대 19, 962건과 같습니다. 43건은 모두 `tools/step-engine/lists/failing-tests.tsv`의 같은 `project`, `file`, `title` 행과 맞았고, 목록에 없는 실패는 0건입니다. Vitest의 19는 경로 19개가 아니라 프로젝트와 파일의 쌍 19개입니다. 고유 경로는 15개이고, 그중 4개 경로가 `production`과 `unit`에서 함께 실패합니다.

- `src/core/engine/blueprint/__tests__/blueprint.owned-inline-counts.scaling.test.ts`: `bounds the design distinct freeze work for 'nested-d5-f4'`, `'flat-500'`, `'oneOf-20'`, `'sample-0'`. `production`과 `unit` 각각 4건. 목록은 `BASELINE`, 단계 06.
- `src/core/engine/blueprint/__tests__/blueprint.owned-inline-differential.test.ts`: `owned-inline HEAD differential > preserves pinned graphs and accepts the open-options case with collection off and on`. 두 프로젝트. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/buildNodes/__tests__/blueprint.owned-inline-child-input-work.test.ts`: `builds each ungated child input once with the authored field order`. 두 프로젝트. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/buildNodes/__tests__/blueprint.owned-inline-policy.test.ts`: `keeps gate-owned appliesWhen separate and shared metadata protected in both modes`(`OBSERVATION`, 단계 00), `borrows authored defaults and opaque descendants across two mounted forms`(`REFUSED`, `containerDefault`, 단계 03). 두 프로젝트.
- `src/core/engine/blueprint/__tests__/blueprint.branchless-proof.test.ts` (`unit`): `proves absence throughout refs, allOf, items, tuples, inline and virtual declarations`, `retains state/watch indexes when those features have no gates`, `shares immutable empty indexes only for feature-free blueprints`. 모두 `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/__tests__/blueprint.expression-string-literals.test.ts` (`unit`): `keeps gate evaluation reads to the paths outside string literals`. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/__tests__/blueprint.gate-location.test.ts` (`unit`): `SETTLE-045 preserves one read list for a shared reference template`, `SETTLE-045 keeps finite recursive template reads independent of depth`. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/__tests__/blueprint.item-fold-candidates.test.ts` (`unit`): `prefixItems retains ordered candidates and the legacy first-candidate shape`. `REFUSED`, 거부 이름 `gate`, 단계 01. 목록에 이미 있습니다.
- `src/core/engine/blueprint/__tests__/blueprint.stored-derivation.test.ts` (`unit`): `applies the same fragment, fields and virtual bindings to split and opaque children`. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/__tests__/getItemEntry.test.ts` (`unit`): `NODE-052 chooses prefixItems before items by slot`, `35C-08 binds the declaration to the item position and keeps its gate relative to the item`, `35C-08 rebinds a shared item reference to its array declaration`. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/compileBlueprintExpressions/__tests__/blueprint.expressions.test.ts` (`unit`): `unions watches and expression paths from every gated declaration`, `keeps fragment and fields expression origins on the host`, `allows literal stars inside property names in watches and expressions`. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/buildNodes/__tests__/blueprint.cold-binding.test.ts` (`unit`): `preserves pinned structure, errors and warnings except the accepted open-options case`. `OBSERVATION`, 단계 00.
- `src/core/engine/blueprint/effectiveSchema/__tests__/blueprint.fragments.test.ts` (`unit`): `shares pure references while retaining edge names and hosts`와 `retains inherited overlays in the referring host fragment`는 `OBSERVATION`, 단계 00. `switches strategies when a gated declaration votes terminal`과 `allows a sole gated declaration to select an inline or explicit terminal strategy`, `lets a title-only overlay abstain from the strategy vote`는 `REFUSED`, `options.terminal`, 단계 `01 or 03`. `keeps a branch when selected declarations vote both ways`와 `requires a branch vote to veto a selected inline input`은 `REFUSED`, `overlay`, 단계 03.
- `src/core/engine/blueprint/effectiveSchema/__tests__/blueprint.strategy-regression.test.ts` (`unit`): `does not apply branch overlay terminal hints to a static host`와 `binds the editor vote to the sole selected property facet`은 `REFUSED`, `overlay`, 단계 03. `constructs a selected host across a disagreement and preserves potential children`와 `uses a gated property type while a typeless overlay vetoes its terminal vote`는 `REFUSED`, `options.terminal`, 단계 `01 or 03`.
- `src/core/engine/blueprint/effectiveSchema/__tests__/schema-merge.mount.test.ts` (`unit`): `preserves node values, schemas, revisions, warning and event order through later writes`. `REFUSED`, `containerDefault`, 단계 03.

`yarn workspace @canard/schema-form lint`는 종료 코드 0입니다. ESLint 진단은 없고, 표준 출력에는 이 환경의 Node `NO_COLOR` 경고만 있었습니다. `yarn workspace @canard/schema-form typecheck`는 종료 코드 2이고 진단은 3개입니다. `src/__tests__/agents-examples/plugin-packages.test.tsx:19` TS2322, 같은 파일 54행 TS2345, `src/core/engine/validation/__tests__/validation.plugin-retry.test.ts:24` TS2345입니다.

### 이번 검토에서 실행한 것, 읽은 것, 확인하지 않은 것

- **실행한 것:** 위 입력에 대한 `hasCompleteExpressionReads`와 원본 `replaceAll` 본문의 대조, 의심 식의 `new Function` 컴파일, `standingChecks.sh a1rev` 네 검사, `yarn workspace @canard/schema-form test --run src/core/engine/blueprint`, `lint`, `typecheck`, `git show 272b0226d:.../hasCompleteExpressionReads.mts`, `git diff`, `git status`.
- **읽은 것:** 현재 `hasCompleteExpressionReads.ts`, 새 테스트, `replaceExpressionPaths.ts`, `readSlashToken.ts`, `regex.ts`, `compileBlueprintExpressions.ts`, `createDynamicFunction.ts`, `getFunctionBody.ts`, `substituteDependencyPaths.ts`, `gateContextProof.mts`, `standingChecks.sh`, 루트 `CLAUDE.md`의 검증 원칙, 패키지 `CLAUDE.md`, `.claude/rules/seiri_code-comments.md`, `HISTORY-OUTSIDE.md`의 gates-b6 문단, `VERIFY.md`의 해당 줄, `a1_diag-standing`의 로그 4개, 저장된 `tools/step-engine/out/a1orig-gates.log`. 그 로그의 숫자는 제공 장면 2,146, 끝점 7,512, 차이 0, 거부 `options.terminal` 400, `controls.injectTo` 11, `ref` 4와 같습니다. 이 검토가 그 명령을 다시 실행한 결과는 아닙니다.
- **확인하지 않은 것:** 전체 테스트 스위트, 상시 검사 전체, `rungates.sh`, `build`, `build:verify:types`, `failing-tests.tsv`에 있는 파일들의 재실행, `pointerIsolation` 검사.
