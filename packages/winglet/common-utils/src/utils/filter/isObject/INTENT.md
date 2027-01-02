# isObject — 비널 비함수 객체 타입 가드

## Purpose

`typeof null === 'object'` 함정을 피하면서 함수와 원시값을 제외한 모든 JavaScript 객체(일반 객체·배열·내장 인스턴스)를 `object`로 판별하는 `isObject`를 소유한다.

## Conventions

- `value !== null && typeof value === 'object'`로 판별해 `null`과 함수(`typeof === 'function'`)를 배제한다.
- 일반 객체(`{}`/`Object.create(null)`)만 골라야 하는 경우에는 형제 `isPlainObject`를 사용한다.

## Boundaries

### Always do

- 배열·`Date`·`RegExp`·`Map`·`Set`·`Object.create(null)`에 `true`를 반환한다.
- `null`, 원시값, 함수에 `false`를 반환한다.

### Ask first

- 함수를 `isObject` 결과에 포함하거나 배열을 제외하도록 판별 경계를 바꾸는 변경

### Never do

- `null` 가드 없이 `typeof value === 'object'`만 사용해 `isObject(null)`이 `true`가 되게 하지 않는다.
- 일반 객체 전용으로 축소해 배열·내장 객체를 `false`로 바꾸지 않는다.
