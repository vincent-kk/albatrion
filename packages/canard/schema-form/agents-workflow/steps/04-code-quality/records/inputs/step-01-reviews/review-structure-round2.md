# 구조와 읽기 쉬움 검토: b4f807f7b..43aa42776

**판정: 먼저 고쳐야 합니다(fix first).** 다만 고칠 것은 작습니다. 다음 조각 전에 고칠 것은 1번부터 4번까지이며, 문서와 주석이 셋이고 코드 세 줄이 하나입니다. 구조를 다시 나눌 필요는 없습니다. 5번부터 9번까지는 04단계로 미뤄도 됩니다. 이 검토에서 틀린 출력 값은 찾지 못했습니다.

경로의 기준은 `packages/canard/schema-form/src/core/engine/processes/calculate/`이며, `W/`는 `processes/settle/wave/utils/`를, `DETAIL.md`는 `processes/settle/wave/DETAIL.md`를 줄인 표기입니다. 줄 번호는 43aa42776의 것입니다.

## 첫 검토의 지적이 원인에서 고쳐졌는가

| 지적 | 답 | 근거 |
| --- | --- | --- |
| 1. 두 판정을 섞어 읽음 | 대부분 고쳐졌습니다. | `divideLoaded`, `divideObject`, `holdOwnRows`, `isDeclaredPlace`는 이제 `read`를 반드시 받습니다. 그러나 새로 적은 이유가 호출하는 곳 하나에서 틀립니다(아래 1번). `W/entry/firstReading/`의 두 함수에는 생략할 수 있는 인자가 남았습니다(8번). |
| 2. 배열을 읽었는지 정하는 규칙이 두 곳 | 원인에서 고쳐졌습니다. | `isKeptByField`와 `noteReadExtent`가 모두 `readShownValue`의 답을 씁니다. |
| 3. `applyStructure`가 두 일을 함 | 함수는 원인에서 나뉘었고, 가져오는 방향은 일부가 남았습니다. | `followLayout`이 두 단계 사이에서 값을 나눕니다. `structure/relive.ts:21`은 여전히 `entry/parkPortions`를 가져옵니다. `isLiveAt`은 위로 옮겼지만 여전히 `relive/` 폴더의 두 파일을 가져옵니다(5번). |
| 4. 같은 이름의 타입 두 개 | 원인에서 고쳐졌습니다. | `ReadDecision` 선언은 하나입니다. |
| 8. 배열을 되풀이해 읽음 | 원인에서 고쳐졌습니다. | 조건이 행을 모두 켜는 입력에서 배열을 읽은 횟수를 세었습니다. 행 64개와 256개에서 64번과 256번이던 것이 모두 1번입니다. |
| 8. 조건이 없는 폼도 `replaced`를 채움 | 원인에서 고쳐졌습니다. | 같은 입력에서 1번이던 기록이 0번입니다. |

## 세 규칙을 정하는 함수

| 규칙 | 정하는 함수 | 한 곳에서 정하는가 |
| --- | --- | --- |
| 무엇이 보이는가 | `readUnownedValue`, `readOwnKey`(조건이 읽을 때), `readShownValue`(단계가 이전 값을 알아야 할 때), `showsOwnRow`, `isHiddenField` | 아닙니다. 배열의 행은 `readUnownedValue:34-37`과 `readShownValue:32-37`이 따로 정합니다. 기다리는 행에서는 일부러 다르게 답하고, 공통 타입이 없는 배열의 행에서는 이유 없이 다르게 답합니다(6번). |
| 자식이 언제 나타나는가 | `noteReadExtent`와 `noteShownValues`의 `limitRows`(길이를 적음), `isAdmitted`(길이와 `turnedNulls`를 적용), `waitsForList`(같은 단계 안에서 늦춤), `queueUnread`(다음 단계로 돌려보냄) | 길이는 한 곳에서 정합니다. 미루는 이유는 셋인데 문서의 요약은 하나만 말합니다(2번). |
| 어느 선언이 값을 받는가 | `divideLeaving`(직전), `divideReceived`와 `followLayout`의 `divideDecided`(새 것), `divideKept`(조각 없음), `grantEntries`의 마지막 나누기, `isReservedName`(이름마다), `listLeavingPlaces`와 `readStanding`(사라지는 자리) | 이름의 주인은 `isReservedName` 한 곳에서 정합니다. 어느 판정을 쓸지는 호출하는 곳 넷이 정하며, 요약은 둘만 말합니다(2번). |

