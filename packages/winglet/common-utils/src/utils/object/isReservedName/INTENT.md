# isReservedName — 예약 멤버 이름 판별

## Purpose

일반 프로퍼티 접근 시 프로토타입 체인이나 setter에 닿을 수 있는 세 예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 판별하는 공유 술어를 소유한다.

성능 민감 순회 루프가 예약 멤버일 때만 데이터 속성 프리미티브 분기를 타도록 단일 정본 판별 기준을 제공한다.

## Conventions

- 정확히 `'__proto__'`, `'constructor'`, `'prototype'` 세 문자열에 대해서만 `true`를 반환하며 오탐을 허용하지 않는다.
- 예약 멤버 분기 판별은 소비자가 문자열 비교를 복제하지 않고 이 함수를 재사용한다.

## Boundaries

### Always do

- 세 예약 멤버 문자열만 정확히 일치시켜 일반 키 경로에 부하를 주지 않는다.

### Ask first

- 예약 멤버 목록을 확장하거나 축소하는 변경

### Never do

- `toString`이나 `hasOwnProperty` 등 일반 `Object.prototype` 메서드를 예약 멤버 목록에 섞지 않는다.
