# isOdd contract

## Requirements

- 입력을 검증하지 않고 음수 나머지 부호까지 반영한 홀수 판별 결과를 반환하며 예외를 던지지 않는다.

## API Contracts

- 양수는 `value % 2 === 1`, 0 이하의 수는 `value % 2 === -1`로 판별해 음의 홀수를 올바르게 `true`로 반환한다.
- `0`, 짝수, 소수점 숫자(`1.1`, `2.1` 등), `Infinity`, `-Infinity`, `NaN`은 모두 `false`를 반환한다.

## Last Updated

음수·소수·특수값에 대한 홀수 판별식이 바뀔 때 갱신합니다.
