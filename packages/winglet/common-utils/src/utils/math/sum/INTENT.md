# sum — 배열 합계 계산

## Purpose

`Array.prototype.reduce` 콜백 호출 오버헤드 없이 숫자 배열의 합을 단일 패스로 계산한다. 형제 `mean` 모듈이 진입점으로 재사용하며, 빈 배열에 덧셈 항등원 `0`을 반환하는 규약을 소유한다.

## Conventions

- 빈 배열에는 예외 없이 `0`을 반환한다.
- 보정 합산(Kahan 등) 없이 일반 IEEE-754 덧셈을 수행하며 `Infinity`·`NaN`을 그대로 전파한다.
- 입력 배열을 변이하지 않는다.

## Boundaries

### Always do

- 단일 패스 `O(n)` 루프와 `sum([]) === 0` 계약을 유지한다.

### Ask first

- 빈 배열 반환값을 `NaN`이나 예외로 바꾸는 변경
- Kahan 합산 등 오차 보정 알고리즘을 도입해 성능·반올림 특성을 바꾸는 변경

### Never do

- `NaN`이나 `Infinity` 요소를 건너뛰거나 `0`으로 치환하지 않는다.
