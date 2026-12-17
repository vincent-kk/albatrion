**Wall time** — 매 편집 cold 3회 33.35초 (exit 1) / 32.94초 (exit 1) / 32.85초 (exit 1)였습니다.<br>
**Moved coverage** — 기존 파일 36개에서 프로젝트별 케이스 키 159개가 이동했습니다. 파일 30개는 이름을 바꾸고 파일 6개는 기존 파일과 새 `workload` 파일로 나눴습니다.<br>
**Largest risk** — 문맥 게이트의 `28C-03`이 매 편집 명령에서 유일한 미등록 실패입니다. 간접 실패 15건의 구성 거부는 실행에서 관찰되지 않습니다.

## 1. Starting point

변경 전에 Vitest의 `list --filesOnly`로 모든 프로젝트의 발견 파일을 보관했습니다. `unit`, `render`, `react18`, `production`은 `collectTests`로 테스트 본문을 실행하지 않고 실제 등록된 케이스를 모았습니다. `check-failing-set`의 `report_tests`로 프로젝트, 패키지 상대 경로, ` > `로 잇는 전체 제목, 출현 번호를 만들었습니다. 원본 JSON과 키 TSV는 `$TMPDIR/h1c-before-*`에 있습니다.

`unit`의 `findRevealPath.test.ts`는 파일 최상위에서 `virtualGroup` 거부가 발생하여 선언된 다섯 케이스를 등록하지 못합니다. 이동 대상 밖의 파일로, 파일 경로와 수집 오류를 따로 대조했습니다. 변경 전후 같은 파일임을 확인하고, 본문에서 정적으로 얻은 다섯 선언 키는 `h1c-*-findRevealPath-declared.tsv`에 별도로 남겼습니다. Storybook의 브라우저 수집은 `resolveManualMock` 중 RPC 연결이 닫히면서 종료 코드 1을 반환했습니다. 따라서 Storybook은 동일한 변경 전후 명령 `vitest list --staticParse --project "storybook (chromium)"`으로 수집했습니다. 정적 파서의 제목과 생성된 `storyId` 인수는 서로 대응하므로 두 행을 한 story 케이스로 셌습니다.

## 2. Slow engine files

| Existing file | Moved cases | Retained behavior |
| --- | ---: | --- |
| `scheduleIndependence.test.ts` | 16 | 전체 이름 변경 |
| `stateReplay.test.ts` | 16 | 단일 장면 및 리터럴 분기 두 가지 |
| `batchSettlement.test.ts` | 7 | 중간 쓰기, 배치 중 읽기, 작은 배치의 fallback |
| `reloadAndDeclarationOrder.test.ts` | 14 | 고정한 reload 장면과 출처 복구 |
| `engine-readings/generatedRejectedSources.test.ts` | 14 | 전체 이름 변경 |
| `generatedRejectedSources.test.ts` | 14 | 명시적인 종류로 메타데이터와 혼합 리터럴 로드 |
| `causalBudgetSupplied.test.ts` | 2 | 전체 이름 변경 |
| `referenceTemplates.test.ts` | 1 | 별칭 지역성 및 제한된 공급 깊이 |
| `referenceRecursion.test.ts` | 1 | 별칭과 짧은 재귀 장면 및 수식 수명 단일 장면 |

기존 `play`, `runClaimForm`, `step`을 그대로 사용했습니다. `wholeState`는 두 파일이 같이 쓰는 `fixtures/stateReplay.setup.ts`로 옮겼습니다. 첫 진단 실행에서 이 도우미가 빠진 두 단일 장면이 실패했고 fixture 공유 후 같은 파일을 실행해 모두 통과했습니다. 한 테스트 모듈을 수입해 같은 장면을 엔진에도 등록하는 `referenceRecursion`의 `vi.mock` 등록은 정책의 파일별 등록 규칙에 따라 두 파일에 각각 둡니다. 테스트 케이스 본문과 기대값은 이동 전과 같습니다. 이름이 함께 바뀌어야 하는 스냅샷은 발견되지 않았습니다.

## 3. Merge limits into workload

`*.limits.test.ts(x)` 27개를 `git mv`로 이동했습니다. 이미 같은 기본 이름이 있는 다섯 파일은 역할을 이름에 붙였습니다. `vitest.testGroups.ts`에서 `workload`와 `scaling`을 인식하고, 그룹이 붙은 경로의 접미사를 `.test`로 통일했습니다. `scripts/ci/`와 루트 `CLAUDE.md`에는 `limits` 호출이 없었습니다. 그룹 호출이 있던 패키지 문서와 루트 정책을 갱신했습니다. TSV의 이동 키 50행은 경로 열만 고쳤습니다.

| File and line | Old path | New path |
| --- | --- | --- |
| `src/core/engine/settle/__tests__/readings/referenceRecursion.declarationCharges.workload.test.ts:3` | `../../../__tests__/step-reference/referenceTemplates.limits.test` | `../../../__tests__/step-reference/referenceTemplates.declarationCharges.workload.test` |
| `src/core/engine/settle/__tests__/readings/referenceRecursion.recursiveGrowth.workload.test.ts:3` | `../../../__tests__/step-reference/referenceTemplates.test` | `../../../__tests__/step-reference/referenceTemplates.recursiveGrowth.workload.test` |
| `src/core/engine/__tests__/differential-probe/replay/runIsolatedProbe.ts:21` | `../probe.limits.test.ts` | `../probe.workload.test.ts` |