한 함수가 둘 이상을 하는 곳은 `storeSelections`입니다. 선택을 저장하면서 보이던 값을 읽고(첫 규칙), `readExtents`와 `turnedNulls`를 적습니다(둘째 규칙). 순서 때문에 함께 있어야 하므로 나누지 않아도 되지만, 문서 주석이 이 효과를 말해야 합니다(1번).

## 다음 조각 전에 고칠 것

### 1. 주석 두 개가 코드와 다릅니다

- **위치:** `W/entry/divideLoaded.ts:32`와 `W/structure/storeSelections.ts:25-32`입니다.
- **내용:** `divideLoaded`의 주석은 "The step's own choice"라고 말합니다. `divideKept`는 `storeSelections`보다 먼저 이 함수를 부르므로 그때 읽는 것은 **직전** 선택입니다. 정답표 두 개를 돌리며 세어 보니, `divideKept`가 나눈 값 가운데 294개 중 220개와 219개 중 59개에서 새 선택이 아직 저장되지 않은 상태였습니다. `storeSelections`의 주석은 `readExtents`, `turnedNulls`와 대기 목록이 바뀐다는 것을 말하지 않습니다.
- **비용:** 다음 조각은 `storeSelections`를 고칩니다. 주석을 믿고 저장하는 시점을 옮기면 `divideKept`가 읽는 선택이 바뀝니다. `readSelection(state, id)`를 `readSelection(form, id)`로 바꾸어도 어느 시험도 실패하지 않으므로, 시험이 이 실수를 알려 주지 않습니다.
- **가장 작은 수정:** 첫 주석을 "The choice stored when this is called: the new one after `storeSelections`, the one before it for `divideKept`."로 바꾸고, `items` 없는 배열에 대한 이유는 남깁니다. `storeSelections`의 `@param state`에는 "notes `readExtents` and `turnedNulls`, and queues the readers of a container whose types start or stop conflicting"을 더합니다.

### 2. DETAIL.md의 세 규칙 요약에 예외가 빠져 있습니다

- **위치:** `DETAIL.md:41-43`과 `DETAIL.md:52`입니다.
- **내용:**
  - 43번째 줄은 값을 이번 단계나 직전의 선언이 나눈다고 말합니다. 조건이 읽지 못한 배열의 행은 셋째 방법, 곧 행의 조각이 하나도 적용되지 않은 것으로 나눕니다(`divideKept`). `divideKept`가 아무것도 고르지 않게 하면 `modelAnswers`가 실패하므로 실제로 필요한 예외입니다.
  - 42번째 줄은 미루는 이유로 `readExtents`만 듭니다. `waitsForList`와 `turnedNulls`도 자식을 미룹니다.
  - 41번째 줄은 두 읽기 함수를 같은 것처럼 적습니다. 기다리는 행의 값은 `readShownValue`만 돌려줍니다.
  - 52번째 줄은 조건이 `readShownValue`로 읽는다고 적습니다. 이 함수를 쓰는 곳은 `isKeptByField`와 `noteShownValues`뿐이며, 조건은 `readShownFact`를 거쳐 읽습니다.
- **비용:** 처음 보는 유지보수자는 숨은 배열에 쓴 행을 셋째 규칙에 잘못 넣습니다. 이 요약을 먼저 읽으라고 둔 것이므로 틀리면 뒤의 문단보다 피해가 큽니다.
- **가장 작은 수정:** 아래 "제안하는 문장"으로 41-43번째 줄을 바꾸고, 52번째 줄의 `readShownValue`를 `readShownFact`로 바꿉니다.

### 3. 규칙을 적은 다른 두 곳이 이번 변경을 따라오지 않았습니다

- **위치:** `W/entry/firstReading/listFirstLayout.ts:12`와 `agents-workflow/steps/01-gates-second-half/README.md`의 "먼저 고칠 값" 절입니다.
- **내용:**
  - `DETAIL.md:45`는 첫 배치의 규칙이 `listFirstLayout` 한 곳에 있다고 말합니다. bd99d186f가 더한 예외(아무것도 보이지 않던 자리를 채우는 것)는 `collectPlaceLayout.ts:65`에만 있고, `listFirstLayout`의 규칙 1은 그대로입니다.
  - README는 배열이 숨어 있었으면 조건이 읽은 길이가 0이라고 말합니다. 1ab83a7fe부터는 위의 객체가 보이던 배열이면 0이 아닙니다.
  - README는 쓴 값을 "입력 직전에 켜져 있던 선언이 받습니다"라고 말합니다. DETAIL.md의 새 요약은 이번 단계의 선언이 받고, 사라지는 자리만 직전의 선언이 받는다고 말합니다. 첫 검토의 9번은 같은 내용이 두 곳에 있다는 지적이었는데, 이번 변경으로 두 곳이 서로 다른 말을 하게 되었습니다.
