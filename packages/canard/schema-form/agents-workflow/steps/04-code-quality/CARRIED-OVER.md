# 04로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 여기의 항목은 답을 바꾸지 않습니다. 틀린 폼이 나오면 그 폼을 여는 단계의 결함 목록에 적습니다.

## 1. 한 자리의 값에 주인을 하나로 둡니다

모델은 필드의 원본(`root`)과 객체나 배열이 가진 값(`Data.keys`, `Data.slot`)을 따로 두며, 행과 객체를 다르게 다루지 않습니다. 엔진은 두 값을 한 칸에 두고 표시로 가립니다. 행의 값은 배열의 칸(`OccurrenceTable.ownRows`)에 따로 있고, 객체는 아직 한 칸입니다. 아래 셋은 같은 원인이므로 함께 고칩니다.

- **객체의 기록을 처음부터 나눕니다.** 그러면 `ownRecords`가 없어집니다. 두 번 시도해 폼 197개와 152개가 새로 틀렸고, 남은 원인은 [값의 자리](records/inputs/one-owner/step-01-value-places.md)에 있습니다. 그때 바꾼 내용은 [기록 나누기](records/inputs/one-owner/own-records.patch)와 [`received`를 `loaded`에 합치기](records/inputs/one-owner/received.patch)에 있습니다.
- **다시 만들 출력을 손으로 알리지 않습니다.** `markChanged`를 부르는 곳이 열여섯입니다. `divideRecord`와 `holdRow`의 둘은 주인이 정해질 때까지만 보이던 값이 사라지는 것을 알립니다. 빠뜨리면 조건이 옛 값을 읽어 필드가 잘못 켜집니다. 조건의 독자는 이미 바뀐 자리를 스냅숏과 견주어 찾으므로(`staleOccurrences`), 출력도 같은 규칙에서 나오게 합니다. 지금의 목록은 `items`, `members`, `kind`와 `work.rows`의 변화를 담지 않고 `markChanged`는 커밋과 처리기도 맡으므로, 객체의 기록을 나눈 뒤에 원인별 변경 기록으로 합칩니다. 순서와 함정은 [자리 읽기의 검토](../05-speed/records/inputs/position-reads/report.md)의 "Can one journal replace the output notices?"에 있습니다. 특히 게시가 쓴 `solved`를 다시 원인으로 삼지 않고, 자식의 출력 설정이 바뀌면 자식의 값이 같아도 부모를 다시 만들며, 최종 출력만이 아니라 파동마다 전체를 다시 만든 것과 견줍니다.
- **`grantEntries` 안에서 배치를 한 번 더 정하는 반복을 없앱니다.** 객체가 이미 있던 자리에서 켜지는 배열은 값을 받은 뒤에야 행이 생기기 때문에 있습니다. 빼면 정답표에서 113개, 더한 폼에서 62개가 틀립니다. 근거와 거친 실험은 [넣는 방법의 장부](records/inputs/one-owner/step-01-install-paths.md)에 있습니다.

## 2. 배치와 이름

- `structure/relive/`의 `isAdmitted`, `isEligible`, `recordFlip`은 `isLiveAt`과 `revealScope`도 씁니다. `structure/` 바로 아래로 올립니다. `entry/parkPortions.ts`는 `structure/relive.ts`만 쓰며 `structure`가 `entry`를 부르는 유일한 자리이므로 `structure/relive/`로 내립니다.
- `tuplesAgree`가 비교와 기억을 함께 합니다. 두 객체의 답을 찾거나 계산하는 부분을 내리고, 안쪽 표를 `Map`으로 바꿉니다. 표 전체를 정착의 끝에 버리므로 `WeakMap`일 까닭이 없습니다.
- `publishInactiveRoot`는 루트가 꺼질 수 있다고 읽힙니다. 루트는 꺼지지 않으므로 "아직 루트가 없음"을 말하는 이름으로 바꿉니다.

근거는 [01단계의 구조 검토](records/inputs/step-01-reviews/review-structure-round2.md) 5번, 7번과 [조건 읽기의 검토](records/inputs/step-01-reviews/review-structure-gate.md) 7번, 8번입니다. 줄 번호는 검토한 커밋의 것입니다.

## 3. 한 물음을 여러 곳이 답하는 것

[01의 마지막 구조 검토](records/inputs/step-01-reviews/review-structure-end.md) 4절입니다. 답은 바꾸지 않습니다.

