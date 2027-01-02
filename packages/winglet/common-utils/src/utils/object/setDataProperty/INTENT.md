# setDataProperty — 예약 멤버 안전 쓰기

## Purpose

예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 대입할 때 상속된 `__proto__` setter를 피하고 own 데이터 속성으로 기록하는 쓰기 프리미티브를 소유한다.

## Conventions

- 예약 멤버 판별은 형제 `isReservedName`을 재사용한다.
- 예약 멤버는 `Object.defineProperty`로 `writable`/`enumerable`/`configurable` own 데이터 속성으로 정의해 대상과 `Object.prototype`의 프로토타입을 건드리지 않는다.

## Boundaries

### Always do

- 예약 멤버 쓰기가 `__proto__` setter를 실행하거나 대상 프로토타입을 교체하지 않게 `Object.defineProperty`로 정의한다.
- 일반 키와 배열 인덱스는 일반 대입(`target[key] = value`)과 동일하게 처리한다.

### Ask first

- 정의되는 예약 멤버 속성 설명자(`writable`, `enumerable`, `configurable`) 변경

### Never do

- 예약 멤버 키를 일반 대입(`target[key] = value`)으로 써서 프로토타입을 교체하거나 `Object.prototype`을 오염시키지 않는다.
