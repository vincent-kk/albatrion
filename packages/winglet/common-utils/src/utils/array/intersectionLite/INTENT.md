# intersectionLite — 소배열 특화 교집합

## Purpose

`Set` 생성 비용이 탐색 비용보다 큰 작은 배열(< 100 원소)에서 `indexOf` 선형 탐색으로 교집합을 구하는 경계를 소유한다.

`intersection`과 이름은 짝을 이루지만 강한 동등(`===`)을 사용하므로 `NaN` 처리 의미론이 의도적으로 다르다.

## Conventions

- `target.indexOf(e) !== -1` 기반 O(n * m) 비교를 사용해 중간 `Set` 할당을 피한다.
- 강한 동등(`===`) 의미론을 유지해 `intersection`(SameValueZero)과 구분한다.

## Boundaries

### Always do

- `intersection`의 SameValueZero 의미론과 구분되는 `indexOf` 기반 강한 동등(`===`) 계약을 유지한다.
- `source`의 상대 순서와 일치하는 중복 원소를 보존한다.

### Ask first

- 내부 구현을 `Set`으로 교체해 `NaN` 동등성 의미론까지 바꾸는 변경

### Never do

- `intersection`과 통합하거나 `NaN` 일치 처리를 추가해 소배열 경량 경로의 비용과 계약을 변질시키지 않는다.
