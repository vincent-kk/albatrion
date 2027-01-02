# setDataProperty contract

## Requirements

- 예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 불투명한 문자열, 즉 own 데이터 속성으로 취급해 쓴다.
- 어떤 호출에서도 대상 객체의 프로토타입과 상속 객체(`Object.prototype` 포함)는 변경되지 않는다.

## API Contracts

- `setDataProperty(target, key, value)`: `key`가 예약 멤버면 `__proto__` setter를 트리거하지 않고 열거 가능·쓰기 가능·구성 가능한 own 데이터 속성을 만든다. 대상의 프로토타입은 변하지 않는다.
- `key`가 예약 멤버가 아니면 `target[key] = value` 일반 대입(배열 인덱스 대입 포함)과 동일하다.
- own `constructor`를 기록한 객체는 상속된 `constructor`를 가리므로 일반 객체 형태 판별에는 `Object.getPrototypeOf`나 `instanceof`를 사용한다.

## Acceptance Criteria

### set-data-property-reserved — 예약 멤버 안전 쓰기

- 예약 멤버 3종(`__proto__`, `constructor`, `prototype`)의 신규 생성과 기존 own 속성 덮어쓰기 모두 대상 프로토타입과 `Object.prototype`을 변경하지 않고 열거·쓰기·구성 가능한 own 데이터 속성을 만든다.
- 일반 키와 배열 인덱스 대입은 일반 대입과 동일하게 동작한다.

## Last Updated

예약 멤버 쓰기 의미론, 속성 설명자 정책 또는 배열 대입 계약이 바뀔 때 갱신합니다.
