# 값 변환 규칙의 차이

> 두 구현은 `parseNumber` 하나를 함께 씁니다. 규칙은 [결정 목록](../../../behavior/DECISIONS.md#입력값-수용)의 "글자를 수로 읽기"입니다.

같은 변환 규칙이 두 곳에 구현되어 있고 일부 입력에서 결과가 다릅니다. 수정하지 않았으며, [엔진 폴더 배치](../ENGINE-LAYOUT.md)와 별개의 동작 문제로 다룹니다.

## 두 구현

| 함수 | 위치 | 사용하는 곳 |
| --- | --- | --- |
| `readAcceptedValue` | `src/core/engine/foundations/utils/parse/readAcceptedValue.ts` | 유니온 입력의 초안 해석(`interpretFieldNodeDraft`), 입력이 낸 값의 표시값 판정(`readEmissionReading`) |
| `readAs` | `src/core/engine/processes/calculate/structures/state/utils/values/readAs.ts` | 계산기의 원본 읽기 |

## 실행 결과

타입 조합 63개와 값 42개를 곱한 2,646가지를 두 함수에 넣어 비교했습니다. 64가지가 다르고, 모두 아래 네 값을 `string` 없이 `number`가 있는 타입으로 읽은 경우입니다.

| 값 | `readAcceptedValue` | `readAs` |
| --- | --- | --- |
| `" 1"`, `"1 "` | `1` | `undefined` |
| `"　1"` | `1` | `undefined` |
| `"﻿1"` | `1` | `undefined` |

## 원인

`readAcceptedValue`가 쓰는 `parseNumber`는 `String.prototype.trim`으로 앞뒤를 자르므로 줄바꿈 없는 공백과 전각 공백도 제거합니다. `readAs`는 `JSON.parse`로 읽으므로 JSON이 허용하는 공백만 받습니다.

[원본의 수용 규칙](../../../../src/core/engine/DETAIL.md#value-acceptance--원본의-수용과-변환)은 `number`가 JSON 숫자 표기 전체를 읽는다고 정합니다. 이 문장대로면 `readAs`의 결과가 모델에 맞습니다. 이 판단은 문장을 읽은 것이며 참조 인터프리터로 실행해 확인하지 않았습니다.

## 남은 확인

- 유니온 입력에 이런 값을 붙여 넣었을 때 사용자에게 보이는 결과를 확인하지 않았습니다.
- 특수 공백을 받을지 정한 뒤 변환 규칙을 하나로 합칩니다.
