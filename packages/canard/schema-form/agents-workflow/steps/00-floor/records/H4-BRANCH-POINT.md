# H4. Branch Point

`0f4ca7d1edc812d82e41cae20c4485705394b387`의 완전 격리 전체 실행은 수정한 목록과 대조해도 빨강입니다. 미등록 실패 5건과, 과거 timeout 기록 때문에 목록에 남긴 통과 7건이 있습니다.
`failing-tests.tsv`의 키 560개를 변경했습니다. 통과 35행을 삭제하고 확인한 거부 3행을 추가했으며 522행의 단계·거부명·근거를 갱신했습니다. 총 3,552행에서 3,520행이 됐습니다.
미등록 실패는 에이전트 예제 원문 일치, 필드 식별자 생성 지점 검사, 공개 타입 스냅샷, `REACT-009` 의존 방향, 스케줄 seed 225의 5초 timeout입니다.

## 1. Prerequisites

`yarn workspace @winglet/common-utils build` → `yarn workspace @winglet/json build` → `yarn workspace @winglet/json-schema build` → `yarn workspace @winglet/react-utils build` → 패키지의 `yarn build` 순서로 하나씩 실행했습니다. 다섯 명령 모두 종료 코드 `0`입니다. `build:verify`는 `DEVELOPMENT_FLAG_OK reads=39 flags=40 pure=528`을 출력했습니다. `build:verify:types`는 Node16 및 NodeNext의 ESM·CommonJS와 Bundler ESM에서 진단 0건을 냈고 `DECLARATIONS_OK`와 `REACT_DECLARATIONS_OK`를 출력했습니다. 패키지가 명시한 의존성 네 개를 다시 빌드했습니다. 테스트가 가져오는 AJV 6·7·8 및 antd5 플러그인은 작업공간에 존재하던 빌드 산출물을 사용했습니다.

## 2. Full Run

패키지에서 아래 명령을 프로젝트별로 직렬 실행했습니다. `SCHEMA_FORM_TEST_GROUP`과 `SCHEMA_FORM_TEST_PROFILE`을 비워 모든 그룹과 전체 seed 범위를 사용했고 `SCHEMA_FORM_SCALE_RANGE=complete`로 4,096 폭도 포함했습니다. `production`은 패키지의 `test:production`과 같은 `NODE_ENV=production`과 `--configLoader runner`를 사용했습니다. 작업 중 브랜치 HEAD는 `aacd9bf73849c283fd39d4bdc79825c96fb4a3ec`로 바뀌었습니다. 두 트리의 커밋된 차이는 속도 기록 Markdown, 원본 JSON 삭제 및 해당 경로의 ignore 규칙뿐입니다. 전체 실행 시작점의 커밋을 표에 기록했습니다.

```sh
SCHEMA_FORM_SCALE_RANGE=complete node ../../../node_modules/vitest/vitest.mjs run --isolate --cache false --allowOnly=false --reporter ./tools/step-engine/bin/project-json-reporter.mjs --project <project> --outputFile <report>
```

| Project | Files | Cases | Passed | Failed assertions | Skipped | Wall seconds | Unhandled errors | Vitest exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `unit` | 1,218 | 7,682 | 4,955 | 2,721 | 6 | 171.741 | 0 | 1 |
| `render` | 401 | 2,284 | 1,906 | 356 | 22 | 83.746 | 226 | 1 |
| `react18` | 401 | 2,284 | 1,885 | 357 | 42 | 84.542 | 227 | 1 |
| `production` | 11 | 28 | 19 | 9 | 0 | 5.341 | 0 | 1 |
| `storybook (chromium)` | 104 | 279 | 205 | 74 | 0 | 54.899¹ | 76 | 1 |
¹ Chromium 샌드박스 실행이 Mach 포트 등록의 `Permission denied (1100)`로 종료했습니다. 이 첫 시도는 1.615초에 중단됐으며 사례는 0건이었습니다. 샌드박스 밖 재실행의 측정값은 JSON의 시작과 마지막 suite 종료 사이 시간입니다. 프로세스 전체 wall time은 별도 측정하지 못했습니다.

그룹별 파일/사례는 `behavior` / `workload` / `scaling` 순으로 다음과 같습니다.

- `unit` 1,125/7,373 · 65/241 · 28/68
- `render`와 `react18` 각각 386/2,249 · 8/17 · 7/18
- `production` 10/24 · 0/0 · 1/4
- `storybook (chromium)` 104/279 · 0/0 · 0/0

12,557개 사례에서 통과 8,970, 실패 단언 3,517, 건너뜀 70입니다. 단언과 별도로 `unit`의 `findRevealPath.test.ts`가 파일 수준에서 `virtualGroup` 구성 거부를 일으켜, 비교 도구의 실패 키는 3,518개입니다. 완료한 다섯 프로젝트의 미처리 오류 529건은 모두 `refusals.tsv`에 등록된 `JSON_SCHEMA_ERROR` 구성 거부였습니다.

## 3. Initial Comparison

`check-failing-set`의 키는 `project`, 패키지 상대 `file`, 조상과 사례 제목을 ` > `로 연결한 `title`, 그리고 `occurrence`입니다. 다섯 JSON의 suite 및 오류를 합쳐 대조했습니다. 기존 목록 기준 종료 코드 `1`, 미등록 실패 8건, 목록에 있으면서 통과 42건, 키 누락 또는 skip 0건입니다.

### Unlisted Failures

