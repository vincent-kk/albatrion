# isReservedName contract

## Requirements

- 프로토타입 오염이나 체인 노출을 막기 위한 예약 멤버 분기 기준의 단일 정본을 제공한다.

## API Contracts

- `isReservedName(key)`: 예약 멤버 이름 세 가지(`__proto__`, `constructor`, `prototype`)에 대해서만 `true`를 반환한다. 오탐 없이 정확히 세 문자열만 판별하는 것이 계약이다.
- 성능 민감 순회 루프가 "예약 멤버일 때만 프리미티브 경유" 분기를 만들 때 쓰는 공유 판별자다 — 소비자는 판별을 복제하지 않고 이것을 재사용한다.

## Acceptance Criteria

### isReservedName — 이 문서의 요구와 API 계약

- 프로토타입 오염이나 체인 노출을 막기 위한 예약 멤버 분기 기준의 단일 정본을 제공한다.
- `isReservedName(key)`: 예약 멤버 이름 세 가지(`__proto__`, `constructor`, `prototype`)에 대해서만 `true`를 반환한다. 오탐 없이 정확히 세 문자열만 판별하는 것이 계약이다.
- 성능 민감 순회 루프가 "예약 멤버일 때만 프리미티브 경유" 분기를 만들 때 쓰는 공유 판별자다 — 소비자는 판별을 복제하지 않고 이것을 재사용한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

예약 멤버 이름 집합이나 공유 분기 계약이 바뀔 때 갱신합니다.
