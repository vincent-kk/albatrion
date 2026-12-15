Part A, B, C, D, E 모두 완료했습니다. `check-failing-set` 종료 코드 `0` · `yarn test:engine` 종료 코드 `0`.

# H6. Judge Aligned to Decisions

## A. Recursive Depth Limit Value (`[]`)

### Before and After

- **Before**: `yarn workspace @canard/schema-form test:scaling --project render src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` 실행에서 4개 사례 모두 `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx:81`에서 `nestedLists(512, [undefined])` 기대값으로 실패했습니다(종료 코드 `1`). `tools/step-engine/lists/failing-tests.tsv`에는 `render` 4행과 `react18` 4행(`DEFECT / 00`)이 등록되어 있었습니다.
- **After**: `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx:81`의 기대값을 `nestedLists(512, [])`로 바꾼 뒤 `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project render --project react18 src/__tests__/e2e/engineDiagnostics.scaling.test.tsx`가 2개 프로젝트 8개 사례 모두 통과했습니다(종료 코드 `0`).
- **Lists**: `tools/step-engine/judge-lists/decided-changes.tsv:88`에 결정 행 1개를 추가하고, 통과 확인 뒤 `tools/step-engine/lists/failing-tests.tsv`에서 해당 `DEFECT` 8행을 제거했습니다(3,508행 → 3,500행).

### Reference Interpreter Check

`src/core/engine/__tests__/step-reference/suppliedRecursiveDepth.workload.test.ts`와 600단계 중첩 배열 입력 스크래치 확인(`step({ kind: 'load', value: { list } })`)에서 참조 인터프리터는 엔진의 `RecursiveShapeDiverged` 깊이 512 절단을 모델링하지 않으므로 오류 없이 전체 깊이(`depth: 599`, 최심부 `innermost: []`)를 그대로 반환합니다. `[undefined]`를 내지 않으므로 참조 인터프리터 코드는 고치지 않았습니다.

## B. Suspended Root Reset

### Before and After

- **Scene**: `src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts:90-142`에 세 관측을 포함한 테스트를 추가했습니다. 루트에 `controls: { active: '@.open === true && ./price !== 1' }`, `price`에 `controls: { derived: '@.fail ? 1 : 2' }`, `memo`에 `{ type: 'string' }`를 두고 `{ memo: 'original' }` 로드 → `'edited'` 편집 → `{ open: true, fail: true }` 적용 → 루트 초기화(`{ kind: 'reset', path: '' }`) → `{ open: true, fail: false }` 복구 → 일반 비활성 루트(`{ open: false, fail: false }`) 초기화 건너뛰기 후 재개방을 검증했습니다.
- **Before**: `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project unit src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts` 실행이 119행(`expect(reset.readings.get('')?.output).toBeUndefined()`)에서 `expected {} to be undefined`로 실패했습니다(`isLive: true`, `value: {}`, `output: {}`, 종료 코드 `1`).
- **After**: 수리 뒤 같은 명령이 4개 테스트 모두 통과했습니다(종료 코드 `0`). 실패 중 루트는 `isLive: false`, `output: undefined`를 게시하고, 복구 뒤 `/memo`는 `'original'`을 게시하며, 일반 비활성 루트의 초기화는 건너뛰어 다시 열릴 때 `'edited'`를 유지했습니다.

### Mechanism

지시서의 후보였던 `settleInput.ts`의 실패 분기(`settleInput.ts:465-499`)와 `settleInput/publishSuspendedReadings.ts`보다 앞단에서 이미 빈 루트 `{}`가 만들어지고 있었습니다.

1. `src/core/engine/__tests__/step-reference/compileSchema.ts:382-386`에서 기존에는 `$ref` 선언이 있을 때만(`declarations.some((entry) => entry.reference)`) 부모의 공통 조건 `common`을 `childKnown`에 넣었습니다.
2. 그 때문에 루트의 `active` 조건(`@.open === true && ./price !== 1`)이 자식 `/price`와 `/memo`에도 중복 게이트로 붙어, 루트(`order 2`) → `/price` `derived`(`order 4`) → `/price` 중복 게이트(`order 5`) → `/memo` 중복 게이트(`order 7`) 순으로 컴파일되었습니다.
3. 루트를 초기화하면 `/price`의 `held`가 `undefined`가 되어 65번째 비용 초과가 `/price` `derived`(`order 4`)에서 먼저 발생했고, 마지막 완료 순회(sweep 64)가 루트 `isLive: true`, `/price` `isLive: false`, 하위 성분으로 차단된 `/memo` `isLive: false` 상태로 남아 `first.projection.readings`가 `{}`를 반환했습니다. `publishSuspendedReadings`는 `current?.isLive`인 `''`를 건너뛰므로 빈 루트가 그대로 게시되었습니다.
4. `compileSchema.ts:386`을 `const childKnown = [...known, ...common];`으로 고쳐 모든 `shapes`가 공유하는 조건을 자식 선언의 중복 게이트에서 제외했습니다. `settleInput.ts:114`의 마지막 완료 `Solve` 기준 생존 확인은 그대로 두었습니다.

## C. Loop Member Re-entry Start

### Before and After

- **Scenes**: `src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts:279-394`에 세 장면을 추가했습니다.
  1. `quote = ../heldPrice`, `heldPrice = Math.max((../quote), 0)` (`active: '../quote > -3'`), `{ heldPrice: 2 }` 로드 후 `/quote = -1` 쓰기(기대 `quote: 0`, `heldPrice: 0`).
  2. `cyc-open/REPORT.md` seed 2 축소 사례(`o0/m4`, `o1/m5`, `s1 = 5`), `{ o1: { m5: 1 } }` 로드 후 `/o0/m4 = 2` 쓰기(기대 `2`, `2`).
  3. `cyc-open/REPORT.md` seed 3 축소 사례(`m0`, `m1`, `m2`, `m3`, `s1 = 5`), `{}` 로드 → `/o0 = {}` → `/o0/o3 = { m3: 2 }` → `/o0/o1/m0 = -1` 쓰기(기대 네 필드 모두 `0`).
- **Before**: `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project unit src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts` 실행에서 세 테스트가 각각 `{ heldPrice: 2, quote: 2 }`, `1`, `2`를 내며 실패했습니다(종료 코드 `1`).
- **After**: 수리 뒤 같은 명령에서 11개 테스트가 모두 통과했습니다(종료 코드 `0`).

### Mechanism

1. 첫 순회에서 게이트가 비활성 파생 구성원을 켜면, 그 파생 식이 아직 평가되기 전(`projection.computed`에 항목이 없을 때) `src/core/engine/__tests__/step-reference/project.ts:478-485`가 `base`(`keptSource`)를 그대로 입력으로 삼아 비활성 동안 보관한 값(`2`, `1`, `2`)을 출력에 노출했습니다.
2. 이어진 순회에서 앞선 순환 구성원(`quote`, `m4`, `m0`)이 이 보관값을 읽어 호출자의 쓰기(`-1`, `2`, `-1`)를 덮어썼습니다.
3. `src/core/engine/__tests__/step-reference/solve.ts:169-174`에 `shouldOmitHeld`(`context.automatic !== 'off'`, `!context.previous.get(field.slot.instance)?.isLive`, `!context.loadInitial?.hasValue(field.path)`)와 `projectEffects`를 두고, `solve.ts:193, 200, 275, 401, 533`에서 `project.ts:144, 478-485`로 전달했습니다. 출현하는 파생 구성원이 아직 계산되지 않았을 때는 `held`를 시작값으로 쓰지 않고 `undefined`로 두어 첫 실행에서 수식을 계산한 뒤에만 값을 내보냅니다.

### Seed 3 Operation 90 (`reduce90`) Check

수정된 참조 인터프리터로 `reduce90`(`{}` 로드 → `/o0 = {}` → `/o0/o3 = { m3: -5 }` → `/o0 = { o1: { m0: 2 } }`)을 스크래치에서 실행한 결과 `error: undefined`, `/o0/o1/m0`, `/o0/o1/m1`, `/o0/m2`, `/o0/o3/m3` 모두 `2`를 반환했습니다. 같은 규칙으로 설명됩니다: `/o0 = { o1: { m0: 2 } }` 전체 쓰기가 `m0`을 무효화하고 `m1, m2`를 비운 뒤 `m3`의 보관값 `-5`를 남기며, 첫 순회에서 `m0`은 `m3 = undefined`를 보고 호출자가 쓴 `2`를 유지하고 `m1 = 2`, `m2 = 2`가 `m3`을 켭니다. 이때 출현하는 `m3`이 보관값 `-5`로 시작하지 않고 `undefined`에서 시작하므로 두 번째 순회에서 `m3`이 `m2 < 0 ? 0 : m2` = `2`를 계산해 네 필드가 모두 `2`로 수렴합니다. 별도 코드는 고치지 않았습니다.

## D. Added Model Sentences

`src/core/engine/assets/MODEL.md`의 222행과 224행에 아래 세 문장을 추가했습니다.

1. **Line 222** (출현하는 파생 순환 구성원의 시작값, MODEL 202–205 / 222):
   > An appearing derived member, however, starts stale without its kept value and is computed during the loop's first run, preventing a dormant source kept while inactive from overriding the caller's write before that member evaluates.
2. **Line 224** (재사용한 순환의 가상 장부 이월):
   > When a reused loop is restarted later in the same `Solve`, its budget resumes from the first layout's charge count and last tuple in a virtual ledger, so skipping an unchanged layout never alters whether the 65th attempt exhausts.
3. **Line 224** (마지막 완료 순회의 탐색 범위, MODEL 224 / 345):
   > That last complete sweep is sought only within the restarted run—falling back to that run's canonical start when it fails before completing one—so a stale sweep from before the restart is never published.

## E. Whole Verification and Changed Cases

### Command Results

