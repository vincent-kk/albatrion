# 01단계의 구조가 다음 단계를 버티는가

`10f857705..7f88e5f80`에 `step-01-moved-rows/built.patch`를 더한 코드를 검토했습니다. 줄 번호는 이 코드의 것이고, 따로 적지 않은 경로는 `src/core/engine/processes/calculate/` 아래입니다. **돌림**은 사본에서 실행한 결과이고, **읽음**은 코드와 문서를 읽은 판단입니다.

## 결론

**뼈대는 버팁니다. 지금 상태로는 닫을 수 없습니다.** 스냅숏 하나를 읽고, 모두 정한 뒤에 적용하고, 자리를 셀로 읽는 방법은 모델의 문장과 맞습니다. 그러나 폼의 모양에 따라 켜지고 꺼지면서 값을 바꾸는 처리가 둘 남아 있고, 같은 규칙을 두 번 구현한 곳이 틀린 값을 냅니다.

닫기 전에 바꿀 것은 다섯이고, 조율자가 정할 것이 하나 더 있습니다(1절의 6번). 앞의 셋과 `retired`를 없애는 패치(3절)를 한 사본에 함께 넣었습니다.

| 돌림 | 고치기 전 | 넣은 뒤 |
| --- | ---: | ---: |
| 틀린 폼(여는 폼 28,748개) | 817 | 229 |
| 새로 틀린 폼 | | 0 |
| 계산 시험(`processes/calculate`)에서 기대 실패 목록에 없는 실패 | 전체는 돌리지 않음. 오른쪽의 시험은 여기서도 실패함 | 1 |
| 스냅숏, 되돌리기, `rebuiltForms`의 묶음 시험 14개 | 돌리지 않음 | 모두 통과 |

남은 229개 중 224개는 설계 A가 고칠 폼이고, 5개는 이미 아는 결함입니다(`same-reference` 2개, `row-inserted-before`, `output-setting-beside-a-reference`, `terminals 53`).

## 1. 닫기 전에 바꿀 것

### 1. 배열이 가진 값을 보는 규칙이 세 곳에서 갈라집니다 🔴 값이 틀립니다

옮겨지는 행에 남은 142개의 원인이 모두 여기입니다. 두 파일의 29줄로 모두 맞습니다(패치, 돌림).

| 자리 | 까닭 | 고쳐지는 폼 | 가장 작은 고침 |
| --- | --- | ---: | --- |
| `processes/prepare/utils/compileGraph/utils/compileRoot/bindPlacements.ts:8-14` | 선택이 없는 자리에 배열의 값을 보지 않는 `placeChild`를 줍니다. **폼의 모양에 따라 규칙이 꺼집니다.** | 121 | 출력도 `ownRows`를 봅니다(이것만). |
| `processes/settle/wave/utils/entry/firstReading/projectLayout.ts:48, 56` | 켜진 필드의 원본을 읽으면서, 그 칸의 값이 배열의 것인지 묻지 않습니다. | 13 | 배열의 것이면 필드는 값이 없습니다. |
| 같은 파일 `:63-73` | 달라진 값을 읽는 조건을 자기 방법으로 찾습니다. 아래로 내려가지 않아 배열 값 안의 키를 놓칩니다. | 8 | `enqueueChangedReaders`를 부릅니다(이것만). `listReaders.ts`가 없어집니다. |

`wave/DETAIL.md:62`는 조건과 출력이 같은 물음(`showsOwnRow`)을 쓴다고 하고, `:64`는 쓰는 쪽이 독자를 알리지 않는다고 합니다. 두 문장이 맞고 코드가 틀립니다.

### 2. 한 단계에서 배치를 두 번 정합니다 🔴

`grantEntries.ts:28-37`의 반복입니다. 빼면 645개가 틀립니다(돌림). 행 수명 설계가 이 반복을 없애지만, 그 설계대로 만들면 따로 판정하는 곳이 `relive` 안에 새로 생깁니다. 2절의 변형으로 만듭니다.

### 3. `hasConditions`가 폼의 모양으로 규칙을 바꿉니다 🔴

