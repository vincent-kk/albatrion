# intersection — Set 기반 교집합

## Purpose

`source`와 `target` 두 배열에 공통으로 존재하는 원소를 `Set` 기반 SameValueZero 비교로 추출하는 경계를 소유한다.

소배열용 강한 동등(`===`) 변형인 `intersectionLite`와 달리 O(n + m) 조회와 `NaN` 일치 의미론을 제공한다.

## Conventions

- `target`을 `Set`으로 색인해 SameValueZero(`NaN === NaN`, `+0 === -0`)로 포함 여부를 판정한다.
- 결과는 `source`의 상대 순서를 따르며 `source` 내부의 중복 원소도 `target`에 존재하면 모두 유지한다.

## Boundaries

### Always do

- `source`와 `target`을 변형하지 않고 `source` 순서와 중복을 보존한 새 배열을 반환한다.
- SameValueZero 동등성 계약을 유지한다.

### Ask first

- `indexOf` 기반 강한 동등(`===`)으로 전환하거나 결과에서 중복을 자동 제거하도록 계약을 바꾸는 변경

### Never do

- `intersectionLite`의 `===` 의미론과 통합해 `NaN` 일치 계약을 깨뜨리지 않는다.
