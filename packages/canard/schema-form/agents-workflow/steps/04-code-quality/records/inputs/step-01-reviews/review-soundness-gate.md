# Schema Form 조건 개방 검토

**통과로 판단합니다.** `fab11bc8b..9b01ffae3`에서 이전에 맞던 값이 틀리게 된 사례, 새로 열린 폼의 값 차이, 충돌, 무한 계산, 실패한 입력의 복원 누락, 이번 변경으로 새로 생긴 크기 비례 비용을 발견하지 못했습니다. 아래의 잘못된 출력과 진단은 검사가 무엇을 놓치는지 확인하려고 일부러 만든 변이에서만 나왔습니다.

- 영구 테스트 후보는 **`/private/tmp/gate-audit.ZRLluGhn/gate.answers.jsonl`** 한 파일에 모았습니다. 각 행에 폼, 입력 순서, Lean의 `reads`와 해당하는 경우 `discarded`가 있습니다. 아래 파일명은 모두 이 디렉터리 기준입니다.
- 대상은 `8cb35a753`, `b59c76c4b`, `b4e13a2e4`, `c81d7b241`, `9b01ffae3`입니다. 두 버전의 소스를 따로 복사했습니다. 변이는 `9b01ffae3`의 별도 Git 복제본에서 한 번에 제품 파일 하나만 바꾸고 매번 `git checkout -- <file>`로 복원했습니다. 공유 작업 트리에는 쓰지 않았고 커밋하지 않았습니다.

## 1. 직접 실행한 모델 비교

| 이전 엔진 | 현재 엔진 | 폼 수 | 로드 포함 관측 수 | 값 차이 |
|---|---|---:|---:|---:|
| 일치 | 일치 | 222 | 1,746 | 0 |
| `gate` | 일치 | 772 | 6,699 | 0 |
| `gate` | `union` | 1 | 1 | 범위 밖 |

995개 중 비교 가능한 994개에서 8,445개 관측이 일치했습니다. 유일한 `union`은 `audit-decision-container`입니다. 전체 관측 8,446개 중 모델이 버린 입력은 42개입니다. 자주 실패한 원인을 따로 열거할 차이가 없었습니다. 두 무작위 집합 `audit-chain-*` 250개와 `audit-rows-*` 252개는 각각 전부 새로 열렸고 차이가 0건입니다. 이 수치는 표본 결과입니다.

- 독자 생성기 `forms.py`, `old.py`, `review.py`, `literal.py`, `extras.py`, `variants.py`를 썼습니다. 난수 시드는 827463입니다. 이름과 정답을 제외하고 스키마, 초기값, 컨텍스트, 입력 등을 정규화했습니다. 995개가 서로 다르며 저장소의 두 답안 파일과 `/private/tmp/gate-review.9gv7rgSv/*.answers.jsonl`에 같은 입력이 없었습니다. 기존 `conditions`와 `operands` 생성기를 쓰지 않았습니다.
- 중첩 목록 90개, `prefixItems` 319개, `oneOf` 84개, `allOf` 814개를 포함합니다. 분류는 겹칩니다. 숨김, 누락, `null`, 타입 변경, 서로 읽는 조건, 예외 후 회복, 컨텍스트만 바꾸는 입력 1,934회, 삽입 662회와 제거 915회로 이웃 행의 위치가 달라지는 경우를 넣었습니다. 루트 배열 6개는 빈 경로 `[]`에 insert, push, remove, pop을 보냈습니다. 이전 버전도 같은 입력을 받도록 비교용 `applyAnswerStep.ts`만 최신 버전을 사용했습니다.
- 두 `.lake`를 복사한 패키지에서 `node tools/model-scenes/answers.mjs --file <입력> <답안>`으로 생성하고 각 버전의 `node --import <작업트리>/node_modules/tsx/dist/loader.mjs tools/model-scenes/compare.mts <답안> --report <결과>`로 비교했습니다. 집계와 개별 판정은 `finalstats.log`, `gate.base.json`, `gate.live.json`에 있습니다.

### 모델이 직접 표현하지 못하는 입력