- **자리(8):** `divideRecord.ts:24`, `installArray.ts:30`, `installObjectValue.ts:37`, `keepWhole.ts:25`, `enterRow.ts:11`, `restartItem.ts:21`, `revealScope.ts:27`, `buildOutput.ts:66`입니다. 01단계 전에는 네 곳이었습니다.
- **까닭:** 조건이 없는 폼은 불러온 기록을 다르게 저장하고, 새 행을 첫 배치에서 뺍니다. 모델에는 이런 구별이 없습니다. 설계 A가 찾은 `a/shared/6`은 `enterRow`의 이 표시 때문에 값이 틀립니다.
- **지워도 되는 근거(돌림):** 폼 28,748개의 답이 그대로이고, 모든 폼에서 이 표시를 켠 사본의 `bench:growth` 증가 목록 242줄이 그대로이며, 계산 시험에 새 실패가 없습니다.
- **가장 작은 고침:** 패치의 18줄입니다. 표시, `hasCondition`과 `settle/DETAIL.md`의 관련 문장도 지웁니다. 02의 README가 이 표시를 맡은 문장은 필요 없어집니다.

### 4. 설계 B와 C는 이미 있는 독자 등록으로 만듭니다 🟡 비용

2절에 적었습니다. "닫기 전에 고칠 것"의 두 행이므로 함께 셉니다.

### 5. 빈 자리가 있는 배열에서 예외가 납니다 🔴

`placePortion.ts:62-71`입니다. 옮긴 행의 검토가 이미 찾았고, 제 패치에는 들어 있지 않습니다. 근본 원인은 `shiftTemplates.ts:33-46`이 행을 두 번 쓰는 것입니다(읽음). 값 하나로 합쳐 행을 만들고(`readPortion`, `createItem`), 다시 나누며(`placePortion`), 앞의 쓰기가 남긴 표시를 지웁니다(`placePortion.ts:34-35`). 빈 행을 만들고 나눈 값을 한 번만 놓으면 셋이 함께 없어집니다.

### 6. 지금 여는 폼에서 나는 예외를 01에서 다룰지 정해야 합니다 🔴 조율자의 결정

객체와 배열을 함께 받는 필드가 있고 폼에 `inject`가 있으면, 배열을 객체로 바꿀 때 예외가 납니다(5절). 01단계 이전의 엔진(`10f857705`)도 같은 폼에서 똑같이 실패하므로 **회귀가 아닙니다(돌림).** 그러나 `steps/00-floor/WAVE-ENGINE.md`의 평가 기준은 비정상 종료를 비율과 관계없이 막습니다. 같은 문서는 조각이 "자기가 연 폼에서" 기준을 지킨다고도 하므로 읽기에 따라 답이 다릅니다.

**권고:** 종류를 고르는 설계가 02에서 정해질 때까지 이 조합을 이름을 붙여 거부하고, 03의 결함 목록에 적습니다. 말없이 틀리는 값과 예외가 함께 없어지고, 02의 설계를 앞당기지 않습니다. 지금 열리던 폼이 닫히므로 정할 사람이 필요합니다.

## 2. 아직 만들지 않은 설계

| 설계 | 판정 | 바꿀 것 |
| --- | --- | --- |
| 행 수명 | 방향은 맞고, 3번이 구조를 나쁘게 합니다. | 아래에 적었습니다. |
| B (`outputDemand`) | 만들지 않기를 권합니다. | 표시가 둘(`produced`와 세는 열)이 되고, 되돌릴 열이 늡니다. |
| C (`cells` 부분집합) | 모양을 바꿉니다. | 같은 등록을 두 번 적습니다. |
| A | 좋게 합니다. `FORMER_RULE`이 없어집니다. | 6번에서 `enterRow`만 고치지 말고 `hasConditions`를 모두 지웁니다. |

**행 수명.** 설계는 켜짐을 적용하며 내려가는 도중(`relive`)에 새 행의 조건을 따로 판정합니다. 실험 패치는 `state.work`를 바꿔 끼우고 개정 번호에서 1을 뺍니다. 조건은 모두 얼린 스냅숏을 읽으므로 그럴 필요가 없습니다.