- **"이 길이 닫혀 있는가"를 여섯 곳이 따로 답합니다.** `isAdmitted`, `grantEntry`, `isBelowHeldWhole`, `isClosed`, `isOpened`, `measureReach`입니다. 모델에는 `Program.reaches` 하나입니다.
- **객체를 필드와 키로 나누는 일이 다섯 함수에 있습니다.** `installObjectValue`, `receiveObject`, `divideRecord`, `keepWhole`, `grantField`입니다. `placePortion`의 짝(`own`, `field`)이 가장 일반적인 모양이므로, 나머지는 짝을 만들고 놓는 일은 한 곳이 합니다. 1번과 함께 합니다.
- **`grantField`가 바뀔 까닭이 다섯입니다.** 값을 고르고, 순환하는 기본값을 거르고, 보고를 남기고, `null`을 되돌리고, 기록을 나눕니다.
- **객체가 없던 자리에 객체가 오는 일의 이름이 넷입니다.** `isReceived`, `isArriving`, `arrivals`, `written`입니다. `loaded`는 "나눌 기록"인데 불러온 것으로 읽힙니다.
- **`installRows`가 `stored`를 바꿨다가 되돌립니다.** 원본을 건드리지 않고 행만 놓는 길이 필요합니다.

## 4. 검사의 코드

- 모델 도구는 순환을 증명하지 않고 파동 24개와 64개의 두 한도로 짐작합니다(`model-worker.mjs`). 파동은 앞의 프레임만으로 정해지므로, 같은 프레임이 다시 나오는지 견주면 둘째 한도와 60초 제한이 필요 없습니다.
- `compareStep.ts`의 `runSettled`는 첫 실패만 확인하고 돌아갑니다. 03에서 참조 구현과 함께 지우지 않으면, 같은 입력의 다른 실패와 타입 충돌도 확인하게 합니다.
- 지워도 달라지는 시험이 없던 조건의 목록이 [판정의 검토](records/inputs/step-01-reviews/review-soundness-gate.md) 3절에 있습니다. 컴파일에 관한 것은 `bindDirectGate`의 `ancestors.push(at)`만 남아 있고, 그 함수를 고치는 [02의 설계](../02-gates-with-injection-and-recursion/DESIGN.md) 7절에서 봅니다. 여기서는 `observeFormula.ts`의 입력 재사용과 `!isRetry`, `collectInactiveChanges.ts`의 첫 루트 분기를 봅니다.
- 되돌리기 검사의 `keepDefinitions.ts`, `captureNotes.ts`와 `stopInputs.ts`는 함수를 둘이나 셋씩 내보내고, 안의 보조 함수가 여덟 줄을 넘습니다. 하는 일마다 파일을 나눕니다.
- `keepDefinitions.ts`는 두 입력 사이에 청사진의 표에 늘어난 노드를 모두 받아들입니다. 어느 자식 목록에도 없는 노드가 표에 더해지면 마지막 호출 뒤에만 알려 주고, 그 전에는 알리지 않습니다. 자식 목록이 닿는 노드만 받아들이게 합니다. 시험의 비교에만 쓰는 코드이므로 소비자에게 보이는 영향은 없습니다.
- 호출 수 검사(`tools/benchmarks/call-counts/counts.mts`)는 계측한 함수가 하나도 없을 때만 실패합니다. 계측 폴더를 `calculate/structures/`로 좁히면 `leaf-write`가 1,634 대신 693을 적고도 통과하므로, 재는 구간마다 대표 함수가 세어졌는지 확인하고 따로 출력하는 첫 마운트에도 같은 검사를 둡니다.

## 5. 공유 참조의 그물을 정리합니다

한 선언에 여러 길로 이르므로, 길과 조건은 나무가 아니라 그물입니다. 그물을 묻는 물음과 답을 두는 곳은 [prepare의 계약](../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)의 `shared-questions`에 있습니다. 답은 맞고, 다음은 읽고 고치기 쉽게 하는 일입니다.

