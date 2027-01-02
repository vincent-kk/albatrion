# random contract

## Requirements

- 난수 헬퍼 3종(`getRandomString`, `getRandomNumber`, `getRandomBoolean`)은 모두 `Math.random()` 기반 비암호화 난수 생성기다.
- `getRandomString`은 지정한 진법으로 난수를 문자열화하고 `'0.'` 접두사를 제거한다(기본 진법 `32`). 인자가 길이가 아니라 진법이므로 반환 문자열 길이는 가변적이다.
- `getRandomNumber`는 `min`/`max` 양끝을 포함한 정수를 반환한다.
- `getRandomBoolean`은 `0.5` 임계값으로 `true` 또는 `false`를 반환한다.

## API Contracts

- `getRandomString(radix = 32): string` — `Math.random().toString(radix).slice(2)`를 반환한다.
- `getRandomNumber(min: number, max: number): number` — `Math.floor(Math.random() * (max - min + 1)) + min`으로 양끝 포함 정수를 반환한다.
- `getRandomBoolean(): boolean` — `Math.random() < 0.5` 결과를 반환한다.

## Acceptance Criteria

### random-helper-bounds — 난수 헬퍼의 값 범위

- `getRandomString(16)`은 16진수 문자만 포함한 문자열을 반환하고, 반복 호출 시 서로 다른 값을 만든다.
- `getRandomNumber(min, max)`는 `min`과 `max`를 포함한 범위 내 정수를 반환하며 `min === max`면 그 값을 그대로 반환한다.
- `getRandomBoolean()`은 반복 호출 시 `true`/`false`가 모두 관찰되고, 대량 반복 시 근사 균등 분포를 보인다.

## Last Updated

난수 헬퍼의 매개변수 의미(진법/범위), 기본값, 또는 생성 방식이 바뀔 때 갱신합니다.