1. `relive`는 배열에 모자란 행을 만들고 `layoutQueue`에 넣기만 합니다.
2. `applyLayout`은 새로 들어온 것이 없을 때까지 `evaluateStructure`, `storeSelections`와 `relive`를 되풀이합니다.
3. `settleFlips`는 마지막에 한 번 부릅니다.

패치는 옮긴 행의 수리와 함께 설계가 겨눈 폼을 모두 맞힙니다(돌림). `measureReach`가 읽을 `members`는 `snapshotColumns.ts:8`의 목록에 넣었습니다. 설계는 "바꾸기 전에 재라"는 순서에 기대는데, 그 파일의 주석은 읽기가 기대는 열을 목록에 더하라고 합니다.

🔴 **만들 때 볼 것:** `items`의 길이가 `members`와 같다는 불변식(`settle/DETAIL.md:88`)이 단계 안에서 깨집니다. `state.items`를 끝까지 도는 곳(`touchChildren`, `compareRows`, `placePortion`, `carryFields`, `followInjectionPath` 등)이 값의 행을 뜻하는지 규칙의 행을 뜻하는지 하나씩 정해야 합니다(읽음).

**B의 대안.** 컨테이너의 출력을 지킬지를 "이 자리나 위에 독자가 등록되어 있는가"로 묻습니다. B의 시나리오 여섯에서 `buildOutput`과 `placeChild`의 수가 B와 같습니다(읽지 않는 이웃 배열은 128/512에서 0/0). 돌아온 독자의 확인과 되돌리기 시험도 통과하고, 전체 폼에서 새로 틀린 폼이 없습니다. `bench:growth`에는 `markChanged`와 함께 도는 새 함수 한 줄이 늡니다. 패치

**C의 대안.** 셀의 등록을 자기 열(`cellReaders`)에 둡니다. `compareAddress`의 수가 C와 같고(128/512에서 2/2), 전체 폼에서 새로 틀린 폼이 없으며, 되돌리기 시험이 통과하고, 새로 느는 일이 없습니다. 패치

## 3. 원칙

### 폼의 모양에 따라 켜지고 꺼지는 처리

| 처리 | 결과를 바꿉니까 | 근거 |
| --- | --- | --- |
| `hasConditions` | 🔴 바꿉니다 | 위의 3번 |
| `bindPlacements` | 🔴 바꿉니다 | 위의 1번 |
| `bindSourceRoutes.ts:26-27`의 `isMixed` | 🔴 바꿉니다. 지금은 대부분 거부합니다. | 5절 |
| 컴파일의 네 길(`compileGraph.ts`) | 거부를 가릅니다 | 02의 일입니다 |
| `trims`, `layoutChoices`와 `recordArrivals`의 건너뛰기, `compareRows`의 숨은 배열, `hasContainerDefaults`, `markUndeclaredSource` | ✅ 일만 건너뜁니다 | 돌림: 언제나 켜도 표본에서 답이 같습니다 |
| `contractGates`, `hasRecursiveLayout`, `hasSourceDependentLayout`, `hasMaskedInjections`, `hasContainerInjections` | ❔ 확인하지 않았습니다 | 02의 README가 맡고 있습니다 |

### 남은 표시와 예외

"빼면"은 표본 5,068개(여는 폼 4,784개)에서 새로 틀린 폼의 수입니다. 별표는 15,203개에서 센 수입니다.