| Project | File | Title | Occurrence | Old class / step | Failure | Decision |
| --- | --- | --- | ---: | --- | --- | --- |
| `production` | `src/core/surface/__tests__/detached.production.test.ts` | `keeps detached and inactive-resolver writes inert and silent in each production runtime bundle` | `1` | — / — | 자식 Node 프로세스가 `JSON_SCHEMA_ERROR: gate at #; not served by the engine yet`로 종료했습니다. | `REFUSED` · `gate` · `01` |
| `react18` | `src/__tests__/e2e/activeAliases.round-three.test.tsx` | `active gate in a reused $defs template that reads the form context > the context change still misses the second referrer when an unrelated visible control builds the occurrence index` | `1` | — / — | `expected { Object (initial, after) } to deeply equal { initial: { …(2) }, after: { …(2) } }` 및 동일 제목의 미처리 `ref at #; not served by the engine yet` | `REFUSED-INDIRECT` · `ref` · `03` |
| `render` | `src/__tests__/e2e/activeAliases.round-three.test.tsx` | `active gate in a reused $defs template that reads the form context > the context change still misses the second referrer when an unrelated visible control builds the occurrence index` | `1` | — / — | `expected { Object (initial, after) } to deeply equal { initial: { …(2) }, after: { …(2) } }` 및 동일 제목의 미처리 `ref at #; not served by the engine yet` | `REFUSED-INDIRECT` · `ref` · `03` |
| `unit` | `src/__tests__/agentsSnippets.test.ts` | `keeps agent examples verbatim in executable public-API tests` | `1` | — / — | `docs/agents/skills/schema-form-skill/knowledge/arrays-and-scale.md:94 must occur verbatim in an agents-examples test: expected false to be true // Object.is equality` | 미등록 유지 |
| `unit` | `src/__tests__/fieldIdConstruction.round-four.test.ts` | `keeps one construction site for each identifier lineage` | `1` | — / — | `expected [] to deeply equal [ Array(1) ]` | 미등록 유지 |
| `unit` | `src/__tests__/publicSurface.test.ts` | `preserves the 101-name package public surface` | `1` | — / — | `Snapshot `preserves the 101-name package public surface 1` mismatched` | 미등록 유지 |
| `unit` | `src/core/__tests__/dependencyDirection.test.ts` | `NODE-016 and NODE-045 dependency direction > REACT-009 binding organ depends only on its owner and lower core entry points` | `1` | — / — | `expected [ …(4) ] to deeply equal []` | 미등록 유지 |
| `unit` | `src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts` | `preserves results across schedules for forms beginning at 225` | `1` | — / — | `Test timed out in 5000ms.` | 미등록 유지 |
### Listed Passes

