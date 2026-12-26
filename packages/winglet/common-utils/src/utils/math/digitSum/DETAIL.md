# digitSum contract

## Requirements

- 정수만 허용하며 비정수·`Infinity`·`NaN` 입력에서 고정 메시지로 `Error`를 던진다.
- 음수를 절대값으로 취급해 음이 아닌 자릿수 합을 반환한다.

## API Contracts

- `digitSum(value)`는 `!Number.isInteger(value)`일 때 `'digitSum is only defined for integers'`를 던진다.
- 형제 `abs` 진입점으로 절대값을 취한 뒤 `0`이 될 때까지 10으로 나눈 나머지를 누적하므로 `digitSum(-123) === digitSum(123)`이다.
- `Number.MAX_SAFE_INTEGER`를 초과하는 정수는 `Number` 표현에서 이미 자릿수 정보를 잃었을 수 있으므로 저장된 숫자 값 기준으로 합산한다.

## Acceptance Criteria

### digit-sum-domain — 음수 절대값 처리와 정수 도메인 강제

- `digitSum`은 음수를 절대값으로 취급하고 비정수·`±Infinity`·`NaN` 입력에 예외를 던진다.

## Last Updated

음수 처리 규칙, 정수 도메인 예외 또는 안전 정수 초과 처리 정책이 바뀔 때 갱신합니다.
