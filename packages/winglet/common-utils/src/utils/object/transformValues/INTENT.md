# transformValues — 프로토타입 안전 객체 값 변환

## Purpose

열거 가능 own 문자열 키는 그대로 유지하고 각 값만 변환 콜백으로 사상한 프로토타입 없는 새 객체를 생성하는 경계를 소유한다.

## Conventions

- 결과 객체는 `Object.create(null)`로 생성해 원본에 `'__proto__'` own 키가 있어도 프로토타입 setter에 삼켜지지 않고 own 엔트리로 유지한다.
- `Object.keys`로 열거 가능 own 문자열 키만 순회하며 심볼 키는 다루지 않는다.

## Boundaries

### Always do

- 결과 객체를 `Object.create(null)`로 생성해 `'__proto__'`를 포함한 모든 원본 own 문자열 키를 데이터 속성으로 보존한다.
- 콜백에 `(value, key, object)`를 전달하고 입력 객체를 변형하지 않는다.

### Ask first

- 반환 객체를 `Object.prototype`이 있는 `{}`로 바꾸거나 심볼 키까지 변환 대상으로 넓히는 변경

### Never do

- `{}`에 `result[key] = newValue`를 직접 써서 `'__proto__'` 키가 프로토타입 교체로 사라지게 만들지 않는다.