`probe.workload.test.ts`의 `pins the differences between the engine and the reference at every operation` 하나를 `--testNamePattern`으로 골라 변경한 helper를 실행했습니다. 소요 시간은 5.98초였고 종료 코드는 1이었습니다. 실패 메시지는 `Isolated probe failed: pins the differences between the engine and the reference at every operation`였습니다.

자식 Vitest는 새 파일 경로에서 선택한 케이스를 실행했고, TSV와 같은 `gate at #; not served by the engine yet`를 반환했습니다.

## 4. Case conservation

| Project | Files before | Files after | Cases before | Cases after |
| --- | ---: | ---: | ---: | ---: |
| unit | 1,212 | 1,218 | 7,681 | 7,681 |
| render | 401 | 401 | 2,284 | 2,284 |
| react18 | 401 | 401 | 2,284 | 2,284 |
| production | 11 | 11 | 28 | 28 |
| storybook (chromium), static | 104 | 104 | 279 | 279 |
| Total | 2,129 | 2,135 | 12,556 | 12,556 |

이동 매핑을 적용하고 대조한 결과 누락 0, 추가 0, 상태 차이 0이었습니다. `unit`의 수집 오류 한 건은 같은 경로와 거부명으로 재현했습니다. 159개 중 무표시에서 workload로 이동한 키는 85개이고, `limits`를 옮긴 키는 74개입니다. `render`와 `react18`에 각각 등록된 케이스에는 프로젝트별 키를 부여하므로 두 프로젝트를 모두 셉니다. Storybook의 파일, 제목, `storyId` 다중집합은 동일합니다. Git의 변경 전 원본과 30개 이름 변경 파일 및 분할한 6개 파일의 테스트 등록문을 따로 읽어 경로와 fixture 이동 외 테스트 본문 차이가 없는 것도 확인했습니다.

그룹별 `list --filesOnly`에서 behavior 2,011개, workload 81개, scaling 43개의 프로젝트·파일 키를 발견했습니다. 세 그룹의 교집합은 비어 있고, 합집합은 그룹을 지정하지 않은 2,135개 키와 같습니다.

## 5. Per-edit command

`tools/step-engine/bin/`의 기존 `check-failing-set`처럼 Python 명령을 두었습니다. 키 생성과 원본 TSV의 무결성 검사에는 그 파일의 함수를 그대로 사용합니다. 격리 분류는 같은 위치의 Node 스크립트에서 TypeScript 구문 트리를 읽습니다. 테스트 경로는 Vitest `unit` 프로젝트의 `behavior` 파일 발견 결과로 얻습니다. Node 스크립트는 mock 등록, 모듈 캐시 변경, 스파이 설치, 엔진의 `observeEngineOperations` 호출과 미확정 import를 찾고, 그 결과를 import 역방향으로 전파합니다.

`threads` 풀에서 격리 파일을 먼저, 공유 파일을 이어서 실행합니다. `--isolate`는 선택 전체를 격리합니다. 기존 엔진 무표시 케이스 6,124개는 수집 기준상 skip이 0개여서 새 skip이나 미완료를 모두 실패로 처리합니다. 판정은 선택 파일 누락과 중복, 미처리 오류, timeout, TSV와의 키 차이, 실패 메시지의 거부명 불일치를 확인합니다. 성공·차이·빈 선택은 각각 0·1·2입니다. `--report`로 상태 대조에 사용한 결과를 보존할 수 있습니다.

## 6. Expected failures

무표시 엔진에서 목록에 있던 24개 케이스가 다시 통과했습니다. 직접 읽은 통과 근거는 다음과 같습니다.

- `validation.false-schema-branch.test.ts`의 20개는 각각 10개 AJV 구성으로 같은 두 동작을 확인합니다. 두 제목에 각각 `ajv6`, `ajv6-separate`, `ajv7`, `ajv7-separate`, `ajv8`, `ajv8-separate`, `ajv8-2019`, `ajv8-2019-separate`, `ajv8-2020`, `ajv8-2020-separate`가 붙습니다. 플러그인은 거짓 스키마의 값을 주소 `/extra/0`과 `/list/0`에 보존하고 키 자체의 거부로 표시하지 않습니다. `routeValidationIssues`는 `walkValidationIssuePath`로 처음 빠진 자식을 찾고, 전자는 루트의 `unboundErrors`에, 후자는 `/list` 노드의 `errors`에 둡니다. 테스트는 두 위치와 출력까지 단언합니다.
- `departureResolverContext.test.ts`의 `onInactive` 3개는 직접 속성, 배열 항목, 선택 분기에서 등록한 공개 resolver가 이전 커밋의 값과 문맥을 읽습니다. `resolveDeparture`는 이전 publication의 self·parent를 읽고 받은 대체값을 보존합니다. 세 케이스는 그 문맥 및 메타데이터와 빈 오류 목록을 단언합니다.
- `callerOperations.test.ts`의 `reads context-change-after-marks on the engine using ordinary write calls`는 `/a`, `/list`, `/g`를 쓴 뒤 context로 `/g`를 닫습니다. 중간과 최종 관찰에서 `/a = a1`, `/list = ['p']`, 비활성 `/g = ['g1']`이 일치했습니다.

