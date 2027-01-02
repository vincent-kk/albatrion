# isPrime — 소수 판별 술어

## Purpose

정수의 소수 여부를 `O(√n)` 나눗셈 검사로 판별하는 술어를 소유한다. 비정수·음수·`0`·`1`·비유한 입력에서도 예외 없이 `false`를 반환해 탐색 조건을 일관되게 유지한다.

## Conventions

- `!Number.isInteger(value) || value <= 1`은 즉시 `false`로 거르고 예외를 던지지 않는다.
- 유일한 짝수 소수 `2`를 먼저 처리한 뒤 `3`부터 `√value`까지 홀수 약수만 순회한다.

## Boundaries

### Always do

- 비정수, `1` 이하, `±Infinity`, `NaN` 입력에서 예외 없이 `false`를 반환하는 동작을 유지한다.

### Ask first

- 소수 판별 알고리즘을 확률적 판정(Miller-Rabin 등)으로 전환하거나 큰 정수(`BigInt`) 지원으로 시그니처를 넓히는 변경

### Never do

- 비정수·음수 입력에 예외를 던지도록 오류 정책을 바꾸지 않는다.
- 짝수 약수 검사를 생략할 때 `value === 2` 또는 `value % 2 === 0` 조기 분기를 제거하지 않는다.
