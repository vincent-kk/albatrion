# range contract

## Requirements

- 입력 배열을 검증해 예외를 던지지 않으며, 형제 `max`·`min` 모듈을 진입점으로 재사용해 최대값과 최소값의 차이를 반환한다.

## API Contracts

- `range([])`은 `NaN`을 반환한다.
- 비어 있지 않은 배열에서는 `max(numbers) - min(numbers)`를 반환하며 단일 요소·동일 요소 배열은 `0`, `Infinity`·`NaN` 입력은 산술 결과 그대로 전파된다(`[NaN, 1, 2]` → `NaN`, `[-Infinity, Infinity]` → `Infinity`).
- 수열 생성기가 아니라 통계적 산포(spread)를 반환한다.

## Acceptance Criteria

### range-spread — 산포 계산과 특수값 전파

- `range([])`은 `NaN`을 반환한다.
- `range`는 `max`/`min`을 재사용하며 입력에 `Infinity`/`NaN`이 있으면 그 값을 그대로 전파한다.

## Last Updated

빈 배열 반환값, `max`/`min` 위임 구조 또는 특수값 전파 규칙이 바뀔 때 갱신합니다.
