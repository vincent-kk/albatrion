# intersectionWith — 커스텀 비교자 기반 교집합

## Purpose

단일 키 변환으로 표현할 수 없는 동등성(허용 오차, 범위 겹침, 비대칭 타입 비교)을 `isEqual` 비교자로 판정해 교집합을 구하는 경계를 소유한다.

## Conventions

- `source` 각 원소에 대해 `target`을 순회하며 `isEqual(sourceItem, targetItem)`이 참이 되는 즉시 해당 원소를 결과에 담고 내부 순회를 중단한다.
- 결과 배열에는 `source` 원소가 원래 순서대로 담긴다.

## Boundaries

### Always do

- `isEqual`에 `(sourceItem, targetItem)` 순서로 인자를 전달한다.
- 한 `source` 원소가 여러 `target` 원소와 일치해도 첫 일치에서 내부 루프를 종료해 한 번만 결과에 포함한다.

### Ask first

- `isEqual` 인자 순서 변경
- `target` 내 다중 일치 시 결과에 중복 추가하도록 계약을 바꾸는 변경

### Never do

- `source`나 `target`을 변형하지 않는다.
- 일치 판정 후에도 같은 `source` 원소에 대해 나머지 `target` 원소를 계속 검사하지 않는다.
