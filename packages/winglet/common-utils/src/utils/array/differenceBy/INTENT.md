# differenceBy — 매퍼 기반 차집합

## Purpose

각 원소에 `mapper`를 적용해 얻은 비교 키를 `Set`으로 대조해 `source`의 차집합을 구하는 경계를 소유한다.

서로 다른 타입의 `source`와 `exclude`도 공통 키로 사상할 수 있으면 비교할 수 있다.

## Conventions

- `exclude`를 먼저 매핑해 `Set`에 적재한 뒤 `source` 원소의 매핑 결과를 SameValueZero로 조회한다.
- 결과 배열에는 매핑 키가 아니라 원본 `source` 원소가 원래 순서대로 담긴다.

## Boundaries

### Always do

- `source`와 `exclude`를 변형하지 않고 원본 `source` 원소 참조와 상대 순서를 보존한다.
- `mapper`가 이질적 타입(`Type1 | Type2`)을 모두 받을 수 있는 계약을 유지한다.

### Ask first

- 매핑 결과 비교를 `Set`(SameValueZero) 외의 방식으로 바꾸는 변경
- 동일 매핑 키를 가진 `source` 내부 중복 원소의 보존 여부를 바꾸는 변경

### Never do

- 결과 배열에 `source` 원본 원소 대신 `mapper` 변환값을 넣지 않는다.