| 이름 | 무엇을 뜻합니까 | 빼면 | 없애려면 |
| --- | --- | ---: | --- |
| `reaches` | 이번 단계의 조건이 배열과 객체의 어디까지 읽었는지 | 842~1,000 | 남습니다. 모델의 문장입니다. |
| 첫 배치(`arrivals`, `coveredEntries`) | 입력이 온 자리에 있던 선언으로 읽은 값(`Supply.sources`) | 453 | 남습니다. 번호가 자리가 아니라 행을 따라가기 때문입니다. |
| `retired` | 끝난 행이 보이던 것 | 96 | **지금 없앨 수 있습니다.** 첫 배치를 게시하기 전에 스냅숏에서 읽습니다(패치, 새로 틀린 폼 0). |
| `carried` | 튜플의 경계를 넘어도 이어지는 필드 | 117 | 자리마다 새 인스턴스를 만들지 않아야 없어집니다. |
| `unplaced` | 새 선언에 자리가 없는 원본 | 60~91 | 줄일 수 있습니다. 행의 값을 자기 칸(`held`)에 두면 배열에 자리를 내준 원본이 빠집니다. |
| `parked` | 켜지지 않은 자리에 쓴 값. 이번 단계에 켜지면 받습니다. | 1,197* | 남습니다. 제안이지 값이 아닙니다. |
| `loaded` | 나눌 기록의 목록 | 275 | 남습니다. 주인이 뒤의 조건에 달려 있습니다. |
| `work.rows` | 주인을 정하지 않은 행 | 209 | `held`를 넣으면 목록으로만 남습니다. |
| `ownRows` | 칸의 값이 배열의 것이라는 표시 | 재지 않음 | `held` |
| `ownRecords` | 이미 나눈 기록이라는 표시 | 재지 않음 | 기록을 처음부터 나눕니다. 04의 일입니다. |
| 떠나는 자리의 나누기(`divideLeaving`) | 사라지는 자리의 값은 직전 선언이 나눕니다(`receiving`) | 188 | 남습니다. |
| `grantEntries`의 두 번째 판정 | 모델에 없습니다 | 645(전체) | 위의 2번 |
| `grantEntries`의 마지막 나누기 | 값을 준 뒤에 생긴 행을 나눕니다 | 56* | 두 번째 판정이 없어진 뒤에 다시 잽니다. |
| `trims` | 끝을 자르는 배열의 자리 | 22 | 남습니다. 결정 목록의 "끝자리 자르기"입니다. |
| `insertedItem` | 값 없이 넣은 행의 시작 | 15 | 남습니다(`insertedValue`). |
| `heldRecords` | 보호할 선언되지 않은 키 | 1 (처리기를 열면 62) | 남습니다. |

### 어느 폼도 필요로 하지 않은 가지

표본에 더해 다른 폼 15,203개에서도 빼서 달라진 폼이 없습니다(돌림). 시험이 아는지는 6절에 적었습니다.

- `readStanding.ts:30`의 `replaced`, `divideLoaded.ts`의 `isDeclaredPlace`, `collectOffered.ts:29`의 `isShownParent`, `isOffered.ts:23`의 `findLiveTwin`, `findFormer.ts:19`, `settleFlips.ts`의 `hasForgotten`
- `grantField.ts`의 `keepWhole`과 `divideWholeRecord`, `keepContents.ts`의 `clearContents`
- 손으로 알리는 `holdOwnRows.ts`와 `divideRecord.ts`의 `markChanged`, `updateSelectedOutput.ts:27`의 `enqueueReaders`

**첫 줄의 여섯은 시험도 필요로 하지 않습니다(돌림).** 여섯을 함께 빼도 새로 실패하는 계산 시험이 없습니다. 문서에 문장이 있으므로, 그 문장을 보이는 폼을 하나씩 두고 폼이 없으면 지웁니다. 나머지 두 줄은 시험이 지키므로 남깁니다(6절).

## 4. 냄새

