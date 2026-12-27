# 행의 값을 따로 두는 변경(`held`)을 옮기는 준비

쓴 사람은 02-builder입니다. 바탕은 `.worktrees/step-01-install`에 합쳐 둔 상태(2026-12-27 14:50, bc4c8eeae 위, 커밋 전)입니다. 작업자가 그 뒤에 고친 것은 보지 못했습니다. 코드는 쓰지 않았습니다.

- **돌려 본 것**: [rows-on-front-3.patch](02-builder/rows-on-front-3.patch)의 이름과 경로만 새 이름으로 바꾸어 임시 사본에 붙여 보았습니다. 사본은 지웠습니다.
- **읽기만 한 것**: 아래의 나머지 판단입니다. 폼과 시험은 돌리지 않았습니다.

## 결론

1. 패치의 46개 파일 가운데 36개는 그대로 붙고 10개가 겹칩니다. 겹친 곳은 모두 스냅숏을 옮기며 모양이 달라진 자리이고, 값을 저장하는 규칙이 부딪힌 곳은 없습니다.
2. `receiveObject`가 꺼진 배열의 행에 저장하는 값도 `held`로 가야 합니다. 그러나 **`receiveObject`는 고치지 않습니다.** 이미 지나는 공통 길에서 `held`가 정해집니다.
3. 패치에 없는데 고쳐야 하는 곳이 셋 있습니다: `SNAPSHOT_COLUMNS`, `collectFirstLayout`의 한 줄, 판정자 시험입니다.

## 겹치는 10개 파일

| 파일 | 옮길 때 할 일 |
|---|---|
| `structures/state/types/snapshot.ts` | 할 일이 없습니다. 타입이 `SNAPSHOT_COLUMNS`를 따릅니다. |
| `utils/journal/journalWrite.ts` | 할 일이 없습니다. `SNAPSHOT_BITS`를 따릅니다. |
| `utils/journal/rollback.ts` | 할 일이 없습니다. `SNAPSHOT_COLUMNS`를 돕니다. |
| `__tests__/fixtures/captureForm.ts` | 할 일이 없습니다. `SNAPSHOT_COLUMNS`를 돕니다. |
| `wave/utils/snapshot/enqueueChangedReaders.ts` | 할 일이 없습니다. 패치가 지우려던 `work.rows` 순회는 snapshot-4에서 이미 없어졌습니다. |
| `utils/snapshot/advanceSnapshot.ts` | `snapshot.work.rows`를 비우고 채우는 두 줄을 지웁니다. |
| `operate/utils/allocateState.ts` | 스냅숏의 `ownRows: []`를 `held: []`로 바꾸고 `work: { rows }`를 지웁니다. |
| `structures/state/types/settlementWork.ts` | `coveredEntries`의 튜플에 `held`를 더합니다(`[live, solved, held]`). |
| `wave/utils/snapshot/restoreSnapshot.ts` | 튜플의 셋째 값을 `snapshot.held`에 돌려놓습니다. |
| `utils/install/holdRow.ts` | 파일 끝의 줄바꿈 때문에 겹쳤습니다. 패치의 본문을 그대로 씁니다. |

## 붙지만 다시 볼 곳

- **`operate/utils/discardInput.ts`**: 패치는 `state.snapshot.work = state.work`로 바꿉니다. 이 줄은 필요 없습니다. `held`가 들어오면 보이는 값을 읽는 데 `work.rows`를 쓰는 곳(`showsOwnRow`)이 없어지므로, `FormReading.work`와 `Snapshot`의 `work`를 함께 지우고 이 줄도 지웁니다.
- **`firstReading/projectLayout.ts`**: 패치가 `held`를 지우는 조각은 그대로 필요합니다. 첫 배치가 선언을 주는 자리의 값은 필드의 것입니다. 중괄호 모양은 린트에 맞춥니다.
- **`utils/instances/listOpenRow.ts`, `shiftTemplates/takePortion.ts`**: 들여쓰기를 린트에 맞춥니다.
- **`isStoredWhole`과 `isOwnRow`**: 같은 판단을 두 번 적었습니다. `isStoredWhole`이 `isOwnRow`를 부르게 합니다.

## 패치에 없는 세 곳

1. **`structures/state/constants/snapshotColumns.ts`**: `'ownRows'`를 `'held'`로 바꿉니다. 스냅숏의 열 이름은 여기와, 열을 하나씩 적은 `copyOccurrence` 두 곳뿐입니다. 뒤의 것은 패치에 있습니다.
2. **`firstReading/collectFirstLayout.ts`의 `if (template.isUndeclared) return;`**: 지울 수 있을 것으로 봅니다. 선언 없는 자리의 값이 `held`에만 있으면 `isOffered`가 읽는 `stored`가 비어 있어, 그 줄 없이도 필드가 보이지 않습니다. snapshot-3에서는 이 줄이 없으면 22개, 행 쪽을 얹으면 4개가 틀렸습니다. 새 바탕에서 빼고 다시 셉니다.
3. **판정자 시험의 `fixtures/readShownArgument.ts`**: `readHeldRow`가 `ownRows`와 `work.rows`를 읽습니다. `held`만 읽게 바꿉니다. 고친 글이 [position-tests.patch](02-builder/position-tests.patch)에 있지만 자리 읽기의 변경과 섞여 있으므로, 행의 부분만 옮깁니다. 규칙의 표현이 바뀌는 것이므로 커밋 보고에 적습니다.

