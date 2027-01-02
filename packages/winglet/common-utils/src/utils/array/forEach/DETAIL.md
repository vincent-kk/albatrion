# forEach contract

## Requirements

- 입력 배열을 자체적으로 변형하지 않고 반환값 없이 콜백만 호출한다.
- 콜백이 정확히 `false`를 반환할 때만 순회를 중단하고, `undefined`를 포함한 그 외 반환값에서는 계속 진행한다.

## API Contracts

- `forEach(array, callback)`: 인덱스 `0`부터 `array.length - 1`까지 `callback(array[i], i, array)`를 호출하며, 반환값이 `false`와 엄격 동등하면 즉시 루프를 종료한다.
- 빈 배열에서는 콜백을 호출하지 않는다.

## Acceptance Criteria

### forEach — 이 문서의 요구와 API 계약

- 입력 배열을 자체적으로 변형하지 않고 반환값 없이 콜백만 호출한다.
- 콜백이 정확히 `false`를 반환할 때만 순회를 중단하고, `undefined`를 포함한 그 외 반환값에서는 계속 진행한다.
- `forEach(array, callback)`: 인덱스 `0`부터 `array.length - 1`까지 `callback(array[i], i, array)`를 호출하며, 반환값이 `false`와 엄격 동등하면 즉시 루프를 종료한다.
- 빈 배열에서는 콜백을 호출하지 않는다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

조기 종료 판정 조건이나 콜백 인자 전달 계약이 바뀔 때 갱신합니다.
