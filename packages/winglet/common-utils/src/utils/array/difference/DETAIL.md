# difference contract

## Requirements

- `source`와 `exclude`를 변형하지 않으며, `source`에 나타난 원소의 상대 순서를 결과에서 보존한다.
- 제외 대상에 포함되지 않은 `source` 내부의 중복 원소는 결과에 그대로 유지한다.

## API Contracts

- `difference(source, exclude)`: `Set` 기반 O(n + m) 비교를 수행한다.
- JavaScript의 SameValueZero 동등성을 따르므로 `NaN`은 `NaN`을 제외하고 `+0`과 `-0`은 같은 값으로 취급한다.
- 객체는 참조 동일성으로만 비교한다.

## Acceptance Criteria

### difference — 이 문서의 요구와 API 계약

- `source`와 `exclude`를 변형하지 않으며, `source`에 나타난 원소의 상대 순서를 결과에서 보존한다.
- 제외 대상에 포함되지 않은 `source` 내부의 중복 원소는 결과에 그대로 유지한다.
- `difference(source, exclude)`: `Set` 기반 O(n + m) 비교를 수행한다.
- JavaScript의 SameValueZero 동등성을 따르므로 `NaN`은 `NaN`을 제외하고 `+0`과 `-0`은 같은 값으로 취급한다.
- 객체는 참조 동일성으로만 비교한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

집합 비교 동등성, 중복 보존 또는 순서 계약이 바뀔 때 갱신합니다.