- **비용:** 다음 조각을 맡는 사람이 가장 먼저 읽는 문서가 README입니다.
- **가장 작은 수정:** `listFirstLayout`의 규칙 1에 "A place that showed nothing shows the field an unconditional declaration offers, when the row showed that field or has a value for it."를 더합니다. README에서는 두 규칙의 설명을 지우고 DETAIL.md로 가는 링크만 남깁니다.

### 4. 할 일이 없는 파동도 배치 단계를 모두 거칩니다

- **위치:** `W/entry/followLayout.ts:17-20`입니다.
- **내용:** `applyStructure`는 `layoutQueue`와 `selected`가 모두 비면 곧바로 끝났습니다. 3591bab54가 함수를 나누면서 이 확인을 없앴습니다. 조건이 없고 이어진 계산식이 셋인 폼에서 입력 하나가 배치 단계를 네 번 거쳤고, 네 번 모두 할 일이 없었습니다. 그때마다 `Map`, `Set`과 배열을 새로 만듭니다.
- **비용:** 계산식이 도는 파동마다 드는 고정 비용입니다. `steps/05-speed/ALGORITHMS.md`가 이미 파동의 고정 비용을 문제로 적었고, 패키지의 `CLAUDE.md`는 변경마다 비용을 밝히라고 하는데 커밋 메시지에는 없습니다. 시간은 재지 않았습니다.
- **가장 작은 수정:** `storeSelections`, `divideLeaving`, `applyLayout`의 세 줄을 `if (layoutQueue.size > 0 || selected.size > 0)`로 감쌉니다. 이렇게 고친 사본에서 `calculate`의 공식 엔진 시험(기대 실패 목록과 비교)과 정답표가 모두 맞았습니다.

## 04단계로 미뤄도 되는 것

### 5. 폴더가 누가 누구를 돕는지 거꾸로 말합니다

- **위치와 내용:**
  - `W/entry/divideLoaded/takeMatching.ts`를 `divideLoaded`는 쓰지 않습니다. `divideKept`, `divideLeaving`, `followLayout`이 씁니다.
  - `W/entry/isDeclaredPlace.ts`는 5e0a94503 뒤로 `divideLoaded`만 씁니다.
  - `W/structure/relive/`의 `isAdmitted`, `isEligible`, `recordFlip`은 `relive` 밖의 `isLiveAt`이나 `revealScope`도 씁니다.
  - `W/entry/parkPortions.ts`는 `structure/relive.ts`만 쓰며, `structure`에서 `entry`로 가는 유일한 함수 의존입니다.
- **비용:** 경로만 보고 고치면 영향을 받는 곳을 놓칩니다.
- **가장 작은 수정:** `takeMatching`과 `isDeclaredPlace`의 자리를 서로 바꾸고, `isAdmitted`, `isEligible`, `recordFlip`을 `structure/` 바로 아래로 올리고, `parkPortions`를 `structure/relive/`로 내립니다. 파일을 옮기는 것뿐입니다.

### 6. 공통 타입이 없는 배열의 행에서 두 읽기가 다르게 답합니다

- **위치:** `W/structure/readShownValue.ts:33`과 `structures/state/utils/readings/readUnownedValue.ts:31`입니다.
- **내용:** `readUnownedValue`는 배열이 `excludesContainer`이면 아무것도 돌려주지 않습니다. `readShownValue`는 그 확인 없이 행의 원본을 돌려줍니다. 코드를 읽은 판단이며, 이 차이로 값이 틀리는 폼은 찾지 못했습니다.
- **비용:** 배열의 자리를 읽는 조건을 넓힐 때 어느 함수를 부르느냐에 따라 답이 달라집니다.
- **가장 작은 수정:** 33번째 줄의 조건에 `|| excludesContainer(form, parent)`를 더합니다. 이렇게 바꾼 사본에서 달라진 시험은 없었습니다.

### 7. 지우거나 바꾸어도 어느 시험도 알아채지 못하는 조건이 있습니다

조건을 하나씩 바꾼 사본 34개를 돌렸습니다. 다음은 `wave`의 시험, 정답표와 더 넓은 검사를 모두 통과했습니다.

