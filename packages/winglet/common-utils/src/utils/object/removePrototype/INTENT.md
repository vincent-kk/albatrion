# removePrototype — 제자리 프로토타입 체인 제거

## Purpose

이미 존재하는 객체의 프로토타입을 제자리에서 `null`로 교체해 순수 딕셔너리로 전환하는 경계를 소유한다.

새 빈 딕셔너리 생성은 형제 `getEmptyObject`의 책임이다.

## Conventions

- `Object.setPrototypeOf(object, null)`로 대상 객체를 제자리 변형하고 같은 객체 참조를 반환한다.
- `null`이나 `undefined` 입력은 예외 없이 그대로 반환한다.

## Boundaries

### Always do

- `object != null`일 때만 `Object.setPrototypeOf(object, null)`을 호출해 nullish 입력 안전성을 지킨다.

### Ask first

- 원본을 보존하기 위해 새 객체를 복제해 반환하는 비변이 동작으로 바꾸는 변경

### Never do

- `removePrototype`을 순수 함수로 오인해 변형 효과가 사라지는 구현이나, 원시값에 `Object.setPrototypeOf`를 호출해 예외를 내는 변경을 하지 않는다.