| Step | Command | Exit | Summary |
| --- | --- | ---: | --- |
| `step-reference` (`unit`) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --isolate --cache false --allowOnly=false ... --project unit src/core/engine/__tests__/step-reference` | 1 | 241 files, 1,516 cases (1,151 passed, 365 failed; `failing-tests.tsv` 대조 미등록 실패 0건, 목록에 있던 통과 0건; `engine-readings/*.tsx` 10건은 `render`/`react18` 실행) |
| `step-reference` (`render`, `react18`) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --isolate --cache false --allowOnly=false ... --project render --project react18 src/core/engine/__tests__/step-reference` | 1 | 4 files, 20 cases (10 passed, 10 failed; 10건 모두 `failing-tests.tsv` 등록 `options.terminal` 거부) |
| `test:engine` | `yarn workspace @canard/schema-form test:engine` | 0 | 903 files (isolated 178, shared 725), 2,358 failing tests matched (`Indirect, refusal not observed` 15건) |
| 5-project full run + `check-failing-set` | H5 §3 동일 명령으로 프로젝트별 직렬 격리 실행 뒤 `check-failing-set` 대조 | 0 | `Failing sets match (3500 distinct test identities).`, recognized construction refusals 529 |
| `standingChecks.sh` | `zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh h6 --without-baselines` | 0 | `standing checks run: 40` 전부 통과 |
| `rungates.sh` | `zsh packages/canard/schema-form/tools/step-engine/harness/rungates.sh h6` | 0 | `scenes: 2561`, `served: 2146` (`endpoints: 7512`, `differingEndpoints: 0`), `refused: { options.terminal: 400, controls.injectTo: 11, ref: 4 }`, `checks: 171`, `failedChecks: []` |
| `lint` | `yarn workspace @canard/schema-form lint` | 0 | 오류 없음 |
| `typecheck` | `yarn workspace @canard/schema-form typecheck` | 0 | 오류 없음 |
| `git diff --check` | `git diff --check` | 0 | 공백·충돌 마커 없음 |

### 5-Project Totals vs H5

| Project | Files | Cases | Passed | Failed | Skipped | Unhandled errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `unit` | 1,218 | 7,686 | 4,969 | 2,711 | 6 | 0 |
| `render` | 401 | 2,284 | 1,910 | 352 | 22 | 226 |
| `react18` | 401 | 2,284 | 1,889 | 353 | 42 | 227 |
| `production` | 11 | 28 | 19 | 9 | 0 | 0 |
| `storybook (chromium)` | 104 | 279 | 205 | 74 | 0 | 76 |

### Cases Changed Against H5

엔진과 참조 인터프리터의 비교 실패로 새로 빨강이 된 사례는 없었습니다. H5 대비 상태가 바뀐 사례는 Part A의 기대값 수정으로 통과 전환된 8건(목록에서 제거)과 Part B·C로 새로 추가한 4건뿐입니다.

- **Failed → Passed (Part A, `DEFECT / 00` → 제거, 8건)**: `nestedLists(512, [undefined])` 기대값을 결정된 `nestedLists(512, [])`로 수정해 통과했습니다.
  - `render` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for a caller write` · `1`
  - `render` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for a default` · `1`
  - `render` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for a sibling injection` · `1`
  - `render` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for an own-field injection` · `1`
  - `react18` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for a caller write` · `1`
  - `react18` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for a default` · `1`
  - `react18` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for a sibling injection` · `1`
  - `react18` · `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` · `cuts a recursive value and reports its supplier for an own-field injection` · `1`
- **Added and Passing (Part B · C, 4건)**:
  - `unit` · `src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts` · `publishes root absence when resetting a suspended root and skips an ordinarily inactive root` · `1`
  - `unit` · `src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts` · `starts a re-entering derived loop member from the caller write rather than its kept value` · `1`
  - `unit` · `src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts` · `starts the reduced seed 2 re-entering loop member from the caller write` · `1`
  - `unit` · `src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts` · `starts the reduced seed 3 re-entering loop member from the caller write` · `1`

## Verification Scope

- **Executed** — `engineDiagnostics.scaling.test.tsx` 수정 전 `render` 실패 및 수정 후 `render`·`react18` 통과, 600단계 재귀 배열 및 `reduce90` 스크래치 실행, `detachedSubtreeReset.test.ts`·`layoutLoopReach.test.ts`의 수정 전 실패와 수정 후 통과, `step-reference` 전체 격리 실행(`unit`, `render`, `react18`), `yarn test:engine`, 5개 프로젝트 전체 격리 실행과 `check-failing-set`, `standingChecks.sh h6 --without-baselines`, `rungates.sh h6`, `yarn lint`, `yarn typecheck`, `git diff --check`를 실행했습니다.
- **Read** — `CLAUDE.md`, `DOCUMENTATION.md`, `NAMING_CONVENTIONS.md`, `TESTPOLICY.md`, 패키지 `CLAUDE.md`, `DECISIONS.md`, `00-floor/README.md`, `H5-BRANCH-POINT-CLOSED.md`, `gb-cut/REPORT.md`, `cyc-open/REPORT.md`, `MODEL.md`, `decided-changes.tsv`, `failing-tests.tsv`, `step-reference` 구현과 관련 테스트를 읽었습니다.
- **Not Checked** — 기준선 파일이 필요한 `standingChecks.sh` 항목(`measure`, `retiredInstructions`, `retiredInstructionsWide`, `perFieldVisitors`), `yarn build` 및 `build:verify:types`, `storybook` 외 다른 워크스페이스의 테스트, 원격 CI는 실행하지 않았습니다. `production`은 작업공간에 이미 있던 `dist` 번들을 사용했습니다.

## H6b. Evidence by rule

### B. Commit `5052a8779` Reading and Variant Check

#### Why `declarations.some((entry) => entry.reference)` existed and why keeping it conditional was wrong

`git show 5052a8779 -- packages/canard/schema-form/src/core/engine/__tests__/step-reference/compileSchema.ts` 확인 결과, 커밋 `5052a8779`("test(schema-form): bind aliases and open recursive places lazily")는 `$ref` 해석, 재귀 템플릿 메모이제이션(`building`), 그리고 상위에서 이미 검증된 조건을 하위 `runtime` 선언에서 걸러내는 `known` 매개변수를 함께 도입했습니다.

- **보호하려던 대상**: `$ref`가 부모의 `active` 조건이나 인접 조건을 상속해 재귀/별칭 확장 시 매 깊이마다 부모 조건이 중복 누적·재바인딩(`admitsField: !entry.controlGroup && !entry.fragment && !entry.reference`)되는 것을 막기 위해 `declarations.some((entry) => entry.reference)`일 때만 `common`을 `childKnown`에 추가해 자식의 중복 게이트를 제거했습니다.
- **`MODEL.md` 기준 잘못된 이유 (한 가지 해석만 허용)**: `MODEL.md` 76행은 fragment(`allOf`, `oneOf`, `anyOf`, `then`, `else`)의 **`active` 이외의** controls만 선언된 자식에게 전파된다고 적고, `MODEL.md` 108행은 자식의 활성 여부를 별도 중복 게이트가 아니라 부모의 활성(`admitted && parent.isLive`, `project.ts:419`)으로 정의합니다. 부모의 모든 `shapes`가 공유하는 `common` 조건은 부모 자신이 이미 검사하는 조건인데도, `$ref`가 없는 일반 컨테이너에서 이를 `childKnown`에서 빼면 자식(`/price`, `/memo`)마다 부모의 `active`와 동일한 팬텀 게이트 선언이 자식의 선언 순서(`order 5`, `order 7`)로 합성됩니다. 이로 인해 `MODEL.md` 65–76행(`Declaration order`)과 222·224행(순회 순서와 마지막 완료 순회)이 뒤틀려 `/price` `derived`(`order 4`)가 루트 `active`(`order 2`)와 다른 순회에서 먼저 소진되었습니다. 두 해석이 모두 허용되지 않으며, `childKnown = [...known, ...common]`이 `MODEL.md` 76·108행에 부합하는 유일한 컴파일 규칙입니다.

#### Variants of the Suspended Root Reset Scene

스크래치 검증(`check_part_b_variants.mts`)과 `src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts:149-302`의 테이블 테스트 결과입니다.

| Variant | During failure (`s4` reset) | After recovery (`s5`) | Ordinary inactive root (`c2` skipped / `c3` reopened) |
| --- | --- | --- | --- |
| 1. `memo` declared before `price` | `error: 'solve'`, `isLive: false`, `output: undefined` | `error: undefined`, `isLive: true`, `{ memo: 'original' }` | `skippedEq: true`, `{ memo: 'edited', price: 2 }` |
| 2. No `memo` (only `price`, `edit /price = 9`) | `error: 'solve'`, `isLive: false`, `output: undefined` | `error: undefined`, `isLive: true`, `{}` | `skippedEq: true`, `{ price: 2 }` |
| 3. Two unrelated siblings (`tag` default `'std'`, `note: 'extra'`) | `error: 'solve'`, `isLive: false`, `output: undefined` | `error: undefined`, `isLive: true`, `{ memo: 'original', note: 'extra' }` | `skippedEq: true`, `{ memo: 'edited', note: 'extra', price: 2, tag: 'std' }` |
| 4. `price` loaded with `5` before failure | `s3`(`fail: true`)는 `error: 'solve'`, `output: undefined`; `s4` reset은 `error: undefined`, `isLive: true`, `{ memo: 'original', price: 5 }` (※) | `error: undefined`, `isLive: true`, `{ memo: 'original', price: 2 }` | `skippedEq: true`, `{ memo: 'edited', price: 2 }` |
| 5. Nested `/box` (`reset` at `/box`, 변경 없이 보고만) | `error: 'solve'`, `/box` `isLive: false`, `output: undefined`, root `{}` | `error: undefined`, `/box` `isLive: true`, `{ memo: 'original' }`, root `{ box: { memo: 'original' } }` | `skippedEq: true`, root `{ box: { memo: 'edited', price: 2 } }` |
| 6. Write `/memo = 'between'` between fail and reset | `error: 'solve'`, `isLive: false`, `output: undefined` | `error: undefined`, `isLive: true`, `{ memo: 'original' }` | `skippedEq: true`, `{ memo: 'edited', price: 2 }` |

- **Variant 4 차이 원인(※)**: `s4` reset 결과가 다른 세 변형(`undefined`)과 다른 이유는 순회 순서(`sweep order`) 때문이 아니라 `MODEL.md` 391행("A derived field with a protected initial value at its own path holds it and advances its key") 때문입니다. `{ memo: 'original', price: 5 }`로 로드된 폼을 루트 초기화하면 스냅샷 로드(`s4`) 동안 `/price = 5`가 초기값으로 보호되어 `price`가 `1`이 아닌 `5`를 유지하므로 `@.open === true && ./price !== 1` 조건이 실패하지 않고 정상 종료합니다(`s3`에서는 실패로 정지함).
- **유지한 테스트**: 첫 4개 변형을 기존 테스트 옆의 `it.each` 테이블(`detachedSubtreeReset.test.ts:162-302`, 총 8개 사례, 4번 행은 `MODEL.md:391` 보호 결과 명시)로 유지했고, 중첩 `/box`(5번)와 지연 초기화(6번)는 보고만 하고 인터프리터 코드는 바꾸지 않았습니다.

### C. Ablation of the Seven Conditions and Two Additional Scenes

#### Seven Conditions of `shouldOmitHeld` (`solve.ts:169-172`) and `omitsHeld` (`project.ts:479-484`)

스크래치 사본(`step-ref-probe/solve.ts`, `step-ref-probe/project.ts`)에서 7개 조건을 한 번에 하나씩 제거해 전체 `step-reference` 테스트(`unit` 기준선 121개 파일 중 스크래치 경로 제외 2개 파일 외 117개 통과 / 2개 기존 등록 실패)와 표적 구성 장면을 각각 실행한 결과입니다. 조건 추가·삭제는 임의로 하지 않았습니다.

| # | Condition (`file:line`) | `MODEL.md` / Decision requirement | Existing test failures when removed | Failing scene & both values (kept vs removed) |
| --- | --- | --- | --- | --- |
| 1 | `context.automatic !== 'off'` (`solve.ts:170`) | `MODEL.md:341` ("When automatic writes are off, conditions and types still solve, formulas hold their sources...") | 기존 테스트 추가 실패 0건 | 스크래치 구성 장면(`c1Schema`: `box`가 `on === true`로 열릴 때 `automatic: 'off'`, `box/flag`가 `active: '../b === undefined \|\| ../flag === true'`, `box/b`가 `derived: '../flag ? 0 : 99'`, 초기 `{ on: false, box: { flag: true, b: 2 } }`): 유지 시 `{ on: true, box: { b: 2 } }` (`flagLive: false`), 제거 시 `{ on: true, box: { b: 2, flag: true } }` (`flagLive: true`) |
| 2 | `context.previous.get(field.slot.instance)?.isLive !== true` (`solve.ts:171`) | Decision ("조건이 걸린 순환 구성원이 연산 중에 다시 활성화되면") · `MODEL.md:201, 222` (`p appeared`, `An appearing derived member...`) | **4건 실패**: `settlementFixedPointsAndEffects.test.ts` 2건, `defaultBudget.test.ts` 1건, `solve-state.test.ts` 1건 | `settlementFixedPointsAndEffects.test.ts > two copied values converge to the first read value`: 유지 시 `{ a: 1, b: 1 }`, 제거 시 `{ a: 0, b: 0 }` |
| 3 | `!context.loadInitial?.hasValue(field.path)` (`solve.ts:172`) | `MODEL.md:391` ("A derived field with a protected initial value at its own path holds it and advances its key.") | 기존 테스트 추가 실패 0건 | 스크래치 구성 장면(`c3BudgetSchema`: `play(..., { b: 2 })`, `k`가 `b === 2`일 때 `0..63`까지 64회 충전): 유지 시 `error: undefined`, `{ b: 2, k: 63 }`, 제거 시 1회차 `b = undefined` 추가로 65회 소진(`error: 'solve'`) |
| 4 | `isLive` (`project.ts:480`) | `MODEL.md:121, 222` (`out(p) = ⊥ when p is not live`) | **실패 없음** (기존 0건, 구성 장면 없음) | `project.ts:478-703`에서 `!isLive`이면 `reading.value = undefined`, `reading.output = undefined`, `reading.keptSource = installed` (`held`), 자식 `isLive && childAdmitted = false`, `stagesTerminal`/`isMisfit`/`projection.raw` 비활성으로 하류 독자가 `input`을 관찰하지 않아 제거 시 실패하는 실행이 없습니다. |
| 5 | `!derived` (`project.ts:481`) | `MODEL.md:222` ("...before that member evaluates.") | **실패 없음** (기존 0건, 구성 장면 없음) | `project.ts:485`가 `const input = derived ? derived.value : omitsHeld ? undefined : base;`이며 `omitsHeld`가 파일 내 다른 곳에서 읽히지 않으므로 `derived`가 참일 때 도달 불가, 거짓일 때 항상 참이어서 제거 시 실패하는 실행이 없습니다. |
| 6 | `!inherited` (`project.ts:482`) | `MODEL.md:206` ("A derived object's value gives the base values of its descendants; a descendant's own rule then decides its own path.") | 기존 테스트 추가 실패 0건 | 스크래치 구성 장면(`c6Schema`: `box`가 `{ b: 2 }` 파생, 내부 `a`가 `b === 2 ? 10 : -99`, `b`가 `a === 10 ? 2 : 0`): 유지 시 `box: { a: 10, b: 2 }`, 제거 시 `box: { a: -99, b: 0 }` |
| 7 | `facets.derived !== undefined` (`project.ts:483`) | `MODEL.md:197, 200-203, 222` (파생 구성원에만 적용) | **65건 추가 실패** (32개 파일, baseline 포함 36개 파일 실패) | `writeOrderingAndRetention.test.ts:292 > a child write creates an object and blocks its own default`: 유지 시 `{ keptSource: {}, output: { a: 99 } }`, 제거 시 `{ keptSource: {}, output: undefined }` |

#### Two Additional Part C Scenes

1. **Member re-entering during a load carrying a value at its own path**:
   - `loopSchema`(`{ quote: -5, heldPrice: 2 }` → `{ kind: 'load', value: { quote: -1, heldPrice: 7 } }`)에서 `{ heldPrice: 7, quote: -1 }` 반환, `ex1OpenSchema`(`active: '../open === true'`, `{ open: false, heldPrice: 2 }` → `{ kind: 'load', value: { open: true, heldPrice: 7 } }`)에서 `{ open: true, quote: 7, heldPrice: 7 }` 반환. 호출자의 로드 값 `7`이 비활성 보관값 `2`나 `Math.max(-1, 0)`을 덮지 않고 시작값·보존값으로 쓰입니다. 결정(로드 연산에서 호출자 값은 로드된 값)을 진술하므로 `src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts:396-428`에 1개 사례를 추가했습니다(파일 총 12개 사례).
2. **Appearing non-loop derived member with a kept value, read by a later declaration**:
   - `nonLoopAppearSchema`(`gate`, `keptDerived = ../gate * 10` (`active: '../gate > 0'`), `reader = (../keptDerived ?? -1) + 1`)에서 `{ gate: 0, keptDerived: 999 }` 로드(비활성 보관값 `999`, `reader: 0`) 뒤 `{ path: '/gate', value: 3 }` 실행 결과: H6 수정 전(`shouldOmitHeld = () => false`)과 수정 후 모두 `{ keptDerived: 30, reader: 31 }`으로 동일했습니다. 위상 정렬에서 `keptDerived`가 `reader`보다 먼저 평가되므로 변경 전후 결과가 같고, 순환 재진입 결정 자체의 사례가 아니므로 보고서에만 기록했습니다.

### H6b Verification Results

인터프리터 코드는 H6 이후 바꾸지 않았고 테스트 파일(`detachedSubtreeReset.test.ts`, `layoutLoopReach.test.ts`)만 보강했습니다.

| Step | Command | Exit | Summary |
| --- | --- | ---: | --- |
| Targeted tests (`unit`) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project unit src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts` | 0 | 2 files, 20 cases passed (`detachedSubtreeReset.test.ts` 8, `layoutLoopReach.test.ts` 12) |
| `step-reference` (`unit`, isolated) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --isolate --cache false --allowOnly=false --project unit --reporter=json ... src/core/engine/__tests__/step-reference` | 1 | 241 files, 1,521 cases (1,156 passed, 365 failed; H6 대비 추가된 5건 모두 통과, 기존 365건 동일) |
| `step-reference` (`render`, `react18`, isolated) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --isolate --cache false --allowOnly=false --project render --project react18 --reporter=json ... src/core/engine/__tests__/step-reference` | 1 | 4 files, 20 cases (10 passed, 10 failed; H6과 동일) |
| `test:engine` | `yarn workspace @canard/schema-form test:engine` | 0 | `Failing sets match (903 files, 2358 failing tests).` (`Indirect, refusal not observed: 15 tests`) |
| `standingChecks.sh` | `zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh h6b --without-baselines` | 0 | `standing checks run: 40` 모두 통과 |
| `rungates.sh` | `zsh packages/canard/schema-form/tools/step-engine/harness/rungates.sh h6b` | 0 | `scenes: 2561`, `served: 2146` (`endpoints: 7512`, `differingEndpoints: 0`), `refused: { options.terminal: 400, controls.injectTo: 11, ref: 4 }`, `checks: 171`, `failedChecks: []` |
| `lint` | `yarn workspace @canard/schema-form lint` | 0 | 오류 없음 |
| `typecheck` | `yarn workspace @canard/schema-form typecheck` | 0 | 오류 없음 |

### H6b Verification Scope

- **Executed** — `git show 5052a8779`, Part B 6개 변형 스크립트(`check_part_b_variants.mts`), Part C 7개 조건 단일 제거 프로브(`step-ref-probe`), Part C 구성 장면 및 추가 2장면 프로브(`probe_c_scenes.test.ts`, 수정 전/후 비교 포함), `detachedSubtreeReset.test.ts` 및 `layoutLoopReach.test.ts`, `step-reference` 전체 격리 실행(`unit`, `render`, `react18`), `yarn workspace @canard/schema-form test:engine`, `standingChecks.sh h6b --without-baselines`, `rungates.sh h6b`, `yarn workspace @canard/schema-form lint`, `yarn workspace @canard/schema-form typecheck`.
- **Read** — `commit 5052a8779`의 `compileSchema.ts` diff, `MODEL.md` 65–85·105–135·190–235·335–355·385–410행, `DECISIONS.md` 70–105행, `project.ts` 135–160·350–764행, `solve.ts` 160–210·435–550행, `equations.ts`·`components.ts`, `detachedSubtreeReset.test.ts`, `layoutLoopReach.test.ts`, `H6-JUDGE.md`.
- **Not Checked** — H6 이후 인터프리터 구현을 바꾸지 않아 5개 프로젝트 전체 재실행(`render`/`react18`/`production`/`storybook` 전체)은 수행하지 않았습니다. 기준선 파일이 필요한 `standingChecks.sh` 항목과 `yarn build`·원격 CI도 실행하지 않았습니다.

## H6c. The derived field after recovery

### 1. Finding Reproduction and Three-State Comparison

`probe_h6c_table.test.ts`로 현재 작업 트리의 7개 연산을 재현해 `s5`(`context fail: false`)에서 `rootOutput: { memo: 'original' }`, `rootLive: true`, `priceLive: true`, `priceValue: undefined`, `priceOutput: undefined`, 그리고 후속 `s6`(`write /memo = 'later'`)에서 `rootOutput: { memo: 'later' }`로 코디네이터 표와 동일한 결손을 확인했습니다. 같은 장면을 스크래치 사본(`step-ref-probe`)에서 세 상태로 비교한 결과는 아래와 같습니다.

| State | `s4` reset root | `s5` recovery (`error` / `rootOutput` / `rootLive`) | `s5` `/price` (`isLive` / `value` / `output`) | `s6` `/memo = 'later'` |
| --- | --- | --- | --- | --- |
| Current before H6c repair | `solve`, `undefined` (`isLive: false`) | `—` / `{ memo: 'original' }` / `true` | `true` / `undefined` / `undefined` | `{ memo: 'later' }` |
| (a) `HEAD` without our changes | `solve`, `{}` (`isLive: true`) | `—` / `{ memo: 'original' }` / `true` | `true` / `undefined` / `undefined` | `{ memo: 'later' }` |
| (b) Only `compileSchema.ts` change | `solve`, `undefined` (`isLive: false`) | `—` / `{ memo: 'original' }` / `true` | `true` / `undefined` / `undefined` | `{ memo: 'later' }` |
| (c) Only `solve.ts`/`project.ts` change | `solve`, `{}` (`isLive: true`) | `—` / `{ memo: 'original' }` / `true` | `true` / `undefined` / `undefined` | `{ memo: 'later' }` |

결손(`price` 누락)은 H6 변경 전 `HEAD`에서 이미 발생하고 있었습니다.

### 2. What `MODEL.md` Requires After Recovery

- **리셋의 로드 성질 (`MODEL.md:411, 387, 392`)**: 루트 리셋은 대상 슬롯의 원본(`{ memo: 'original' }`)을 그 범위의 소스로 로드하며, 스냅샷에 없는 `/price`는 빈 자리로 둡니다(`s4`에서 `applyInputWrites`가 루트 `''`를 전체 쓰기 무효화 대상에 추가함). 보호된 초기값도 선택된 `default`도 없는 `/price`는 `staleness` 규칙이 수식 실행 여부를 결정합니다(`MODEL.md:392`).
- **첫 `Solve` 예산 실패 시 상태 보존 (`MODEL.md:345`)**: `s4`(리셋)에서 첫 `Solve`가 예산 오류로 실패하므로 `S₀ ⊕ w`(`{ memo: 'original' }`, `held(/price) = undefined`)가 저장되고, 메모리 `M₀`(`K(/price) = (rule, [false])`, `s2` 기준)와 이전 완료 해 기준선 `x₀`(`/price` 활성, `s2` 기준)는 유지됩니다.
- **복구 `s5`에서의 `staleness` 및 출력 (`MODEL.md:200-206, 119-121`)**: `MODEL.md:201`은 `stale(p) ⇔ (d, c) ≠ K(p) ∨ p appeared ∨ an ancestor of p was invalidated by a whole write since the previous Solve`로 정의합니다. `s5` 시점의 "이전 완료 `Solve`"는 여전히 `s2`이고 그 사이 `s4`의 루트 리셋(`''`)이 `S`를 `{ memo: 'original' }`로 교체하며 조상 `''`을 전체 쓰기로 무효화했으므로 세 번째 항이 참입니다. 따라서 `price`는 `s5`에서 `stale`이며 `f([false]) = 2`를 계산해 `raw(/price) = 2`, `out(/price) = 2`, 루트 출력 `{ memo: 'original', price: 2 }`를 게시해야 합니다(`MODEL.md:202, 119-121`).

### 3. Cause, Failing Run, Repair, and Passing Run

- **Cause (기존 `HEAD` 결함)**: `src/core/engine/__tests__/step-reference/applyInputWrites.ts:115-124`는 `s4` 루트 리셋 시 `work.whole.add('')`를 기록했으나, `src/core/engine/__tests__/step-reference/settleInput.ts:465-499`의 `if (first.error)` 분기가 `sources: callerSources`(`S₀ ⊕ w`)·`memory: M₀`·`committed: x₀`만 남기고 `work.whole`을 버렸습니다. 다음 연산(`s5`)이 `settleInput.ts:220`에서 `whole: new Set()`으로 시작하자 `(d, c)`와 `K(/price)`가 같고 `isNew`가 `false`여서 `solve.ts:470-475`가 `isStale = false`를 반환하고 `solve.ts:526`이 `held = undefined`를 유지했습니다.
- **Failing Run Before Repair**: `src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts:129, 180, 198, 219`의 복구 기대값에 `price: 2`를 반영해 실행(`node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project unit src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts`)한 결과 8개 중 4개 테스트가 `{ memo: 'original' }` vs `{ memo: 'original', price: 2 }`, `{}` vs `{ price: 2 }`, `{ memo: 'original', note: 'extra' }` vs `{ memo: 'original', note: 'extra', price: 2 }`로 실패했습니다(종료 코드 `1`).
- **Repair Rule**: 첫 `Solve` 실패로 `S₀ ⊕ w`가 저장되었으나 완료된 `Solve`가 소비하지 못한 조상 전체 쓰기 무효화(`work.whole`)를 다음 완료 `Solve`까지 `State.pendingWhole`로 보존합니다.
  - `src/core/engine/__tests__/step-reference/types.ts:430-431`: `State`에 `pendingWhole?: ReadonlySet<string>` 추가.
  - `src/core/engine/__tests__/step-reference/settleInput.ts:221, 477`: `work.whole`을 `new Set(baseline?.pendingWhole)`로 초기화(`load`에서는 `baseline === undefined`로 비움)하고, `if (first.error)`에서 `work.whole.size > 0`일 때 `pendingWhole: new Set(work.whole)` 저장. 첫 `Solve` 성공(`firstState` 및 최종 `state`)에는 포함하지 않아 소비 시점에 소거.
  - `src/core/engine/__tests__/step-reference/copyState.ts:19, 31` 및 `src/core/engine/__tests__/step-reference/fixtures/stateReplay.setup.ts:23-27`: `pendingWhole` 복사·관찰 포함.
- **Passing Run After Repair**: 같은 `detachedSubtreeReset.test.ts` 명령에서 8개 테스트 모두 통과했고(종료 코드 `0`), `probe_h6c_repo.mts` 7행 재현에서도 `s5`가 `{ memo: 'original', price: 2 }`, `s6`(`/memo = 'later'`)이 `{ memo: 'later', price: 2 }`(`priceValue: 2`, `priceOutput: 2`)를 반환했습니다.

### 4. Derivation of Every Expected Value in the Table Cases (`detachedSubtreeReset.test.ts`)

단언하지 않은 비유도 기대값은 없습니다. 각 기대값의 근거 문장입니다.

| Case | Stage & Expected Value | Deriving `MODEL.md` / `DECISIONS.md` Sentence |
| --- | --- | --- |
| Original (`129`) & Variants 1–3 (`resetError: 'solve'`, `resetIsLive: false`, `resetOutput: undefined`) | `s4` reset 중 실패 지속 시 루트 부재 게시 | `DECISIONS.md:80` ("조건의 실패로 정지된 루트를 초기화하면, 실패가 이어지는 동안에는 루트가 없는 상태를 게시합니다. 빈 루트를 게시하지 않습니다.") · `MODEL.md:224, 345` |
| Original (`129`), Variant 1 (`180`: `{ memo: 'original', price: 2 }`), Variant 2 (`198`: `{ price: 2 }`) | `s5` 복구 시 원본 복원 및 `price: 2` 산출 | `MODEL.md:411` (`reset`이 원본 로드) · `MODEL.md:345` (`S₀ ⊕ w` 저장, `M₀`/`x₀` 유지) · `MODEL.md:201` (조상 전체 쓰기 무효화로 `stale = true`, `f([false]) = 2`) · `MODEL.md:119-121` |
| Variant 3 (`219`: `{ memo: 'original', note: 'extra', price: 2 }`, **`tag` 없음**) | `s5` 복구 시 `memo`/`note` 원본 + `price: 2`, `tag`의 `default: 'std'` 미적용 | `memo`/`note`/`price`는 위와 동일(`MODEL.md:411, 345, 201`). `tag`는 `s5`가 `context` 연산이며 `x₀`(`s2`)에서 이미 활성이었고 `M₀`에 `s1`의 `default mark`가 남아 있으므로 `MODEL.md:245`("its instance was absent at operation entry ... and its lifetime has no default mark") 및 `MODEL.md:345`에 따라 `default`를 채우지 않음 |
| Variant 4 (`240-243`: `s3` `'solve'`/`undefined`; `s4` `undefined`/`true`/`{ memo: 'original', price: 5 }`; `s5` `{ memo: 'original', price: 2 }`) | `s3` 실패 정지, `s4` reset에서 `price: 5` 보호로 성공, `s5` 복구에서 `price: 2` | `s3` 실패는 `DECISIONS.md:80`. `s4`는 `MODEL.md:411, 391`("A derived field with a protected initial value at its own path holds it and advances its key")에 의해 `price = 5 !== 1`로 성공하며 `K(/price) = [true]`를 저장. `s5`는 `(d, c) = [false] ≠ K(/price) = [true]`(`MODEL.md:201`)로 `price: 2` 계산 |
| Original & Variants 1–4 (`closed` skip 및 `reopenedOutput`) | 일반 비활성 루트 리셋 건너뜀, 재개방 시 `'edited'` 및 Variant 3의 `tag: 'std'` 복원 | `DECISIONS.md:80` ("일반 비활성 루트의 초기화는 건너뛰며 다시 열면 'edited'입니다.") · `MODEL.md:411` (비활성 대상 skip) · `MODEL.md:82` (`edited` 보관 소스 유지) · `MODEL.md:353` (비활성 커밋 시 `marks`·`K` 삭제) + `MODEL.md:245` (재개방 시 `tag` 출현·마크 부재로 `'std'` 채움) |

### 5. H6c Full Verification Results

| Step | Command | Exit | Summary |
| --- | --- | ---: | --- |
| Two test files (`unit`) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project unit src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts` | 0 | 2 files, 20 passed (`detachedSubtreeReset.test.ts` 8, `layoutLoopReach.test.ts` 12) |
| `step-reference` (`unit`, isolated) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --isolate --cache false --allowOnly=false --reporter ./packages/canard/schema-form/tools/step-engine/bin/project-json-reporter.mjs --project unit ... src/core/engine/__tests__/step-reference` | 1 | 241 files, 1,521 cases (`1,156 passed`, `365 failed`, `unhandledErrors: 0`) |
| `step-reference` (`render`, `react18`, isolated) | `node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --isolate --cache false --allowOnly=false --reporter ./packages/canard/schema-form/tools/step-engine/bin/project-json-reporter.mjs --project render --project react18 ... src/core/engine/__tests__/step-reference` | 1 | 4 files, 20 cases (`10 passed`, `10 failed`, `unhandledErrors: 10`) |
| `test:engine` | `yarn workspace @canard/schema-form test:engine` | 0 | `Failing sets match (903 files, 2358 failing tests).` (`Indirect, refusal not observed: 15 tests`) |
| 5-project full run + `check-failing-set` | H5 §3 동일 명령(`unit`, `render`, `react18`, `production`, `storybook`) + `python3 packages/canard/schema-form/tools/step-engine/bin/check-failing-set ...` | 0 | `unit` (1,218 files, 7,691 cases: 4,973 passed, 2,711 failed, 7 skipped, 0 unhandled) · `render` (401 files, 2,284 cases: 1,910 passed, 352 failed, 22 skipped, 226 unhandled) · `react18` (401 files, 2,284 cases: 1,889 passed, 353 failed, 42 skipped, 227 unhandled) · `production` (11 files, 28 cases: 19 passed, 9 failed, 0 unhandled) · `storybook` (104 files, 279 cases: 205 passed, 74 failed, 0 skipped, 76 unhandled) · `Failing sets match (3500 distinct test identities).` (`529` construction refusals) |
| `standingChecks.sh` | `zsh packages/canard/schema-form/tools/step-engine/harness/standingChecks.sh h6c --without-baselines` | 0 | `standing checks run: 40` 통과 |
| `rungates.sh` | `zsh packages/canard/schema-form/tools/step-engine/harness/rungates.sh h6c` | 0 | `scenes: 2561`, `served: 2146` (`endpoints: 7512`, `differingEndpoints: 0`), `refused: { options.terminal: 400, controls.injectTo: 11, ref: 4 }`, `checks: 171`, `failedChecks: []` |
| `lint` | `yarn workspace @canard/schema-form lint` | 0 | 오류 없음 |
| `typecheck` | `yarn workspace @canard/schema-form typecheck` | 0 | 오류 없음 |

엔진과 수정된 참조 인터프리터의 비교 실패로 새로 빨강이 된 사례는 없었습니다.

### H6c Verification Scope

- **Executed** — 7행 발견 표 스크래치 재현(`probe_h6c_table.test.ts`에서 current·`HEAD`·`compileSchema.ts`만·`solve.ts`/`project.ts`만 4상태 비교 및 수리 후 `probe_h6c_repo.mts`), `detachedSubtreeReset.test.ts` 수리 전 실패(4/8)와 수리 후 통과(8/8), `detachedSubtreeReset.test.ts`+`layoutLoopReach.test.ts`, `step-reference` 전체 격리 실행(`unit`, `render`+`react18`), `yarn workspace @canard/schema-form test:engine`, 5개 프로젝트(`unit`, `render`, `react18`, `production`, `storybook`) 전체 격리 실행 및 `check-failing-set`, `standingChecks.sh h6c --without-baselines`, `rungates.sh h6c`, `yarn workspace @canard/schema-form lint`, `yarn workspace @canard/schema-form typecheck`, `git diff --check`.
- **Read** — `MODEL.md` 119–121·200–206·224·245·305–355·387–411행, `DECISIONS.md` 80행, `settleInput.ts` 90–370·445–620·690–776행, `applyInputWrites.ts` 1–165행, `refreshSources.ts` 1–38행, `writeSource.ts` 1–100·150–250행, `advanceDerived.ts` 1–60행, `copyState.ts` 1–60행, `types.ts` 405–470행, `fixtures/stateReplay.setup.ts` 1–28행, `stateReplay.test.ts` 1–60·240–340행, `settlementBaselines.test.ts` 1–120·365–445행, `derivedFailureStaleness.test.ts` 1–51행, `H5-BRANCH-POINT-CLOSED.md` 1–104행, `tools/step-engine/bin/check-failing-set` 및 `test-engine`.
- **Not Checked** — H6c에서는 `solve.ts`·`project.ts`를 수정하지 않아 H6b의 7개 조건 제거 프로브를 재실행하지 않았습니다. 기준선 파일이 필요한 `standingChecks.sh` 항목, `yarn build`, 원격 CI도 실행하지 않았습니다. `production`은 작업공간에 이미 있던 `dist` 번들을 사용했습니다.

## H6d. The engine on the same scene

추적 트리를 전혀 바꾸지 않고 스크래치 파일(`probe_h6d_engine.test.ts`, Vitest `step-ref-probe/vitest.probe.config.mjs`)에서 `step-reference/engine-readings` 비교 테스트가 사용하는 엔진 진입점(`createEngine` → `fieldNodeFactory(blueprint(schema, { isTerminal: isRenderTerminal }), ...)` 및 `startSceneRun` → `fieldNodeFactory(blueprint(schema), ...)`)으로 H6c의 스키마(`suspendedRootSchema`: 루트 `controls.active: '@.open === true && ./price !== 1'`, `price` `controls.derived: '@.fail ? 1 : 2'`, `memo: string`)를 구성했습니다.

엔진은 7개 연산 중 첫 연산 실행 전 **구성 단계(`blueprint`)에서 폼을 거부**하므로 지시에 따라 중단했습니다. 엔진·인터프리터·테스트·목록·`MODEL.md`는 변경하지 않았습니다.

| Stage / Operation | Served / Refused | Refusal / Error | Root output | `/price` liveness | `/price` value | `/price` output |
| --- | --- | --- | --- | --- | --- | --- |
| Construction (`createEngine` / `startSceneRun`, `blueprint`) | **Refused** | `JSON_SCHEMA_ERROR` (`JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`, refusal: `gate`, `schemaPath: "#"`, `"gate at #; not served by the engine yet"`) | — | — | — | — |
| 1–7 operations (`load` ~ `recovery without reset`) | Not run (construction refused) | — | — | — | — | — |

### H6d Verification Scope

- **Executed** — `probe_h6d_engine.test.ts` (`createEngine` 및 `startSceneRun` 호출), `git diff --check`, `git status --short`.
- **Read** — `engine-readings/detachedSubtreeReset.test.ts`, `engine-readings/fixtures/strategy/compareStrategyHistory.ts`, `differential-probe/engine/createEngine.ts`, `differential-probe/engine/applyAction.ts`, `boundary-scenes/fixtures/utils/startSceneRun.ts`, `fixtures/readEngineCheckpoint.ts`.
- **Not Checked** — 엔진이 구성 단계에서 `gate at #`로 거부해 7개 연산(`load`, `/memo = 'edited'`, `context fail: true`, `reset`, `context fail: false`, `/memo = 'later'`, `recovery without reset`)의 엔진 실행 결과는 존재하지 않습니다.

## H6e. Outstanding invalidations

| H7 §4 proposed sentence or item | Inherited draft compared with `HEAD` |
| --- | --- |
| `Solve(S, M, P, I)` in Principle and each call | 반영. 17행과 Settlement의 두 호출에 있었습니다. |
| A derived field compares its dependency key with the preceding solution and reads the outstanding whole-write invalidations in the same Solve. | 다르게 반영. 27행에 기존 derivation/reaction 결론을 이어 붙였습니다. 제안의 문장으로 정리했습니다. |
| The instance tree also carries I, the set of instances invalidated by whole writes since the last successful Solve. | 반영. 91행의 목록 항목에 있었습니다. |
| It starts empty. | 다르게 반영. 91행 괄호 속 절을 독립 문장으로 복원했습니다. |
| A surviving instance takes its membership with it when it moves. | 다르게 반영. 91행 괄호 속 절을 독립 문장으로 복원했습니다. |
| Retiring an instance removes it from I. | 다르게 반영. 91행 괄호 속 절을 독립 문장으로 복원했습니다. |
| A fresh instance appears under the ordinary appearance rule. | 다르게 반영. 91행 괄호 속 절을 독립 문장으로 복원했습니다. |
| I₀ is the incoming set. | 다르게 반영. 96행에서 `S₀`·`M₀`를 소개하는 문장에 이어 붙였습니다. 같은 위치에서 세 입력을 한 문장으로 유지했습니다. |
| Write provenance expires with the operation. | 반영. 96행의 만료 목록에도 중복되어 있어 목록의 항목을 뺐습니다. |
| The invalidations of installed writes belong to the store and survive until consumed. | 반영. 96행에 있었습니다. |
| `c`, `K(p)` and `stale(p)` equations | 반영. `c = out\|Dep`가 197행에 중복으로 남아 있어 제거했습니다. `held(p)`는 기존 정의를 별도 줄로 유지했습니다. |
| Every evaluation within a Solve uses the same incoming keys and I. | 다르게 반영. 208행이 모드와 로드 보호도 고정한다고 명시합니다. 기존 입력의 수명을 보존하기 위해 유지했습니다. |
| Only a successful Solve advances keys and consumes all of its incoming I, including for a formula held by the mode or the load filter. | 반영. 초안에서 탈락한 정상 결과의 저장과 평가를 보류한 공식의 키 갱신 규칙을 복원했습니다. |
| A throwing expression keeps its incoming held value and key, an absent key included. | 반영. |
| If the Solve succeeds, that whole write alone gives no retry. | 다르게 반영. 208행에 기존 `derivedFailureStaleness.test.ts` 근거가 붙어 있어 유지했습니다. |
| A failed Solve consumes nothing, even for an expression evaluated before exhaustion. | 반영. |
| Membership of the target instance in I | 반영. 216행의 레이아웃 비교 입력에 있었습니다. |
| No exception, failure report or failed decision is carried to the next operation. | 반영. |
| The diagnostic readings supply the published view. | 반영. |
| An invalidation records an installed write and carries no outcome of an evaluation. | 반영. |
| The solution starting a caller step is x₀. | 반영. |
| For a reaction step it is the solution the reaction reads. | 반영. |
| The empty appearance baseline in a load scope does not erase the solution used to identify the target and compare the replacement. | 반영. |
| After the equality test, an effective whole write whose value differs from the path's output at the start of the step adds its surviving strict descendant instances to I. | 반영. |
| No other write adds an invalidation. | 반영. |
| Only a selected derived rule reads it. | 반영. |
| An equal write dropped at its address leaves I untouched. | 반영. |
| The three installations of `(S, I)` | 반영. |
| Each installation above updates the sources and I together. | 반영. |
| At each call, x := Solve(S, M, P, I). | 반영. |
| On success set I := ∅ before the next reaction. | 반영. |
| On failure select the checkpoint under The budget error without advancing P or L. | 반영. |
| A successful Solve with automatic writes off consumes I under the same rule. | 반영. |
| Each Solve uses the mode of its own operation. | 반영. |
| If the first Solve succeeded, commit that first solution with its memory and empty I. | 다르게 반영. 349행에서 기존 첫 해의 범위와 반응 쓰기 폐기를 같은 문장에 유지했습니다. |
| Discard all later reaction writes and their invalidations. | 다르게 반영. 349행의 첫 성공 분기에 포함되어 있었습니다. |
| If the first Solve failed, store (S₀, I₀) ⊕ w as installed before that Solve. | 다르게 반영. 349행에서 메모리, 기준선, 진단 게시와 한 문장으로 이어졌습니다. |
| Memory stays M₀ and x₀ remains the baseline of the next settlement. | 다르게 반영. 같은 분기의 절로 유지하여 실패 체크포인트를 한곳에서 읽을 수 있습니다. |
| Publish the diagnostic readings as specified above for loop exhaustion. | 다르게 반영. 독립 교체를 설명하는 기존 게재 규칙을 포함한 표현을 유지했습니다. |
| A commit stores the sources, keys and marks of the selected checkpoint with no outstanding invalidations. | 다르게 반영. 357행에서 비활성 필드의 키·마크 만료를 같은 문장에 유지했습니다. |
| A load installs a whole replacement at each root of its scope. | 미반영. |
| A reset selects its live targets in x₀ before establishing the empty appearance baseline. | 미반영. |
| Initialization still takes place when the original equals the output. | 미반영. |
| Apply the whole-write difference test to each scope root for I. | 미반영. |
| Load protection, the empty baselines and the opportunity to give defaults in that scope end with the operation, including on a budget error. | 미반영. |
| Only the selected checkpoint survives. | 미반영. |
| A reset clears interaction flags at its selected commit. | 미반영. |
| A failed first Solve leaves interaction memory in M₀. | 미반영. |
| Each batch member selects its own checkpoint and passes the resulting whole state to the next member. | 미반영. |
| A diagnostic publication changes neither x₀ nor the outstanding invalidations of the installed store. | 미반영. |
| T5 status and proof premise including I, equality and checkpoint selection | 미반영. |
| T5 proof references to derived, write judgement, the loop and a load | 미반영. |
| T1 and T3 include the incoming I in their inputs | 미반영. |
| Include I in replay and in each affected formula's consumed facts. | 미반영. T1·T3·T5의 구현 의무와 C7의 캐시에 각각 반영했습니다. |
| T12 reference to Objects: whole state and Pass the selected store, including I, to the next member. | 미반영. |
| T8 reference to Reactions: how a write is judged | 이미 `HEAD`에 있었습니다. |
| T1 throw evidence, T5 replay and T12 prefix evidence, reset reference | T1 throw 근거와 reset 파일 참조는 이미 있었습니다. 새 테스트의 T5·T12 참조는 미반영이었습니다. |
| Part D: appearing derived start, reused-loop charges, restarted-run diagnostic sweep | 세 문장 모두 반영. 각각 출현의 시작값, 건너뛴 실행의 예산, 진단 순회의 범위를 정합니다. `I`의 소비 규칙과 겹치거나 충돌하지 않아 유지했습니다. |

### Model changes

| `HEAD` → working line | Old text | New text | Wording |
| --- | --- | --- | --- |
| 17 → 17 | x = Solve(S, M, P) -- derivation: the solved state of sources S, memory M, previous solution P | x = Solve(S, M, P, I) -- derivation: the solved state of sources S, memory M, previous solution P, invalidations I | 호출 시그니처와 범례를 함께 갱신했습니다. |
| 27 → 27 | A derived field compares its dependency key with the preceding solution inside `Solve`, so its recomputation is derivation, not reaction. | A derived field compares its dependency key with the preceding solution and reads the outstanding whole-write invalidations in the same `Solve`. | 제안 문구. |
| 91 → 91 | 4. the instance tree: mount-local identities with node type, aligned positions, the next identity, source presence, object extras, array extent and ordered raw extras, and conditionally inactive sources with their owner, node type and the strategy they last committed; | 4. the instance tree: mount-local identities with node type, aligned positions, the next identity, source presence, object extras, array extent and ordered raw extras, and conditionally inactive sources with their owner, node type and the strategy they last committed. | 제안 문구. 상태 목록에 맞춰 마지막 문장의 문장부호를 조정했습니다. |
| 91 → 91 | — | The instance tree also carries `I`, the set of instances invalidated by whole writes since the last successful `Solve`. | 제안 문구. 상태 목록에 맞춰 마지막 문장의 문장부호를 조정했습니다. |
| 91 → 91 | — | It starts empty. | 제안 문구. 상태 목록에 맞춰 마지막 문장의 문장부호를 조정했습니다. |
| 91 → 91 | — | A surviving instance takes its membership with it when it moves. | 제안 문구. 상태 목록에 맞춰 마지막 문장의 문장부호를 조정했습니다. |
| 91 → 91 | — | Retiring an instance removes it from `I`. | 제안 문구. 상태 목록에 맞춰 마지막 문장의 문장부호를 조정했습니다. |
| 91 → 91 | — | A fresh instance appears under the ordinary appearance rule; | 제안 문구. 상태 목록에 맞춰 마지막 문장의 문장부호를 조정했습니다. |
| 96 → 96 | `S₀` and `M₀` are the incoming store and memory. | `S₀` and `M₀` are the incoming store and memory; `I₀` is the incoming set. | 기존 초기 상태 소개와 합쳤으며 만료 목록에서 중복된 항목을 제거했습니다. |
| 96 → 96 | The operation also holds working memory that expires at its boundary: the previous solution `P`, the injection baseline `x_seen`, the set `L` of instances live in any completed solution of this operation, load protection, write provenance, per-declaration reaction counts and pending reports. | The operation also holds working memory that expires at its boundary: the previous solution `P`, the injection baseline `x_seen`, the set `L` of instances live in any completed solution of this operation, load protection, per-declaration reaction counts and pending reports. | 기존 초기 상태 소개와 합쳤으며 만료 목록에서 중복된 항목을 제거했습니다. |
| 96 → 96 | — | Write provenance expires with the operation. | 기존 초기 상태 소개와 합쳤으며 만료 목록에서 중복된 항목을 제거했습니다. |
| 96 → 96 | — | The invalidations of installed writes belong to the store and survive until consumed. | 기존 초기 상태 소개와 합쳤으며 만료 목록에서 중복된 항목을 제거했습니다. |
| 197 → 197 | A derived field `p` has the declaration `d`, the static dependency list `Dep`, the function `f`, and `c = out\|Dep`. | A derived field `p` has the declaration `d`, the static dependency list `Dep`, and the function `f`. | 별도 `c` 정의와 충돌하는 축약 표기를 제거했습니다. |
| 200 → 200 | K(p) = (d, c) as of the previous solved state; held(p) = the source of p | K(p) = the incoming comparison key of p, possibly absent | 제안 표기. 기존 `held(p)`의 정의를 독립 줄에 유지했습니다. |
| 200 → 200 | stale(p) ⇔ (d, c) ≠ K(p) ∨ p appeared ∨ an ancestor of p was invalidated by a whole write since the previous Solve | stale(p) ⇔ (d, c) ≠ K(p) ∨ p appeared ∨ p ∈ I | 제안 표기. 기존 `held(p)`의 정의를 독립 줄에 유지했습니다. |
| 200 → 200 | — | held(p) = the source of p | 제안 표기. 기존 `held(p)`의 정의를 독립 줄에 유지했습니다. |
| 200 → 200 | — | c = the readings of Dep, including the context inputs of the expression | 제안 표기. 기존 `held(p)`의 정의를 독립 줄에 유지했습니다. |
| 206 → 208 | A throwing expression keeps both the incoming held value and the incoming key, an absent key included, and is evaluated again only when the staleness rule next applies; a whole write of an ancestor that it has consumed gives no retry of its own (`derivedFailureStaleness.test.ts`). | A throwing expression keeps its incoming held value and key, an absent key included. | 제안 문구. 같은 해 안에서 모드·보호도 고정된다는 기존 의미와 throw 근거를 유지했습니다. |
| 206 → 208 | A formula deliberately held by the automatic-write mode or the load filter advances its key when no evaluation threw. | A formula held by the mode or the load filter advances its key when no evaluation threw. | 제안 문구. 같은 해 안에서 모드·보호도 고정된다는 기존 의미와 throw 근거를 유지했습니다. |
| 206 → 208 | Successive evaluations inside one `Solve` use its incoming memory, invalidations, mode and load protection; keys change only at its end. | Every evaluation within a `Solve` uses the same incoming keys and `I`, along with its incoming mode and load protection. | 제안 문구. 같은 해 안에서 모드·보호도 고정된다는 기존 의미와 throw 근거를 유지했습니다. |
| 206 → 208 | — | Only a successful `Solve` advances keys and consumes all of its incoming `I`, including for a formula held by the mode or the load filter. | 제안 문구. 같은 해 안에서 모드·보호도 고정된다는 기존 의미와 throw 근거를 유지했습니다. |
| 206 → 208 | — | If the `Solve` succeeds, that whole write alone gives no retry (`derivedFailureStaleness.test.ts`). | 제안 문구. 같은 해 안에서 모드·보호도 고정된다는 기존 의미와 throw 근거를 유지했습니다. |
| 206 → 208 | — | A failed `Solve` consumes nothing, even for an expression evaluated before exhaustion. | 제안 문구. 같은 해 안에서 모드·보호도 고정된다는 기존 의미와 throw 근거를 유지했습니다. |
| 214 → 216 | The relation above includes the source, selection, liveness in `P`, comparison key, whole-write invalidation, input mode, load scope and protection, context and provenance wherever the occurrence reads them. | The relation above includes the source, selection, liveness in `P`, comparison key, membership of the target instance in `I`, input mode, load scope and protection, context and provenance wherever the occurrence reads them. | 제안 문구. |
| 222 → 224 | — | An appearing derived member, however, starts stale without its kept value and is computed during the loop's first run, preventing a dormant source kept while inactive from overriding the caller's write before that member evaluates. | 인계본 Part D 문장 유지. |
| 224 → 226 | — | When a reused loop is restarted later in the same `Solve`, its budget resumes from the first layout's charge count and last tuple in a virtual ledger, so skipping an unchanged layout never alters whether the 65th attempt exhausts. | 인계본 Part D 두 문장 유지. |
| 224 → 226 | — | That last complete sweep is sought only within the restarted run—falling back to that run's canonical start when it fails before completing one—so a stale sweep from before the restart is never published. | 인계본 Part D 두 문장 유지. |
| 228 → 230 | Nothing about a failure persists in `σ`, so every operation is judged on its own: a declaration whose failure survives a later operation is reported again in that operation and leaves the form degraded again. | No exception, failure report or failed decision is carried to the next operation. | 제안 문구. 기존 운영별 실패 규칙은 독립 문장으로 유지했습니다. |
| 228 → 230 | — | The diagnostic readings supply the published view. | 제안 문구. 기존 운영별 실패 규칙은 독립 문장으로 유지했습니다. |
| 228 → 230 | — | An invalidation records an installed write and carries no outcome of an evaluation. | 제안 문구. 기존 운영별 실패 규칙은 독립 문장으로 유지했습니다. |
| 228 → 230 | — | Every operation is judged on its own: a declaration whose failure survives a later operation is reported again in that operation and leaves the form degraded again. | 제안 문구. 기존 운영별 실패 규칙은 독립 문장으로 유지했습니다. |
| 274 → 276 | — | For target selection and the whole-write difference test, the solution starting a caller step is `x₀`. | 실패 상태의 주소 동등 판정까지 바꾸면 기존 복구 결정과 충돌하여, H7의 두 비교 중 차이 판정과 대상 선택에 적용 범위를 명시했습니다. |
| 274 → 276 | — | For a reaction step that test uses the solution the reaction reads. | 앞 문장과 같은 차이 판정을 가리키도록 수정했습니다. |
| 274 → 276 | — | The empty appearance baseline in a load scope does not erase the solution used to identify the target and compare the replacement. | 제안 문구. |
| 282 → 284 | - An effective whole write invalidates its derived descendants exactly when its value differs from the path's output at the start of the step. | - After the equality test, an effective whole write whose value differs from the path's output at the start of the step adds its surviving strict descendant instances to `I`. | 제안 문구. |
| 282 → 284 | — | No other write adds an invalidation. | 제안 문구. |
| 282 → 284 | — | Only a selected derived rule reads it. | 제안 문구. |
| 282 → 284 | — | An equal write dropped at its address leaves `I` untouched. | 제안 문구. |
| 322 → 324 | S := S₀ ⊕ w ; P := x₀ ; x_seen := x₀ -- both empty in a load scope | (S, I) := (S₀, I₀) ⊕ w ; P := x₀ ; x_seen := x₀ -- P and x_seen empty in a load scope | 제안 표기. 범위 주석이 어느 기준을 가리키는지 명시했습니다. |
| 325 → 327 | x := Solve(S, M, P) ; P := x ; L := L ∪ live(x) | x := Solve(S, M, P, I) ; P := x ; L := L ∪ live(x) ; I := ∅ | 제안 표기. 성공 경로의 소비를 한 줄에 표시했습니다. |
| 328 → 330 | S := S ⊕ proposed default write ; x := Solve(S, M, P) ; P := x ; L := L ∪ live(x) | (S, I) := (S, I) ⊕ proposed default write ; x := Solve(S, M, P, I) ; P := x ; L := L ∪ live(x) ; I := ∅ | 제안 표기. 기본값 뒤 성공 경로의 소비를 한 줄에 표시했습니다. |
| 331 → 333 | S := S ⊕ W ; x_seen := x | (S, I) := (S, I) ⊕ W ; x_seen := x | 제안 표기. |
| 334 → 337 | — | Each installation above updates the sources and `I` together. | 제안 문구. |
| 334 → 337 | — | At each call, `x := Solve(S, M, P, I)`. | 제안 문구. |
| 334 → 337 | — | On success set `I := ∅` before the next reaction. | 제안 문구. |
| 334 → 337 | — | On failure select the checkpoint under The budget error without advancing `P` or `L`. | 제안 문구. |
| 341 → 345 | — | A successful `Solve` with automatic writes off consumes `I` under the same rule. | 제안 문구. |
| 341 → 345 | — | Each `Solve` uses the mode of its own operation. | 제안 문구. |
| 345 → 349 | When the first `Solve` succeeded, the committed state is that first solved state: the caller's writes with every condition, type and derived value calculated, no default, no injection, memory as of that `Solve`. | When the first `Solve` succeeded, commit that first solved state (the caller's writes with every condition, type and derived value calculated, no default, no injection, memory as of that `Solve`) with empty `I`, and discard all later reaction writes and their invalidations. | 독립 교체와 진단 내용을 보존하도록 기존 체크포인트 문장에 연결했습니다. |
| 345 → 349 | When the first `Solve` itself fails, the sources `S₀ ⊕ w` are stored, memory stays `M₀`, and `x₀` stays the baseline of the next settlement; the form publishes the diagnostic readings of the last complete sweep, including replacements selected by conditions outside the exhausted loop. | When the first `Solve` itself fails, store `(S₀, I₀) ⊕ w` as installed before that `Solve`; memory stays `M₀`, and `x₀` remains the baseline of the next settlement; the form publishes the diagnostic readings of the last complete sweep, including replacements selected by conditions outside the exhausted loop. | 독립 교체와 진단 내용을 보존하도록 기존 체크포인트 문장에 연결했습니다. |
| 353 → 357 | The commit stores `K`, marks and sources; marks and `K` of fields that are not live are forgotten. | The commit stores the sources, keys and marks of the selected checkpoint with no outstanding invalidations; marks and `K` of fields that are not live are forgotten. | 비활성 필드의 기존 소거 규칙을 같은 문장에 보존했습니다. |
| 387 → 391 | — | A load installs a whole replacement at each root of its scope. | 제안 문구. 전체 교체와 차이 판정을 A load에 함께 배치했습니다. |
| 387 → 391 | — | Apply the whole-write difference test to each scope root for `I`. | 제안 문구. 전체 교체와 차이 판정을 A load에 함께 배치했습니다. |
| 395 → 399 | After the load nothing of this rule remains. | Load protection, the empty baselines and the opportunity to give defaults in that scope end with the operation, including on a budget error. | 제안 문구. |
| 395 → 399 | — | Only the selected checkpoint survives. | 제안 문구. |
| 411 → 415 | A reset clears the interaction state of every field in its scope, as on remount. | A reset clears interaction flags in its scope at its selected commit. | 제안 문구. 초기화 범위 및 새 테스트의 근거 문장과 연결했습니다. |
| 411 → 415 | A subtree reset with no live target leaves the form unchanged: addressed through a held reference to an instance that has left it is refused like a held write, with the same warning, and a path that selects no live field is ignored (`detachedSubtreeReset.test.ts`). | A subtree reset with no live target leaves the form unchanged: addressed through a held reference to an instance that has left it is refused like a held write, with the same warning, and a path that selects no live field is ignored. | 제안 문구. 초기화 범위 및 새 테스트의 근거 문장과 연결했습니다. |
| 411 → 415 | — | A reset selects its live targets in `x₀` before establishing the empty appearance baseline. | 제안 문구. 초기화 범위 및 새 테스트의 근거 문장과 연결했습니다. |
| 411 → 415 | — | Initialization still takes place when the original equals the output. | 제안 문구. 초기화 범위 및 새 테스트의 근거 문장과 연결했습니다. |
| 411 → 415 | — | A failed first `Solve` leaves interaction memory in `M₀`. | 제안 문구. 초기화 범위 및 새 테스트의 근거 문장과 연결했습니다. |
| 411 → 415 | — | `detachedSubtreeReset.test.ts` covers this distinction and recovery from a reset of a suspended root. | 제안 문구. 초기화 범위 및 새 테스트의 근거 문장과 연결했습니다. |
| 419 → 423 | A batch is the fold of its writes: each member settles and commits at its call, with its own input mode, checkpoint rules, a fresh failure tracker and an initially empty `L`, exactly as outside a batch. | A batch is the fold of its writes: each member selects its own checkpoint and passes the resulting whole state to the next member. | 제안 문구. 호출별 모드와 준비 상태를 다음 문장에 유지했습니다. |
| 419 → 423 | — | Each member uses its own input mode, a fresh failure tracker and an initially empty `L`, exactly as outside a batch. | 제안 문구. 호출별 모드와 준비 상태를 다음 문장에 유지했습니다. |
| 434 → 438 | A failed first `Solve` does not change the baseline of the next settlement: that stays `x₀` (`settlementBaselines.test.ts`, `edgeObservation.test.ts`, `settlementEdgeFailures.test.ts`). | A diagnostic publication changes neither `x₀` nor the outstanding invalidations of the installed store (`settlementBaselines.test.ts`, `edgeObservation.test.ts`, `settlementEdgeFailures.test.ts`). | 제안 문구. 기존 근거 파일을 유지했습니다. |
| 450 → 454 | Proved under H: the read relation contains every influence (the selected container shape, projection masks, placeholder kinds, key presence and both virtual readings included), instance identities and failure reports are allocated canonically, and the layout and candidate identity at every reached occurrence are deterministic functions of selection, committed alignment and supplied input. | Proved under H: the read relation contains every influence (the selected container shape, projection masks, placeholder kinds, key presence, `I` and both virtual readings included), instance identities and failure reports are allocated canonically, and the layout and candidate identity at every reached occurrence are deterministic functions of selection, committed alignment and supplied input. | T1 읽기 관계에 `I`를 포함했습니다. |
| 452 → 456 | Proved under H: the read relation of T1, and the equations judged with that `Solve`'s incoming memory, mode and load filter. | Proved under H: the read relation of T1, and the equations judged with that `Solve`'s incoming memory, `I`, mode and load filter. | T3의 해 입력에 `I`를 포함했습니다. |
| 455 → 459 | Proved with the seven-part whole state, which includes the departure settings selected at the last commit and the raw tuple extras in order; no condition decision is needed. | Proved with the seven-part whole state, including the selected departure settings and ordered raw tuple extras. | 제안 문구. 기존 상태 요소와 재실행 근거를 함께 유지했습니다. |
| 455 → 459 | `stateReplay.test.ts`; `departureSettingsByField.test.ts`; `tuplePlaces.test.ts` | `stateReplay.test.ts`; `departureSettingsByField.test.ts`; `tuplePlaces.test.ts`; `detachedSubtreeReset.test.ts` | 제안 문구. 기존 상태 요소와 재실행 근거를 함께 유지했습니다. |
| 455 → 459 | — | Equal stores and ordered writes give equal invalidations, and the selected checkpoint determines which survive. | 제안 문구. 기존 상태 요소와 재실행 근거를 함께 유지했습니다. |
| 455 → 459 | — | No history of attempts is needed. | 제안 문구. 기존 상태 요소와 재실행 근거를 함께 유지했습니다. |
| 455 → 459 | — | The seven-part state includes `I` in the instance tree. | 제안 문구. 기존 상태 요소와 재실행 근거를 함께 유지했습니다. |
| 463 → 467 | `batchSceneObservation.test.ts`; `edgeObservation.test.ts`; `settlementEdgeFailures.test.ts` | `batchSceneObservation.test.ts`; `edgeObservation.test.ts`; `settlementEdgeFailures.test.ts`; `detachedSubtreeReset.test.ts` | T12 배치 근거와 C7 캐시 입력을 추가했습니다. |
| 463 → 467 | — | A cache includes membership in `I` in each affected formula’s consumed facts. | T12 배치 근거와 C7 캐시 입력을 추가했습니다. |
| 478 → 482 | Objects: field instances, membership edits, whole state; Derivation: a declaration that throws; Settlement: the budget error, the commit, interaction, resets | Objects: field instances, membership edits, whole state; Derivation: derived, a declaration that throws; Reactions: how a write is judged; Settlement: the loop, the budget error, the commit, a load, interaction, resets | 제안 참조. |
| 486 → 490 | Settlement: the loop, automatic writes off, the budget error, the commit, interaction, resets; Edge: batches, the delivery | Objects: whole state; Settlement: the loop, automatic writes off, the budget error, the commit, interaction, resets; Edge: batches, the delivery | 제안 참조. |
| 490 → 494 | The working source and its selection are functions of the whole state and the ordered writes, so T5 needs no additional state. | The seven-part state includes `I` in the instance tree. | 제안 문구. |
| 490 → 494 | — | Equal stores and ordered writes give equal invalidations, and the selected checkpoint determines which survive. | 제안 문구. |
| 490 → 494 | — | No history of attempts is needed. | 제안 문구. |
| 494 → 498 | Equal inputs give the same initial layout and canonical starts. | Equal inputs, including `I`, give the same initial layout and canonical starts. | 귀납의 같은 입력에 `I`를 포함했습니다. |
| 500 → 504 | — | Include `I` in each affected formula’s consumed facts. | 공식의 소비 입력을 명시했습니다. |
| 502 → 506 | Publish only complete solutions to reactions, with the mode, the failure fallback and protected initial values in their equations. | Publish only complete solutions to reactions, with the received `I`, the mode, the failure fallback and protected initial values in their equations. | 반응이 읽는 해의 입력을 명시했습니다. |
| 504 → 508 | Replay from the complete state, the retained hidden sources, the departure settings of `x₀` and the ordered raw extras included; keep the failed diagnostic view apart from the successful baseline and from per-operation reports. | Replay from the complete state, including `I`, the retained hidden sources, the departure settings of `x₀` and the ordered raw extras included; keep the failed diagnostic view apart from the successful baseline and from per-operation reports. | 기존 재실행 입력 목록에 `I`를 포함했습니다. |
| 511 → 515 | Start each member with `L = ∅`, commit it with its own `L`, keep its reports and cleared identities, and deliver only the outer comparison of published endpoints. | Start each member with `L = ∅`, use its own `L` at commit, keep its reports and cleared identities, and deliver only the outer comparison of published endpoints. | 제안 문구. 선택된 체크포인트의 커밋과 연결했습니다. |
| 511 → 515 | — | Pass the selected store, including `I`, to the next member. | 제안 문구. 선택된 체크포인트의 커밋과 연결했습니다. |

`HEAD` 대비 추가·변경한 설명 문장은 71개입니다. 이 중 3개는 인계받아 유지한 Part D 문장입니다. 수식·호출 표기와 증명·테스트 참조 변경은 13개입니다.

### Interpreter

- `types.ts:431`, `settleInput/SettlementWork.ts:13` — 경로 집합을 논리적 수명인 `Slot.instance`의 숫자 집합으로 교체했습니다. 체크포인트에서 필드의 부재는 빈 집합을 뜻합니다. `settleInput.ts:220`에서 복제하여 연산이 이전 체크포인트를 변경하지 않습니다.
- `settleInput/applyInputWrites.ts:70–163` — 동등 쓰기 검사를 먼저 수행합니다. 쓰기마다 단계 시작 출력과 교체 값을 비교하고, 실제 교체 아래의 엄격한 자손 중 쓰기 전후 생존한 인스턴스를 기록합니다. 원본과 출력이 같을 때도 로드·리셋 설치 자체는 수행합니다. 호출자와 반응의 차이 판정 기준은 각각 `x₀`와 완성된 반응 해입니다. 폼 전체 로드가 기존 인스턴스 트리를 보존하지 않는 문제는 Open items에 적었습니다.
- `settleInput/solveInputLayout.ts:65–82,142`, `solve.ts:469–473`, `solve/consumedFacts.ts:124–125` — 첫 평가 전에 저장소에서 사라진 수명은 제거합니다. 파생 계산과 레이아웃 재사용이 같은 집합을 읽고, 성공한 해만 이를 소비합니다. 모드를 끄거나 해 내부에서 식이 예외를 던져도 해가 성공하면 집합을 소비합니다.
- `settleInput.ts:466–479,506–541` — 첫 실패에서 소스의 설치 전용 사본, 설치된 집합, 기존 `M₀`와 `x₀`를 저장합니다. 첫 해가 성공했다면 집합이 없는 체크포인트를 복사하고, 이후 반응이 실패하면 그 체크포인트를 선택합니다.
- `copyState.ts:19,31`, `fixtures/stateReplay.setup.ts:23` — 전체 상태를 복사할 때 집합을 복제하고 재실행 입력에 노출합니다. `layoutLoopReach.test.ts`, `departureOrder.test.ts`, `retire/applyDepartureSources.ts`의 직접 호출은 새 필드명과 빈 집합을 전달합니다. 참조 계산은 제품 엔진과 독립적으로 실행됩니다.

### Cases

아래 사례는 먼저 `detachedSubtreeReset.test.ts`에 작성하고 두 파일을 실행했습니다. 수정 전 종료 코드는 `1`(25 통과, 2 실패)이었고, 최종 실행은 `0`(27 통과)이었습니다.

| Case | Inherited run | Final run | Derivation |
| --- | --- | --- | --- |
| Whole write A vs two leaf writes B and copy of A | 통과 | 통과 | `MODEL.md:284,349,459`. 첫 해 실패가 쓰기와 I를 보존합니다. A에서만 가격이 엄격한 자손이며 `stale(p)`가 참이라 2입니다. B는 보유 소스 9입니다. 복사한 A는 같은 무효화와 키로 재실행합니다. |
| Successive failures at two scopes | 통과 | 통과 | `MODEL.md:284,324,349`. 두 번째 설치는 I₀에 다른 생존 자손을 더합니다. 실패한 두 해 모두 소비하지 않아 양쪽 공식이 2를 냅니다. |
| Insertion moves the invalidated item | 실패. 원래 첫 항목이 옮겨 간 `/rows/1/price`에서 예상 7, 실측 2 | 통과. `/rows/1/price = 7`, `/rows/2/price = 2` | `MODEL.md:91,203,284`. 기존 첫 항목은 키와 보호된 로드 소스 7을 유지합니다. 기존 둘째 항목은 쓰기가 무효화한 수명에 해당하여 2를 다시 계산합니다. |
| Recover with automatic writes off | 통과 | 통과 | `MODEL.md:203–208,345,349`. 리셋이 비워 둔 소스를 모드를 끈 성공 해가 보유하며 I를 소비합니다. 모드를 다시 켜도 출현이나 키 변화가 없어 비어 있습니다. |
| Direct price write after failed reset | 통과 | 통과 | `MODEL.md:203–208,284,349`. 직접 쓰기는 자신의 수명에 표시를 추가하거나 지우지 않습니다. 첫 해가 또 실패하므로 조상 리셋의 표시가 남아 복구 결과는 2입니다. |
| Reset whose original equals its output | 실패. 직접 쓰기 뒤 예상 9, 실측 2 | 통과. 직접 쓰기 뒤 9 | `MODEL.md:284,391,415`. 리셋은 설치하지만 시작 출력과 같아 표시를 남기지 않습니다. 후속 직접 쓰기는 키를 바꾸지 않으며 복구는 9를 보유합니다. |
| Every prefix of failure, reset and recovery batch | 통과 | 통과 | `MODEL.md:423,467,515`. 각 호출이 선택한 전체 상태를 넘기므로 접두 구간의 읽기와 저장 상태가 단건 실행과 같습니다. 끝에서 `/box/price = 2`입니다. |
| Suspended root and existing variants | 통과 | 통과 | `DECISIONS.md:80`, `MODEL.md:349,391,415` 및 H6c §4. 실패 중 루트 부재, 원본 메모 복구, 일반 비활성 리셋 건너뜀과 기본값 만료가 유지됩니다. |

### Open items

- **Reload of an existing form.** `settleInput.ts:160,175–203,473–475`의 `baseline = isLoad ? undefined : previous`는 전체 로드 시 기존 소스 슬롯, 성공 기준선과 메모리를 초기화합니다. 그러므로 전체 로드까지 실패했던 경우 이후 복구가 기존 형제도 새로 출현한 것으로 보고 기본값을 줄 수 있습니다. H7 §5에서 읽은 `MODEL.md:349,391`은 같은 타입 수명과 마지막 성공 기준선의 보존을 요구합니다. 스코프 설치의 차이 비교에 `previous.committed`를 연결했으나, 기존 전체 로드에서 생존해야 할 인스턴스와 I의 보존은 기준선 문제에 의존하므로 이 작업에서 다루지 않았습니다.
- **Equality during recovery.** H7 §4의 “The solution starting a caller step is x₀”를 주소의 동등 판정에도 적용한 첫 구현에서 `settlementBaselines.test.ts`는 수동 값 999 대신 부재를, `publishedUpdaterValue.test.ts`는 편집 후 복구 시 `{ a: 2 }` 대신 `{ a: 1 }`을 관측했습니다. 전자는 실패로 설치된 `/go = true`를 `false`로 되돌리는 쓰기가 `x₀`와 같다는 이유로 탈락한 경우입니다. `DECISIONS.md:77`의 `/rate = 5 → 0` 복구와 충돌하며, H7 §4는 기존 동등 규칙을 유지하라고 합니다. 그래서 제안의 시작 기준을 엄격한 자손의 차이 판정과 대상 선택에 명시하고, 기존 주소 동등 판정 및 updater의 게시값 읽기를 유지했습니다. 최초 격리 실행과 `test:engine`은 모두 종료 코드 `1`이었으며, 두 기존 단언은 기대값 변경 없이 회복했습니다.
- **Protection across a failed load.** 별도 순환이 첫 해를 실패시키는 보호값 사례와 보호 만료에 따른 주입은 이번 테스트에서 단언하지 않았습니다. 값 자체로 실패 루프를 막는 원본 보호 사례와는 별개의 질문입니다. `I`에는 설치한 쓰기의 사실만 들어가며 로드 보호나 진단 결정의 재개 상태는 저장하지 않습니다.
- **Other boundary cases.** 다중 멤버 그룹은 기존 가상 쓰기 확장 경로를 따르고, 종료된 수명은 집합에서 제거됩니다. 배열 이동은 삽입으로 실행했습니다. 항목 제거 후 같은 인덱스의 새 수명, 타입 교체, terminal 전환, 예외를 던지는 식과 해 소진의 조합에는 새로운 전용 단언을 추가하지 않았습니다. 계산 필드 자신의 리셋, 원본 없는 슬롯, 로드 출현만으로 낡아지는 공식은 H7 §5의 한계대로 별도의 재계산을 약속하지 않습니다.

### Proof dependencies

T1·T3에서 같은 해의 모든 평가와 레이아웃 재사용은 고정된 I를 읽습니다. T2는 기존 쓰기 순서 안에서 소스 설치와 생존 인스턴스 표시를 함께 처리합니다. T4·T11의 비용 단위는 그대로이며 집합을 계산할 때 새 Solve나 반응을 열지 않습니다. T5는 입력 저장소와 정렬된 쓰기가 같으면 같은 수명에 표시하고, 성공 여부와 체크포인트가 다음 상태를 결정한다는 귀납에 의존합니다. T12는 이 전체 상태를 각 호출에서 다음으로 넘기므로 동일한 귀납이 배치 접두 구간에 적용됩니다. C7에서 재사용을 안전하게 하려면 대상 인스턴스의 I 멤버십이 소비 사실 비교에 포함되어야 합니다.

T7a·T7b·T9′의 성공한 로드와 무충전 재로드 조건은 그대로입니다. T8은 순차 초기화와 보호가 유지되며, 출력 동등 여부가 로드 자체의 설치를 막지 않습니다. T9와 T10에서 중간 완성 해의 읽기는 그대로 보존합니다. 동등 쓰기 판정의 기존 실패 복구 의미와 전체 로드의 기존 기준선 결손은 위 Open items에 기록했습니다.

### Verification

| Check | Exit | Result |
| --- | ---: | --- |
| `unit`의 `detachedSubtreeReset.test.ts`, `layoutLoopReach.test.ts` | 0 | 2개 파일, 27건 통과 |
| `step-reference`, `unit`·`render`·`react18` 전체 격리 | 1 | `unit` 241개 파일에서 1,163건 통과·365건 등록 실패. `render`와 `react18`은 각각 2개 파일에서 5건 통과·5건 등록 실패. 합계 10건의 외부 구성 거부. 미등록 실패 0건, 등록 사례의 통과 전환 0건. |
| `yarn workspace @canard/schema-form test:engine` | 0 | 903개 파일의 실패 단언 2,358건이 일치했습니다. 기존 `Indirect, refusal not observed` 15건을 보고했습니다. |
| 5개 프로젝트 전체 격리, `check-failing-set` | 0 | 프로젝트 명령 자체는 등록 실패 때문에 모두 종료 코드 `1`입니다. 통합 대조는 실패 식별자 3,500건과 외부 구성 거부 529건을 확인했습니다. |

| Project | Files | Cases | Passed | Failed | Skipped | Unhandled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `unit` | 1,218 | 7,698 | 4,981 | 2,711 | 6 | 0 |
| `render` | 401 | 2,284 | 1,910 | 352 | 22 | 226 |
| `react18` | 401 | 2,284 | 1,889 | 353 | 42 | 227 |
| `production` | 11 | 28 | 19 | 9 | 0 | 0 |
| `storybook (chromium)` | 104 | 279 | 205 | 74 | 0 | 76 |

제품 엔진이 지원하는 폼에서 참조 인터프리터와 새로 달라진 비교는 관측되지 않았습니다. 등록 목록의 변경은 없습니다. `unit`의 건너뜀 6건은 보관된 H5 실행의 식별자와 같습니다.

두 파일 재현은 저장소 루트에서 다음 명령으로 실행했습니다.

```sh
node ./node_modules/vitest/vitest.mjs run --root packages/canard/schema-form --project unit src/core/engine/__tests__/step-reference/detachedSubtreeReset.test.ts src/core/engine/__tests__/step-reference/layoutLoopReach.test.ts
```

격리 실행은 패키지 루트에서 `node ../../../node_modules/vitest/vitest.mjs run --isolate --cache false --allowOnly=false --reporter ./tools/step-engine/bin/project-json-reporter.mjs`를 사용했습니다. 참조 디렉터리 실행은 `--project unit --project render --project react18` 및 디렉터리 필터를 지정했습니다. 전체에서는 각 프로젝트를 순서대로 선택했고 `SCHEMA_FORM_SCALE_RANGE=complete`를 설정했습니다. `production`에는 `NODE_ENV=production`과 `--configLoader runner`를 적용했고, Storybook은 샌드박스 밖에서 실행했습니다. 프로젝트별 JSON 보고서를 합친 후 `python3 packages/canard/schema-form/tools/step-engine/bin/check-failing-set /private/tmp/h6e-full-combined.json`을 실행했습니다.

| Check | Exit | Result |
| --- | ---: | --- |
| Check | Exit | Result |
| --- | ---: | --- |
| `standingChecks.sh h6e --without-baselines` | 0 | 검사 40개 모두 통과 |
| `rungates.sh h6e` | 0 | 2,561개 장면 중 2,146개를 지원합니다. 지원 장면의 끝점 7,512개에서 차이 0건, 검사 171건에서 실패 0건입니다. 구성 거부는 `options.terminal` 400건, `controls.injectTo` 11건, `ref` 4건입니다. |
| `yarn workspace @canard/schema-form lint` | 0 | 오류 없음 |
| `yarn workspace @canard/schema-form typecheck` | 0 | 오류 없음 |

### H6b seven-condition check

조건 하나씩 제거한 일곱 번의 격리 `unit` 실행에서 최종 `step-reference` 기준과 실패 식별자를 비교했습니다. H6b 기록을 바탕으로 1·3·6번의 구성 장면은 별도로 재현했습니다. 각 변형 이후 원본 파일을 복원했습니다.

| Condition removed | Additional failing tests | Observed difference |
| --- | ---: | --- |
| 1. `context.automatic !== 'off'` | 0 | 구성 장면에서 기존 `flagLive: false`, 제거 시 `flagLive: true`와 `box.flag = true`. |
| 2. `context.previous.get(field.slot.instance)?.isLive !== true` | 5 | `defaultBudget`, `settlementFixedPointsAndEffects`, `solve-state`와 장면 카탈로그에서 추가 실패했습니다. |
| 3. `!context.loadInitial?.hasValue(field.path)` | 0 | 보호된 2를 가진 예산 장면에서 기존 `{ b: 2, k: 63 }` 성공, 제거 시 같은 진단 출력과 `solve` 오류를 관측했습니다. |
| 4. `isLive` | 0 | 기존 H6b처럼 차이를 관측한 단언이 없습니다. |
| 5. `!derived` | 0 | 기존 H6b처럼 차이를 관측한 단언이 없습니다. |
| 6. `!inherited` | 0 | 상위 객체의 파생값을 쓰는 장면에서 기존 `{ box: { a: 10, b: 2 } }`, 제거 시 `{ box: { a: -99, b: 0 } }`. |
| 7. `facets.derived !== undefined` | 103 | 배열·배치·소스 수명 및 일반 쓰기 단언에 추가 실패가 생겼습니다. |

제거 실험에서 기존 실패의 통과 전환은 0건입니다. 4·5번에서 실패를 유도하지 못한 결과는 조건의 필요성을 입증하지 않습니다. 임시 실험 스크립트와 JSON 보고서는 `/private/tmp/h6e-h6b-check.py` 및 `/private/tmp/h6e-h6b/`에 있습니다.

### Verification scope

- **Executed** — 표적 두 파일의 수정 전 실패와 수정 후 통과, 기존 복구 회귀 두 건의 재확인, `step-reference` 전체 격리, `test:engine`, 5개 프로젝트 전체 격리 및 통합 대조, 상시 검사, 장면 판정, `lint`, `typecheck`, 일곱 조건 단일 제거 실험, `git diff --check`를 실행했습니다.
- **Read** — H6e 작업 명세, H7 모델 검토, H6 작업 명세 및 인계 기록, `DECISIONS.md`의 실패·진단·예산 결정, `MODEL.md`와 `HEAD`의 차이, 참조 인터프리터의 입력 설치·배치·해의 레이아웃·메모리 저장·상태 복사를 대조했습니다.
- **Not checked** — 비교 기준 번들이 필요한 상시 검사 4개, 원격 CI, 새 빌드 및 독립 모델 리뷰는 수행하지 않았습니다. `production`은 작업공간의 기존 `dist` 번들을 사용했습니다.
