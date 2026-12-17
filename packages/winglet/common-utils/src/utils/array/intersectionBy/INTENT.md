# intersectionBy — 매퍼 기반 교집합

## Purpose

각 원소에 `mapper`를 적용해 얻은 비교 키를 `Set`으로 대조해 `source` 기준 교집합을 구하는 경계를 소유한다.

서로 다른 타입의 `source`와 `target`도 공통 키로 사상할 수 있으면 교집합을 구할 수 있다.

## Conventions

- `target`을 먼저 매핑해 `Set`에 적재한 뒤 `source` 원소의 매핑 결과를 SameValueZero로 조회한다.
- 결과 배열에는 매핑 키나 `target` 원소가 아니라 원본 `source` 원소가 원래 순서대로 담긴다.

## Boundaries

### Always do

- `source`와 `target`을 변형하지 않고 원본 `source` 원소 참조·순서·중복을 보존한다.
- `mapper`가 이질적 타입(`Type1 | Type2`)을 모두 수용하는 계약을 유지한다.

### Ask first

- 매핑 키 비교를 `Set`(SameValueZero) 외의 방식으로 바꾸거나 결과 원소의 출처를 `target`으로 바꾸는 변경

### Never do

- 결과 배열에 `source` 원본 원소 대신 `mapper` 변환값이나 `target` 원소를 넣지 않는다.
