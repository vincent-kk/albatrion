# unique contract

## Requirements

- `source`를 변형하지 않으며, 각 고유 원소의 첫 등장 상대 순서를 결과에서 보존한다.
- 객체와 배열 원소는 내용이 아닌 참조 동일성으로 중복 여부를 판단한다.

## API Contracts

- `unique(source)`: `Array.from(new Set(source))`로 O(n) 중복 제거를 수행한다.
- SameValueZero를 따르므로 `NaN` 중복은 하나로 축약되고 `+0`과 `-0`은 같은 값으로 취급한다.

## Acceptance Criteria

### unique — 이 문서의 요구와 API 계약

- `source`를 변형하지 않으며, 각 고유 원소의 첫 등장 상대 순서를 결과에서 보존한다.
- 객체와 배열 원소는 내용이 아닌 참조 동일성으로 중복 여부를 판단한다.
- `unique(source)`: `Array.from(new Set(source))`로 O(n) 중복 제거를 수행한다.
- SameValueZero를 따르므로 `NaN` 중복은 하나로 축약되고 `+0`과 `-0`은 같은 값으로 취급한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

중복 제거 동등성 기준이나 첫 등장 순서 보존 계약이 바뀔 때 갱신합니다.
