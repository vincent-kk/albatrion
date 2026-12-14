# intersection contract

## Requirements

- `source`와 `target`을 변형하지 않으며, `source`에 나타난 원소의 상대 순서와 공통 원소의 중복 등장을 보존한다.
- 객체는 참조 동일성으로만 일치 여부를 판단한다.

## API Contracts

- `intersection(source, target)`: `Set(target)` 기반 O(n + m) 조회를 수행한다.
- JavaScript의 SameValueZero 동등성을 따르므로 양쪽에 `NaN`이 있으면 일치해 결과에 포함되고 `+0`과 `-0`은 같은 값으로 취급한다.

## Acceptance Criteria

### intersection — 이 문서의 요구와 API 계약

- `source`와 `target`을 변형하지 않으며, `source`에 나타난 원소의 상대 순서와 공통 원소의 중복 등장을 보존한다.
- 객체는 참조 동일성으로만 일치 여부를 판단한다.
- `intersection(source, target)`: `Set(target)` 기반 O(n + m) 조회를 수행한다.
- JavaScript의 SameValueZero 동등성을 따르므로 양쪽에 `NaN`이 있으면 일치해 결과에 포함되고 `+0`과 `-0`은 같은 값으로 취급한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

집합 비교 동등성, 중복 보존 또는 순서 계약이 바뀔 때 갱신합니다.
