`check-failing-set` 종료 코드 `0` · `yarn test:engine` 종료 코드 `0`.

# H5. Branch Point Closed

## 1. Contract Checks

### Public Surface

`publicSurface.test.ts`를 편집 전에 실행해 공개 이름 101개는 일치하고 `JSONPointer` 타입 스냅샷만 실패하는 것을 확인했습니다. `8e581f931`은 런타임 객체와 공개 타입에서 deprecated `Index` 멤버를 삭제했습니다. 값 `"*"`는 `Wildcard`에 그대로 있습니다. `-u`로 해당 파일만 실행했고, 실제 diff의 변경 행은 아래 두 줄입니다.

```diff
-JSONPointer	value+type	{ readonly Root: ""; readonly Fragment: "#"; readonly Separator: "/"; readonly Parent: ".."; readonly Current: "."; readonly Wildcard: "*"; readonly Index: "*"; readonly Context: "@"; }
+JSONPointer	value+type	{ readonly Root: ""; readonly Fragment: "#"; readonly Separator: "/"; readonly Parent: ".."; readonly Current: "."; readonly Wildcard: "*"; readonly Context: "@"; }
```

### Dependency Direction

`REACT-009`에서 절대 별칭 `@/schema-form/`을 디렉터리 계층 판정의 예외로 적용했습니다. `src/core/engine/DETAIL.md`의 `NODE-016·045` 의존 문장에 상대 경로의 진입점 규칙과 절대 별칭 예외를 함께 적었습니다. `7eecb834f`의 네 참조는 아래 값을 같은 사용 지점에 전달합니다. 값, 식별자, 순서, 공개 타입은 동일합니다.

| Module | Constant | Value |
| --- | --- | --- |
| `@/schema-form/constants/formError` | `FORM_ERROR_ORIGIN_LOAD` | `'load'` |
| `@/schema-form/core/constants/diagnostics` | `DIAGNOSTICS_STATUS_STABLE` | `'stable'` |
| `@/schema-form/constants/fieldNodeTypes` | `NODE_TYPE_VIRTUAL` | `'virtual'` |
| `@/schema-form/constants/jsonSchemaTypes` | `SCHEMA_TYPE_NULL` | `'null'` |

스크래치 사본의 `src/core/surface/utils/binding/buildFieldNodeTree.ts`에 `import '../../../constants/diagnostics';`를 추가했습니다. 같은 모듈의 기존 절대 참조는 통과했고, `REACT-009`는 추가한 상대 경로 하나만 금지 목록으로 출력했습니다. 해당 주입 전 검사는 통과했고, 주입 후 종료 코드는 `1`이었습니다.

같은 파일의 `reads every non-test TypeScript file in the declared fractals`는 이미 `STRUCTURE / 00`에 등록된 실패입니다. 편집 전과 전체 실행에서 폐기된 `engine/settle/commit/utils/state/closeSettlement.ts` 경로를 찾지 못했습니다. 목록에 있던 키 그대로 대조됐습니다.

### Field Identifiers

`fieldIdConstruction.round-four.test.ts`의 정적 검색에 `COLON_DELIMITER`를 포함하고, 한 줄에 여러 조합이 있어도 개별로 셉니다. 기대 위치는 여전히 `src/helpers/fieldId/resolveFieldIdentifiers.ts` 한 곳입니다. `7eecb834f`는 `formId + ':' + path`의 `':'`를 같은 값의 상수로 옮겼습니다. 생성되는 식별자와 조합 순서는 동일합니다.

스크래치 사본의 같은 함수 안에 `const duplicate = formId + COLON_DELIMITER + path;`를 추가했습니다. 검사 결과에 `helpers/fieldId/resolveFieldIdentifiers.ts`가 두 번 나타나 기대 배열의 한 항목과 달랐습니다. 해당 주입 전 검사는 통과했고, 주입 후 종료 코드는 `1`이었습니다.

### Agent Snippets

`git log -S`에서 `fa3f99711`이 실행 예제의 로컬 `i`를 `index`로 이름 붙였고, 배포 문서는 그때 바뀌지 않은 것을 확인했습니다. `NAMING_CONVENTIONS.md` 규칙 9에 맞는 실행 예제를 기준으로 아래 세 블록의 문서 식별자를 맞췄습니다. 코디네이터가 `field-input.md:121` 및 동일 원인으로 어긋난 블록의 이름 수정 범위를 승인했습니다. 세 블록 모두 인덱스 값, 키, 호출 순서, 공개 이름 및 타입은 동일합니다.

