# isClose — 부동소수점 근접 비교

## Purpose

이진 부동소수점 반올림 오차를 흡수해 두 수의 근접 동등성을 판별한다. 큰 수의 상대 오차와 `0` 근처의 절대 오차를 단일 공식으로 함께 처리하고, 수치 수렴 검사에서 `NaN`을 동등하게 취급하기 위해 `===`와 다른 동치 규칙을 제공한다.

## Conventions

- 허용 오차 기본값 `epsilon`은 `1e-8`이다.
- `max(|left|, |right|, 1)`의 하한 `1`로 `0` 근처 절대 오차 fallback을 보장한다.
- `left === right` 및 양쪽 `NaN`을 유한성 검사보다 먼저 처리한다.

## Boundaries

### Always do

- 상대 오차와 절대 오차를 결합한 단일 공식 `|left - right| <= epsilon * max(|left|, |right|, 1)`을 유지한다.
- `NaN`끼리는 `true`, 부호가 다른 `Infinity`는 `false`로 판정하는 특수값 규칙을 지킨다.

### Ask first

- 기본 `epsilon`(`1e-8`)이나 결합 오차 공식을 변경하는 수정
- `NaN === NaN` 동치 규칙을 `false`로 바꾸는 수정

### Never do

- `max(..., 1)`의 하한 `1`을 제거해 `0` 근처 비교가 상대 오차만으로 깨지게 만들지 않는다.
- 두 번째 인자와 세 번째 인자(`epsilon`)의 의미나 기본값을 바꾸지 않는다.