이 24행을 제거했습니다. workload로 이동한 나머지 기존 통과 기록 5행은 매 편집 명령 밖에 있습니다. 해당 행은 유지했습니다. 제거한 24개 키와 원래 분류는 `$TMPDIR/h1c-removed.tsv`에 저장했습니다. 현재 TSV의 행은 3,554개입니다.

H1b에서 `scheduleIndependence`의 seed 25·75와 `referenceTemplates`의 기본 재귀 확장은 실행에 따라 통과하거나 timeout이었습니다. H1b 단독 파일의 wall time은 각각 45.56초(16건)와 6.74초(3건)였습니다. 기존 실행의 개별 케이스 소요 시간은 그 기록에 없습니다. 세 키의 TSV 행과 timeout 설정을 보존했습니다.
이번에는 두 workload 파일에서 해당 세 제목만 골라 기본 격리로 실행했습니다. wall time 10.58초, Vitest exit 1입니다. 아래 시간은 reporter의 케이스 소요 시간입니다.

| Case | State | Milliseconds |
| --- | --- | ---: |
| `bounds recursive shape growth through one inherited default declaration` | timeout | 5500.45 |
| `preserves results across schedules for forms beginning at 25` | passed | 4638.83 |
| `preserves results across schedules for forms beginning at 75` | passed | 4766.50 |

네 `options.terminal` 거부의 스키마에는 모두 게이트로 선택하는 terminal 전략이 있습니다. 루트의 닫기, 재등장하는 호스트의 두 방향, 자식 게이트에 대한 전략 영향이 GB7의 전환에 속하므로 `01`을 유지합니다.

| Key (unit) | Old name | New name | Old step | New step | Observed failure |
| --- | --- | --- | --- | --- | --- |
| `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts`<br>`preserves local empty object text through the terminal payload` #1 | `gate` | `options.terminal` | `01` | `01` | `options.terminal at #; not served by the engine yet` |
| `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts`<br>`remembers the retained strategy when opening is false` #1 | `gate` | `options.terminal` | `01` | `01` | `options.terminal at #; not served by the engine yet` |
| `src/core/engine/__tests__/step-reference/engine-readings/strategySelection.transitions.test.ts`<br>`remembers the retained strategy when opening is true` #1 | `gate` | `options.terminal` | `01` | `01` | `options.terminal at #; not served by the engine yet` |
| `src/core/engine/settle/__tests__/readings/equationGraph.test.ts`<br>`indexes a strategy influence on a child gate that only reads context` #1 | `gate` | `options.terminal` | `01` | `01` | `options.terminal at #; not served by the engine yet` |

두 context 테스트는 거부 없이 진입했습니다. 첫 테스트는 참조 출력 및 `shown = 'born'`을 확인한 뒤 이전 상태와 동일 문맥 재적용 상태를 비교하던 중 내부 `memory` getter에서 실패했습니다. 두 번째 테스트는 첫 seed의 초기 출력 및 live 자식 키를 확인한 뒤 같은 getter에서 실패했습니다. getter 뒤에 있는 공개 검사는 이 실행에서 확인할 수 없습니다. 이 두 행은 `OBSERVATION`, step `00`으로 갱신하고 거부명은 비웠습니다. `28C-03`의 행은 제거했습니다.

| Key (unit) | Old class | Old refusal | New class | Observed failure |
| --- | --- | --- | --- | --- |
| `src/core/engine/settle/__tests__/operationContextEntry.test.ts`<br>`commits a context change through one operation and preserves an equal context reference` #1 | `REFUSED` | `gate` | `OBSERVATION` | `Settlement observation unavailable: committed field memory` |
| `src/core/engine/settle/__tests__/operationGeneratedContexts.test.ts`<br>`compares generated context replacements through the mounted entry and in a batch` #1 | `REFUSED` | `gate` | `OBSERVATION` | `Settlement observation unavailable: committed field memory` |
| `src/core/engine/settle/__tests__/settle.gates.test.ts`<br>`settle gate calculation > 28C-03 context slot supplies @ independently of host extras` #1 | `REFUSED` | `gate` | `unlisted` | `expected undefined to be defined` |

`28C-03`은 `user`가 객체이고 `user.allOf[0]`가 `controls.active = '@ && @.mode === "on"'` 및 문자열 필드 `guarded`를 갖는 스키마입니다. 루트의 `runtime.context`를 `{ mode: 'on' }`으로 설정하고 먼저 `{ user: null }`을 `CallerReplace / Overwrite`로, 이어 `{ user: { mode: 'off' } }`를 `CallerPartial / Merge`로 씁니다. `user.source`와 `user.extras`는 각 기대값 `{ mode: 'off' }`와 일치했습니다. 기대값은 `user.__childrenByName__.guarded`가 정의되는 것이며 실행에서는 `undefined`였습니다.

기존 증거 열이 인용한 suite runner diagnostic을 현재 저장소, 옮겨 온 runner와 임시 폴더에서 찾았습니다. `harness/refusals.py`는 옛 P6 router가 만든 로그를 요약합니다. 이 router는 현재 unit 실행에 연결되지 않으며 현재의 `project-json-reporter.mjs`는 케이스 오류와 미처리 오류를 기록합니다. 이번 실행의 JSON에서 아래 15개 간접 행과 같은 케이스에 연결된 거부 증거는 관찰되지 않았습니다. 이 15개만 기존 `REFUSED-INDIRECT` 분류에 따라 키를 대조하고 별도로 출력합니다. 직접 `REFUSED`는 해당 이름을 계속 요구합니다. 간접 행에서도 실제 거부명이 있으면 기대 이름을 대조합니다.