- **물음마다 표를 따로 둡니다.** `shared-questions`의 물음 대부분이 같은 그물을 저마다 거슬러 오르며 자기 답을 간직합니다. 그물을 한 번 접는 함수 하나가 여럿을 대신할 수 있는지 봅니다. 답마다 간직하는 기간이 다르므로, 표에 적힌 기간을 지켜야 합니다.
- **조건을 정하는 규칙이 둘입니다.** `matchesGate`는 있는 행의 조건을, `createRowReader`는 아직 없는 행의 조건을 정합니다. 조건의 규칙을 바꾸면 둘을 함께 고쳐야 합니다. `createRowReader.ts`와 `createRankReader.ts`는 200줄이 넘어, 그물을 다루는 파일 가운데 가장 깁니다.
- **`gateWays`라는 이름이 둘입니다.** `Blueprint.gateWays`는 조건이 묻는 것으로 찾는 표이고, `CompileUnit.gateWays`는 조건이 묶인 좌표로 찾는 표입니다. 하나의 이름을 바꿉니다. `Blueprint.gateWays`는 틀을 묶는 동안에도 늘어나므로, 컴파일이 끝난 청사진이 아직 완성되지 않은 것이기도 합니다.
- **시험의 보조 함수와 시험의 수.** 스키마를 만드는 `refer`, `use`, `when`이 시험 파일마다 따로 있습니다. `absentRows.test.ts`는 47개, `reportOrder.test.ts`는 170개를 실행하여 검증 기록의 한도인 32개를 넘습니다. 표에서 만드는 시험이므로 나눌지, 한도의 예외로 적을지 정합니다.

바꿀 때는 `severalWays`, `writtenOut`, `sharedTargets`, `templatePlaces`, `reportOrder`, `absentRows`로 값과 순서를, `levelsOfWays`, `growthOfWays`, `multipliedWays`, `turnedConditions`로 비용을 확인합니다. 순서에 관한 주장은 재귀가 있는 모든 표에서 확인합니다. 결함이 나온 표만 보고 고친 것이 `always-true`와 `open-alternatives`에서 337개를 틀리게 한 적이 있습니다.

## 6. 구조 검토에서 남은 것

