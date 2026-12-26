# mean contract

## Requirements

- 입력 배열을 검증해 예외를 던지지 않으며, 합산은 형제 `sum` 모듈을 진입점으로 재사용한다.

## API Contracts

- `mean([])`은 `NaN`을 반환한다.
- 비어 있지 않은 배열에서는 `sum(numbers) / numbers.length`를 반환하므로 입력의 `Infinity`, `-Infinity`, `NaN`이 그대로 전파된다(`[Infinity, -Infinity]` → `NaN`).

## Acceptance Criteria

### mean-delegation-and-empty — sum 재사용과 특수값 처리

- `mean([])`은 `NaN`을 반환한다.
- `mean`은 `sum`을 재사용하며 입력에 `Infinity`/`NaN`이 있으면 그 값을 그대로 전파한다.

## Last Updated

빈 배열 반환값, `sum` 위임 구조 또는 특수값 전파 규칙이 바뀔 때 갱신합니다.
