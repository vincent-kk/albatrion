# max — 배열 최대값 탐색

## Purpose

스프레드 인자 전달(`Math.max(...array)`)의 호출 스택 한도와 오버헤드를 피하는 단일 패스 배열 최대값 함수를 소유한다. `range` 형제 모듈이 진입점을 통해 재사용한다.

## Conventions

- 빈 배열은 `Math.max()`와 동일하게 `-Infinity`를 반환한다.
- 첫 요소를 초기값으로 두고 순회하므로 `NaN` 처리가 위치 의존적이다(`Math.max`와 의도적으로 다름).
- 두 스칼라 비교는 형제 `maxLite`가 맡으며, 이 모듈은 배열 입력만 받는다.

## Boundaries

### Always do

- 10,000개 이상 대용량 배열에서도 단일 패스 `O(n)` 순회를 유지해 스택 오버플로를 피한다.

### Ask first

- 배열 어딘가에 `NaN`이 있을 때 항상 `NaN`을 반환하도록(`Math.max` 호환) 위치 의존 `NaN` 동작을 바꾸는 변경

### Never do

- `Math.max(...numbers)` 스프레드 호출로 대체해 큰 배열에서 `RangeError` 위험을 만들지 않는다.
- 두 스칼라를 받는 오버로드를 추가해 `maxLite`와의 경계를 흐리지 않는다.
