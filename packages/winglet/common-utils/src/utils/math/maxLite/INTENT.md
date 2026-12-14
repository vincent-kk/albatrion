# maxLite — 두 수 비교 최대값

## Purpose

배열 할당이나 가변 인자 호출 없이 두 스칼라 중 큰 값을 선택하는 경량 비교 함수를 소유한다. 내부 형제 모듈(`countDecimals`, `gcd`, `lcm`)이 핫 패스에서 진입점을 통해 재사용한다.

## Conventions

- `max`와 알고리즘이 아닌 인자 수(배열 vs 두 스칼라)로 갈리는 `Lite` 쌍이므로 호출 형태가 호환되지 않는다.
- 삼항 연산(`left > right ? left : right`)만 사용하며 `NaN` 비교 시 두 번째 인자(`right`)를 반환한다.

## Boundaries

### Always do

- `O(1)` 단일 삼항 비교와 무검증 계약을 유지한다.

### Ask first

- 어느 인자에 `NaN`이 와도 항상 `NaN`을 반환하도록(`Math.max(left, right)` 동일) 변경

### Never do

- `Math.max(left, right)`로 치환해 `maxLite(NaN, 5) === 5` 동작을 바꾸지 않는다.
- 배열 인자를 받도록 시그니처를 넓히지 않는다.
