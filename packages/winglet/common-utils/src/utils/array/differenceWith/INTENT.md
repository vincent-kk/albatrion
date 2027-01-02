# differenceWith — 커스텀 비교자 기반 차집합

## Purpose

단일 키 변환으로 표현할 수 없는 동등성(허용 오차, 다중 필드, 비대칭 타입 비교)을 `isEqual` 비교자로 판정해 차집합을 구하는 경계를 소유한다.

## Conventions

- `source` 각 원소에 대해 `exclude`를 순회하며 `isEqual(sourceItem, excludeItem)`이 참이 되는 즉시 내부 순회를 중단한다.
- 서로 다른 타입의 `source`와 `exclude` 간 비대칭 비교를 허용한다.

## Boundaries

### Always do

- `isEqual`에 `(sourceItem, excludeItem)` 순서로 인자를 전달한다.
- 첫 일치 시 내부 `exclude` 루프를 조기 종료하고 `source`의 원래 순서·중복을 유지한다.

### Ask first

- `isEqual` 인자 순서 변경
- `exclude` 순회 조기 종료 계약 변경

### Never do

- `source`나 `exclude`를 변형하지 않는다.
- 일치 판정 후에도 나머지 `exclude` 원소에 대해 불필요하게 `isEqual`을 호출하지 않는다.
