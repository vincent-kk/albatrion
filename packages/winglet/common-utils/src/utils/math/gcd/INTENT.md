# gcd — 최대공약수 계산

## Purpose

정수와 소수를 모두 지원하는 최대공약수 함수를 소유한다. 유클리드 루프의 비유한 입력 무한 루프를 막고, 소수 입력을 내부 모듈 `countDecimals`·`constant`와 형제 `abs`·`maxLite`의 진입점으로 정밀하게 스케일링해 계산한다.

## Conventions

- `Number.isFinite`가 아닌 입력과 스케일링 오버플로에서는 무한 루프나 임의 값 대신 `NaN`을 반환한다.
- 두 입력이 모두 정수면 스케일링 없이 유클리드 알고리즘으로 바로 계산한다.
- 소수 입력의 자릿수 계산은 `countDecimals`, 반올림 상한은 `constant`의 `MAX_FRACTION_DIGITS`를 재사용한다.

## Boundaries

### Always do

- 지수 표기로 출력되는 소수(`1e-7`, `1e-300`)와 스케일링 오버플로(`1e308, 1.5`)를 회귀 기준으로 확인한다.
- `maxDecimals > MAX_FRACTION_DIGITS`일 때 `toFixed`를 건너뛰어 `RangeError`를 방지한다.

### Ask first

- 소수 입력을 거부하고 정수 전용으로 제한하거나 `NaN` 대신 예외를 던지도록 정책을 바꾸는 변경

### Never do

- `countDecimals`나 `MAX_FRACTION_DIGITS` 상수를 복제하지 않는다.
- 유한성 검사를 생략해 `Infinity`나 `NaN`이 유클리드 루프에 들어가게 만들지 않는다.
