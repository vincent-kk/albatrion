# chunk contract

## Requirements

- 양의 정수 크기로 배열을 앞에서부터 균등 분할하되, 나누어떨어지지 않으면 마지막 청크에 남은 원소만 담는다.
- 유효하지 않은 크기 입력에도 예외를 던지지 않고 정의된 대체 동작으로 응답한다.

## API Contracts

- `chunk(array, size)`: `size`가 `filter`의 `isInteger` 판별 기준으로 유효한 양의 정수(`>= 1`)가 아니면 원본 전체를 담은 청크 하나(`[array]`)를 반환한다.
- 빈 배열에 유효한 `size`를 전달하면 `[]`를 반환한다.

## Acceptance Criteria

### chunk-size-guard — chunk 크기 가드

- `size`가 소수(2.5)·음수(-1)·0이면 모두 원본 배열 전체를 담은 단일 청크 `[array]`를 반환하고 예외를 던지지 않는다.
- 유효한 `size`에서는 마지막 청크가 나머지 원소만 담아도 청크 개수·내용이 정확하다.

## Last Updated

청크 크기 가드 또는 분할·대체 반환 계약이 바뀔 때 갱신합니다.
