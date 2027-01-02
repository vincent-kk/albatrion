# getFirstKey contract

## Requirements

- 입력 객체를 변형하지 않고 전체 키 배열을 만들지 않은 채 첫 번째 열거 가능 키를 반환한다.

## API Contracts

- `getFirstKey(object)`: `for...in` 루프에서 가장 먼저 만나는 열거 가능 문자열 키를 즉시 반환하며, 열거 가능 속성이 없으면 `undefined`를 반환한다.
- `for...in` 의미론을 따르므로 상속된 열거 가능 속성도 반환될 수 있고, 심볼 키는 조회 대상이 아니다.

## Acceptance Criteria

### getFirstKey — 이 문서의 요구와 API 계약

- 입력 객체를 변형하지 않고 전체 키 배열을 만들지 않은 채 첫 번째 열거 가능 키를 반환한다.
- `getFirstKey(object)`: `for...in` 루프에서 가장 먼저 만나는 열거 가능 문자열 키를 즉시 반환하며, 열거 가능 속성이 없으면 `undefined`를 반환한다.
- `for...in` 의미론을 따르므로 상속된 열거 가능 속성도 반환될 수 있고, 심볼 키는 조회 대상이 아니다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

상속 키 포함 여부, 반환값 또는 조기 종료 방식이 바뀔 때 갱신합니다.
