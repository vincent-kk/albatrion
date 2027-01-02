# clamp contract

## Requirements

- 입력 경계의 대소 관계를 검증하지 않고 계산 결과를 그대로 반환하며 예외를 던지지 않는다.

## API Contracts

- `clamp(value, min, max)`는 `min > max`여도 예외 없이 하한 검사부터 적용하고(`clamp(5, 10, 1)` → `10`), `NaN` 입력에는 `NaN`을 반환한다.
- `Infinity`와 `-Infinity` 입력도 `min`/`max` 경계와 단순 비교해 경계값으로 제한한다.

## Acceptance Criteria

### clamp — 이 문서의 요구와 API 계약

- 입력 경계의 대소 관계를 검증하지 않고 계산 결과를 그대로 반환하며 예외를 던지지 않는다.
- `clamp(value, min, max)`는 `min > max`여도 예외 없이 하한 검사부터 적용하고(`clamp(5, 10, 1)` → `10`), `NaN` 입력에는 `NaN`을 반환한다.
- `Infinity`와 `-Infinity` 입력도 `min`/`max` 경계와 단순 비교해 경계값으로 제한한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

경계 검증 정책, 하한·상한 검사 순서 또는 특수값 처리가 바뀔 때 갱신합니다.