| Document | Fence line | Old | New | Executable example |
| --- | ---: | --- | --- | --- |
| `docs/agents/skills/schema-form-skill/knowledge/arrays-and-scale.md` | 94 | `i` | `index` | `src/__tests__/agents-examples/arrays-and-scale.scaling.test.tsx` |
| `docs/agents/skills/schema-form-skill/knowledge/arrays-and-scale.md` | 123 | `i` | `index` | `src/__tests__/agents-examples/arrays-and-scale.test.tsx` |
| `docs/agents/skills/schema-form-skill/knowledge/field-input.md` | 121 | `i` | `index` | `src/__tests__/agents-examples/field-input.test.tsx` |

최종 `yarn build:hashes`는 종료 코드 `0`으로 `dist/agents-hashes.json`에 자산 19개의 해시를 기록했습니다. 시작 상태와 비교해 두 문서의 SHA-256과 `generatedAt`이 바뀌었습니다.

## 2. Group Timeout

`vite.config.ts`의 공통 `setupFiles`로 `vitest.groupTimeout.setup.ts`를 연결했습니다. 각 테스트 파일을 수집하기 전에 파일명에 `.workload.test.` 또는 `.scaling.test.`가 있는 경우 `120,000ms`를 적용합니다. 표시 없는 파일은 프로젝트 기본값을 사용합니다. `TESTPOLICY.md`의 그룹 정의 옆에 기준을 적었습니다.

스크래치에서 Node와 jsdom 각각에 그룹별로 한 사례를 만들었습니다. 공통 설정을 빼면 `workload`·`scaling` 네 사례가 모두 `5000`을 읽어 `120000` 기대값에 실패했고 종료 코드는 `1`이었습니다. 설정을 연결한 실행에서는 네 사례가 `120000`을, 두 일반 사례가 `5000`을 읽었으며 모두 통과했습니다.

## 3. Full Run and Failing Set

