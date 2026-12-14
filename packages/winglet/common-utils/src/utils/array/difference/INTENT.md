# difference — Set 기반 차집합

## Purpose

`source` 배열에서 `exclude` 배열에 없는 원소를 `Set` 기반 SameValueZero 비교로 걸러내는 경계를 소유한다.

소배열용 강한 동등(`===`) 변형인 `differenceLite`와 달리 O(n + m) 조회와 `NaN` 일치 의미론을 제공한다.

## Conventions

- `exclude`를 `Set`으로 색인해 SameValueZero(`NaN === NaN`, `+0 === -0`)로 제외 여부를 판정한다.
- 결과는 `source`에 등장한 상대 순서와, 제외되지 않은 중복 원소를 그대로 유지한다.

## Boundaries

### Always do

- `source`와 `exclude`를 변형하지 않고 새 배열을 반환한다.
- SameValueZero 동등성 계약을 유지한다.

### Ask first

- `indexOf` 기반 강한 동등(`===`)으로 전환하거나 동등성 의미론을 변경하는 경우
- `source` 내 중복 원소를 자동으로 제거하도록 계약을 바꾸는 경우

### Never do

- `differenceLite`의 `===` 의미론과 통합해 `NaN` 처리 계약을 깨뜨리지 않는다.
