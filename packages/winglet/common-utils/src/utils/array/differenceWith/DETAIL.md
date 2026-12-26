# differenceWith contract

## Requirements

- `source`와 `exclude`를 변형하지 않으며, 일치하지 않은 `source` 원소의 상대 순서와 중복 등장을 보존한다.
- 커스텀 비교자 `isEqual`의 첫 인자는 `source` 원소, 둘째 인자는 `exclude` 원소다.

## API Contracts

- `differenceWith(source, exclude, isEqual)`: 중첩 루프로 O(n * m) 비교를 수행하며, 어느 `exclude` 원소와도 `isEqual`이 참을 반환하지 않은 `source` 원소만 새 배열에 담는다.
- `isEqual`이 참을 반환하면 해당 `source` 원소에 대한 `exclude` 순회를 즉시 중단한다.

## Acceptance Criteria

### differenceWith — 이 문서의 요구와 API 계약

- `source`와 `exclude`를 변형하지 않으며, 일치하지 않은 `source` 원소의 상대 순서와 중복 등장을 보존한다.
- 커스텀 비교자 `isEqual`의 첫 인자는 `source` 원소, 둘째 인자는 `exclude` 원소다.
- `differenceWith(source, exclude, isEqual)`: 중첩 루프로 O(n * m) 비교를 수행하며, 어느 `exclude` 원소와도 `isEqual`이 참을 반환하지 않은 `source` 원소만 새 배열에 담는다.
- `isEqual`이 참을 반환하면 해당 `source` 원소에 대한 `exclude` 순회를 즉시 중단한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

비교자 호출 순서, 조기 종료 또는 순서 보존 계약이 바뀔 때 갱신합니다.
