# permutation contract

## Requirements

- 음수·비정수·`Infinity`·`NaN` 입력에서 고정 메시지로 `Error`를 던진다.
- 전체 팩토리얼을 구하지 않고 `r`회 반복 곱셈으로 계산한다.

## API Contracts

- `permutation(n, r)`은 `!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0`일 때 `'Permutation is only defined for non-negative integers'`를 던진다.
- `r > n`이면 `0`, `r === 0`이면 `1`을 반환한다.
- 결과는 `Number.MAX_SAFE_INTEGER` 이내에서만 정확한 정수로 유지되며, 안전 정수 범위를 넘으면 부동소수점 정밀도 손실이 발생할 수 있다.

## Acceptance Criteria

### permutation — 이 문서의 요구와 API 계약

- 음수·비정수·`Infinity`·`NaN` 입력에서 고정 메시지로 `Error`를 던진다.
- 전체 팩토리얼을 구하지 않고 `r`회 반복 곱셈으로 계산한다.
- `permutation(n, r)`은 `!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0`일 때 `'Permutation is only defined for non-negative integers'`를 던진다.
- `r > n`이면 `0`, `r === 0`이면 `1`을 반환한다.
- 결과는 `Number.MAX_SAFE_INTEGER` 이내에서만 정확한 정수로 유지되며, 안전 정수 범위를 넘으면 부동소수점 정밀도 손실이 발생할 수 있다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

입력 도메인 검증 메시지, 경계 반환값 또는 `BigInt` 지원 정책이 바뀔 때 갱신합니다.