| Key (unit) | Failure message |
| --- | --- |
| `src/core/engine/settle/__tests__/nonJsonAdmission.test.ts`<br>`refuses a cycle and reports the original input address on every route` #1 | terminal: expected [] to deeply equal [ Array(1) ] |
| `src/core/engine/settle/__tests__/nonJsonAdmission.test.ts`<br>`stores and reads each acyclic input according to the value and field strategy` #1 | fn-object at terminal: expected 'undefined' to be '{callback:[function]}' // Object.is equality |
| `src/core/engine/settle/__tests__/settle.child-selection-switches.test.ts`<br>`child selection through public writes > writes {}, null and undefined over every owned inline head form as the reference does, and rejects the invalid ones` #1 | Snapshot `child selection through public writes > writes {}, null and undefined over every owned inline head form as the reference does, and rejects the invalid ones 1` mismatched |
| `src/core/engine/settle/__tests__/settle.gate-redecide-orders.test.ts`<br>`generated gate forms settle independently of the declaration order of sibling properties > gatedChild seeds read the same values, liveness and selected types in 3 shuffled orders` #1 | seed 2: expected 'thrown' to be 'stable' // Object.is equality |
| `src/core/engine/settle/__tests__/settle.gate-redecide-orders.test.ts`<br>`generated gate forms settle independently of the declaration order of sibling properties > sibling seeds read the same values, liveness and selected types in 3 shuffled orders` #1 | seed 3: expected 'thrown' to be 'stable' // Object.is equality |
| `src/core/engine/settle/__tests__/settle.gate-redecide-orders.test.ts`<br>`generated gate forms settle independently of the declaration order of sibling properties > twoLevels seeds read the same values, liveness and selected types in 3 shuffled orders` #1 | seed 1: expected 'thrown' to be 'stable' // Object.is equality |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a gate two levels above reads a creat…' reads consistently in every declaration order` #1 | expected [ { value: undefined, …(3) }, …(11) ] to strictly equal [ { …(3) }, { …(3) }, { …(3) }, …(9) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a positional read over an array that …' reads consistently in every declaration order` #1 | expected [ { value: undefined, …(3) }, …(3) ] to strictly equal [ { value: { …(2) }, …(2) }, …(3) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a root default reads through a call a…' reads consistently in every declaration order` #1 | expected [ { value: undefined, …(3) }, …(11) ] to strictly equal [ …(12) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a root gate reads a path made in a ch…' reads consistently in every declaration order` #1 | expected [ { value: undefined, …(3) }, …(3) ] to strictly equal [ { …(3) }, { …(3) }, { …(3) }, …(1) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a root type narrowing reads a grandch…' reads consistently in every declaration order` #1 | expected [ { value: undefined, …(3) }, …(11) ] to strictly equal [ …(12) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a root type narrowing reads a grandch…' reads consistently in every declaration order` #2 | expected [ { value: undefined, …(3) }, …(47) ] to strictly equal [ …(48) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > 'a root type narrowing reads through a…' reads consistently in every declaration order` #1 | expected [ { value: undefined, …(3) }, …(11) ] to strictly equal [ …(12) ] |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > a gate that alternates on what it creates ends in the wheel budget error` #1 | expected { value: undefined, types: {}, …(2) } to strictly equal { value: undefined, types: {}, …(2) } |
| `src/core/engine/settle/__tests__/settle.gate-redecide.test.ts`<br>`a gate decides again when a path it read changes later in the same load > a gate that reads what it creates and stays false settles without an error` #1 | expected { value: undefined, types: {}, …(2) } to strictly equal { value: {}, types: {}, …(1) } |

## 7. Policy

`TESTPOLICY.md`에 세 그룹의 이름과 배치 규칙, 작업 중 실행, 조각 커밋, 합류, 속도 측정, 사전 릴리스 및 필드 수 경계 통과에서 실행할 범위를 적었습니다. 패키지 `CLAUDE.md`는 `test:engine`과 세 그룹 명령을 연결합니다. 매 편집에는 엔진 명령과 작업 파일의 경로 실행을, 조각 커밋에는 완전 격리 behavior와 workload를 사용합니다.

## 8. Verification

Cold는 매 실행마다 새 Vitest 프로세스와 `--cache false`를 사용한다는 뜻입니다. OS 캐시를 비우는 동작은 포함하지 않습니다. 시간에는 Yarn, 파일 발견과 격리 분류, Vitest 및 TSV 대조가 포함됩니다.

| Run | Wall seconds | Exit |
| --- | ---: | ---: |
| cold-1 | 33.35 | 1 |
| cold-2 | 32.94 | 1 |
| cold-3 | 32.85 | 1 |
| isolated | 63.81 | 1 |

기준 실행은 903개 파일, 6,039케이스, 통과 3,678, 실패 2,361입니다. `test:engine`은 격리 178개와 공유 725개를 순서대로 실행합니다. 아래는 전체 케이스 키별 상태 비교 결과입니다.

