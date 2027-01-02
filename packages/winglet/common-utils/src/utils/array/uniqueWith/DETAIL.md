# uniqueWith contract

## Requirements

- `source`를 변형하지 않으며, `isEqual` 기준으로 동등한 원소들 중 첫 등장 원소만 원래 상대 순서대로 보존한다.

## API Contracts

- `uniqueWith(source, isEqual)`: 결과 배열에 이미 담긴 원소들과 `isEqual(item, result[j])`를 순차 비교하는 O(n²) 중첩 루프로 중복을 제거한다.
- 일치 항목이 발견되면 내부 비교를 즉시 중단하고 해당 원소를 건너뛴다.

## Acceptance Criteria

### uniqueWith — 이 문서의 요구와 API 계약

- `source`를 변형하지 않으며, `isEqual` 기준으로 동등한 원소들 중 첫 등장 원소만 원래 상대 순서대로 보존한다.
- `uniqueWith(source, isEqual)`: 결과 배열에 이미 담긴 원소들과 `isEqual(item, result[j])`를 순차 비교하는 O(n²) 중첩 루프로 중복을 제거한다.
- 일치 항목이 발견되면 내부 비교를 즉시 중단하고 해당 원소를 건너뛴다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

비교자 호출 순서, 첫 등장 유지 또는 조기 종료 계약이 바뀔 때 갱신합니다.
