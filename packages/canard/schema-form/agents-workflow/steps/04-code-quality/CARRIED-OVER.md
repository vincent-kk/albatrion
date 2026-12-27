# 04로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 여기의 항목은 답을 바꾸지 않습니다. 틀린 폼이 나오면 그 폼을 여는 단계의 결함 목록에 적습니다.

## 1. 한 자리의 값에 주인을 하나로 둡니다

모델은 필드의 원본(`root`)과 객체나 배열이 가진 값(`Data.keys`, `Data.slot`)을 따로 두며, 행과 객체를 다르게 다루지 않습니다. 엔진은 두 값을 한 칸에 두고 표시로 가립니다. 아래 넷은 같은 원인이므로 함께 고칩니다.

- **행의 값을 자기 칸(`held`)에 둡니다.** 표시 `ownRows`와, 주인이 정해지기 전의 행을 알리는 `work.rows`의 뜻이 없어집니다. 준비한 [패치](records/inputs/one-owner/rows-on-front-3.patch)와 [옮길 때 달라질 곳](records/inputs/one-owner/step-01-rows-move.md)이 있습니다. 이것이 없어서 틀리는 폼은 없습니다.
- **객체의 기록을 처음부터 나눕니다.** 그러면 `ownRecords`가 없어집니다. 두 번 시도해 폼 197개와 152개가 새로 틀렸고, 남은 원인은 [값의 자리](records/inputs/one-owner/step-01-value-places.md)에 있습니다.
- **다시 만들 출력을 손으로 알리지 않습니다.** `markChanged`를 부르는 곳이 열일곱입니다. `divideRecord`와 `holdOwnRows`의 둘은 주인이 정해질 때까지만 보이던 값이 사라지는 것을 알립니다. 빠뜨리면 조건이 옛 값을 읽어 필드가 잘못 켜집니다. 조건의 독자는 이미 바뀐 자리를 스냅숏과 견주어 찾으므로(`staleOccurrences`), 출력도 같은 규칙에서 나오게 합니다. 지금의 목록은 `items`, `members`, `kind`와 `work.rows`의 변화를 담지 않고 `markChanged`는 커밋과 처리기도 맡으므로, `held`를 넣은 뒤에 원인별 변경 기록으로 합칩니다. 순서와 함정은 [자리 읽기의 검토](../05-speed/records/inputs/position-reads/report.md)의 "Can one journal replace the output notices?"에 있습니다. 특히 게시가 쓴 `solved`를 다시 원인으로 삼지 않고, 자식의 출력 설정이 바뀌면 자식의 값이 같아도 부모를 다시 만들며, 최종 출력만이 아니라 파동마다 전체를 다시 만든 것과 견줍니다.
- **`grantEntries` 안에서 배치를 한 번 더 정하는 반복을 없앱니다.** 객체가 이미 있던 자리에서 켜지는 배열은 값을 받은 뒤에야 행이 생기기 때문에 있습니다. 빼면 정답표에서 113개, 더한 폼에서 62개가 틀립니다. 근거와 거친 실험은 [넣는 방법의 장부](records/inputs/one-owner/step-01-install-paths.md)에 있습니다.

## 2. 입력 하나의 기록을 한 곳에서 비웁니다

성공한 입력의 기록은 여덟 파일이 칸마다 따로 비웁니다. 칸을 더하면서 비우는 줄을 빠뜨리면 앞 입력의 일이 다음 입력에서 실행됩니다. 연산이 끝날 때 기록 전체를 새 객체로 바꾸면 비우는 줄과 `captureForm.ts`의 예외 이름 20개가 없어집니다. 02가 주입의 기록을 더하기 전에 하면 칸이 더 늘지 않으므로, 순서는 02를 시작할 때 다시 봅니다. 실험은 [원칙 검토](records/inputs/step-01-reviews/principle-audit.md)의 지적 3입니다.

## 3. 배치와 이름

- `divideLoaded/takeMatching.ts`를 쓰는 곳은 `divideLeaving`, `followLayout`, `grantEntries`이고, `isDeclaredPlace.ts`를 쓰는 곳은 `divideLoaded`뿐입니다. 둘의 자리를 바꿉니다. `takeMatching(loaded, () => true)`는 모두 꺼낸다는 뜻이므로 그 이름의 함수로 둡니다.
- `structure/relive/`의 `isAdmitted`, `isEligible`, `recordFlip`은 `isLiveAt`과 `revealScope`도 씁니다. `structure/` 바로 아래로 올립니다. `entry/parkPortions.ts`는 `structure/relive.ts`만 쓰며 `structure`가 `entry`를 부르는 유일한 자리이므로 `structure/relive/`로 내립니다.
- `tuplesAgree`가 비교와 기억을 함께 합니다. 두 객체의 답을 찾거나 계산하는 부분을 내리고, 안쪽 표를 `Map`으로 바꿉니다. 표 전체를 정착의 끝에 버리므로 `WeakMap`일 까닭이 없습니다.
- `publishInactiveRoot`는 루트가 꺼질 수 있다고 읽힙니다. 루트는 꺼지지 않으므로 "아직 루트가 없음"을 말하는 이름으로 바꿉니다.

근거는 [01단계의 구조 검토](records/inputs/step-01-reviews/review-structure-round2.md) 5번, 7번과 [조건 읽기의 검토](records/inputs/step-01-reviews/review-structure-gate.md) 7번, 8번입니다. 줄 번호는 검토한 커밋의 것입니다.

## 4. 검사의 코드

- `boundaryAnswers.workload.test.ts`의 `DEFERRED`는 폼의 이름만 고정합니다. 목록의 폼이 다른 입력이나 다른 자리에서 새로 틀려도 알 수 없으므로 입력의 번호와 자리도 고정합니다.
- 모델 도구는 순환을 증명하지 않고 파동 24개와 64개의 두 한도로 짐작합니다(`model-worker.mjs`). 파동은 앞의 프레임만으로 정해지므로, 같은 프레임이 다시 나오는지 견주면 둘째 한도와 60초 제한이 필요 없습니다.
- `compareStep.ts`의 `runSettled`는 첫 실패만 확인하고 돌아갑니다. 03에서 참조 구현과 함께 지우지 않으면, 같은 입력의 다른 실패와 타입 충돌도 확인하게 합니다.
- `growthScenarios.mts`의 `flags-read-rows-in-two-ways`와 `conditions-read-rows-in-two-ways`는 제어 이름만 다른 같은 폼입니다. 도우미 하나로 만듭니다.
- `manyRows.workload.test.ts`의 "of numbers"는 지키는 결함이 없습니다. 지우거나 지킬 것을 정합니다. `leavingValues.test.ts`의 "a value the form opens with"는 여는 일과 되돌리는 일로 나눕니다.
- 지워도 달라지는 시험이 없던 조건의 목록이 [판정의 검토](records/inputs/step-01-reviews/review-soundness-gate.md) 3절에 있습니다. 컴파일에 관한 것은 [02로 넘어온 일](../02-gates-with-injection-and-recursion/CARRIED-OVER.md)에 있고, 여기서는 `observeFormula.ts`의 입력 재사용과 `!isRetry`, `collectInactiveChanges.ts`의 첫 루트 분기를 봅니다.