02의 [구조 검토](../02-gates-with-injection-and-recursion/records/inputs/reviews/structure.md)에서 고치지 않은 지적입니다. 번호는 그 문서의 것이고, 본문의 줄 번호는 검토한 커밋의 것입니다. 20부터 29까지는 7번에, 31부터 34까지는 [05로 넘어온 일](../05-speed/CARRIED-OVER.md#일을-덜기만-하는-조건에-수와-대조를-남깁니다)에 있습니다.

- **지적 7.** 숨은 이름이 누구의 것이고 어떤 값을 지켜야 하는지를 `takesProposal`과 `protectRecord`가 따로 정합니다. 이름이 없는 것과 값이 없는 것을 섞을 수 있습니다. 자기 이름인지 먼저 확인하는 함수 하나를 함께 씁니다.
- **지적 19.** `readHolder.ts`의 `HeldPlace`는 그 파일만 쓰는데 내보냅니다. 같은 지적의 나머지 이름은 정리했습니다.
- **지적 39와 40.** `settle/DETAIL.md`와 `settle/wave/DETAIL.md`의 설명이 코드와 어긋나거나 같은 결정을 두 번 적습니다. 지적마다 남길 문서와 다른 문서에서 옮길 사실이 있습니다. 02가 두 문서를 여러 번 고쳤으므로, 지적한 문장이 아직 있는지부터 봅니다.

## 7. 한 규칙을 고칠 때 함께 기억할 것이 많은 함수를 나눕니다

02를 닫기 전의 구조 검토가 꼽은 함수입니다. 규칙 하나를 바꾸려는 사람이 머릿속에 두어야 하는 결정의 수로 골랐습니다. 이름이 있는 함수는 일을 차례로 부르는 자리로 남기고, 떼어 낸 것은 그 아래에 둡니다. 나눌 자리는 코드를 읽고 고른 것이라 나누면서 다시 봅니다. 경로는 `calculate/processes/`에서 시작하며, 마지막 줄만 `compile/`에서 시작합니다.

| 함수 | 고칠 때 틀리기 쉬운 까닭 | 나눌 자리 |
| --- | --- | --- |
| `prepare/utils/compileGraph/utils/bindTemplateRoot.ts` | 틀을 구분하는 열쇠를 만드는 반복이 질문을 만들고, 첫 길과 마지막 길을 서로 다른 목적으로 고르고, 다시 묶을 표까지 채웁니다. 열쇠만 줄이려다 묶이는 선언이 바뀝니다. | 묶은 선언과 그것을 설명하는 값을 한 번에 만들고, 열쇠는 그 설명과 배치 순서만으로 만듭니다. 열쇠를 만드는 동안에는 질문도 표도 바꾸지 않습니다. |
| `settle/wave/utils/install/proposal/stepInto.ts` | 자리를 찾는 함수가 그 자리의 고침을 바꾸고, 닫힌 속성을 열고, 필드와 컨테이너 가운데 누구의 것인지도 정합니다. 없는 행, 통째 값과 이미 있는 고침이 저마다 다르게 끝납니다. | 지금의 컨테이너와 배치를 정하는 일을, 속성을 열고 이름이나 행의 고침을 적는 일과 나눕니다. "없음"과 "통째 값"은 다른 결과로 둡니다. |
| `settle/wave/utils/entry/grantField.ts` | 읽을 값을 고르기 전에 맡아 둔 쓰기를 꺼내 쓰고, 기본값을 가리고, 기록하고, 숨은 몫을 나눕니다. 순서를 바꾸면 숨은 자식이 지워지거나 행이 두 번 제안됩니다. 3번의 넷째 항목과 같은 함수입니다. | 값을 정하는 함수가 고른 값, 가져간 쓰기와 기본값의 결과를 돌려주게 합니다. 기록과 객체나 배열에 미치는 일은 그 뒤에 한 번만 합니다. |
| `settle/operate/utils/runOperation.ts` | 입력마다 표시와 수명 목록의 다른 일부를 바꿉니다. 처음 도착, 달라지지 않은 입력과 나중의 자리 옮김이 같은 변수를 함께 씁니다. | 입력의 종류에 따라 갈라지는 부분이 한 결과를 돌려주게 합니다. 수명을 맞추고 범위를 만드는 일은 부르는 쪽에 두고, 처음의 연산 번호를 씁니다. |
| `settle/operate/utils/inputs/merge/collectMergeWrites.ts` | 이름 하나가 보이는 쓰기 하나와 숨은 쓰기 여럿을 만들 수 있습니다. 덮을지 더 내려갈지는 그 이름을 어느 배치가 가지는지에 달려 있습니다. | 이름이 선언되지 않은 키인지, 켜진 필드인지, 가상 그룹인지를 먼저 정한 뒤에 몫을 모읍니다. 없는 컨테이너를 바꾸는 일은 바깥에 둡니다. |
| `settle/collect/utils/inactive/readInactiveWork.ts` | 이름은 읽기인데 도착, 순서 바뀜, 켜고 꺼짐, 숨은 쓰기와 자리 옮김의 길을 모두 예약합니다. 저마다 살아 있는지를 다른 근거로 봅니다. | 후보와 자리 옮김의 길을, 숨은 원본과 켜고 꺼짐의 길과 나눕니다. 끝난 출현을 빼는 때를 포함해, 받아들이는 기준에 이름을 붙입니다. |
| `settle/collect/utils/collectOutcome.ts` | 결과를 만들면서 읽기의 보관도 바꾸고, 앞의 수명과 견주고, 원인을 붙이고, 충돌의 순서를 정합니다. 보관을 바꾸는 때를 옮기면 보고가 다른 선언을 가리킬 수 있습니다. | 앞의 읽기와 지금의 읽기를 짝으로 잡고, 그 짝에서 바뀐 것을 가린 뒤, 보관을 한 번에 바꾸고 나서 보고의 순서를 정합니다. |
| `settle/commit/utils/rebuildOutputs.ts` | `repairOutput`의 세 결과가 참조를 이어 쓰는 일, 정착의 사본과 기록하는 게시에 모두 걸려 있습니다. 게시가 일찍 끝나도 정착의 사본은 맞추어야 합니다. | 고친 출력을 이어 쓸지 바꿀지 정하는 일과 독자의 사본을 고치는 일을 떼어 냅니다. 게시의 비교, 잘린 행의 알림과 기록은 지금의 순서대로 함께 둡니다. |
| `effectiveSchema/utils/apply/applySchemaContribution.ts` | 키워드를 나누어 주면서 필수 이름의 중복을 없애고, `allOf`를 잇고, 소유를 적고, 표시 설정이 겹쳤는지도 봅니다. 목록을 받는 키워드를 더할 때 호출자의 배열을 그대로 나누어 쓰기 쉽습니다. | `required`와 `allOf`가 쓰는 합치기와 소유한 배열을 두는 일을 떼어 냅니다. 둘의 순서와 중복 규칙은 다르므로 드러나게 적습니다. |