| Project | File | Title | Occurrence | Old class | Old step | Result |
| --- | --- | --- | ---: | --- | --- | --- |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `calls the target input focus exactly once` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `focuses the exact invalid field after native submission` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `focuses the nested target and preserves the unrelated placeholder` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `lets a newer request replace a pending reveal` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `preserves user movement after a pending request: blur to body` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `preserves user movement after a pending request: focusin` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `production` | `src/__tests__/e2e/exact-focus.production.test.ts` | `preserves user movement after a pending request: round trip` | `1` | `BASELINE` | `06` | 통과 · 삭제 |
| `react18` | `src/__tests__/e2e/expressionContextAccess.test.tsx` | `gates through a missing context object with optional chaining after a bare @` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/__tests__/e2e/expressionContextAccess.test.tsx` | `keeps the form mounted and degraded when a context change reaches a throw on plain dots` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/__tests__/e2e/expressionMountFailure.test.tsx` | `reports a throwing active expression once at a development mount and keeps the form degraded (StrictMode: false)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/__tests__/e2e/expressionMountFailure.test.tsx` | `reports a throwing active expression once at a development mount and keeps the form degraded (StrictMode: true)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` | `FormProvider supplies definitions/context to a nested Form > reaches controls expressions through FormProvider.context alone` | `1` | `REFUSED` | `01` | 통과 · 삭제 |
| `react18` | `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` | `context passed via Form context prop reaches FieldInput > hides a context-gated `controls.active` field when the context disables it` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` | `context passed via Form context prop reaches FieldInput > shows the context-gated `controls.active` field when the context enables it` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 applies the initial errors when input-map recovery mounts into a throwing expression` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 applies the initial errors when the mount throws (StrictMode=false)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 applies the initial errors when the mount throws (StrictMode=true)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 keeps the initial errors through an unrelated re-render and an equal new array` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `WRITE-045 applies the errors prop when 'a validatorFactory change' mounts a throwing expression after 'a construction failure'` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `react18` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `WRITE-045 applies the errors prop when 'handle.reset()' mounts a throwing expression after 'a construction failure'` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/e2e/expressionContextAccess.test.tsx` | `gates through a missing context object with optional chaining after a bare @` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/e2e/expressionContextAccess.test.tsx` | `keeps the form mounted and degraded when a context change reaches a throw on plain dots` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/e2e/expressionMountFailure.test.tsx` | `reports a throwing active expression once at a development mount and keeps the form degraded (StrictMode: false)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/e2e/expressionMountFailure.test.tsx` | `reports a throwing active expression once at a development mount and keeps the form degraded (StrictMode: true)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` | `FormProvider supplies definitions/context to a nested Form > reaches controls expressions through FormProvider.context alone` | `1` | `REFUSED` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` | `context passed via Form context prop reaches FieldInput > hides a context-gated `controls.active` field when the context disables it` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/__tests__/scenarios/refSchema-context-provider.render.test.tsx` | `context passed via Form context prop reaches FieldInput > shows the context-gated `controls.active` field when the context enables it` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 applies the initial errors when input-map recovery mounts into a throwing expression` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 applies the initial errors when the mount throws (StrictMode=false)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 applies the initial errors when the mount throws (StrictMode=true)` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `REACT-007 keeps the initial errors through an unrelated re-render and an equal new array` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `WRITE-045 applies the errors prop when 'a validatorFactory change' mounts a throwing expression after 'a construction failure'` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `render` | `src/providers/RootNodeContext/__tests__/initialErrorsAfterFailedMount.test.tsx` | `WRITE-045 applies the errors prop when 'handle.reset()' mounts a throwing expression after 'a construction failure'` | `1` | `REFUSED-INDIRECT` | `01` | 통과 · 삭제 |
| `storybook (chromium)` | `stories/composite/cx11-ime-during-switch.stories.tsx` | `Case` | `1` | `BASELINE` | `06` | 통과 · 과거 timeout으로 보존 |
| `storybook (chromium)` | `stories/scenarios/browser-gates.stories.tsx` | `EVENT-065 Korean IME plain, caret formatter and Refresh during composition` | `1` | `BASELINE` | `06` | 통과 · 과거 timeout으로 보존 |
| `unit` | `src/core/__tests__/boundary-scenes/batchedWrites.test.ts` | `boundary scenes: batched-writes > 'batched-writes/context-change-after-m…'` | `1` | `REFUSED` | `01` | 통과 · 삭제 |
| `unit` | `src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts` | `preserves every stored and solved reading across a batch for generated forms beginning at 0` | `1` | `BASELINE` | `06` | 통과 · 과거 timeout으로 보존 |
| `unit` | `src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts` | `preserves reload values and explains declaration-order differences for forms beginning at 90` | `1` | `TIMEOUT` | `00` | 통과 · 과거 timeout으로 보존 |
| `unit` | `src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts` | `preserves results across schedules for forms beginning at 25` | `1` | `BASELINE` | `06` | 통과 · 과거 timeout으로 보존 |
| `unit` | `src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts` | `preserves results across schedules for forms beginning at 50` | `1` | `BASELINE` | `06` | 통과 · 과거 timeout으로 보존 |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-mode-histories.scaling.test.ts` | `gate modes and arrangements settle as the reference does > 'S1 shared key, K=1000'` | `1` | `BASELINE` | `06` | 통과 · 과거 timeout으로 보존 |
| `unit` | `src/core/surface/__tests__/surface.onInactive.test.ts` | `passes the preceding form context when a context change closes the gate` | `1` | `REFUSED` | `01` | 통과 · 삭제 |

## 4. Disposition by Cause

### Restored Cases

- `batchedWrites`는 `/a`, `/list`, `/g`를 쓴 뒤 문맥으로 `/g`를 닫아 순차·배치 관찰값을 확인합니다. `surface.onInactive`는 `@.open`으로 필드를 만들고 닫을 때 resolver에 직전 문맥과 값이 전달되며 `after`를 보존하는지를 봅니다. 두 키가 통과했습니다. `4bb23ea84`에서 들어온 전파 엔진은 `readUnsupportedGate`와 `resolveRead`에서 단일 선언의 직접 `active` 문맥 읽기를 받아들입니다. 첫 쓰기로 폼을 할당할 때 최신 문맥을 읽는 수리는 `8629a33b8`에 있습니다.
- `render`와 `react18`의 13개 제목씩은 단순 문맥 게이트, provider 문맥 전달, 문맥 식 평가 오류의 degraded 상태, mount 오류와 초기 오류의 공존을 확인합니다. 같은 직접 게이트 입학 경로에서 구성되고, 식 평가 오류와 초기 오류 전달은 구성 뒤 각 테스트가 확인합니다. `8629a33b8`의 수리 전에도 mount는 런타임 문맥을 별도로 전달했습니다. 따라서 각 React 사례가 그 수리에서 처음 통과했다고 단정할 수 없습니다. 코드 이력과 [H3b](H3b-CONTEXT-REPAIR.md)를 함께 읽었습니다.
- `exact-focus.production.test.ts` 7건의 기존 근거는 `NODE_ENV`가 `test`라는 단언 실패였습니다. 패키지가 지정한 생산 환경으로 실행해 그 단언과 실제 focus 동작을 모두 통과했습니다. 실행 환경이 달라진 결과입니다.

### Construction Refusals

- `detached.production.test.ts`의 subprocess는 번들의 `fieldNodeFactory` → `attachEngineBinding`에서 멈췄습니다. 오류의 `details.refusal`은 `gate`이며, detached 쓰기 및 resolver 관찰을 시작하기 전입니다.
- `activeAliases.round-three.test.tsx`의 두 프로젝트에서 JSON이 동일 파일·제목의 `ref` 거부를 기록했습니다. `billing`과 `shipping`은 모두 고정 `$ref`이고 템플릿의 `internalCode`에만 `@.role === "admin"` 게이트가 있습니다. 따라서 `REFUSED-INDIRECT`, `03`입니다.

### Refusal Names

동일 파일과 제목의 실패 또는 미처리 오류에서 아래 이름을 확인했습니다. 해당 폼이 거부된 뒤 조회나 단언이 실패하므로 여섯 행 모두 `REFUSED-INDIRECT`로 기록했습니다. 게이트가 terminal 전략을 고르므로 단계는 모두 `01`입니다.

| Project | File | Title | Occurrence | Old class | Old refusal | New refusal | Failure |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| `react18` | `src/__tests__/e2e/terminal-root-errors.render.test.tsx` | `moves a held issue across root strategies at equal output without running the validator` | `1` | `REFUSED` | `gate` | `options.terminal` | `expected "vi.fn()" to be called at least once` |
| `react18` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.render.test.tsx` | `delivered strategy > replaces the root mapped input exactly once when its strategy changes at equal JSON` | `1` | `REFUSED` | `gate` | `options.terminal` | `Unable to find an accessible element with the role "textbox" and name "root input"` |
| `react18` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.render.test.tsx` | `switches the fallback label and child ownership with the delivered strategy` | `1` | `REFUSED-INDIRECT` | `gate` | `options.terminal` | `Cannot read properties of undefined (reading 'find')` |
| `render` | `src/__tests__/e2e/terminal-root-errors.render.test.tsx` | `moves a held issue across root strategies at equal output without running the validator` | `1` | `REFUSED` | `gate` | `options.terminal` | `expected "vi.fn()" to be called at least once` |
| `render` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.render.test.tsx` | `delivered strategy > replaces the root mapped input exactly once when its strategy changes at equal JSON` | `1` | `REFUSED` | `gate` | `options.terminal` | `Unable to find an accessible element with the role "textbox" and name "root input"` |
| `render` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.render.test.tsx` | `switches the fallback label and child ownership with the delivered strategy` | `1` | `REFUSED-INDIRECT` | `gate` | `options.terminal` | `Cannot read properties of undefined (reading 'find')` |
### Indirect Witnesses

테스트 파일을 고치지 않고 Node Inspector로 `attachEngineBinding`이 구성 거부를 던지는 지점을 읽었습니다. 네 파일을 완전 격리로 실행하고 각 테스트 제목, 거부 이름, 해당 선언 위치를 기록했습니다. 15건 모두 이름 있는 거부가 단언까지 이어졌습니다. 반복 제목의 두 occurrence는 verbose 결과에서 각각 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`로 확인했습니다.

