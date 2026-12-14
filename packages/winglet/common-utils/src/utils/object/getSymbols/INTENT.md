# getSymbols — 열거 가능 own 심볼 키 추출

## Purpose

`Object.getOwnPropertySymbols`가 반환하는 모든 심볼 중 열거 가능한(`enumerable: true`) own 심볼 키만 선별해 반환하는 경계를 소유한다.

## Conventions

- `Object.prototype.propertyIsEnumerable.call`을 사용해 비열거 심볼을 제외하고 own 심볼의 정의 순서를 유지한다.
- 프로토타입 체인에서 상속된 심볼은 포함하지 않는다.

## Boundaries

### Always do

- `Object.prototype.propertyIsEnumerable.call`로 null 프로토타입 객체 등에서도 안전하게 열거 가능 여부를 판정한다.
- 입력 객체를 변형하지 않고 새 심볼 배열을 반환한다.

### Ask first

- 비열거 심볼이나 상속 심볼까지 반환 범위를 넓히는 변경

### Never do

- `object.propertyIsEnumerable(k)`를 직접 호출해 null 프로토타입 객체에서 실패하게 만들지 않는다.
