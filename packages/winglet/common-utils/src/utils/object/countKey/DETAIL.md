# countKey contract

## Requirements

- 입력 객체를 변형하지 않고 중간 배열 할당 없이 열거 가능 속성 개수를 반환한다.
- own 속성만 세는 `countObjectKey`와 달리 프로토타입 체인의 상속 열거 가능 속성도 개수에 포함한다.

## API Contracts

- `countKey(object)`: `for...in` 루프로 own 및 상속 열거 가능 문자열 속성의 총 개수를 센다.
- 비열거 속성과 심볼 속성은 포함하지 않으며, `Object.create(null)` 객체에서도 정상 동작한다.

## Acceptance Criteria

### countKey — 이 문서의 요구와 API 계약

- 입력 객체를 변형하지 않고 중간 배열 할당 없이 열거 가능 속성 개수를 반환한다.
- own 속성만 세는 `countObjectKey`와 달리 프로토타입 체인의 상속 열거 가능 속성도 개수에 포함한다.
- `countKey(object)`: `for...in` 루프로 own 및 상속 열거 가능 문자열 속성의 총 개수를 센다.
- 비열거 속성과 심볼 속성은 포함하지 않으며, `Object.create(null)` 객체에서도 정상 동작한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

상속 속성 포함 범위 또는 비할당 순회 계약이 바뀔 때 갱신합니다.