```text
cold-1 903 Counter({'passed': 3678, 'failed': 2361}) unhandled: 0
Counter({'Indirect, refusal not observed': 15, 'Unlisted failure': 1})
cold-2 903 Counter({'passed': 3678, 'failed': 2361}) unhandled: 0
different states 0
Counter({'Indirect, refusal not observed': 15, 'Unlisted failure': 1})
cold-3 903 Counter({'passed': 3678, 'failed': 2361}) unhandled: 0
different states 0
Counter({'Indirect, refusal not observed': 15, 'Unlisted failure': 1})
isolated 903 Counter({'passed': 3678, 'failed': 2361}) unhandled: 0
different states 0
Counter({'Indirect, refusal not observed': 15, 'Unlisted failure': 1})
```

`H1b` 5절의 치환을 번호 순서대로 적용했습니다. 다음 번호를 시작하기 전에 `git restore -- <source>`로 해당 파일만 복원하고 원본 바이트를 대조했습니다. 기준의 통과 케이스가 실패로 바뀐 키를 새 실패로 셌습니다.

| ID | Source | Exit | New failures | New unlisted | Seconds | Witness (unit) |
| ---: | --- | ---: | ---: | ---: | ---: | --- |
| 1 | `blueprint/utils/allowedTypes/readAllowedTypes.ts` | 1 | 9 | 9 | 31.39 | `src/core/engine/__tests__/differential-probe/observedTypes.test.ts`<br>`reads accepted types independently of the callback schema encoding` #1 |
| 2 | `navigation/utils/query/find.ts` | 1 | 522 | 522 | 30.96 | `src/core/engine/__tests__/ancestorWholeOverResolver.test.ts`<br>`a whole write after the gate closes preserves the omitted resolved value` #1 |
| 3 | `behaviors/arrayBehavior/utils/projection/omitTrailingEmptyArray.ts` | 1 | 1 | 1 | 30.98 | `src/core/engine/behaviors/arrayBehavior/__tests__/array.trailing-empty-projection.test.ts`<br>`trailing empty projection > VALUE-034 trims trailing empty strings, arrays, objects and nil` #1 |
| 4 | `settle/propagation/utils/instances/expandPropertyRegion/switchRegion.ts` | 1 | 1 | 1 | 30.73 | `src/core/engine/settle/propagation/utils/instances/expandPropertyRegion/__tests__/switchRegion.test.ts`<br>`keeps the lowest-ranked queued occurrence first after expanding a recursive property` #1 |
| 5 | `settle/propagation/react/utils/readDefault.ts` | 1 | 235 | 235 | 30.91 | `src/core/engine/__tests__/delivery.h5b-observation.test.ts`<br>`keeps one constructor per observed node on static-first load and write` #1 |
| 6 | `settle/propagation/react/utils/runInjectLayer/selectFiring.ts` | 1 | 85 | 85 | 30.71 | `src/core/engine/__tests__/differential-probe/observedFailures.test.ts`<br>`declaration observations > preserves a refused injection address across batch members` #1 |
| 7 | `settle/publish/utils/readings/isSameDeliveryValue.ts` | 1 | 4 | 4 | 30.60 | `src/core/engine/settle/__tests__/settle.extras-single-compare.test.ts`<br>`single extras comparison observations > keeps same-value array output, extras and revisions for {"type":"array","items":{"type":"number"}}` #1 |
| 8 | `write/utils/entry/dispatchBatch.ts` | 1 | 7 | 7 | 30.38 | `src/core/engine/settle/__tests__/dispatch.batch.test.ts`<br>`dispatcher batch > EVENT-016 listener batch opens its own feedback batch` #1 |
| 9 | `validation/utils/route/routeValidationIssues.ts` | 1 | 129 | 129 | 30.79 | `src/core/engine/__tests__/validation.after-paint.test.ts`<br>`validation after synchronous writes > IR-6 (e async) subtree validate preserves an in-flight whole-form verdict` #1 |
| 10 | `validationScheduling/utils/constants.ts` | 1 | 6 | 6 | 30.47 | `src/core/engine/validationScheduling/__tests__/scheduleValidationSlot.test.ts`<br>`validation scheduling environment and fallback race > IR-6 (f) reads missing frame support on every call and uses a macrotask` #1 |
| 11 | `record/utils/FieldNodeRevisionLedger.ts` | 1 | 1 | 1 | 30.79 | `src/core/engine/record/utils/__tests__/FieldNodeRevisionLedger.test.ts`<br>`FieldNodeRevisionLedger counters > maps all 18 event bits to independent counters and bit getters` #1 |

결함 11/11개에서 기준에 없던 미등록 실패가 새로 발생했습니다. 주입 실행의 기준 케이스 키 누락·추가 합계는 0입니다.

`yarn test:engine src/core/engine/__missing_test_scope__`는 exit 2, `stateReplay.test.ts`를 경로로 고른 실행은 exit 0이었습니다. 결과 비교 함수에 파일 누락, 새 skip, 미처리 오류, timeout을 각각 넣어 빨강 판정을 확인했습니다.

| Command | Exit | Seconds |
| --- | ---: | ---: |
| `yarn lint` | 0 | 11.17 |
| `yarn typecheck` | 0 | 15.23 |

## Expected-failure identity options