1. **"이 길이 닫혀 있는가"가 여섯 곳에 있습니다.** `isAdmitted.ts`, `grantEntries.ts:53`(`closeBelowNull`), `installRequests.ts:29`(`isBelowHeldNull`), `reachTarget.ts:50`(`isClosed`), `isOpened.ts`, `measureReach.ts`입니다. 행 수명은 셋을 더합니다(`isRetainedPosition`, `hasPosition`, 부모를 오르는 반복). 모델에는 `Program.reaches` 하나입니다. 행 수명을 넣을 때 값을 주는 쪽과 쓰는 쪽이 함께 쓸 함수 하나를 만듭니다.
2. **객체를 필드와 키로 나누는 일이 다섯 함수에 있습니다.** `installObjectValue`, `receiveObject`, `divideRecord`, `keepWhole`, `grantField`가 서로 다른 네 물음을 `keepOwnKeys`에 넘깁니다. `placePortion`의 짝(`own`, `field`)이 이미 가장 일반적인 모양입니다. 나머지는 짝을 만들고 놓는 일은 한 곳이 합니다. 04의 "주인 하나"와 함께 합니다.
3. **`grantField.ts:32-63`이 바뀔 까닭이 다섯입니다.** 값을 고르고, 순환하는 기본값을 거르고, 보고를 남기고, `null`을 되돌리고, 기록을 나눕니다. 값을 고르는 부분을 내립니다.
4. **한 사건의 이름이 넷입니다.** 객체가 없던 자리에 객체가 오는 일을 `isReceived`, `isArriving`, `arrivals`, `written`으로 부릅니다. `loaded`는 "나눌 기록"인데 불러온 것으로 읽힙니다.
5. **`installRows.ts:15-20`이 `stored`를 바꿨다가 되돌립니다.** 원본을 건드리지 않고 행만 놓는 길이 필요합니다.
6. **주석과 문서:** `settlementWork.ts:26-30`은 `reaches`가 더 남은 컨테이너만 담는다고 하지만, `readReach.ts:16-19`는 물은 것을 모두 담습니다. `:47`의 `loaded`는 객체만 말하지만 배열도 들어갑니다(`installInitialContents.ts`).
7. **층:** 파일 순환은 없습니다(돌림). 서로 가져오는 묶음은 셋입니다. `structure/relive.ts:13`이 `entry/parkPortions`를, `cells/setStored.ts`가 `install/clearUnplaced`를, `instances/installInitial.ts`가 `install`의 두 함수를 부릅니다. 첫째는 04의 목록에 있습니다.

## 5. 02~04단계를 버티는가

**다시 세울 가능성이 가장 큰 곳은 자리의 종류를 고르는 방법입니다.** 앞 보고서와 같은 판단입니다.

| 거부를 푼 결과(돌림) | 열린 폼 | 틀린 폼 | 앞 보고서 |
| --- | ---: | ---: | ---: |
| 객체와 배열 | 39 | 25 | 25 |
| 모든 섞인 타입 | 128 | 107 | 89 |
| `options.terminal` | 230 | 121 | 115 |
| `arrayProperties` | 329 | 0 | 0 |

모델에 물은 작은 폼 셋이 같은 까닭으로 틀립니다([폼과 답](../../../../03-remaining-features/records/inputs/kinds-with-injection/small-forms.answers.jsonl)). 앞 보고서와 수가 다른 두 줄의 까닭은 확인하지 않았습니다. **앞 보고서와 달리 보는 것은 범위입니다.** 선택(`SelectionPlan.twins`)만 바꿔서는 되지 않습니다(읽음).

- 컴파일이 주소를 풀 때 종류 하나를 고정합니다(`readLayoutStep.ts:17`).
- `setWorkingContainerRoute.ts:18`은 `kind`를 단계 도중에 바꾸는데, 스냅숏은 이 열을 따로 갖지 않습니다. 조건과 함께 열면 앞의 배치를 읽어야 할 조건이 새 종류를 읽습니다.

**지금 여는 폼에서도 이 까닭으로 둘이 틀립니다(돌림).** 객체와 배열을 함께 받는 필드와 `inject`가 함께 있는 폼입니다. 03의 결함 목록에 없습니다. 01단계 이전에도 똑같이 틀렸습니다(돌림).

- `/box/0 + 1`이 배열 `[1,2]`에서 값을 내지 못합니다. 모델은 2입니다.
- 배열을 객체로 바꾸면 `findChildInsertion.ts`에서 `segments`를 읽다가 예외가 납니다.

**재귀와 조건의 끝없는 컴파일도 재현했습니다(돌림).** `ref`를 풀면 가장 작은 폼이 24초 만에 메모리 700MB를 다 씁니다. 깊이 60에서 멈추게 하니 주소가 `/rows/next/next/…`였습니다. `compileField.ts:61`이 재귀를 끊는 `:72`보다 먼저 `compileSelectionField`로 갑니다.

**구조를 바꾸지 않아도 된다는 결론에는 반만 동의합니다.** 처리기가 준 이름은 지금 구조 위에 더할 수 있습니다. 새로 온 객체의 숨은 필드에 준 값을 스냅숏만으로 가려내려 했지만 67개가 122개로 나빠졌습니다(돌림). 객체가 이 파동에 왔다는 사실을 `ParkedValue`에 적어야 합니다. 쓰는 쪽이 늘 때마다 표시가 하나씩 느는 것은, 값을 저장한 뒤에 주인을 정하기 때문입니다.

