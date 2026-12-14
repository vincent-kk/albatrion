# forEachReverse contract

## Requirements

- 입력 배열을 복사하거나 뒤집지 않고 끝 인덱스에서 `0`까지 역순으로 방문한다.
- 콜백이 정확히 `false`를 반환할 때만 순회를 중단하고, 그 외 반환값(`undefined` 포함)은 계속 진행한다.

## API Contracts

- `forEachReverse(array, callback)`: `i = array.length - 1`부터 `0`까지 감소하며 `callback(array[i], i, array)`를 호출한다.
- 콜백의 세 번째 인자 `array`는 타입상 `readonly`이지만 런타임에서는 호출자 배열의 원본 참조다.

## Acceptance Criteria

### forEachReverse — 이 문서의 요구와 API 계약

- 입력 배열을 복사하거나 뒤집지 않고 끝 인덱스에서 `0`까지 역순으로 방문한다.
- 콜백이 정확히 `false`를 반환할 때만 순회를 중단하고, 그 외 반환값(`undefined` 포함)은 계속 진행한다.
- `forEachReverse(array, callback)`: `i = array.length - 1`부터 `0`까지 감소하며 `callback(array[i], i, array)`를 호출한다.
- 콜백의 세 번째 인자 `array`는 타입상 `readonly`이지만 런타임에서는 호출자 배열의 원본 참조다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

역순 인덱스 전달 규칙 또는 조기 종료 판정 계약이 바뀔 때 갱신합니다.
