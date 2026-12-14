# deleteDataProperty — 예약 멤버 안전 삭제

## Purpose

예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 포함한 속성 삭제 호출이 데이터 속성 프리미티브와 일관된 단일 접근 계약 위에 머물도록 삭제 프리미티브를 소유한다.

## Conventions

- JavaScript `delete` 의미론을 따라 own 속성만 제거하며 프로토타입 체인의 상속 멤버는 건드리지 않는다.

## Boundaries

### Always do

- `delete` 연산자와 동일한 반환값(`boolean`)과 strict mode 예외 의미론을 유지한다.
- 예약 멤버 삭제 시 대상의 프로토타입이나 상속 멤버가 영향받지 않도록 한다.

### Ask first

- non-configurable own 속성 삭제 시 예외 대신 `false`를 반환하거나 `Reflect.deleteProperty`로 전환하는 변경

### Never do

- 예약 멤버 삭제 시 프로토타입 체인의 속성을 수정·삭제하지 않는다.