## 6. 시험의 효력

- **정답표는 폼을 언제나 불러오기로 엽니다**(`judgeModelAnswer.ts`, 28,748개 모두). 첫 입력이 쓰기인 길을 보지 못합니다. `retired`를 없앤 첫 판은 정답표를 모두 통과하고 저장소의 시험 11개에서 실패했습니다. 첫 입력이 `merge`나 `overwrite`인 폼을 정답표에 더할 것을 권합니다.
- **객체와 배열을 함께 받는 필드와 `inject`가 함께 있는 폼은 표에 하나도 없습니다.** 그래서 5절의 결함 둘을 아무 검사도 보지 못했습니다.
- **폼이 필요로 하지 않은 가지를 시험이 아는지 보았습니다(돌림).** 묶음으로 뺐으므로, 묶음 안의 어느 것이 실패를 냈는지는 가르지 않았습니다.

| 뺀 것 | 돌린 시험 | 새로 실패한 시험 |
| --- | ---: | --- |
| 3절의 첫 줄에 있는 여섯 | 2,623 | 0 |
| `grantField`의 `keepWhole`, `divideWholeRecord`와 `clearContents` | 433 | 3(`returningLists` 둘, `typeChanges` 하나) |
| 손으로 알리는 세 곳 | 433 | 3(`wholeObjectReaders`) |
| 배열을 보호하는 길이(`extents`)와 `null`을 다루는 세 가지 | 433 | 2(`protection`) |

## 7. 02단계의 순서

앞 보고서의 다섯 제안에 동의하고, 둘을 더합니다.

1. **`held`(행의 값을 자기 칸에 두는 일)를 04에서 02의 맨 앞으로 옮깁니다.** 1절의 142개 중 134개는 `stored`를 읽으면서 `ownRows`를 묻지 않은 곳에서 나왔습니다. 시험을 뺀 코드에서 `stored`를 읽는 줄은 75개이고 `ownRows`를 직접 묻는 줄은 14개입니다(검색으로 셈). 02는 쓰는 쪽을 둘(처리기와 재귀) 더합니다. 닫는 단계에 넣기에는 크므로 01에는 넣지 않습니다.
2. **종류를 고르는 설계는 조건과 주입(3번)보다 먼저 정합니다.** 주입을 여는 컴파일은 객체와 배열을 함께 받는 필드도 엽니다(`readKindBits.ts`의 `containerRoutes`). 조건과 주입을 함께 열면 "섞인 타입과 조건"이 말없이 함께 열립니다. 설계가 없으면 그 조합을 이름을 붙여 거부합니다.

그래서 순서는 `held` → `overlay` → 조건과 공유 참조 → 종류의 설계 → 조건과 주입(이름의 주인부터) → 컴파일의 멈추는 검사 → 재귀와 조건 → 기록과 경로 합치기입니다. `applyLayout`의 되풀이는 새로 펼친 재귀 영역의 조건을 같은 단계에서 정하는 데에도 쓸 수 있습니다(읽음). 01에서 먼저 넣는 것이 맞습니다.

## 8. 확인하지 않은 것

- 설계 A와 제 패치를 함께 넣은 결과, 그리고 B와 C의 대안을 나머지와 함께 넣은 결과입니다.
- B와 C의 대안은 폼 전체, 호출 수와 `settle`의 동작 시험으로 확인했습니다. 묶음 시험은 돌리지 않았습니다.
- 화면 시험, 린트, `build`, `scaling`과 엔진의 계산 밖 시험입니다.
- 걸린 시간입니다. 호출 수만 보았습니다.
- 패치는 근거이지 넣을 코드가 아닙니다. 쓰지 않게 된 함수(`noteLayout`, `hasCondition`)와 `work.retired`가 남아 있어 형 검사에 "쓰지 않음" 오류 셋이 있고, `showFirstLayout`을 직접 부르는 `firstLayouts.workload.test.ts`를 고쳐야 합니다.
