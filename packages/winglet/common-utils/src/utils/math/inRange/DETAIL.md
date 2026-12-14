# inRange contract

## Requirements

- 입력 경계를 검증하지 않고 boolean 판별 결과만 반환하며 예외를 던지지 않는다.

## API Contracts

- `inRange(value, min, max)`는 `min`/`max` 순서를 검증하지 않고 양쪽 경계값을 포함한다.
- `min > max`인 구간이나 `NaN`이 하나라도 포함된 비교는 모두 `false`를 반환한다.

## Last Updated

경계 포함 여부, 경계 순서 검증 정책 또는 특수값 비교 규칙이 바뀔 때 갱신합니다.
