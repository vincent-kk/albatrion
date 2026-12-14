# sum contract

## Requirements

- 입력 배열을 검증하지 않고 합산 결과를 반환하며 예외를 던지지 않는다.
- 형제 `mean` 모듈이 진입점을 통해 참조하는 배열 합산 계약이다.

## API Contracts

- `sum([])`은 덧셈 항등원 `0`을 반환한다.
- 일반 IEEE-754 덧셈(`+=`)만 수행하므로 긴 소수 배열에서는 부동소수점 반올림 오차가 누적될 수 있으며, 정확한 십진 합계는 호출자가 별도 스케일링을 적용해야 한다.
- 입력에 `Infinity`, `-Infinity`, `NaN`이 포함되면 JavaScript 산술 규칙대로 전파된다(`[Infinity, -Infinity]` → `NaN`).

## Acceptance Criteria

### sum-identity-and-propagation — 항등원과 특수값 전파

- `sum([])`은 `0`을 반환한다.
- 입력에 `Infinity`/`NaN`이 있으면 그 값을 그대로 전파한다.

## Last Updated

빈 배열 반환값, 합산 정밀도 방식(보정 합산 도입 여부) 또는 특수값 전파 규칙이 바뀔 때 갱신합니다.