추가 Vitest 검사 4개는 처음 962개 폼을 대상으로 했습니다. `live/packages/canard/schema-form/src/core/engine/__tests__/audit.test.ts`, `probe2.log`, `probe.json`, `throws.json`이 실행 근거입니다. 이 행들의 모델 입력은 위 파일에 있고 JavaScript 동작을 덧붙인 방법은 검사 코드에 있습니다.

- `root.batch` 930회에서 각 단계와 종료 시점의 값을 같은 순차 입력의 Lean 답과 비교했습니다. `resetSubtree` 940회는 초기 데이터와 컨텍스트에 대응하는 로드 결과와 비교했습니다. 컨텍스트와 데이터를 한 입력으로 바꾸는 `formReset` 8회도 새 컨텍스트에서의 모델 로드와 일치했습니다. 이들은 순차 실행과 재로드를 기준으로 한 검사입니다.
- `Answers.lean`은 `if`를 받지 않습니다. `audit-guard-*` 32개에서 `./choose === 1` 조건의 `allOf`를 엔진에서만 `if`의 required와 const 및 `then`으로 바꿔 비교했습니다. 검사한 값에서 모두 같았습니다.
- `audit-later-0`의 includes를 같은 연산을 하는 `@.test(../txt)`로 계측했습니다. 첫 입력에서 숨은 값을 읽어 예외가 보고됐습니다. 켜는 입력 한 번에서 `undefined`와 `"ax"` 순으로 호출됐고 최종 보고는 0개였습니다. 다시 끄면 실패가 보고됐고 다음 병합은 `"a"`로 성공했습니다. 매 단계 출력은 모델과 같았습니다.
- 이 검사에서 버린 입력 29회 및 버린 뒤 이어진 입력 17회를 관측했습니다. 실패한 쓰기는 직전 값으로 돌아갔고 첫 로드 실패는 표시할 루트가 없었습니다. Lean이 직접 정하지 않는 함수 호출 순서, 진단 횟수, JavaScript 참조 동일성은 별도로 관측했습니다.

## 2. 두 객체의 비교 결과를 기억하는 범위

**코드를 읽은 결과** `tuplesAgree`의 키는 비교 함수, 현재 객체, 이전 객체입니다. 서로 다른 객체의 쌍은 두 단계의 WeakMap으로 구분합니다. `undefined`만 미계산이며 `false`도 재사용합니다. 조건 판정은 `Object.is`, 수식은 `isSameValueZero`를 씁니다. `settle.ts`가 파동을 끝내고 커밋하기 전에 표를 비웁니다. 실패 시 `discardInput`이 작업 목록을 새로 만들거나 첫 로드 상태를 버립니다. 리셋도 이 수명 경계 안에서 계산합니다.

**실행 결과** `tuplesAgree` 호출 67,308회마다 같은 비교 함수를 쓰는 비저장 `isDeepSame`과 대조했습니다. 참조가 다른 객체 쌍을 12,329회 만났고 기존 답 사용은 1,488회였습니다. 이 중 1,237회가 `false`였습니다. 잘못된 답, 같은 참조 아래의 중첩 내용 변화, 이전 입력의 표 재사용은 각각 0회였습니다. 작업 9,305회 중 5,254회에서 표를 보았고 여기에는 실패 9회, 리셋 655회가 있습니다. 이 표본에서 파동을 건넌 적중은 관측되지 않았습니다. 파동 사이의 불변성은 코드와 소유권 계약에도 의존합니다.

- **별칭을 통해 내부를 직접 수정하면 오래된 답을 돌려줄 수 있습니다.** 도우미에 `{n:[1]}`과 `{n:[2]}`를 주면 `false`입니다. 같은 표를 둔 채 후자의 `n[0]`을 1로 직접 바꾸면 저장한 답은 `false`, 새 비교는 `true`입니다. `DECISIONS.md`가 요구하는 값의 불변성을 위반한 도우미 실험입니다. 정상 입력 경로에서 이 수정은 재현되지 않았습니다.
- `edge.json`의 2,646회 비교에서 저장 유무에 따른 차이는 없었습니다. `0`과 `-0`은 `Object.is`에서 다르고 SameValueZero에서 같습니다. `NaN`은 양쪽 모두 같습니다. 빈 슬롯과 명시적 `undefined`, 누락 키와 `undefined`를 값으로 가진 키는 다릅니다. `Array(1)`과 `Array(3)`은 양쪽 모두 같다고 판단합니다. 열거 가능한 자체 키만 보는 기존 비교 방식의 한계입니다.

