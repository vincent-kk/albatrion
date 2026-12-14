# intersectionWith contract

## Requirements

- `source`와 `target`을 변형하지 않으며, 일치한 `source` 원소의 상대 순서를 보존한다.
- 커스텀 비교자 `isEqual`의 첫 인자는 `source` 원소, 둘째 인자는 `target` 원소다.

## API Contracts

- `intersectionWith(source, target, isEqual)`: 중첩 루프로 O(n * m) 비교를 수행하며, `target` 중 하나 이상과 `isEqual`이 참인 `source` 원소만 새 배열에 담는다.
- `isEqual`이 참을 반환하면 내부 `target` 루프를 즉시 종료하므로 `target`에 일치 항목이 여러 개여도 `source` 원소는 한 번만 포함된다. `source` 자체의 중복 원소는 각각 평가되어 유지된다.

## Acceptance Criteria

### intersectionWith — 이 문서의 요구와 API 계약

- `source`와 `target`을 변형하지 않으며, 일치한 `source` 원소의 상대 순서를 보존한다.
- 커스텀 비교자 `isEqual`의 첫 인자는 `source` 원소, 둘째 인자는 `target` 원소다.
- `intersectionWith(source, target, isEqual)`: 중첩 루프로 O(n * m) 비교를 수행하며, `target` 중 하나 이상과 `isEqual`이 참인 `source` 원소만 새 배열에 담는다.
- `isEqual`이 참을 반환하면 내부 `target` 루프를 즉시 종료하므로 `target`에 일치 항목이 여러 개여도 `source` 원소는 한 번만 포함된다. `source` 자체의 중복 원소는 각각 평가되어 유지된다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

비교자 호출 순서, 조기 종료 또는 순서 보존 계약이 바뀔 때 갱신합니다.