`dedbd894d` 작업 트리에서 [H4](H4-BRANCH-POINT.md#2-full-run)와 같은 전체 범위를 프로젝트별로 직렬 실행했습니다. `SCHEMA_FORM_TEST_GROUP`과 `SCHEMA_FORM_TEST_PROFILE`을 해제하고 `SCHEMA_FORM_SCALE_RANGE=complete`를 적용했습니다.

```sh
env -u SCHEMA_FORM_TEST_GROUP -u SCHEMA_FORM_TEST_PROFILE SCHEMA_FORM_SCALE_RANGE=complete node ../../../node_modules/vitest/vitest.mjs run --isolate --cache false --allowOnly=false --reporter ./tools/step-engine/bin/project-json-reporter.mjs --project <project> --outputFile <report>
```

`production`에는 `NODE_ENV=production`과 `--configLoader runner`를 적용했습니다. Storybook은 Chromium의 Mach 포트 접근을 위해 샌드박스 밖에서 실행했습니다. 최종 문서 편집 후 `unit` 전체를 다시 실행했습니다. 그보다 앞선 `render`·`react18` 실행에는 동일한 제품 소스, 테스트 코드 및 Vitest 설정을 사용했습니다.

| Project | Files | Cases | Passed | Failed assertions | Skipped | Wall seconds | Unhandled errors | Vitest exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `unit` | 1,218 | 7,682 | 4,965 | 2,711 | 6 | 172.49 | 0 | 1 |
| `render` | 401 | 2,284 | 1,906 | 356 | 22 | 82.20 | 226 | 1 |
| `react18` | 401 | 2,284 | 1,885 | 357 | 42 | 84.80 | 227 | 1 |
| `production` | 11 | 28 | 19 | 9 | 0 | 5.21 | 0 | 1 |
| `storybook (chromium)` | 104 | 279 | 205 | 74 | 0 | 56.20 | 76 | 1 |

다섯 JSON의 사례와 미처리 오류를 합쳤습니다. 수정 전 목록과 양방향으로 대조했을 때 미등록 실패·누락·skip은 0건이었고, 목록에 있으면서 통과한 사례가 12건이었습니다. 아래 행을 제거한 뒤 동일한 보고서의 실패 키 3,508개가 목록과 일치했습니다. 실패 단언 3,507건과 `findRevealPath.test.ts` 파일 수준 실패 1건입니다. 미처리 오류 529건은 모두 대조기가 인정한 구성 거부입니다.

### Removed Rows

`tools/step-engine/lists/failing-tests.tsv`는 3,520행에서 3,508행이 됐습니다. 아래 키의 `occurrence`는 모두 `1`입니다. 시간은 최종 프로젝트 실행의 사례별 JSON 값입니다.

| Project | File | Title | Class / step | Duration ms |
| --- | --- | --- | --- | ---: |
| `storybook (chromium)` | `stories/composite/cx11-ime-during-switch.stories.tsx` | `Case` | `BASELINE / 06` | 1,786.4 |
| `storybook (chromium)` | `stories/scenarios/browser-gates.stories.tsx` | `EVENT-065 Korean IME plain, caret formatter and Refresh during composition` | `BASELINE / 06` | 8,385.1 |
| `unit` | `src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts` | `preserves every stored and solved reading across a batch for generated forms beginning at 0` | `BASELINE / 06` | 3,850.5 |
| `unit` | `src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.workload.test.ts` | `refuses one whole recursive layer with 1 requested items` | `BASELINE / 06` | 6,794.2 |
| `unit` | `src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.workload.test.ts` | `refuses one whole recursive layer with 513 requested items` | `BASELINE / 06` | 6,805.1 |
| `unit` | `src/core/engine/__tests__/step-reference/referenceTemplates.recursiveGrowth.workload.test.ts` | `bounds recursive shape growth through one inherited default declaration` | `BASELINE / 06` | 4,843.0 |
| `unit` | `src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts` | `preserves reload values and explains declaration-order differences for forms beginning at 90` | `TIMEOUT / 00` | 3,893.8 |
| `unit` | `src/core/engine/__tests__/step-reference/sceneComparison.workload.test.ts` | `classifies the requirements, boundary scenes, and opaque tuple tail scenarios` | `BASELINE / 06` | 17,788.8 |
| `unit` | `src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts` | `preserves results across schedules for forms beginning at 25` | `BASELINE / 06` | 4,942.5 |
| `unit` | `src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts` | `preserves results across schedules for forms beginning at 50` | `BASELINE / 06` | 4,689.5 |
| `unit` | `src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts` | `preserves results across schedules for forms beginning at 75` | `BASELINE / 06` | 5,509.2 |
| `unit` | `src/core/engine/settle/__tests__/settle.gate-mode-histories.scaling.test.ts` | `gate modes and arrangements settle as the reference does > 'S1 shared key, K=1000'` | `BASELINE / 06` | 4,316.5 |

기존 미등록 실패였던 `scheduleIndependence.workload.test.ts`의 seed `225`는 4,971.2ms에 통과했습니다. H4에서 기록한 등록 `workload`·`scaling` timeout 중 새 제한 `120,000ms`에 도달한 키는 없었습니다.

Storybook의 IME 두 사례는 자체 `15,000ms` 제한에서 통과했습니다. `storybook (chromium)` · `stories/scenarios/typing-matrix.stories.tsx` · `Matrix` · `1`은 15,003.1ms에 `Test timed out in 15000ms.`로 실패했고, `BASELINE / 06` 행을 유지했습니다.

`yarn test:engine`은 표시 없는 엔진 unit 파일 903개(격리 178개, 공유 725개)에서 실패 단언 2,358건이 기대 집합과 일치해 종료 코드 `0`을 반환했습니다. `REFUSED-INDIRECT` 15건은 등록된 거부 이름을 자체 단언 결과에서 관측하지 못했다는 진단을 출력했습니다. 두 최종 대조에 남은 불일치 키는 0건입니다.

## Verification Scope

- **Executed** — 편집 전 계약 검사 네 파일, 공개 표면 스냅샷 갱신 및 diff 확인, 스크래치 결함 두 개와 그룹 제한 검증, 최종 `yarn build:hashes`, 다섯 프로젝트의 전체 격리 실행, 변경 전후 `check-failing-set`, `yarn test:engine`, `yarn lint`, `yarn typecheck`, `git diff --check`를 실행했습니다. 최종 `unit`에서 공개 표면, `REACT-009`, 식별자 조합 지점, 예제 원문 검사가 모두 통과했습니다. `yarn lint`, `yarn typecheck`, `git diff --check`의 종료 코드는 각각 `0`입니다.
- **Read** — H4의 과거 실행 시간, `8e581f931`·`7eecb834f`·`fa3f99711` diff, 현재 상수 선언, `NAMING_CONVENTIONS.md`, CI의 기존 제한과 프로젝트 설정을 확인했습니다. 제품 소스 이력의 값·이름 대조는 해당 diff와 선언을 읽은 결과입니다.
- **Not Checked** — 별도 120초 초과 사례 주입, H4의 빌드 선행 절차 재실행, 원격 CI, `Matrix` timeout의 원인 분석은 수행하지 않았습니다. `production`은 작업공간에 이미 있는 번들을 사용했습니다.