| Project | File | Title | Occurrence | Refusal | Causal Evidence |
| --- | --- | --- | ---: | --- | --- |
| `unit` | `src/core/engine/settle/__tests__/nonJsonAdmission.test.ts` | `refuses a cycle and reports the original input address on every route` | `1` | `options.terminal` | `#/properties/field`의 고정 terminal에서 구성 실패를 catch합니다. 빈 경고 목록 또는 `undefined`가 단언에 전달됩니다. |
| `unit` | `src/core/engine/settle/__tests__/nonJsonAdmission.test.ts` | `stores and reads each acyclic input according to the value and field strategy` | `1` | `options.terminal` | `#/properties/field`의 고정 terminal에서 구성 실패를 catch합니다. 빈 경고 목록 또는 `undefined`가 단언에 전달됩니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.child-selection-switches.test.ts` | `child selection through public writes > writes {}, null and undefined over every owned inline head form as the reference does, and rejects the invalid ones` | `1` | `ref` | `pet.oneOf`·`pet.anyOf` 및 재귀 `anyOf` 아래 참조의 생성 실패가 `rejected` 항목을 추가합니다. 다른 샘플에는 `overlay`, `union`, `options.terminal`도 관찰됐습니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide-orders.test.ts` | `generated gate forms settle independently of the declaration order of sibling properties > gatedChild seeds read the same values, liveness and selected types in 3 shuffled orders` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `status=thrown`으로 만듭니다. 첫 실패 seed는 2입니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide-orders.test.ts` | `generated gate forms settle independently of the declaration order of sibling properties > sibling seeds read the same values, liveness and selected types in 3 shuffled orders` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `status=thrown`으로 만듭니다. 첫 실패 seed는 3입니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide-orders.test.ts` | `generated gate forms settle independently of the declaration order of sibling properties > twoLevels seeds read the same values, liveness and selected types in 3 shuffled orders` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `status=thrown`으로 만듭니다. 첫 실패 seed는 3입니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a gate two levels above reads a creat…' reads consistently in every declaration order` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a positional read over an array that …' reads consistently in every declaration order` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a root default reads through a call a…' reads consistently in every declaration order` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a root gate reads a path made in a ch…' reads consistently in every declaration order` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a root type narrowing reads a grandch…' reads consistently in every declaration order` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a root type narrowing reads a grandch…' reads consistently in every declaration order` | `2` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > 'a root type narrowing reads through a…' reads consistently in every declaration order` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > a gate that alternates on what it creates ends in the wheel budget error` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts` | `a gate decides again when a path it read changes later in the same load > a gate that reads what it creates and stays false settles without an error` | `1` | `gate` | `readSettledForm`이 생성 거부를 catch해 `JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA`를 반환합니다. 해당 스키마의 안정 상태 또는 wheel budget 기대와 다릅니다. |
### Broken Contracts and Timeout

- `agentsSnippets.test.ts`는 에이전트 문서의 TypeScript 원문이 공개 API 예제에 그대로 등장해야 한다고 단언합니다. `arrays-and-scale.md:94`의 100개 `push` 호출과 한 번의 `setValue(Array.from(...))` 대조 예제는 원문 검색에서 `false`를 반환했습니다. 폼 엔진 생성은 이 검사에 들어가지 않습니다.
- `fieldIdConstruction.round-four.test.ts`는 한 파일에서만 Form 스코프와 필드 경로의 식별자 접두어를 조합하는지 정적 검색합니다. 기대 배열은 `['helpers/fieldId/resolveFieldIdentifiers.ts']`이고 받은 배열은 `[]`입니다. 실제 함수는 `formId + COLON_DELIMITER + path`를 사용하며 정규식은 리터럴 `':'` 또는 템플릿 문자열만 인식합니다. 제품 식별자 계산이 깨졌다는 증거는 이 실패에서 나오지 않았습니다.
- `publicSurface.test.ts`는 101개 export 수를 통과한 뒤 공개 타입 문자열의 스냅샷에서 실패했습니다. 기대 `JSONPointer` 타입에는 `readonly Index: "*"`가 있고 받은 타입에는 해당 멤버가 없습니다. `8e581f931`의 diff에서 deprecated 별칭 삭제를 확인했습니다.
- `dependencyDirection.test.ts`의 `REACT-009`는 `surface/utils/binding`이 자체 모듈과 지정한 하위 엔진 진입점에만 의존하는지 검사합니다. 기대 금지 import 목록은 `[]`이며 실제는 네 건입니다. 실행이 출력한 경로는 `@/schema-form/constants/formError`, `@/schema-form/core/constants/diagnostics`, `@/schema-form/constants/fieldNodeTypes`, `@/schema-form/constants/jsonSchemaTypes`입니다. `7eecb834f`에서 상수 참조가 들어온 위치를 확인했습니다.
- `scheduleIndependence.workload.test.ts` seed 225는 생성된 폼과 쓰기 이력에 스케줄 0·2·5·28·101을 적용해 결과, 레이어별 호출 빈도, budget 오류 및 보존값을 비교합니다. 전체 실행에서 5,000ms 제한에 걸려 단언 완료 결과를 얻지 못했습니다. 세 번의 단독 통과로 값 불일치는 관찰되지 않았습니다. 이 키는 목록 밖에 둡니다.

### Unstable Cases

아래 시간은 개별 사례의 실행 시간(ms)입니다. `P`는 통과, `T`는 timeout입니다. 과거 실행과 현재 실행 사이에 통과와 timeout이 모두 관찰된 등록 행은 유지했습니다. 테스트의 제한 시간은 변경하지 않았습니다.

| Case | Timeout ms | Full run | Alone 1 | Alone 2 | Alone 3 | Registration |
| --- | ---: | --- | --- | --- | --- | --- |
| `scheduleIndependence.workload.test.ts`<br>`preserves results across schedules for forms beginning at 25` | 5,000 | P 4,881.7 | P 4,283.8 | P 4,408.8 | P 4,375.3 | BASELINE / 06 |
| `scheduleIndependence.workload.test.ts`<br>`preserves results across schedules for forms beginning at 75` | 5,000 | T 5,518.7 | P 4,812.9 | P 4,926.3 | P 4,862.1 | BASELINE / 06 |
| `referenceTemplates.recursiveGrowth.workload.test.ts`<br>`bounds recursive shape growth through one inherited default declaration` | 5,000 | T 5,216.6 | P 4,218.7 | P 4,156.4 | P 4,205.5 | BASELINE / 06 |
| `scheduleIndependence.workload.test.ts`<br>`preserves results across schedules for forms beginning at 50` | 5,000 | P 4,812.9 | P 4,220.8 | P 4,227.9 | P 4,238.8 | BASELINE / 06 |
| `scheduleIndependence.workload.test.ts`<br>`preserves results across schedules for forms beginning at 225` | 5,000 | T 5,130.6 | P 4,410.5 | P 4,474.6 | P 4,432.9 | 미등록 |
| `batchSettlement.workload.test.ts`<br>`preserves every stored and solved reading across a batch for generated forms beginning at 0` | 5,000 | P 3,822.7 | P 3,227.7 | P 3,234.2 | P 3,308.3 | BASELINE / 06 |
| `reloadAndDeclarationOrder.workload.test.ts`<br>`preserves reload values and explains declaration-order differences for forms beginning at 90` | 5,000 | P 3,910.5 | P 3,735.5 | P 3,807.8 | P 3,692.9 | TIMEOUT / 00 |
| `settle.gate-mode-histories.scaling.test.ts`<br>`'S1 shared key, K=1000'` | 5,000 | P 4,278.2 | P 3,882.3 | P 3,828.9 | P 3,818.4 | BASELINE / 06 |
| `cx11-ime-during-switch.stories.tsx`<br>`Case` | 15,000 | P 427.0 | P 379.3 | P 380.9 | P 381.6 | BASELINE / 06 |
| `browser-gates.stories.tsx`<br>`EVENT-065 Korean IME plain, caret formatter and Refresh during composition` | 15,000 | P 4,213.3 | P 311.5 | P 305.2 | P 313.7 | BASELINE / 06 |
Storybook의 기존 IME 기록은 각각 `Timeout 14779ms exceeded`, `Timeout 14782ms exceeded`입니다. Vitest 브라우저 기본 테스트 제한은 15,000ms입니다. 전체 실행에서 여전히 timeout인 다른 등록 키는 `mixedRecursiveFrontier.workload.test.ts`의 1·513항목, `sceneComparison.workload.test.ts`의 전체 장면 분류, Storybook `typing-matrix.stories.tsx`의 `Matrix`입니다. 이 네 키는 이전 기록에서도 timeout이었습니다.

## 5. Step Ownership

두 단계 후보 504행의 소유를 하나씩 지정했습니다. 터미널이 선택 분기에서 전략 투표를 하는지, 참조 위치 자체가 `active`·`then`·선택 분기에 의해 결정되는지, 스키마의 고정 위치에서 참조하고 게이트는 대상 내부에 있는지를 근거로 삼았습니다. 게이트와 참조가 같은 사례에 있어도 귀속할 선언을 가르기 어려운 경우에는 `03`을 적용했습니다. 아래 예시는 규칙마다 20개이며 같은 파일의 표 변형도 키 하나씩 셌습니다.

| Original step | Rule | New step | Rows |
| --- | --- | --- | ---: |
| `01 or 03` | 게이트가 선택하는 terminal | `01` | 68 |
| `01 or 03` | 분리 근거 부족 또는 다른 거부 | `03` | 20 |
| `01 or 03` | 고정 terminal | `03` | 190 |
| `02 or 03` | 게이트 아래 참조 | `02` | 64 |
| `02 or 03` | 분리 근거 부족 또는 다른 거부 | `03` | 28 |
| `02 or 03` | 그 밖의 참조 | `03` | 134 |
### Gated Terminal Examples

| Project | File | Title | Occurrence | Step | Evidence |
| --- | --- | --- | ---: | --- | --- |
| `react18` | `src/__tests__/agents-examples/arrays-and-scale.test.tsx` | `switches a gated container on its existing node handle` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `react18` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.render.test.tsx` | `delivered strategy > gives a named inline editor the children supplied by an explicit branch veto` | `1` | `01` | 선택된 선언 및 branch veto로 달라지는 입력·자식 소유권을 확인합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/inactiveTerminalSources.test.ts` | `stores a parent write at an inactive container with branch veto strategy evidence` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/slotOwnership.test.ts` | `preserves ordered terminal keys and sparse positions through close and merge` | `1` | `01` | 게이트를 쓰는 연산 이력에서 컨테이너의 전략을 전환합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/strategyCallbackMetadata.test.ts` | `compares the successful callback metadata of "/p" after a failed solve` | `1` | `01` | force 및 loop 게이트가 /p의 Opaque terminal 투표를 선택합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/strategyInputKeys.test.ts` | `copies a declared hidden key as enumerable in a selected terminal payload` | `1` | `01` | 전략 오버레이가 열리면서 자식 키를 다시 읽습니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.operations.test.ts` | `folds unchanged opaque payload endpoints without delivering intermediate changes` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts` | `carries an omitted empty string before inserting any list placeholder` | `1` | `01` | 선택 분기의 terminal 투표와 열기·닫기 경계의 출력을 확인합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.votes.test.ts` | `changes strategy across object discriminator arms` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/terminalMerge.test.ts` | `matches the reference merge and whole write at 'gated terminal object'` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/terminalOpeningPayload.test.ts` | `keeps a key matching a virtual group inside the terminal payload at opening` | `1` | `01` | 게이트를 연 뒤에도 terminal 페이로드의 키를 보존해야 합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/terminalStrategyOrder.test.ts` | `keeps a gated veto a branch and switches an unopposed terminal vote` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/writeStrategy.test.ts` | `admits a never-held source with terminal selected false` | `1` | `01` | 전략을 선택하는 선언 및 경계 쓰기의 결과를 확인합니다. |
| `unit` | `src/core/engine/blueprint/effectiveSchema/__tests__/blueprint.fragments.test.ts` | `blueprint fragment ownership and strategies > allows a sole gated declaration to select an inline or explicit terminal strategy` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/blueprint/effectiveSchema/__tests__/blueprint.strategy-regression.test.ts` | `declaration-only strategy regression > constructs a selected host across a disagreement and preserves potential children` | `1` | `01` | 게이트가 고른 선언과 오버레이가 전략을 결정합니다. |
| `unit` | `src/core/engine/settle/__tests__/operations/strategyOpeningRollback.test.ts` | `installs the payload of a terminal child whole when its host opens` | `1` | `01` | 호스트 게이트가 열릴 때 terminal 자식의 페이로드를 설치합니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.observed-settings.test.ts` | `compares callback facets at the last commit after a failed first solve` | `1` | `01` | force 및 loop 게이트 아래의 terminal 오버레이를 선택합니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.observed-sources.test.ts` | `'holds the split payload when an unrel…'` | `1` | `01` | active 선언의 terminal 오버레이를 교체합니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.reporter-boundary.test.ts` | `reports one whole-value warning for an accepted Date with a 'gated' terminal declaration` | `1` | `01` | 이 사례의 선택 선언 또는 오버레이에 terminal 투표가 있습니다. |
| `unit` | `src/core/engine/settle/publish/__tests__/batchRefresh.public.test.ts` | `does not deliver a strategy refresh to a field that first entered inside the batch` | `1` | `01` | 배치 안에서 선언 선택으로 전략이 바뀝니다. |
### Gated Reference Examples

| Project | File | Title | Occurrence | Step | Evidence |
| --- | --- | --- | ---: | --- | --- |
| `react18` | `src/__tests__/e2e/features-composite-shared-2.test.tsx` | `features — composite regressions (fixed in round 214) > FRAGMENT-009 and LANDING-018 every instance of a recursive $ref applies its own if/then/else gate` | `1` | `02` | CX-14의 재귀 children 참조는 then 분기에서 열립니다. |
| `react18` | `src/__tests__/e2e/refControls.round-two.test.tsx` | `round-2 schema-form 1: referenced own active controls > matches inline evaluation for ../on === true` | `1` | `02` | 참조의 대상인 s 선언 자체에 active가 있어 참조 위치의 활성 수명을 결정합니다. |
| `react18` | `src/__tests__/e2e/refDependencyLifecycle.round-two.test.tsx` | `round-2 schema-form 2: dependency occurrence lifecycle > invalidates an alias reader when a watched subtree exits` | `1` | `02` | 활성 수명이 닫힐 때 참조가 붙은 필드를 해제합니다. |
| `storybook (chromium)` | `stories/composite/cx14-recursive-conditions.stories.tsx` | `Case` | `1` | `02` | CX-14의 재귀 children 참조는 then 분기에서 열립니다. |
| `storybook (chromium)` | `stories/composite/regressions.stories.tsx` | `Recursive Nested Gate` | `1` | `02` | Recursive Nested Gate의 then에서 children 재귀 참조를 엽니다. |
| `unit` | `src/core/__tests__/recursive-gate.test.ts` | `if/then/else gates inside a recursive $ref (211C-01 B) > drops children from the shape and the output when a middle folder becomes a file` | `1` | `02` | 조건의 then 아래에 children.items 재귀 참조가 놓입니다. |
| `unit` | `src/core/engine/__tests__/differential-probe/causalBudgetBranching.workload.test.ts` | `matches the reference budget for '2 binary own active'` | `1` | `02` | 각 재귀 분기의 참조에 자체 active 선언이 붙습니다. |
| `unit` | `src/core/engine/__tests__/differential-probe/causalBudgetCreators.workload.test.ts` | `matches lineage for 'recursive demand under an ordinary ho…'` | `1` | `02` | 일반 inner 객체의 다음 재귀 참조에 active가 직접 붙습니다. |
| `unit` | `src/core/engine/__tests__/gate-binding.fresh-load-consistency.test.ts` | `deep-gate scenes agree with a fresh load > recursive template at depth 1 and 2` | `1` | `02` | 재귀 child 선언이 깊이마다 게이트된 문맥을 따릅니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/recursiveRejectedDemand.test.ts` | `loads a nested undefined` | `1` | `02` | 재귀 링크 next의 active 선언이 링크 자체를 선택합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/referenceTemplates.activeChild.workload.test.ts` | `reports the engine reading for an active recursive child` | `1` | `02` | active 재귀 자식의 참조를 엽니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/referenceTemplates.workload.test.ts` | `reads the aliased or recursive declaration in requirements/deferred-rule-stops-recursive-defaults` | `1` | `02` | 재귀 child 참조 위치에 active가 직접 붙습니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.1.test.ts` | `fields-entry gate in a template that reads outside the template > O4 node own active with an outer path, referrers at different depths` | `1` | `02` | 참조 대상 노드 자체의 active가 참조 위치의 수명을 결정합니다. |
| `unit` | `src/core/engine/settle/__tests__/operations/operationMergedFieldLayout.test.ts` | `keeps a supplied recursive frontier when a nested item alternative becomes active` | `1` | `02` | 중첩 item 대안 선택 아래 재귀 경계를 유지합니다. |
| `unit` | `src/core/engine/settle/__tests__/readings/referenceRecursion.declarationCharges.workload.test.ts` | `charges repeated recursive shape demand to the active declaration` | `1` | `02` | next 참조에 직접 붙은 상수 active 선언에 전개 비용을 귀속합니다. |
| `unit` | `src/core/engine/settle/__tests__/readings/referenceRecursion.recursiveGrowth.workload.test.ts` | `bounds recursive shape growth through one inherited default declaration` | `1` | `02` | 픽스처의 재귀 child 참조 위치에 active가 직접 붙습니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.array-recursion.workload.test.ts` | `BLUEPRINT-030 recursive array item expansion > keeps the settlement guard for a source-free gated object cycle inside an item` | `1` | `02` | 배열 항목의 게이트 아래 객체 순환을 엽니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.candidate-retention-recursive.test.ts` | `R2 recursive candidate clearing preserves the closed root at each depth` | `1` | `02` | 재귀 후보를 게이트에서 닫습니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.child-selection-switches.test.ts` | `child selection through public writes > writes {}, null and undefined over every owned inline head form as the reference does, and rejects the invalid ones` | `1` | `02` | 구성 탐침이 pet.oneOf, pet.anyOf, 재귀 anyOf 아래의 $ref 거부를 기록했습니다. |
| `unit` | `src/core/engine/settle/__tests__/settle.exit-and-budget.workload.test.ts` | `settle exits and budgets > TEST-067 recursive expansion exhausts the materialization budget` | `1` | `02` | Node의 then 아래에서 child가 Node를 재참조합니다. |
### Fixed Terminal Examples

