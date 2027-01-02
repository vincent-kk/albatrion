# map contract

## Requirements

- 입력 배열을 변형하지 않고, 입력과 같은 길이·순서를 가진 새 변환 배열을 반환한다.
- 빈 배열을 전달하면 콜백을 호출하지 않고 빈 배열을 반환한다.

## API Contracts

- `map(array, callback)`: `new Array(array.length)`를 할당하고 `0`부터 `array.length - 1`까지 `callback(array[i], i, array)` 반환값으로 채운다.

## Acceptance Criteria

### map — 이 문서의 요구와 API 계약

- 입력 배열을 변형하지 않고, 입력과 같은 길이·순서를 가진 새 변환 배열을 반환한다.
- 빈 배열을 전달하면 콜백을 호출하지 않고 빈 배열을 반환한다.
- `map(array, callback)`: `new Array(array.length)`를 할당하고 `0`부터 `array.length - 1`까지 `callback(array[i], i, array)` 반환값으로 채운다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

순회 범위, 길이 보존 또는 콜백 인자 전달 계약이 바뀔 때 갱신합니다.