## 3. 직접 실행한 변이 검사

기존 단위 테스트와 모델 답안 검사에 각각 변이를 넣었습니다. `mutate.py`와 `mutations.log`는 소규모 검사, `jobs.json`, `runner.log`, `run-*.json`은 43개 파일 379개 사례의 반복 실행, `extra-jobs.json`과 `extra-runner.log`는 비교기와 추가 단위 검사입니다. `runner.mjs`의 대조군은 `if (!agrees)`를 같은 의미의 `if (agrees === false)`로 바꿨습니다. 재사용한 Vitest의 누적 결과는 해당 회차에 다시 실행한 파일을 기준으로 읽었습니다.

테스트 전체의 무결성을 판정하는 실행은 아니었습니다. 격리를 끈 379개 대조군에서 기존 `ref`와 `position-feeds-items` 거절 5건, 계측 관련 실패 7건이 있었습니다. 계측 문제가 난 세 파일과 보고 관련 두 파일을 격리해 실행하자 11개 모두 통과했습니다(`isolated.json`). 초기 대규모 `flips` 실행은 180초에 중단돼 위 379개 묶음과 별도 재현으로 확인했습니다. 변이 검출은 대조군에 없던 실패만 셌습니다.

### 기존 검사에서 검출한 변경

| 변경한 판정 또는 동작 | 검출 근거 |
|---|---|
| `tuplesAgree`에서 비교기보다 `===`를 먼저 적용 | `comparedFacts`에서 부호만 바뀌는 0을 놓쳤습니다. |
| 현재 또는 직전 값의 원시값 검사를 삭제 | `outputOptions`, `tagValues`에서 WeakMap 키 오류가 났습니다. |
| 두 `null` 검사를 각각 삭제 | 선별 단위 검사는 통과했지만 저장소 모델 답안 `types 6`의 입력 3과 `types 21`의 입력 2가 각각 정상값 대신 `Invalid value used as weak map key`로 중단됐습니다. 전체 기대값과 실제값은 `witness-mutants.log`에 있습니다. |
| 표를 매번 새로 만듦, 비교기별 구분 제거, 두 단계 WeakMap의 존재 검사 각각 무력화, `false` 재계산, 미계산 판정 반전 | `comparedFacts`의 비교 횟수 또는 서로 다른 비교기 결과 검사가 실패했습니다. |
| 서로 다른 쌍을 같다고 처리, `renewDecision`과 `decideBoundGate`에서 이전 답이 있으면 곧바로 사용 | 각각 `calculatedConditions`, `operationContextEntry`, `gate-binding.fresh-load-consistency` 등에서 실패했습니다. |
| 정산 후 `compared` 해제 삭제 | `discardInput.test.ts` 4건이 실패했습니다. 별도 계측에도 표가 하나 남았습니다. |
| `bindDirectGate`에서 정상적으로 찾은 선행 위치 거절 | `settle.array-scaling` 등 9건이 추가 실패했습니다. |
| `hasUnsharedGate`의 경로 부등호 반전, `needsSelection`에서 그 결과 무시 | 각각 `arrivingObjects` 등 24건이 추가 실패했습니다. |
| `readContributionFeature`에서 `gates.length` 제거, `!directGates` 반전, `selections`일 때 거절 | 각각 47건, 274건, 227건의 추가 실패가 있었습니다. |
| `compileRoot`에서 결합된 조건이 없으면 다시 거절 | `referenceDependencies`의 원래 입력을 유지하는 교집합 사례가 실패했습니다. |
| `retireDepartures`의 수명 종료 호출 삭제 | `settle.latent-candidate-ownership-misfit-exits` 등 8건이 추가 실패했습니다. |

### 선별한 기존 테스트가 필요성을 드러내지 못한 조건과 동작

