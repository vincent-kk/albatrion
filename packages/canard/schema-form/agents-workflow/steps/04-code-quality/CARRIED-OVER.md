# 04로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 여기의 항목은 답을 바꾸지 않습니다. 틀린 폼이 나오면 그 폼을 여는 단계의 결함 목록에 적습니다.

## 1. 한 자리의 값에 주인을 하나로 둡니다

모델은 필드의 원본(`root`)과 객체나 배열이 가진 값(`Data.keys`, `Data.slot`)을 따로 두며, 행과 객체를 다르게 다루지 않습니다. 엔진은 두 값을 한 칸에 두고 표시로 가립니다. 행의 값은 배열의 칸(`OccurrenceTable.ownRows`)에 따로 있고, 객체는 아직 한 칸입니다. 아래 셋은 같은 원인이므로 함께 고칩니다.

- **객체의 기록을 처음부터 나눕니다.** 그러면 `ownRecords`가 없어집니다. 두 번 시도해 폼 197개와 152개가 새로 틀렸고, 남은 원인은 [값의 자리](records/inputs/one-owner/step-01-value-places.md)에 있습니다. 그때 바꾼 내용은 [기록 나누기](records/inputs/one-owner/own-records.patch)와 [`received`를 `loaded`에 합치기](records/inputs/one-owner/received.patch)에 있습니다.
- **다시 만들 출력을 손으로 알리지 않습니다.** `markChanged`를 부르는 곳이 열일곱입니다. `divideRecord`와 `holdOwnRow`의 둘은 주인이 정해질 때까지만 보이던 값이 사라지는 것을 알립니다. 빠뜨리면 조건이 옛 값을 읽어 필드가 잘못 켜집니다. 조건의 독자는 이미 바뀐 자리를 스냅숏과 견주어 찾으므로(`staleOccurrences`), 출력도 같은 규칙에서 나오게 합니다. 지금의 목록은 `items`, `members`, `kind`와 `work.rows`의 변화를 담지 않고 `markChanged`는 커밋과 처리기도 맡으므로, 객체의 기록을 나눈 뒤에 원인별 변경 기록으로 합칩니다. 순서와 함정은 [자리 읽기의 검토](../05-speed/records/inputs/position-reads/report.md)의 "Can one journal replace the output notices?"에 있습니다. 특히 게시가 쓴 `solved`를 다시 원인으로 삼지 않고, 자식의 출력 설정이 바뀌면 자식의 값이 같아도 부모를 다시 만들며, 최종 출력만이 아니라 파동마다 전체를 다시 만든 것과 견줍니다.
- **`grantEntries` 안에서 배치를 한 번 더 정하는 반복을 없앱니다.** 객체가 이미 있던 자리에서 켜지는 배열은 값을 받은 뒤에야 행이 생기기 때문에 있습니다. 빼면 정답표에서 113개, 더한 폼에서 62개가 틀립니다. 근거와 거친 실험은 [넣는 방법의 장부](records/inputs/one-owner/step-01-install-paths.md)에 있습니다.

## 2. 배치와 이름

- `structure/relive/`의 `isAdmitted`, `isEligible`, `recordFlip`은 `isLiveAt`과 `revealScope`도 씁니다. `structure/` 바로 아래로 올립니다. `entry/parkPortions.ts`는 `structure/relive.ts`만 쓰며 `structure`가 `entry`를 부르는 유일한 자리이므로 `structure/relive/`로 내립니다.
- `tuplesAgree`가 비교와 기억을 함께 합니다. 두 객체의 답을 찾거나 계산하는 부분을 내리고, 안쪽 표를 `Map`으로 바꿉니다. 표 전체를 정착의 끝에 버리므로 `WeakMap`일 까닭이 없습니다.
- `takePortion.ts`는 안에서만 쓰는 `takePortion`도 내보냅니다. 밖에서 부르는 것은 `takeRow` 하나이므로, 파일 이름을 그것으로 바꾸고 다른 하나는 내보내지 않습니다.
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
