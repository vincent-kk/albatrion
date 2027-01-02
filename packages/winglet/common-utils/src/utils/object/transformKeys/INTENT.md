# transformKeys — 프로토타입 안전 객체 키 변환

## Purpose

열거 가능 own 문자열 키마다 변환 콜백을 적용해 값은 유지한 채 새 키로 매핑한 프로토타입 없는 객체를 생성하는 경계를 소유한다.

## Conventions

- 결과 객체는 `Object.create(null)`로 생성해 콜백이 `'__proto__'`를 반환해도 프로토타입 setter에 삼켜지지 않고 own 엔트리로 저장한다.
- `Object.keys` 순서로 순회하며 심볼 키와 비열거 속성은 다루지 않는다.

## Boundaries

### Always do

- 결과 객체를 `Object.create(null)`로 생성해 변환 키 `'__proto__'`가 데이터 속성으로 유지되게 한다.
- 입력 객체를 변형하지 않는다.

### Ask first

- 반환 객체를 `Object.prototype`이 있는 `{}`로 바꾸거나 심볼 키까지 변환 대상으로 넓히는 변경

### Never do

- `{}`에 `result[newKey] = value`를 직접 써서 `'__proto__'` 변환 결과가 유실되게 만들지 않는다.