1. `bindDirectGate.ts`에서 `typeof at === 'string'`일 때 원래 거절명 대신 `gate`를 반환하는 변이와 `ancestors.push(at)` 삭제입니다. 전자는 오류 전파 경로가 실제로 실행됐다는 근거가 없습니다.
2. `hasUnsharedGate.ts`의 `climbSteps > 0` 삭제, `compileRoot.ts`의 `if (directGates) bindGateArgumentReads(units)` 전체 삭제입니다.
3. `readContributionFeature.ts`의 `fixedInjections && innerContribution.authoredGate` 전체 제거와 여기서 `fixedInjections`만 제거한 두 변이입니다. 다른 거절명은 이번 값 검토 범위 밖입니다.
4. `collectInactiveChanges.ts`의 최초 루트 후보 분기를 끄거나 이전의 `!state.live[0]` 허용을 복원한 변이입니다. `retireDepartures.ts`에서 루트가 나갈 경우에만 예외를 넣어도 재현되지 않았습니다. 루트가 조건으로 사라질 수 없다는 계약과 부합합니다.
5. `observeFormula.ts`의 동일 입력 재사용을 끄거나 `!isRetry`를 삭제한 변이입니다. 후자는 이번에 줄을 나눈 기존 조건입니다.
6. `runOperation.ts`의 `state.committedFlips = undefined` 삭제입니다. 같은 컨텍스트를 다시 주면 원본은 비워졌고 변이는 `[6]`이 남았습니다. 값 검사만으로는 이 차이를 잡지 못했습니다.

`proof.log`에는 위 1~5번 중 `ancestor`, `noPrereq`, `climb`, `compile`, `authored`, `fixed`, `initialRoot`, `formula`, `retry`를 995개 답안으로 다시 검사한 결과도 있습니다. 각 변이에서 새 값 차이는 0건입니다. 검사가 놓쳤다는 사실만으로 해당 코드를 지워도 된다고 판단하지 않았습니다.

## 4. 비교기와 바뀐 기대값

`witness-control.log`와 `proof-control.log`에 변이 전 결과가, `witness-mutants.log`와 `proof.log`에 변이 후 결과가 있습니다. 다음은 실제로 제품을 잘못 만든 뒤 어느 검사가 통과했는지 확인한 결과입니다.

| 대상 | 검사에서 놓치거나 검출한 내용 |
|---|---|
| `captureForm.ts`의 `committedFlips` | **임시 상태 잔류를 놓칩니다.** `audit-discard-0`에서 예산 초과 후 `[999999]`를 남겨도 `listFormDifferences`는 빈 배열이었고 `discardInput` 검사도 통과했습니다. 다음 쓰기는 원본과 변이 모두 모델의 `{"on":0,"box":{"flag":2}}`였습니다. 다음 입력 시작 시 지워져 사용자 값 오류로 이어지지 않았습니다. |
| `comparePlays.ts`의 `listRepeatedFailures` | **예외의 과잉 보고와 누락을 놓칠 수 있습니다.** `audit-decision-error-replay-0`에서 같은 `x:0`을 다시 병합할 때 변경 없음 판정을 깨자 원래 0개였던 보고가 `/bad`의 `EXPRESSION_THREW` 1개로 늘었습니다. 반대로 옆 키 `unrelatedNumber:1`을 실제로 쓰는데 재시도를 생략하면 1개가 0개가 됩니다. 두 비교 결과가 모두 빈 배열이었습니다. 표시값은 각각 `{"x":0}`과 확장 폼의 `{"x":0,"unrelatedNumber":1}`이었습니다. Lean은 진단 횟수를 정하지 않습니다. |
| `openAnswerForm.ts`의 `createContext` | **마운트 전 불필요한 예산 오류를 놓칩니다.** `audit-guard-0`에서 성공한 `setContext` 직후 강제로 `BUDGET_EXCEEDED`를 던졌습니다. 직접 호출은 실패했지만 도우미는 이를 허용하고 로드했습니다. 모델과 출력은 모두 `{"choose":1,"q":"2","text":"a","box":{"v":1},"selected":5}`였습니다. 독립 모델 판정기는 이 준비 도우미를 쓰지 않습니다. |
| `compareStep.ts`의 `DISCARDED` | **첫 로드 실패의 잘못된 출력을 놓칩니다.** `publishInactiveRoot`가 `{"wrong":1}`을 남겨도 예산 오류만 확인한 뒤 반환하므로 해당 검사가 통과했습니다. 독립 모델 비교에서는 `audit-decision-receipts`의 로드에서 기대 `"~"`, 변이 `{"wrong":1}`로 검출했습니다. 로드 이후 실패한 쓰기는 마지막으로 유지한 출력과 비교합니다. |
| `DECIDED_OUTPUTS` | **지정한 전체 출력의 차이를 잡습니다.** `audit-decision-nested-throw`에 대응하는 중첩 조건 오류에서 루트에 `{}`를 쓰자 `referenceFailures`가 모델의 `{"enabled":true,"branch":"held"}`를 요구하며 실패했습니다. 이름과 이력 길이로 선택한 출력값 자체가 맞는지, 내부 원본값과 보고 횟수까지 맞는지는 이 검사만으로 보장하지 않습니다. |
| `runSettled` | **진단 일부를 놓칩니다.** 오류 코드와 메시지 안의 `#/allOf/0/allOf/0/controls/active`를 유지하고 접두사를 바꾸거나 `details.schemaPath`를 `#/WRONG`으로 바꿔도 중첩 사례가 통과했습니다. 접두사는 별도의 `settle.error-gate-exits`가 잡았습니다. 출력은 위 `branch:"held"`와 같았습니다. |
| 종전 엔진의 기대값을 바꾼 조건 테스트 | 두 번째 `permit` 판정을 생략시키자 `settle.scoped-condition-reports`의 두 경우가 실패했습니다. 선언 순서, 원본 타입 복원, 누락과 숨김, 자기 타입 결정은 아래 모델 값으로 독립 대조했습니다. |

