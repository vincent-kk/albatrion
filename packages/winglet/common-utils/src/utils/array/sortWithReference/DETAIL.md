# sortWithReference contract

## Requirements

- 항상 새 배열을 반환하며 `source`와 `reference` 어느 쪽도 변형하지 않는다.
- `Array.prototype.sort` 대신 버킷 분배를 사용하여 `undefined` 원소가 포함된 `reference` 순서도 그대로 따른다.

## API Contracts

- `sortWithReference(source, reference?)`: `reference` 순서대로 정렬하고, `reference`에 없는 항목은 원래 상대 순서를 유지한 채 끝에 배치한다.
- `reference`가 생략되면 `source.slice()`로 원본과 다른 참조의 새 배열을 반환한다.
- `reference.length <= source.length`일 때는 길이 기준 사전 할당 버킷 배열을, 더 클 때는 `source`와 겹치는 항목만 `Map` 버킷으로 수집한 뒤 인덱스 순으로 평탄화한다(동일한 출력 보장).

## Acceptance Criteria

### sortwithreference-immutability — sortWithReference 불변성과 정렬 규칙

- `source`와 `reference` 어느 쪽도 원본이 변형되지 않으며, `reference`를 생략해도 항상 새 배열(원본과 다른 참조, 같은 내용)을 반환한다.
- `reference`에 없는 항목은 원래 상대 순서를 유지한 채 정렬된 항목 뒤에 배치된다.
- `reference`에 같은 값이 여러 번 나오면 마지막 등장 인덱스가 정렬 위치를 결정한다.

## Last Updated

참조 중복 인덱스 규칙, 불변성 또는 버킷 분배 전략이 바뀔 때 갱신합니다.