| 조건 | 이번 변경이 더했는가 | 제안 |
| --- | --- | --- |
| `collectPlaceLayout.ts:72`의 `state.live[id] \|\|` | 예 | 모델로 필요한 폼을 찾아 시험을 더하고, 없으면 조건과 문서의 "그 필드를 보였거나"를 지웁니다. |
| `listLeavingPlaces.ts:34`의 `OBJECT` 확인과 `readStanding.ts:30`의 `new` | 앞의 것은 예 | 하나만 지우면 통과하고 다른 변형과 함께 모두 지우면 실패합니다. 서로를 가려 주므로, 둘을 가르는 시험이 하나 필요합니다. |
| `waitsForList.ts:16`의 `isPartial === false`와 조상을 거슬러 가는 반복 | 아니요. 옮긴 코드입니다. | 병합으로 쓴 객체 안의 배열과, 객체째 쓴 배열을 각각 시험합니다. |
| `followLayout.ts:28`의 `liesInWaitingRow` | 아니요 | 함수 전체를 없애도 통과합니다. `DETAIL.md:70`은 필요하다고 적으므로 시험을 더하거나 둘 다 지웁니다. |

`listOpenRow.ts:11`과 `touchUnownedReaders.ts:54`의 `Math.min`도 통과했습니다. 뒤의 것은 결과가 아니라 일의 양을 줄이는 조건이고, 호출 수 검사는 돌리지 않았으므로 결함으로 세지 않았습니다.

`storeSelections.ts:50`의 `state.live[field]`, `holdOwnRows.ts:25`, `collectPlaceLayout.ts:73`은 정답표만 잡고 빠른 동작 시험은 잡지 못합니다. `TESTPOLICY.md`는 느린 묶음이 지키는 값을 작은 폼의 동작 시험에도 두라고 합니다. 앞의 둘은 다음 조각이 고칠 함수에 있으므로, 고칠 때 정답표도 매번 돌려야 합니다.

### 8. 첫 배치의 두 함수에 생략할 수 있는 판정 인자가 남았습니다

- **위치:** `W/entry/firstReading/collectOpenLayout.ts:20`과 `collectPlaceLayout.ts:32`의 `decide = (gate) => state.solved[gate]`입니다.
- **비용:** 첫 검토의 1번과 같은 위험입니다. 안쪽에서 `decideHere`를 빠뜨려도 컴파일됩니다.
- **가장 작은 수정:** 기본값을 지우고 `listFirstLayout`이 `readDecided(state)`를 넘깁니다.

### 9. 시험 두 개가 제목보다 적게 지키거나 많이 말합니다

- `manyRows.workload.test.ts`의 "of numbers"는 e815770c6을 되돌려도 통과합니다. 실패하는 것은 "of objects"뿐입니다. 앞의 것이 지키는 실패가 없으면 지웁니다.
- `leavingValues.test.ts`의 "a value the form opens with"는 폼을 여는 일과 `resetSubtree`를 한 시험에서 확인합니다. 여는 쪽이 먼저 실패하면 되돌리는 쪽은 보이지 않습니다. 둘로 나눕니다.
- 5e0a94503의 메시지는 조건 두 개에 시험이 생겼다고 하지만, 더한 폼은 하나입니다. 그 폼이 `holdOwnRows.ts:19`의 `ownRows` 확인을 지키는 것은 확인했고, 둘째 조건은 찾지 못했습니다.

## DETAIL.md의 "첫 읽기"를 처음 읽는 사람의 눈으로 본 결과

세 규칙을 먼저 적은 것은 도움이 됩니다. 그러나 새 경우가 어느 규칙에 드는지는 이 절만으로 정할 수 없습니다. 요약에 예외가 없고(2번), 예외는 1,500자에서 2,400자짜리 문단의 중간에 있기 때문입니다.

**코드와 다른 문장**

- 41-43번째 줄과 52번째 줄입니다(2번).
- 45번째 줄의 "규칙은 `listFirstLayout` 한 곳에 있습니다"입니다(3번).
- 62번째 줄의 "방금 값을 받은 행은 배열의 값으로 보입니다"에는 조건이 빠졌습니다. 적용되던 선언이 없는 행만 그렇습니다(`showsOwnRow`). 그 조건을 지우면 정답표가 실패합니다. "방금 값을 받았고 적용되던 선언이 없는 행"으로 고칩니다.
- 77번째 줄의 "입력이 통째로 쓴 배열"은 코드보다 좁습니다. 5e0a94503부터는 규칙이 쓴 배열도 `replaced`에 들어갑니다. "통째로 쓴 배열"로 고칩니다.
- 16번째 줄의 "할 일이 없는 단계는 자기 목록이 빈 것을 보고 스스로 끝냅니다"는 4번을 고치면 다시 맞습니다.

**두 번 말한 문장**

