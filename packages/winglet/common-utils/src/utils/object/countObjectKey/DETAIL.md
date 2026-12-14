# countObjectKey contract

## Requirements

- 입력 객체를 변형하지 않고, 중간 배열 할당 없이 `Object.keys(object).length`와 동일한 own 열거 가능 속성 개수를 반환한다.
- `Object.create(null)` 객체와 `hasOwnProperty`가 재정의된 객체에서도 예외 없이 동작한다.

## API Contracts

- `countObjectKey(object)`: `for...in` 루프에서 `hasOwnProperty(object, key)`가 참인 키만 센다.
- 상속 속성, 비열거 속성, 심볼 속성은 개수에서 제외된다.

## Acceptance Criteria

### countObjectKey — 이 문서의 요구와 API 계약

- 입력 객체를 변형하지 않고, 중간 배열 할당 없이 `Object.keys(object).length`와 동일한 own 열거 가능 속성 개수를 반환한다.
- `Object.create(null)` 객체와 `hasOwnProperty`가 재정의된 객체에서도 예외 없이 동작한다.
- `countObjectKey(object)`: `for...in` 루프에서 `hasOwnProperty(object, key)`가 참인 키만 센다.
- 상속 속성, 비열거 속성, 심볼 속성은 개수에서 제외된다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

own 속성 판별 방식이나 집계 대상 속성 범위가 바뀔 때 갱신합니다.
