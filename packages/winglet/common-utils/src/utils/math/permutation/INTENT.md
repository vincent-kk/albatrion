# permutation — 순열 수 계산

## Purpose

`n! / (n - r)!` 전체 계승 나눗셈에서 발생하는 불필요한 오버플로와 곱셈 비용을 피하면서 순서를 고려한 선택 수 `P(n, r)`을 `O(r)` 반복 곱셈으로 계산한다.

## Conventions

- 음수·비정수·`±Infinity`·`NaN` 입력에는 고정 메시지 `Error`를 던진다.
- `r > n`이면 `0`, `r === 0`이면 `1`을 반환한다.

## Boundaries

### Always do

- `n`부터 `n - r + 1`까지 직접 곱하는 `O(r)` 반복 구현과 무상태 연산을 유지한다.

### Ask first

- `Number.MAX_SAFE_INTEGER` 초과 시 `BigInt` 전환 또는 오버플로 예외 도입

### Never do

- `factorial(n) / factorial(n - r)`로 구현해 `n > 170`에서 `Infinity / Infinity === NaN`이 되게 만들지 않는다.
- 음수·비정수 입력에 예외 대신 `0`이나 `NaN`을 반환하지 않는다.
