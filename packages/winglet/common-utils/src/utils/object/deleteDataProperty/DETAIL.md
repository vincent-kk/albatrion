# deleteDataProperty contract

## Requirements

- 예약 멤버 이름에 대한 읽기·쓰기와 짝을 이루는 단일 데이터 속성 삭제 계약을 제공한다.
- 어떤 호출에서도 프로토타입 체인의 상속 속성과 대상 프로토타입은 변경되지 않는다.

## API Contracts

- `deleteDataProperty(target, key)`: own 속성만 제거한다(JS `delete` 의미론). 예약 멤버 `key`로 호출해도 프로토타입 체인의 속성은 제거되지 않으며, 반환값은 `delete` 연산 결과와 같다.
- strict mode에서 구성 불가능(`configurable: false`)한 own 속성을 삭제하려 하면 `delete` 연산자와 동일하게 예외가 발생한다.

## Acceptance Criteria

### delete-data-property-reserved — 예약 멤버 안전 삭제

- 예약 멤버 3종(`__proto__`, `constructor`, `prototype`)에서 own 속성이 있으면 제거하되 프로토타입을 유지하고, own 속성이 없으면 체인의 상속 멤버를 건드리지 않으며 `true`를 반환한다.
- 일반 키 삭제는 일반 `delete` 연산자와 동일하게 동작한다.

## Last Updated

속성 삭제 의미론이나 반환·예외 계약이 바뀔 때 갱신합니다.
