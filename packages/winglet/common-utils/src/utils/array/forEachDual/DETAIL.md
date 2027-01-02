# forEachDual contract

## Requirements

- 두 입력 배열 중 더 긴 배열의 길이만큼 인덱스 `0`부터 순회하며, 반환값 없이 콜백만 호출한다.
- 콜백이 정확히 `false`를 반환할 때만 순회를 중단하고, 그 외 반환값(`undefined` 포함)은 계속 진행한다.

## API Contracts

- `forEachDual(array1, array2, callback)`: `i < Math.max(array1.length, array2.length)` 범위에서 범위를 벗어난 배열의 항목은 `undefined`로 전달해 `callback(item1, item2, i, array1, array2)`를 호출한다.
- 콜백의 네 번째·다섯 번째 인자로 전달되는 `array1`, `array2`는 타입상 `readonly`이지만 런타임에서는 호출자 배열의 원본 참조다.

## Acceptance Criteria

### forEachDual — 이 문서의 요구와 API 계약

- 두 입력 배열 중 더 긴 배열의 길이만큼 인덱스 `0`부터 순회하며, 반환값 없이 콜백만 호출한다.
- 콜백이 정확히 `false`를 반환할 때만 순회를 중단하고, 그 외 반환값(`undefined` 포함)은 계속 진행한다.
- `forEachDual(array1, array2, callback)`: `i < Math.max(array1.length, array2.length)` 범위에서 범위를 벗어난 배열의 항목은 `undefined`로 전달해 `callback(item1, item2, i, array1, array2)`를 호출한다.
- 콜백의 네 번째·다섯 번째 인자로 전달되는 `array1`, `array2`는 타입상 `readonly`이지만 런타임에서는 호출자 배열의 원본 참조다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

이중 순회 길이 기준, 범위 밖 대체값 또는 조기 종료 계약이 바뀔 때 갱신합니다.
