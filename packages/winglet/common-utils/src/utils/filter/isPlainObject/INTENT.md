# isPlainObject — 순수 데이터 객체 타입 가드

## Purpose

클래스 인스턴스·내장 객체·배열·커스텀 `Symbol.toStringTag` 객체를 제외하고 순수 데이터 사전(`{}`·`Object.create(null)`·cross-realm 일반 객체)만 판별하는 `isPlainObject`를 소유한다.

## Conventions

- 프로토타입 체인이 `null`, `Object.prototype`, 또는 `Object.getPrototypeOf(proto) === null`인 경우만 허용한 뒤, `Object.prototype.toString.call(value) === '[object Object]'`로 내장 타입·커스텀 태그를 걸러낸다.

## Boundaries

### Always do

- `Object.create(null)`과 cross-realm 일반 객체(`proto`의 프로토타입이 `null`)를 `true`로 허용한다.
- 커스텀 `Symbol.toStringTag`로 `[object Object]`가 아닌 태그를 가진 객체를 배제한다.

### Ask first

- 프로토타입 조부모 `null` 허용 규칙(cross-realm 지원)이나 `Symbol.toStringTag` 검사 제거를 포함한 판별 기준 변경

### Never do

- `typeof value === 'object'`만으로 판정해 배열·`Date`·`Map`·클래스 인스턴스를 허용하지 않는다.
- `Object.create(null)`을 일반 객체에서 제외하지 않는다.