### 모델에 다시 물은 기대값

- `audit-decision-*`와 `audit-string-first-*`에서 자기 타입을 좁혀 다시 풀리는 `"2"`, `"word"`, `omitEmpty:false`의 빈 문자열, `self`, `receipts`, `ring`, `negate`는 로드를 버렸습니다. 기본 빈 문자열은 `{}`, 닫힌 경우는 `{"open":false}`였습니다. `switch`는 입력 1과 3을 버려 `{"sw":false,"data":"2"}`를 유지했습니다.
- `ancestor-text`는 실제 도달하는 문자열과의 비교로, `nested-throw`는 누락된 값의 includes로, `permit`은 컨텍스트의 참값으로 모델에 표현했습니다. `permit-False`에서 `p`는 2, `q`는 문자열 `"3"`이고 `permit-True`에서는 2와 3이 모두 수였습니다.
- `tail-*`, `destination`, `nested`, `direct`에서는 수 타입으로 바꿀 때 기존 텍스트를 버리고 기본값 37을 주지 않았습니다. 다시 문자열로 바꾸면 원래 값이 돌아왔습니다. `latent-*`에서 행 자체가 숨으면 빈 위치 `"~"`, 값만 빠지면 빈 객체 `{}`였습니다. 일부 길이 조건은 그 입력에서 도달하는 길이를 직접 비교하는 동치식으로 검사했습니다.
- 모델이 받지 않는 임의의 콜백과 옵셔널 체이닝, JavaScript의 `NaN`과 배열 구멍, 진단 문구와 호출 횟수, 참조 동일성은 직접 모델 판정으로 세지 않았습니다. 관측할 수 있는 출력과 오류, 호출 횟수 검사를 구분했습니다.

## 5. 한 입력의 함수 호출 수

`cost.mts`에서 Node의 V8 정밀 호출 계측을 사용했습니다. 마운트를 마친 뒤 카운터를 비우고 마지막 행의 한 곳에 777을 썼습니다. `calculate/` 아래 함수와 동적으로 생성한 식의 호출 수를 합쳤습니다. 컨텍스트 함수 자체의 횟수는 따로 셌습니다. 원자료는 `cost.json`, `cost.base.json`입니다. 각 셀은 64개 → 256개입니다. 첫 다섯 조건과 아래 컨텍스트 조건은 이전 버전에서 모두 `gate`로 거절됐습니다.