| Option | What changes |
| --- | --- |
| 명시적 케이스 ID | 테스트나 생성 데이터가 안정적인 ID를 제공하고 reporter가 결과에 싣습니다. TSV는 프로젝트와 ID를 기본 키로 사용하고 제목과 경로는 진단에 남깁니다. 매개변수 행도 고유 ID가 필요합니다. |
| 테스트 파일 옆 실패 자료 | 파일과 같은 기본 이름의 작은 ledger를 함께 옮깁니다. CI는 실행 시 소유 파일과 자료를 결합하고 고아 자료와 중복 키를 확인합니다. 공통 프로젝트에 필요한 차이는 자료의 프로젝트 열에 남깁니다. |
| 경로 키와 이동 명령 | 현재 TSV 형식을 사용합니다. 이동 명령이 프로젝트·제목·출현 번호로 정확한 행을 찾아 이전 경로에서 새 경로로 변환하고, 변경 전후 수집 키를 확인합니다. 추론으로 제목이 같은 별도 케이스를 합치지 않습니다. |

## What ran, what was read, what remains

- **Ran.** 변경 전후 Vitest 파일 및 케이스 수집, 이동된 테스트 등록문 비교, 엔진 cold 및 완전 격리 실행, 실패 목록의 대상 3개 파일을 개별 실행 결과로 대조했습니다. 결함 주입과 나머지 명령 결과는 Verification에 있습니다.
- **Read.** 세 그룹을 선택한 기록, 엔진의 거부와 관찰 fixture, 통과로 바뀐 세 파일의 실행 경로, CI 및 문서 호출자, 이전 P6 기록 도구를 읽었습니다. 패키지 `src/core/engine/assets/MODEL.md`의 기존 테스트 파일 인용과 `suppliedRecursiveDepth.workload.test.ts` 설명에 나오는 종전 한도 파일명은 현재 실행의 호출자가 아닙니다.
- **Did not check.** 패키지 전체 테스트는 다음 단계입니다. Storybook 브라우저 실행과 누락된 `findRevealPath` 케이스의 동작, 두 관찰 실패의 getter 뒤 검사, `28C-03`의 원인, 속도 기준선은 확인 범위 밖에 있습니다.

## Moved keys

각 행은 `project / old file / full title / occurrence / new file` 순의 TSV입니다.

