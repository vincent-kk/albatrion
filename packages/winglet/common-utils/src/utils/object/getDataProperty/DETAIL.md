# getDataProperty contract

## Requirements

- 예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 불투명한 문자열, 즉 own 데이터 속성으로 취급해 읽는다.
- 어떤 호출에서도 대상 객체와 상속 객체(`Object.prototype` 포함)를 변경하지 않는다.

## API Contracts

- `getDataProperty(target, key)`: `key`가 예약 멤버면 own 속성일 때만 그 값을 반환하고, own이 아니면 프로토타입 체인을 탐색하지 않고 `undefined`를 반환한다.
- `key`가 예약 멤버가 아니면 `target[key]` 일반 접근(프로토타입 체인 조회 및 배열 인덱스 접근 포함)과 동일하다.

## Acceptance Criteria

### get-data-property-reserved — 예약 멤버 안전 읽기

- 예약 멤버 3종(`__proto__`, `constructor`, `prototype`)에서 own 속성이 있으면 그 값을 반환하고, 없으면 체인으로 넘어가지 않고 `undefined`를 반환한다.
- 일반 키의 직접·상속 조회와 배열 인덱스 접근은 일반 접근과 동일하게 동작한다.

## Last Updated

예약 멤버 읽기 의미론이나 일반 키·배열 접근 계약이 바뀔 때 갱신합니다.
