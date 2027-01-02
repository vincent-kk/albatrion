# max contract

## Requirements

- 입력을 검증하지 않고 단일 패스로 최대값을 반환하며 예외를 던지지 않는다.
- 통계 형제 `range`가 진입점을 통해 재사용한다.

## API Contracts

- `max(numbers)`는 배열의 첫 요소를 초기값으로 순회 비교한다 — 이후 요소의 `NaN`은 비교가 항상 false가 되어 무시되지만 첫 요소가 `NaN`이면 그대로 유지된다(`Math.max`와 다른 위치 의존적 동작).
- 빈 배열에는 `-Infinity`를 반환한다.

## Acceptance Criteria

### max-single-pass — 단일 패스 최대값 탐색

- `max`는 빈 배열에 `-Infinity`를 반환하고 10,000개 요소 배열에서도 단일 패스로 정확한 값을 낸다.
- `[NaN, 1, 2]`는 `NaN`, `[1, NaN, 2]`는 `2`를 반환한다.

## Last Updated

빈 배열 반환값, `NaN` 위치 의존 비교 규칙 또는 순회 방식이 바뀔 때 갱신합니다.
