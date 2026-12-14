# uniqueBy contract

## Requirements

- `source`를 변형하지 않으며, 동일한 매핑 키를 가진 원소 중 첫 등장 원본 원소만 원래 상대 순서대로 반환한다.

## API Contracts

- `uniqueBy(source, mapper)`: `Map`을 사용해 각 원소의 `mapper(item)` 결과(SameValueZero 비교)를 키로 중복을 검사하고, 최초 등록된 원본 원소들을 `Array.from(map.values())`로 반환한다.
- 시간 복잡도는 O(n)이며 `mapper`는 각 원소마다 한 번 호출된다.

## Acceptance Criteria

### uniqueBy — 이 문서의 요구와 API 계약

- `source`를 변형하지 않으며, 동일한 매핑 키를 가진 원소 중 첫 등장 원본 원소만 원래 상대 순서대로 반환한다.
- `uniqueBy(source, mapper)`: `Map`을 사용해 각 원소의 `mapper(item)` 결과(SameValueZero 비교)를 키로 중복을 검사하고, 최초 등록된 원본 원소들을 `Array.from(map.values())`로 반환한다.
- 시간 복잡도는 O(n)이며 `mapper`는 각 원소마다 한 번 호출된다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

키 저장소, 첫 등장 보존 규칙 또는 매퍼 호출 계약이 바뀔 때 갱신합니다.