| Project | File | Title | Occurrence | Step | Evidence |
| --- | --- | --- | ---: | --- | --- |
| `react18` | `src/__tests__/agents-examples/arrays-and-scale.test.tsx` | `a terminal array is edited by one input and has no item nodes` | `1` | `03` | 스키마 또는 고정 입력 선언의 terminal 투표를 확인합니다. |
| `react18` | `src/__tests__/agents-examples/field-input.test.tsx` | `a non-terminal object input shows its children only by rendering ChildFields` | `1` | `03` | 스키마 또는 고정 입력 선언의 terminal 투표를 확인합니다. |
| `react18` | `src/__tests__/e2e/array-projection.test.tsx` | `array-projection — TEST-011 / TEST-023 shared screen runner > LANDING-142 terminal object whole writes and reset preserve external values` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/array.test.tsx` | `array — TEST-011 / TEST-023 shared screen runner > NODE-053 array.terminal-verbs` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/batch-flush-failure.test.tsx` | `reports a throwing input Merge and delivers onChange for the next field edit` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/engineDependencyExit.test.tsx` | `keeps the watch snapshot until a watched reference or scalar changes` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/fill.test.tsx` | `NODE-005 frozen terminal defaults render without child default filling` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/hybrid-parent-control.edges.test.tsx` | `E2 evaluates the built-in checkbox updater before relaying and preserves selection and DOM` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/inputScreenInvariant.misfitOnly.test.tsx` | `delivers rejection along with the changed reading of a terminal array` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/nullableInputValues.test.tsx` | `terminal array loaded as null reaches its FieldInput as null` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/proxy-refresh.test.tsx` | `LANDING-042 a terminal object refreshes while the ordinary object wrapper remains` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/terminal-root-errors.render.test.tsx` | `a terminal root receives an inner-path issue in its node errors and its input error hook` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/e2e/validatorVerdictContracts.test.tsx` | `keeps all issues routed to a terminal collection in validator order` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/__tests__/migration/node-surface.test.tsx` | `LANDING-162 class instances compare by identity rather than structure` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/components/FieldProxy/components/FieldInputBridge/__tests__/inputBinding.test.tsx` | `ERROR-202 reports terminal child access once with a frozen empty array` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/components/FieldProxy/components/FieldInputBridge/__tests__/terminalChildren.test.tsx` | `DR-15 failed rebuild keeps the root and permits the next warning in the renewed scope` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/components/Form/__tests__/Form.nativeSubmitReveal.test.tsx` | `ERROR-139 focuses the input of a terminal object root for an inner-path error` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/components/Form/__tests__/Form.resetCommit.test.tsx` | `LANDING-095 REACT-002 REACT-003 preserves presentation identities and clones incoming values` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `react18` | `src/core/engine/write/__tests__/dispatch.form-errors.test.tsx` | `applies and removes Form errors at '/list/*/a' through the field at '/list/0/a'` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
| `storybook (chromium)` | `stories/features/structure/object.stories.tsx` | `Terminal Object` | `1` | `03` | 선택 분기가 컨테이너의 terminal 전략을 바꾸지 않습니다. |
### Other Reference Examples

| Project | File | Title | Occurrence | Step | Evidence |
| --- | --- | --- | ---: | --- | --- |
| `react18` | `src/__tests__/e2e/activeAliases.round-three.test.tsx` | `absent field at the second referrer while the occurrence index exists > turning on the second referrer condition adds its field even with an unrelated visible control` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `react18` | `src/__tests__/e2e/activeAliasesLifecycle.round-three.test.tsx` | `round-3: active matches inline at three occurrences through topology and load changes` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `react18` | `src/__tests__/e2e/activeAliasesPlacements.round-three.test.tsx` | `round-3: anyOf active with absolute reads matches inline at three hosts` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `react18` | `src/__tests__/e2e/activeAliasesRecursive.round-three.test.tsx` | `round-3: recursive active occurrences match finite inline expansion` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `react18` | `src/__tests__/e2e/union-validation.test.tsx` | `VALIDATE-010 / VALIDATE-036 split render disposition > LANDING-207 accepts ungated recursive object variants and renders the levels the schema admits` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `react18` | `src/__tests__/scenarios/discriminator.inference.render.test.tsx` | `object inference around a discriminator > O3 uses a statically object host declared through $ref at run time` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/__tests__/boundary-scenes/itemGates.test.ts` | `boundary scenes: item-gates > 'item-gates/active-fragment-declares-a…'` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/__tests__/boundary-scenes/validationRouting.test.ts` | `boundary scenes: validation-routing > 'validation-routing/alias-chain-branch…'` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/__tests__/recursive-gate.test.ts` | `gate controls that do not recurse (211C-01 B) > keeps a $ref used once following its own kind` | `1` | `03` | 정적 node 참조가 가리키는 대상 내부에서만 if를 평가합니다. |
| `unit` | `src/core/engine/__tests__/itemless-declarations.fallback.test.ts` | `preserves candidate, memo and fallback history: nested-ref-hosts` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.votes.test.ts` | `lets the reference holder vote separately from the target` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/__tests__/step-reference/engine-readings/terminalStrategyOrder.test.ts` | `keeps conflicting holder and target votes a branch when the target says false` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.1.test.ts` | `fields-entry gate in a template that reads outside the template > O1 fields active, referrers at different depths, write the second referrer flag` | `1` | `03` | 참조는 고정이고 fields 제어는 템플릿 안의 자식만 선택합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.2.test.ts` | `diagnostic: does an unrelated state or derive control change the outcome > D1 O1 plus an unrelated visible control` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.3.test.ts` | `other gate shapes reading outside a reused template > O12 oneOf branch gates that read the referrer sibling` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.4.test.ts` | `diagnostic: recursive template control > D4 O13 plus an unrelated visible control` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.5.test.ts` | `edge controls alone in a reused template with an outer path > E2 resetInteraction only` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.6.test.ts` | `context reads in a reused active-only template > C1 both referrers follow a context change` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.7.test.ts` | `context reads: which controls follow a context change at the second referrer > C4 active reading context with an unrelated path-reading visible control` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
| `unit` | `src/core/engine/settle/__tests__/activeAliases.round-three.8.test.ts` | `diagnostic: absent child at the second referrer with the aliased index present > D5 O9 (second referrer turns on from off) plus an unrelated visible control` | `1` | `03` | 참조 보유자의 선택은 고정이며 내부 제어 또는 참조 해석·라우팅을 검사합니다. |
### Fallback Examples

| Project | File | Title | Occurrence | Step | Evidence |
| --- | --- | --- | ---: | --- | --- |
| `react18` | `src/__tests__/agents-examples/expressions.test.tsx` | `../a+1 reads a property of that literal name and yields undefined` | `1` | `03` | 폼의 derived 경로 식이 거부되며 게이트가 선택하는 terminal이나 참조가 없습니다. |
| `react18` | `src/__tests__/e2e/expressionSyntax.test.tsx` | `reads a regular expression literal that is also an absolute path as that path` | `1` | `03` | 폼의 derived 경로 식이 거부되며 게이트가 선택하는 terminal이나 참조가 없습니다. |
| `unit` | `src/core/__tests__/remount-equivalence/corpus.test.ts` | `family 11 matches fresh mounts after every public write` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-generated.test.ts` | `does not require delivery of an oracle-only issue under 'ajv8-2020'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-generated.workload.test.ts` | `delivers every reported truth issue at an undefined position and pins extra unbound issues by validator configuration` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-matrix.test.ts` | `classifies every shape and scenario under 'ajv6' as the table records` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-moved-definitions.workload.test.ts` | `preserves truth issues and pins extra issues when definitions move outside schema keywords under 'ajv6-separate'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-oracle.test.ts` | `agrees exactly with the routed issues on the correctly routed shapes under 'ajv6'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `react18` | `src/__tests__/agents-examples/expressions.test.tsx` | `../a===9 reads a property of that literal name and yields undefined` | `1` | `03` | 폼의 derived 경로 식이 거부되며 게이트가 선택하는 terminal이나 참조가 없습니다. |
| `render` | `src/__tests__/e2e/expressionSyntax.test.tsx` | `reads a regular expression literal that is also an absolute path as that path` | `1` | `03` | 폼의 derived 경로 식이 거부되며 게이트가 선택하는 terminal이나 참조가 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-generated.test.ts` | `does not require delivery of an oracle-only issue under 'ajv8-2020-separate'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-generated.workload.test.ts` | `hides no truth issue of a generated seed, meets no location with a reference step inside it and gives the recorded counts and ingredient gaps under 'ajv6-separate'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-matrix.test.ts` | `classifies every shape and scenario under 'ajv6-separate' as the table records` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-oracle.test.ts` | `agrees exactly with the routed issues on the correctly routed shapes under 'ajv6-separate'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `react18` | `src/__tests__/agents-examples/expressions.test.tsx` | `../a>5 reads a property of that literal name and yields undefined` | `1` | `03` | 폼의 derived 경로 식이 거부되며 게이트가 선택하는 terminal이나 참조가 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-generated.workload.test.ts` | `hides no truth issue of a generated seed, meets no location with a reference step inside it and gives the recorded counts and ingredient gaps under 'ajv7'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-matrix.test.ts` | `classifies every shape and scenario under 'ajv7' as the table records` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-oracle.test.ts` | `agrees exactly with the routed issues on the correctly routed shapes under 'ajv7'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |
| `react18` | `src/__tests__/agents-examples/expressions.test.tsx` | `../a??0 reads a property of that literal name and yields undefined` | `1` | `03` | 폼의 derived 경로 식이 거부되며 게이트가 선택하는 terminal이나 참조가 없습니다. |
| `unit` | `src/core/engine/validation/__tests__/validation.route-generated.workload.test.ts` | `hides no truth issue of a generated seed, meets no location with a reference step inside it and gives the recorded counts and ingredient gaps under 'ajv7-separate'` | `1` | `03` | 여러 선언 또는 게이트와 참조가 섞여 있으며 거부를 한 개의 게이트 선택에 귀속할 수 없습니다. |

## 6. Judges, Lint, and Typecheck

- `zsh tools/step-engine/harness/standingChecks.sh branch --without-baselines`는 종료 코드 `0`, 40/40 통과, 336.459초였습니다.
- `zsh tools/step-engine/harness/rungates.sh branch`는 종료 코드 `0`, 6.953초였습니다. 장면 2,561개 중 2,146개와 끝점 7,512개에서 차이 0입니다. 415개 거부는 `options.terminal` 400, `controls.injectTo` 11, `ref` 4입니다. 검사 171건의 실패는 0건입니다.
- `yarn lint`는 종료 코드 `0`, 10.852초였고 `yarn typecheck`는 종료 코드 `0`, 14.209초였습니다. 이 시점의 타입 진단은 0건입니다. 포트 당시 기록한 진단은 3건입니다.

## 7. Recomparison

`check-failing-set`을 같은 다섯 프로젝트 JSON을 합친 보고서에 다시 실행했습니다. 종료 코드는 `1`입니다. 미등록 실패는 위의 5건만 남았습니다. 보존한 불안정 통과 7건도 도구가 계속 차이로 계산합니다. 키 누락, skip으로 바뀐 등록 키, 등록되지 않은 미처리 오류는 0건입니다.

`yarn test:engine`은 종료 코드 `0`이었습니다. 격리 178개와 모듈 공유 725개를 합한 903개 파일에서 실패 2,358건이 목록과 일치했습니다. 간접 실패 15건은 4절의 별도 구성 관찰로 확인했습니다. 이 명령은 테스트의 실패 메시지에 그 이름이 직접 나타나지 않는 경우 계속 `Indirect, refusal not observed`를 출력합니다.

## 8. Branch Point

`Expected-failure keys`는 수정한 목록에 등록됐고 전체 실행에서도 실패한 식별자 수입니다. 기존에 기록된 timeout은 이 숫자에 들어가며 위 불안정 표에서 따로 판단했습니다. 이 집계의 단위는 개별 단언 키와 파일 실패 키입니다.

| Item | Before / Passed | After / Expected-failure keys | Broken / Result |
| --- | --- | --- | --- |
| Run commit | `0f4ca7d1edc812d82e41cae20c4485705394b387` | — | 전체 대조 exit `1` |
| `unit` | 4,955 | 2,717 | 5 |
| `render` | 1,906 | 356 | 0 |
| `react18` | 1,885 | 357 | 0 |
| `production` | 19 | 9 | 0 |
| `storybook (chromium)` | 205 | 74 | 0 |
| class `REFUSED` | 2,658 | 2,651 | — |
| class `REFUSED-INDIRECT` | 453 | 435 | — |
| class `OBSERVATION` | 284 | 284 | — |
| class `DECIDED` | 95 | 95 | — |
| class `BASELINE` | 46 | 39 | — |
| class `DEFECT` | 8 | 8 | — |
| class `STRUCTURE` | 7 | 7 | — |
| class `TIMEOUT` | 1 | 1 | — |
| step `00` | 395 | 395 | — |
| step `01` | 1,113 | 1,154 | — |
| step `02` | 331 | 395 | — |
| step `03` | 1,163 | 1,537 | — |
| step `06` | 46 | 39 | — |
| step `01 or 03` | 278 | 0 | — |
| step `02 or 03` | 226 | 0 | — |
| List total | 3,552 | 3,520 | — |
| Standing checks | — | 40/40 | exit `0` |
| Scene judge | — | 2,146 served / 7,512 endpoints | 차이 0 · 거부 400 / 11 / 4 · exit `0` |
| Lint | — | — | exit `0` |
| Typecheck diagnostics | 3 (포트 기록) | 0 | exit `0` |

## Ran, Read Only, and Did Not Check

- **Ran** — 네 의존성 빌드, 패키지 빌드와 내장 선언 검증, Vitest 다섯 프로젝트의 완전 격리 전체 실행, 네 파일의 구성 거부 탐침, 불안정 사례별 단독 재실행, 동일 JSON의 목록 수정 전후 대조, 상시 검사와 장면 판정, lint, typecheck 및 매 편집 검사입니다. 로컬 보고서와 로그의 경로는 `tools/step-engine/out/h4-branch-point/`입니다.
- **Read only** — 테스트 정책, 빌드 및 판정 도구, 기존 Step 00 기록, 원장에 두 단계가 있던 사례의 스키마·픽스처, 엔진 구성 및 문맥 전달 코드입니다. 단계별 `records/failing-tests.md`가 있지만 저장소에서 그 파일을 갱신하는 도구를 확인할 수 없어 생성본은 유지했습니다.
- **Did not check** — 기준선에 의존하는 상시 검사 네 종과 속도 측정은 실행 범위 밖입니다. 전체 JSON에서 거부 이름을 직접 연결할 수 없었던 기존 행 전부를 이 작업의 15개 간접 사례처럼 개별 재구성해 보지는 않았습니다. `00`에 이미 속한 395행의 처리는 이 대조와 별도로 남았습니다.