## `receiveObject`가 꺼진 행에 저장하는 길

`receiveObject`는 꺼진 이름의 몫을 `storeHidden` → `installInitial`로 저장합니다. 배열이면 `installInitialItems`가 행을 만들고 저장합니다. 선언 없는 행은 두 종류이며, 둘 다 이 길에서 갈립니다.

| 행 | 지금 | `held`를 넣으면 |
|---|---|---|
| 어떤 선언도 닿지 않는 자리(`isUndeclared`) | `stored`에 값, `ownRows`는 처음부터 켜짐 | `installInitial`이 값을 바로 `held`에 둡니다. `stored`는 비어 있습니다. |
| 조건만 선언하는 자리 | `stored`에 값, `work.rows`에 올림 | `listOpenRow`가 `work.rows`에 올리고, 적용된 선언이 없으면 `held`에도 둡니다. `stored`의 값은 남습니다. |

둘째 행의 주인은 필드가 값을 받은 뒤 `holdOwnRows`가 정합니다.

- 배열의 것이면 `stored`를 비우고 `held`만 남깁니다.
- 필드의 것이면 `held`를 비우고 `stored`를 남깁니다. 배열이 꺼져 있어도 조각이 적용되면 여기에 듭니다.

그전에 두 칸에 함께 두는 까닭은 두 가지입니다. 첫 단계의 조건은 행의 값을 봐야 하고(`held`), 같은 단계에 조각이 켜지면 필드가 그 값을 받아야 합니다(`stored`).

**순서도 맞습니다.** `followInput`은 저장한 뒤에 `publishWave`를 부르고, 이때 `held`가 스냅숏으로 옮겨집니다. 첫 배치는 그 뒤에 적습니다. 그래서 새로 온 객체 안의 행도 첫 단계에 보입니다.

**길이 갈리는 두 경우도 `held` 쪽은 같습니다.**

- 이름이 꺼진 조각에만 있으면 `divideRecord`가 배열을 비웁니다. 행은 끝나고 값은 객체의 키로 남으므로, `held`에 남는 것이 없습니다.
- 배열이 다른 타입의 자리에 놓였으면 `divideLoaded`가 행마다 `holdRow`를 부릅니다. 새 `holdRow`는 `stored`를 비우지 않으므로, 패치대로 `storeHidden`을 먼저 부릅니다.

규칙이 준 객체도 `receiveObject`를 지나고, 첫 배치만 적지 않습니다. 행의 저장은 입력과 같습니다.

## 행의 `stored`를 직접 읽는 곳

`held`를 넣으면 배열이 가진 행의 `stored`는 비어 있습니다. 행을 만날 수 있는 곳을 읽어 보았습니다.

| 곳 | 판단 |
|---|---|
| `collectFirstLayout/isOffered.ts:24` | 고치지 않아도 됩니다. 배열이 가진 행에는 적용된 선언이 없어 `isUnconditional`이 어차피 거짓입니다. |
| `installLayout.ts:36`, `installObjectValue`의 `isReceived` | 고치지 않아도 됩니다. 켜진 필드만 지나며, 필드가 켜질 때 `releaseKey`가 `held`를 비웁니다. |
| `grantField.ts`의 `kept` | 같은 까닭으로 고치지 않습니다. `settleFlips`가 먼저 `releaseKey`를 부릅니다. |

읽은 판단이므로, 첫 줄은 옮긴 뒤 "배열이 가진 행에서 `isUnconditional`이 참"이면 던지는 검사를 임시로 넣어 폼 전체에서 한 번 확인합니다.

## 옮긴 뒤 확인할 것

1. **폼의 표**: `list-in-new-object`(396개), `row-law`, 더할 폼 4,655개와 기존 표가 합친 상태와 같아야 합니다.
2. **따로 볼 폼**: 새로 온 객체 안의 `items` 없는 배열, 접두 항목보다 긴 배열, 배열 안의 배열을 각각 (가) 입력으로 (나) 규칙으로 줍니다. 배열이 켜질 때와 꺼진 채 남을 때의 전체 값, `source`, `inactiveValues`를 봅니다. 마지막 둘은 모델이 답하지 않으므로 앞 커밋과 견줍니다.
3. **되돌림**: `stoppedInputs`와 `resetAnswers`입니다. `held`가 저널과 스냅숏에서 함께 돌아오는지 봅니다.
4. **판정자 시험**: 독자를 놓치지 않고 스냅숏이 상태를 따르는지 봅니다.
5. **비용**: `markSource`가 원본을 바꿀 때마다 `readPayload`를 부르게 됩니다. `bench:growth`와 계산식 사슬의 시간을 앞 커밋과 견줍니다.
6. **앞 커밋에서 실패하는 시험**: 폼으로는 나오지 않을 수 있습니다. 지금 가진 근거는 위의 `isUndeclared` 한 줄뿐입니다. 정리 커밋으로 받아들일지, 실패하는 시험을 더 찾을지는 planner가 정해 주십시오.

## 문서

- `wave/DETAIL.md`의 "필드가 없는 행" 문단에서 `OccurrenceTable.ownRows`와 `SettlementWork.rows`를 적은 문장을 `held`로 바꿉니다. 원본을 `unplaced`에 따로 둔다는 문장은, 원본이 필드의 자리에 그대로 남는다는 글로 바꿉니다.
- "값을 기다리는 행"과 `divideKept`의 글은 [step-01-install.detail.md](step-01-install.detail.md)에서 이미 지우기로 했습니다.
