# 합치지 않은 청사진 함수 두 쌍

`blueprintInput`을 없애면서 청사진 쪽과 겹치는 구현을 같은 입력으로 실행해 비교했습니다. 아래 두 쌍은 결과가 달라 그대로 두었습니다. Vincent의 결정은 구조를 바꾸는 동안 기능을 바꾸지 않는 것입니다. 합치려면 먼저 어느 동작이 맞는지 정해야 합니다.

## 조각이 자식을 선언하는지 판정

- `readAddressedDeclarations.ts`의 `declaresChild`와 `readStoredChildEdge`입니다. 둘 다 `processes/compile/utils`에 있습니다.
- 빈칸이 있는 튜플(`prefixItems: [ , { type: 'string' }]`)의 빈 자리에서만 다릅니다. `declaresChild`는 선언한 자리로 보고 `readStoredChildEdge`는 선언하지 않은 자리로 봅니다.
- JSON으로는 이런 스키마를 만들 수 없고 JavaScript 객체로만 만들 수 있습니다. 나머지 입력 8,163개에서는 같았습니다.

## 식이 읽는 경로의 해석

- `prepare`의 `readExpressionReads`와 `helpers/jsonPointer`의 `resolvePointer`입니다. 이름과 연산자를 나누는 해석은 `parsePointer` 하나를 함께 씁니다. 아래는 남은 차이입니다.

| 경로 | 식이 읽는 것 | `resolvePointer` |
| --- | --- | --- |
| `/a/` | `/a` | 끝에 빈 이름이 있는 `/a/` |
| `/`, `#/` | 폼 전체 | 이름이 빈 필드 |
| `@/a` | 컨텍스트 전체 | 호스트 아래의 속성 `@`와 `a` |

엔진을 바꾸기 전(`archive/settlement-engine-before-rebuild`)에는 식의 `/`와 `#/`도 이름이 빈 필드를 읽었습니다.

`/a/../b`와 `/a/./b`는 두 함수가 모두 `/b`와 `/a/b`로 읽습니다. 폼으로 실행해도 계산식, 조건과 `watch`가 그 필드의 값을 읽고 거부하지 않습니다. 엔진을 바꾸기 전에도 같았습니다.