| 조건과 비교용 기존 식 | 현재 새 식 | 현재 기존 식 | 이전 기존 식 |
|---|---:|---:|---:|
| `typeof ../x === 'number'` 및 `../x !== undefined` | 847 → 1,807 | 847 → 1,807 | 848 → 1,808 |
| `@.permit(../x)` 및 `../x !== undefined` | 851 → 1,811 | 847 → 1,807 | 848 → 1,808 |
| `(../box).ok === 1` 및 `../box/ok === 1` | 1,100 → 2,060 | 1,074 → 2,034 | 1,075 → 2,035 |
| `allOf`의 `typeof ./x === 'number'` 및 `./x !== undefined` | 925 → 2,077 | 925 → 2,077 | 926 → 2,078 |
| `(../tags).length > 0` 및 `../tags !== undefined` | 986 → 1,946 | 986 → 1,946 | 986 → 1,946 |

비교식은 측정한 입력에서 같은 결정을 내리도록 골랐습니다. 각 행의 새 조건 실행은 1회 → 1회였고 `permit`도 1회 → 1회였습니다. 현재 버전에서 기존 식 대비 추가 호출은 위 순서대로 두 크기 모두 0, 4, 26, 0, 0회였습니다. 크기가 커질 때 공통으로 늘어난 호출은 `readRef`, `resolveLiveItem`, `readAssembledSource`, `isStoredWhole`, `isSameOutput`이며 `allOf`에서는 `findLiveTwin`도 늘었습니다. 이전부터 있던 비용은 차단 사유에서 제외했습니다.

- 한 번 표시를 바꾼 뒤 같은 컨텍스트를 다시 주면 `(@).open === true`와 `@.open === true` 모두 44 → 44회이고 식을 실행하지 않았습니다. 이전 엔진에서 기존 식은 875 → 2,993회였습니다.
- 사용하지 않는 컨텍스트 키 하나만 바꾸면 전체 컨텍스트를 받는 두 식 모두 1,058 → 3,746회였습니다. `tuplesAgree`, `renewDecision`, `evaluateContractGate`와 식 실행은 각각 64 → 256회였습니다. 이전 기존 식은 총 1,436 → 5,276회였습니다.
- 모든 필드가 같은 `source` 배열을 읽고 마지막 원소를 쓰면 현재 두 식 모두 2,076 → 7,068회였습니다. `isDeepSame`은 68 → 260회였습니다. 이전 기존 식은 총 6,297 → 73,113회였습니다. 측정 스크립트의 이 사례 이름은 `alternating`이며 실제로는 한 배열을 공유합니다.

## 6. 문서 판정

설계와 다르게 하라는 브리프의 지시를 우선해 `settle/DETAIL.md`, `settle/wave/DETAIL.md`, `agents-workflow/behavior/DECISIONS.md`, 표현식 문서와 변경 기록을 코드 및 관측 결과와 대조했습니다. **배포를 막을 모순은 찾지 못했습니다.**

- `.changeset/schema-form-reuse-unchanged-conditions.md`와 `docs/agents/skills/schema-form-skill/knowledge/expressions.md`에 명시한 성공 판정 재사용, 외부 상태를 컨텍스트로 제공할 필요, 실패한 판정의 재시도는 코드와 부합합니다. `settle/DETAIL.md` 25행의 변경 시 재판정 설명은 73행의 `pending` 예외와 함께 읽어야 정확합니다.
- `compileRefusal.ts`의 재컴파일 설명은 실제 분기보다 넓습니다. 조건 목록이 비어 있고 `fixedInjections && authoredGate`도 성립하지 않으면 해당 거절을 내지 않습니다. 독립적인 `active:true` 6개와 단순 `@.open === true`는 이전 엔진도 받았습니다. 겹치는 선언의 참 조건 11개와 괄호가 있는 `(@).open === true`는 이번에 열렸습니다. `audit-literal-intersection`은 문자열 `"42"`를 수 42로 표시해 모델과 같았습니다. 개방 범위를 설명할 때 이 차이를 구분하면 됩니다.

## 재검증 범위

새로 발견한 실제 엔진과 모델의 값 차이는 없습니다. 비교기를 일부러 속인 사례는 4절과 별도 변이 로그에만 있으며 영구 답안에는 원래 모델 값이 들어 있습니다. 전체 저장소 테스트와 전체 성능 벤치마크를 실행한 결과로 확대 해석하지 마십시오. 테스트가 놓치는 범위 중 우선 보완할 곳은 실패한 첫 로드의 루트 출력과 입력별 오류 보고 횟수입니다.

