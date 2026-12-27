# 02로 넘어온 일

앞 단계가 일하다 찾은 것 가운데 이 단계에서 할 일입니다. 단계를 시작할 때 먼저 읽고, 끝낸 항목은 지웁니다. 닫을 때 비어 있어야 합니다. 틀린 값을 내는 결함은 여기가 아니라 [미룬 결함](KNOWN-DEFECTS.md)에 적습니다.

## 재귀 속성을 지나 배열의 자리를 읽는 식을 엽니다

지금은 이 단계가 열 때까지 `ref`로 거부합니다. 거부만 풀면 네 가지가 틀립니다. 원인마다 가장 작은 폼과 모델의 답은 [smallest](records/inputs/recursive-positions/smallest.answers.jsonl)에 있고, 같은 폴더의 `sibling`(96개), `anchors`(18개), `targeted`가 모양을 넓힌 폼입니다. 고치는 방법은 [자리 읽기의 검토](../05-speed/records/inputs/position-reads/report.md)의 1, 2, 3, 5번에 있습니다.

| 폼 | 원인 |
| --- | --- |
| `recursive/relative-position` | `resolveRead`가 상대 위치를 `bindRecursiveRead`보다 먼저 바깥의 정적 셀에 잇고, 재귀 템플릿에서 그 좌표를 다시 씁니다. 안쪽 행이 바깥 배열을 읽습니다. |
| `recursive/shell-then-position` | `expandPropertyRegion`이 셀의 값은 다시 읽게 하지만, 지나온 자리의 구독은 다시 묶지 않습니다. |
| `recursive/trimmed-position` | `markTrimmedPositions`가 재귀 속성 아래를 펴지 않아, 끝을 자르는 배열의 출력을 보지 않습니다. 같은 까닭으로 `(/rows/0/next/items).length`는 식이 실패합니다. |
| `recursive/row-inserted-before` | 재귀를 먼저 지나는 경로의 동적 독자가 마지막 대상만 구독해, 앞에 행이 끼어들거나 빠지는 것을 놓칩니다. 이 폼은 거부하지 않고 열려 있어 [미룬 결함](KNOWN-DEFECTS.md)이기도 합니다. |

상대 위치를 `bindRecursiveRead`에 넘기기만 하면 넷째 원인에 걸립니다. 상대 경로는 실제로 놓인 자리에서 오르고, 남은 경로를 **그 배열의 인스턴스**에 묶고, 재귀를 지나는 경로도 지나는 위치마다 구독해야 합니다. 이미 펴진 재귀만 시험하면 둘째 원인이 보이지 않습니다.

## 객체를 통째로 주는 처리기를 판정할 폼

`controls.inject`를 열 때 씁니다. [생성기](records/inputs/give-object/give-object.mjs)가 폼 2,000개를 만들고, [ask.mjs](records/inputs/give-object/ask.mjs)가 모델의 답을 받습니다. 모델이 답하는 것은 1,787개입니다.

- `compileGraph.ts`의 거부 한 줄을 지우고 `compileRoot(input, true, features.hasInjection)`을 부르면 1,361개가 열리고 71개가 틀립니다. 71개의 원인은 보지 않았습니다.
- 처리기가 준 객체를 입력이 가져온 객체처럼 첫 배치로 읽게 하면 255개가 틀립니다. 첫 배치는 입력만의 것입니다. `installObjectValue`의 `writer === 'input'`은 이 까닭으로 남아 있습니다.

## 컴파일 경로를 합칠 때 함께 볼 것

- `needsSelection`, `hasUnsharedGate`, `readGateAncestor`는 "상속한 조건이 선택으로 정하는 조상에 적혀 있는가"라는 한 물음에 셋이 나누어 답합니다. 정답표의 폼에서는 셋의 답이 다른 일이 없었습니다. 그룹, 주입과 재귀를 연 뒤에도 같은지 확인하고 하나로 합칩니다.
- `readContributionFeature.ts`의 `fixedInjections && authoredGate`는 참이 될 수 없습니다. 지우고, 별칭 `innerContribution`도 함께 지웁니다.
- 지워도 달라지는 시험이 없던 조건이 있습니다: `hasUnsharedGate.ts`의 `climbSteps > 0`, `compileRoot.ts`의 `bindGateArgumentReads` 호출, `bindDirectGate.ts`의 `ancestors.push`입니다. 필요한 폼을 찾아 시험을 더하거나 지웁니다. 근거는 [판정의 검토](../04-code-quality/records/inputs/step-01-reviews/review-soundness-gate.md) 3절입니다.
