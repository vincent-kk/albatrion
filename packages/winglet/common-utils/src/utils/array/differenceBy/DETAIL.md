# differenceBy contract

## Requirements

- `source`와 `exclude`를 변형하지 않으며, 제외되지 않은 `source` 원소의 상대 순서를 보존한다.
- 결과에는 `mapper` 반환값이 아니라 `source`의 원본 원소가 담긴다.

## API Contracts

- `differenceBy(source, exclude, mapper)`: `exclude` 각 원소에 `mapper`를 호출해 `Set`을 만든 뒤, `source` 각 원소의 `mapper` 결과가 `Set`에 없는 항목만 모은다.
- `Set` 조회를 사용하므로 매핑된 키 비교는 SameValueZero를 따르고 시간 복잡도는 O(n + m)이다.
- `source`와 `exclude`의 타입이 달라도 `mapper`가 양쪽 타입을 수용하면 사용할 수 있다.

## Acceptance Criteria

### differenceBy — 이 문서의 요구와 API 계약

- `source`와 `exclude`를 변형하지 않으며, 제외되지 않은 `source` 원소의 상대 순서를 보존한다.
- 결과에는 `mapper` 반환값이 아니라 `source`의 원본 원소가 담긴다.
- `differenceBy(source, exclude, mapper)`: `exclude` 각 원소에 `mapper`를 호출해 `Set`을 만든 뒤, `source` 각 원소의 `mapper` 결과가 `Set`에 없는 항목만 모은다.
- `Set` 조회를 사용하므로 매핑된 키 비교는 SameValueZero를 따르고 시간 복잡도는 O(n + m)이다.
- `source`와 `exclude`의 타입이 달라도 `mapper`가 양쪽 타입을 수용하면 사용할 수 있다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

매퍼 호출 계약, 키 비교 동등성 또는 이질 타입 지원이 바뀔 때 갱신합니다.
