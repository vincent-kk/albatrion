# isOdd — 홀수 판별 술어

## Purpose

JavaScript의 음수 나머지 부호 규칙(`-3 % 2 === -1`)을 반영해 홀수를 판별하는 무검증 패리티 술어를 소유한다. 음의 홀수를 놓치거나 소수를 홀수로 오판하는 흔한 구현 함정을 막는다.

## Conventions

- 부호에 따라 `value > 0 ? value % 2 === 1 : value % 2 === -1`로 판별한다.
- 비정수와 비유한 입력에 예외를 던지지 않고 `false`를 반환한다.

## Boundaries

### Always do

- 음의 홀수(`-1`, `-3`)는 `true`로, 소수(`2.1`)·`±Infinity`·`NaN`은 `false`로 판별하는 계약을 유지한다.

### Ask first

- 비정수 입력에 `Error`를 던지도록 검증 정책을 바꾸는 변경

### Never do

- `value % 2 === 1`로 단순화해 음의 홀수를 `false`로 만들지 않는다.
- `value % 2 !== 0`으로 바꿔 소수(`2.1`)나 `NaN`·`±Infinity`를 `true`로 오판하게 만들지 않는다.
