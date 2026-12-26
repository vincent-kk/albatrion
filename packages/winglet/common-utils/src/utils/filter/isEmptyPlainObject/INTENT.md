# isEmptyPlainObject — 엄격한 빈 일반 객체 판별

## Purpose

배열·클래스 인스턴스·내장 객체(`Date`, `Map` 등)를 제외하고 순수 일반 객체(`{}` 또는 `Object.create(null)`)가 own enumerable 키 없이 비어 있는지만 정확히 판별하는 `isEmptyPlainObject`를 소유한다.

## Conventions

- 일반 객체 여부는 형제 `isPlainObject`에 위임하고, 키 존재 여부는 `for...in` + `libs/hasOwnProperty`로 확인한다.

## Boundaries

### Always do

- `isPlainObject`를 먼저 통과시켜 배열·내장 객체·프로토타입이 있는 `Object.create(proto)`를 `false`로 배제한다.
- `Object.prototype` 오염과 상속 속성에 영향받지 않도록 `hasOwnProperty`를 사용한다.

### Ask first

- `isPlainObject` 검사를 생략해 성능을 높이고 정확성 보장을 낮추는 변경(`isEmptyObject`와 역할 중복)

### Never do

- `Date`/`Error`/`Map`/`Set`/`WeakMap`/`WeakSet`/`Promise`나 빈 배열 `[]`에 `true`를 반환하지 않는다.
