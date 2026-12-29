# 여러 타입을 받는 컨테이너의 거부를 푼 측정

`dd0d949462`의 사본에서 거부만 풀어 잰 결과입니다. 커밋한 코드가 아니며, 바꾼 곳은 [패치](lift-the-refusals.patch)에 있습니다. 적용된 타입이 없는 값을 통째로 보이는 변경(`d9e2ad79fc`)이 든 뒤의 엔진입니다. 여러 타입의 필드는 자신이 받지 않는 종류의 값에 배치가 필요하지 않게 되어, 앞선 [측정](../kinds-bearing/report.md)보다 훨씬 많이 맞습니다.

경계 정답표에서 엔진이 `array`, `union`, `arrayProperties`로 거부하는 폼은 1,380개입니다. 다음만 바꾸었습니다.

- 폼 전체를 보는 물음 `opensSourceRoutes`를 늘 참으로 둡니다.
- `readKindBits`가 어느 타입의 조합도 거부하지 않습니다.
- 한 주소의 타입에 객체나 배열이 있으면, 먼저 적은 컨테이너가 노드의 종류입니다(`readSelectedType`).
- `compileChildren`과 `compileTemplates`가 객체의 `items`와 배열의 `properties`를 거부하지 않고 뺍니다.

| 거부 | 맞음 | 다름 | 다른 까닭으로 거부 |
| --- | ---: | ---: | --- |
| `array` | 539 | 39 | 71, 재귀 아래의 섞인 타입 |
| `union` | 505 | 54 | 6, `options.terminal` |
| `arrayProperties` | 166 | 0 | 0 |

다른 93개의 이름은 [still-wrong.txt](still-wrong.txt)에 있고, 폼과 모델의 답은 그 이름으로 정답표에 있습니다. 출처마다 가장 작은 폼은 다음과 같습니다.

| 출처 | 다른 폼 | 가장 작은 폼 |
| --- | ---: | --- |
| `mixed-alternatives` | 54 | `mixed-alternatives/485` |
| `target-names` | 16 | `target-names/union/piece/root/list/nothing/t/write` |
| `shared-02` | 12 | `shared-02/inside/p/mixed/none/1/load` |
| `snapshot-review` | 4 | `snapshot-review/moved-types/83` |
| `wake-review` | 4 | `wake-review/review 875` |
| `structure-review` | 2 | `structure-review/kind-default-in-step` |
| `recursive-positions` | 1 | `recursive-positions/route-/r/0/0/v + 1-false` |

`nested-kinds`의 "object and list" 35개, `conditional-types` 24개와 `implied-beside-types` 24개는 모두 맞습니다.

읽기만 하고 실행하지 않은 것은 시험 묶음, 지금 열리는 폼과 호출 수입니다.