```tsv
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	activates a value whose deepest node would sit 512 levels below the root with error undefined	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	activating a retained deep list creates no node below depth 512 (input depth 513)	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	activating a retained deep list creates no node below depth 512 (input depth 600)	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	loads a value whose deepest node would sit 512 levels below the root with error undefined	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	loads a value whose deepest node would sit 513 levels below the root with error SCHEMA_FORM_ERROR.RECURSIVE_SHAPE_DIVERGED	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	reports recursive shape divergence while loading depth 1000	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	reports recursive shape divergence while loading depth 300	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
react18	src/__tests__/e2e/recursiveInputDepth.limits.test.tsx	mounts, writes, resets and reads input exactly 512 fields deep	1	src/__tests__/e2e/recursiveInputDepth.workload.test.tsx
react18	src/__tests__/e2e/recursiveInputDepth.limits.test.tsx	refuses input 513 fields deep at the mount and at a write	1	src/__tests__/e2e/recursiveInputDepth.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	activates a value whose deepest node would sit 512 levels below the root with error undefined	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	activating a retained deep list creates no node below depth 512 (input depth 513)	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	activating a retained deep list creates no node below depth 512 (input depth 600)	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	loads a value whose deepest node would sit 512 levels below the root with error undefined	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	loads a value whose deepest node would sit 513 levels below the root with error SCHEMA_FORM_ERROR.RECURSIVE_SHAPE_DIVERGED	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	reports recursive shape divergence while loading depth 1000	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/engineDiagnostics.limits.test.tsx	reports recursive shape divergence while loading depth 300	1	src/__tests__/e2e/engineDiagnostics.workload.test.tsx
render	src/__tests__/e2e/recursiveInputDepth.limits.test.tsx	mounts, writes, resets and reads input exactly 512 fields deep	1	src/__tests__/e2e/recursiveInputDepth.workload.test.tsx
render	src/__tests__/e2e/recursiveInputDepth.limits.test.tsx	refuses input 513 fields deep at the mount and at a write	1	src/__tests__/e2e/recursiveInputDepth.workload.test.tsx
unit	src/core/engine/__tests__/differential-probe/causalBudgetBranching.limits.test.ts	matches the reference budget for '2 binary own active'	1	src/core/engine/__tests__/differential-probe/causalBudgetBranching.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetBranching.limits.test.ts	matches the reference budget for '3 ternary own active'	1	src/core/engine/__tests__/differential-probe/causalBudgetBranching.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetBranching.limits.test.ts	matches the reference budget for '8 branching injectTo'	1	src/core/engine/__tests__/differential-probe/causalBudgetBranching.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetCreators.limits.test.ts	matches lineage for 'contiguous arrays'	1	src/core/engine/__tests__/differential-probe/causalBudgetCreators.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetCreators.limits.test.ts	matches lineage for 'gapped arrays'	1	src/core/engine/__tests__/differential-probe/causalBudgetCreators.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetCreators.limits.test.ts	matches lineage for 'recursive demand under an ordinary ho…'	1	src/core/engine/__tests__/differential-probe/causalBudgetCreators.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetCreators.limits.test.ts	matches lineage for 'rows computed from a rule write'	1	src/core/engine/__tests__/differential-probe/causalBudgetCreators.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/causalBudgetCreators.limits.test.ts	matches lineage for 'successive 511-handler cascades'	1	src/core/engine/__tests__/differential-probe/causalBudgetCreators.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/modelOrders.limits.test.ts	observes the named supplier when two derived arrays exhaust their extents	1	src/core/engine/__tests__/differential-probe/modelOrders.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/probe.limits.test.ts	compares 'ordered-reports-in-batch-members' against the reference	1	src/core/engine/__tests__/differential-probe/probe.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/probe.limits.test.ts	compares 'registered-departures-parent-child-an…' against the reference	1	src/core/engine/__tests__/differential-probe/probe.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/probe.limits.test.ts	compares 'registered-departures-siblings' against the reference	1	src/core/engine/__tests__/differential-probe/probe.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/probe.limits.test.ts	pins the differences between the engine and the reference at every operation	1	src/core/engine/__tests__/differential-probe/probe.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/probe.limits.test.ts	replays the wider reference-sampled corpus	1	src/core/engine/__tests__/differential-probe/probe.workload.test.ts
unit	src/core/engine/__tests__/differential-probe/probe.limits.test.ts	typing gate reload agrees with the reference	1	src/core/engine/__tests__/differential-probe/probe.workload.test.ts
unit	src/core/engine/__tests__/step-reference/arrayIdentityAndRuleBudgets.limits.test.ts	a 69-step cursor still spends one rule instance budget	1	src/core/engine/__tests__/step-reference/arrayIdentityAndRuleBudgets.ruleInstanceBudget.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 0	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 120	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 180	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 240	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 300	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 360	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/batchSettlement.test.ts	preserves every stored and solved reading across a batch for generated forms beginning at 60	1	src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetCreators.limits.test.ts	passes admitted ancestry through an ordinary enclosing holder	1	src/core/engine/__tests__/step-reference/causalBudgetCreators.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetLineage.limits.test.ts	keeps the path limit and independent origins for witness +0	1	src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetLineage.limits.test.ts	keeps the path limit and independent origins for witness 1	1	src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetLineage.limits.test.ts	keeps the path limit and independent origins for witness 2	1	src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetLineage.limits.test.ts	keeps the path limit and independent origins for witness 3	1	src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetLineage.limits.test.ts	keeps the path limit and independent origins for witness 4	1	src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetLineage.limits.test.ts	keeps the path limit and independent origins for witness 5	1	src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetSupplied.test.ts	retains the first-refused default for 'R2 separate'	1	src/core/engine/__tests__/step-reference/causalBudgetSupplied.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetSupplied.test.ts	retains the first-refused default for 'R2 shared'	1	src/core/engine/__tests__/step-reference/causalBudgetSupplied.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetVolume.limits.test.ts	refuses a recursive layer shared by both targets of one fields gate	1	src/core/engine/__tests__/step-reference/causalBudgetVolume.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetVolume.limits.test.ts	refuses the next discovery layer of tree form 2	1	src/core/engine/__tests__/step-reference/causalBudgetVolume.workload.test.ts
unit	src/core/engine/__tests__/step-reference/causalBudgetVolume.limits.test.ts	refuses the next discovery layer of tree form 3	1	src/core/engine/__tests__/step-reference/causalBudgetVolume.workload.test.ts
unit	src/core/engine/__tests__/step-reference/defaultBudget.limits.test.ts	continues the lineage through dormant slots with newly admitted lifetimes	1	src/core/engine/__tests__/step-reference/defaultBudget.dormantLineage.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 0	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 104	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 16	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 24	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 32	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 40	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 48	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 56	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 64	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 72	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 8	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 80	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 88	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.test.ts	matches rejected sources for seeds beginning at 96	1	src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.limits.test.ts	reports the engine limit at input depth 1000	1	src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.limits.test.ts	reports the engine limit at input depth 300	1	src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.limits.test.ts	reports the engine limit at input depth 5000	1	src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.workload.test.ts
unit	src/core/engine/__tests__/step-reference/engine-readings/referenceTemplates.limits.test.ts	reports the engine reading for an active recursive child	1	src/core/engine/__tests__/step-reference/engine-readings/referenceTemplates.activeChild.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 0	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 104	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 16	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 24	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 32	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 40	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 48	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 56	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 64	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 72	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 8	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 80	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 88	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/generatedRejectedSources.test.ts	classifies reloads and declaration order and replays state for seeds beginning at 96	1	src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts
unit	src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.limits.test.ts	names the supplying formula of the first exhausted array in layout preorder	1	src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.workload.test.ts
unit	src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.limits.test.ts	refuses one whole recursive layer with 1 requested items	1	src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.workload.test.ts
unit	src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.limits.test.ts	refuses one whole recursive layer with 513 requested items	1	src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.workload.test.ts
unit	src/core/engine/__tests__/step-reference/recursiveLoopCharge.limits.test.ts	keeps a recursive gate within its loop allowance across restarts	1	src/core/engine/__tests__/step-reference/recursiveLoopCharge.workload.test.ts
unit	src/core/engine/__tests__/step-reference/referenceTemplates.limits.test.ts	charges recursive shape demand from a derived object to the formula	1	src/core/engine/__tests__/step-reference/referenceTemplates.declarationCharges.workload.test.ts
unit	src/core/engine/__tests__/step-reference/referenceTemplates.limits.test.ts	charges repeated recursive shape demand to the active declaration	1	src/core/engine/__tests__/step-reference/referenceTemplates.declarationCharges.workload.test.ts
unit	src/core/engine/__tests__/step-reference/referenceTemplates.test.ts	bounds recursive shape growth through one inherited default declaration	1	src/core/engine/__tests__/step-reference/referenceTemplates.recursiveGrowth.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 0	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 120	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 150	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 180	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 210	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 240	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 270	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 30	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 300	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 330	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 360	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 390	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 60	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.test.ts	preserves reload values and explains declaration-order differences for forms beginning at 90	1	src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts
unit	src/core/engine/__tests__/step-reference/sceneComparison.limits.test.ts	classifies the requirements, boundary scenes, and opaque tuple tail scenarios	1	src/core/engine/__tests__/step-reference/sceneComparison.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 0	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 100	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 125	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 150	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 175	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 200	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 225	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 25	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 250	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 275	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 300	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 325	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 350	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 375	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 50	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/scheduleIndependence.test.ts	preserves results across schedules for forms beginning at 75	1	src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 0	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 100	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 125	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 150	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 175	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 200	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 225	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 25	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 250	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 275	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 300	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 325	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 350	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 375	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 50	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/stateReplay.test.ts	replays equal whole states for forms beginning at 75	1	src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts
unit	src/core/engine/__tests__/step-reference/suppliedRecursiveDepth.limits.test.ts	plays supplied recursive input whose innermost list is 512 fields deep and reads it back	1	src/core/engine/__tests__/step-reference/suppliedRecursiveDepth.workload.test.ts
unit	src/core/engine/__tests__/step-reference/suppliedRecursiveDepth.limits.test.ts	plays supplied recursive input whose innermost list is 513 fields deep and reads it back	1	src/core/engine/__tests__/step-reference/suppliedRecursiveDepth.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/checkpointRetry.limits.test.ts	matches a cold retry for two mutually incrementing formulas beside plain fields	1	src/core/engine/settle/__tests__/readings/checkpointRetry.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/equationGraph.limits.test.ts	matches ordered bindings, direct edges and condensation throughout Solve histories	1	src/core/engine/settle/__tests__/readings/equationGraph.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/referenceRecursion.limits.test.ts	charges recursive shape demand from a derived object to the formula	1	src/core/engine/settle/__tests__/readings/referenceRecursion.declarationCharges.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/referenceRecursion.limits.test.ts	charges repeated recursive shape demand to the active declaration	1	src/core/engine/settle/__tests__/readings/referenceRecursion.declarationCharges.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/referenceRecursion.test.ts	bounds recursive shape growth through one inherited default declaration	1	src/core/engine/settle/__tests__/readings/referenceRecursion.recursiveGrowth.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/scheduleEquivalence.limits.test.ts	matches the frozen schedule at every discovered layout and commit in reverse order false	1	src/core/engine/settle/__tests__/readings/scheduleEquivalence.workload.test.ts
unit	src/core/engine/settle/__tests__/readings/scheduleEquivalence.limits.test.ts	matches the frozen schedule at every discovered layout and commit in reverse order true	1	src/core/engine/settle/__tests__/readings/scheduleEquivalence.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.array-recursion.limits.test.ts	BLUEPRINT-030 recursive array item expansion > keeps the settlement guard for a source-free gated object cycle inside an item	1	src/core/engine/settle/__tests__/settle.array-recursion.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.depth-limit.round-two.limits.test.ts	round-2 schema-form 5: bounded recursive caller values > reports the existing diagnostic at depth 1000	1	src/core/engine/settle/__tests__/settle.depth-limit.round-two.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.depth-limit.round-two.limits.test.ts	round-2 schema-form 5: bounded recursive caller values > reports the existing diagnostic at depth 300	1	src/core/engine/settle/__tests__/settle.depth-limit.round-two.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.exit-and-budget.limits.test.ts	settle exits and budgets > TEST-067 recursive expansion exhausts the materialization budget	1	src/core/engine/settle/__tests__/settle.exit-and-budget.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.requirements-termination.limits.test.ts	settlement requirements: termination of cycles and endless creation > 'budget/injection-moving-trigger-exhau…'	1	src/core/engine/settle/__tests__/settle.requirements-termination.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.requirements-termination.limits.test.ts	settlement requirements: termination of cycles and endless creation > 'budget/moving-default-trigger-exhaust…'	1	src/core/engine/settle/__tests__/settle.requirements-termination.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.requirements-termination.limits.test.ts	settlement requirements: termination of cycles and endless creation > 'budget/recursive-default-expansion-ex…'	1	src/core/engine/settle/__tests__/settle.requirements-termination.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.requirements-termination.limits.test.ts	settlement requirements: termination of cycles and endless creation > 'budget/self-appending-item-injection-…'	1	src/core/engine/settle/__tests__/settle.requirements-termination.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.supplied-recursive-depth.limits.test.ts	supplied recursive input at the depth limit of 512 > mounts, writes, resets the form with and reads input exactly 512 fields deep	1	src/core/engine/settle/__tests__/settle.supplied-recursive-depth.workload.test.ts
unit	src/core/engine/settle/__tests__/settle.supplied-recursive-depth.limits.test.ts	supplied recursive input at the depth limit of 512 > refuses input 513 fields deep at the mount, a write and a form reset	1	src/core/engine/settle/__tests__/settle.supplied-recursive-depth.workload.test.ts
```
