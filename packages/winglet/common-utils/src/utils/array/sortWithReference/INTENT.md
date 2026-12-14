# sortWithReference — 참조 순서 기반 불변 버킷 정렬

## Purpose

`reference` 배열이 정의한 순서대로 `source` 원소를 재배치하고, `reference`에 없는 원소는 원래 상대 순서를 유지해 뒤에 모으는 경계를 소유한다.

`Array.prototype.sort`가 `undefined`를 비교자 없이 끝으로 밀어내는 동작을 피하기 위해 버킷 분배로 구현한다.

## Conventions

- `reference` 생략 시에도 `source.slice()`로 항상 새 배열을 반환해 입력 배열과의 참조 별칭을 끊는다.
- `reference`에 동일 값이 여러 번 등장하면 마지막 등장 인덱스를 우선 위치로 사용한다.
- `reference.length <= source.length`면 사전 할당 배열 버킷을, 더 크면 `source`에 존재하는 항목만 담는 `Map` 버킷을 사용한다.

## Boundaries

### Always do

- `source`와 `reference` 어느 쪽도 변형하지 않고 항상 새 배열을 반환한다.
- 미참조 항목의 상대 순서를 유지해 정렬된 항목 뒤에 배치한다.

### Ask first

- `reference` 중복 값의 기준을 마지막 등장 대신 첫 등장으로 바꾸는 변경
- `reference` 생략 시 원본 참조를 그대로 돌려주도록 바꾸는 변경

### Never do

- `Array.prototype.sort` 비교자 기반으로 되돌려 `undefined`가 포함된 `reference` 순서를 깨뜨리지 않는다.
