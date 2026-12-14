# lcm — 최소공배수 계산

## Purpose

정수와 소수의 최소공배수를 `|left × right| / gcd(left, right)` 관계식으로 계산한다. 소수 입력의 부동소수점 오차를 줄이기 위해 내부 모듈 `countDecimals`·`constant`와 형제 `abs`·`gcd`·`maxLite`를 진입점으로 조합한다.

## Conventions

- 비유한 입력은 즉시 `NaN`, 어느 한쪽이 `0`이면 `0`을 반환한다.
- 정수 결과가 아닌 소수 결과는 `countDecimals`로 구한 `maxDecimals + 1` 자릿수로 반올림하되, `maxDecimals >= MAX_FRACTION_DIGITS`이면 `toFixed` 호출을 건너뛴다.

## Boundaries

### Always do

- `toFixed(maxDecimals + 1)`가 `MAX_FRACTION_DIGITS`(100)를 넘지 않도록 `maxDecimals >= MAX_FRACTION_DIGITS` 경계를 유지한다.
- 지수 표기로 출력되는 소수 입력(예: `1e-7`)으로 정밀도 회귀를 확인한다.

### Ask first

- `left * right` 중간 곱 오버플로를 피하기 위해 `(abs(left) / gcd(left, right)) * abs(right)` 순서로 변경하거나 `NaN` 대신 예외를 던지도록 정책을 바꾸는 변경

### Never do

- `countDecimals`나 `MAX_FRACTION_DIGITS`를 복제하지 않는다.
- `maxDecimals >= MAX_FRACTION_DIGITS` 가드를 `>`로 느슨하게 바꿔 `maxDecimals === 100`일 때 `toFixed(101)`이 `RangeError`를 던지게 만들지 않는다.
