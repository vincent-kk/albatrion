# getDataProperty — 예약 멤버 안전 읽기

## Purpose

예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 프로토타입 체인 탐색 없이 own 데이터 속성으로만 읽는 접근 프리미티브를 소유한다.

## Conventions

- 예약 멤버 판별은 형제 `isReservedName`을, 자기 속성 확인은 `libs/hasOwnProperty`를 재사용한다.
- 예약 멤버가 아닌 키에 대해서는 일반 프로퍼티 접근과 배열 인덱스 접근 의미론을 그대로 유지한다.

## Boundaries

### Always do

- 예약 멤버에 대해서는 own 속성일 때만 값을 반환하고, 없으면 프로토타입 체인을 타지 않고 `undefined`를 반환한다.
- 일반 키에 대해서는 기존 프로토타입 체인 조회와 배열 인덱스 접근을 방해하지 않는다.

### Ask first

- 반환 시그니처나 일반 키의 프로토타입 조회 동작 변경

### Never do

- 예약 멤버 읽기가 `Object.prototype`이나 상속 체인의 값을 노출하게 만들지 않는다.
- `isReservedName` 판별 로직을 내부에 복제하지 않는다.