- 54번째 줄의 첫 문장은 42번째 줄과 같습니다. 지우고 "객체의 자식은"부터 시작합니다.
- 54번째 줄의 "보이던 값은 필드가 읽는 값이나 필드 없이 그 자리에 있는 값이며, 꺼진 필드가 보관하는 원본은 아닙니다"는 41번째 줄과 같습니다. 지웁니다.
- 72번째 줄의 첫 문장은 43번째 줄과 같습니다. "사라지는 자리의 값을 새 배치로 나누면"으로 시작해 이유만 남깁니다.

**따라가기 어려운 문단**

- 54, 62, 70, 72번째 줄입니다. 62번째 줄은 배열이 행의 값을 가지는 규칙과 행이 켜지는 때를 한 문단에서 다룹니다. "입력이 켜는 배열의 행은"부터 나누어 54번째 줄의 뒤로 옮깁니다. 72번째 줄은 "폼을 열거나 되돌릴 때는"부터 나눕니다.

**제안하는 문장(41-43번째 줄)**

> - **보이는 값:** 켜진 필드가 읽는 값이며, 필드가 없으면 위의 객체나 배열이 그 주소에 가진 값입니다. 숨은 필드의 원본은 보이지 않습니다. 조건은 `readShownFact`로, 단계는 `readShownValue`로 읽습니다. 켜질 차례를 기다리는 행의 값은 `readShownValue`만 돌려줍니다.
> - **나타나는 때:** 자식은 부모와 함께 나타납니다. 이번 단계의 조건이 읽을 수 없었던 자식(`readExtents`)과, `null`을 받아들이는지가 이번에 바뀐 부모의 자식(`turnedNulls`)은 다음 단계에 정합니다. 배열이 입력의 값을 아직 받지 않았으면, 행은 배열이 값을 받은 뒤에 켭니다(`waitsForList`).
> - **값을 받는 선언:** 이번 단계의 선언입니다. 자리가 이번 단계에 사라지면 직전의 선언이고(`divideLeaving`), 조건이 배열로 읽지 못한 자리의 행이면 행의 조각이 하나도 적용되지 않은 것으로 봅니다(`divideKept`).

## 시험이 커밋 없이 실패하는가

요청은 세 커밋이었고, 제품 코드를 되돌려 아홉 커밋을 확인했습니다.

| 커밋 | 되돌렸을 때 |
| --- | --- |
| f1e7f1692, dfcf4e25a, 0818c5ccb, 1ab83a7fe, d0dd704c5, a1c041159, bd99d186f | 새 동작 시험과 `boundaryAnswers`가 실패합니다. |
| e815770c6 | "of objects"만 실패합니다(9번). |
| 5e0a94503 | 실패하지 않습니다. 동작을 바꾸지 않는 정리이므로 맞는 결과입니다. |

## 실행한 것

작업 트리는 바꾸지 않았습니다. `git archive`로 커밋을 스크래치 폴더에 풀고 그 사본만 바꾸었습니다.

- 바꾸지 않은 사본에서 `wave`의 시험, `modelAnswers`, `boundaryAnswers`의 370개가 통과했습니다.
- 되돌리기 시험 아홉 개와, 조건을 하나씩 바꾼 사본 34개를 돌렸습니다.
- 살아남은 열 개는 둘로 나누어 `calculate`의 공식 엔진 시험, `stoppedInputs`, `rebuiltForms`, `resetAnswers`, `unanswered-areas`에도 돌렸습니다. `listLeavingPlaces`의 조건을 지운 사본은 모두 맞았습니다. 나머지 아홉 개를 함께 바꾼 사본은 `settle.gate-redecide-orders.test.ts`의 하나가 시간을 넘겼습니다. 컴퓨터의 부하가 높았고, 열 개를 모두 바꾼 앞선 실행에서는 그 시험이 통과했습니다.
- `divideKept`가 읽는 선택, 할 일이 없는 배치 단계와 배열을 읽는 횟수를 세었습니다.

가벼운 실행에는 `unit` 프로젝트와 같은 설정에서 스토리북을 뺀 설정 파일을 썼습니다.

## 읽기만 한 것

3번, 5번, 6번의 차이, 8번과 DETAIL.md의 판단은 코드와 문서를 읽고 검색한 결과입니다.

## 확인하지 않은 것

`lint`, `typecheck`, 렌더 시험, 호출 수 검사(`bench:growth`)와 전체 시험은 실행하지 않았습니다. 시간과 메모리도 재지 않았습니다. `boundary-answers.jsonl`에 더한 답은 Lean 모델로 다시 확인하지 않았고, 제안한 수정 가운데 4번과 6번만 실행해 보았습니다.
