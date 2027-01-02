# isPrime contract

## Requirements

- 입력 유효성 실패로 예외를 던지지 않고 소수 여부만 boolean으로 반환한다.

## API Contracts

- `Number.isInteger(value)`가 아니거나 `value <= 1`이면 `false`를 반환한다(`0`, `1`, 음수, 소수, `±Infinity`, `NaN` 포함).
- `2`는 `true`, 그 밖의 짝수는 `false`이며, `3` 이상의 홀수는 `√value`까지의 홀수 약수 유무로 `O(√value)` 판별한다.

## Acceptance Criteria

### isPrime — 이 문서의 요구와 API 계약

- 입력 유효성 실패로 예외를 던지지 않고 소수 여부만 boolean으로 반환한다.
- `Number.isInteger(value)`가 아니거나 `value <= 1`이면 `false`를 반환한다(`0`, `1`, 음수, 소수, `±Infinity`, `NaN` 포함).
- `2`는 `true`, 그 밖의 짝수는 `false`이며, `3` 이상의 홀수는 `√value`까지의 홀수 약수 유무로 `O(√value)` 판별한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

입력 허용 범위, 예외 정책 또는 소수 판별 알고리즘이 바뀔 때 갱신합니다.
