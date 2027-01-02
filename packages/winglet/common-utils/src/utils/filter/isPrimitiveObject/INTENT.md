# isPrimitiveObject — 객체 참조 정체성 판별

## Purpose

값이 `Object(value)`로 감쌀 때 새 래퍼를 만들지 않고 자기 참조를 그대로 유지하는지(`Object(value) === value`), 즉 값 복사 원시 타입이 아닌 참조형 객체(함수 포함)인지를 판별하는 `isPrimitiveObject`를 소유한다.

## Conventions

- 이름(`isPrimitiveObject`)과 달리 "박싱된 원시 객체만" 판별하는 것이 아니라 **모든 객체(일반 객체·배열·함수·박싱된 원시값·내장 객체)** 에 `true`를, 모든 원시값(`null`/`undefined` 포함)에 `false`를 반환한다.

## Boundaries

### Always do

- `Object(value) === value` 참조 비교를 그대로 유지해 함수와 박싱된 원시 객체를 포함한 모든 객체에 `true`를 반환한다.

### Ask first

- 이름의 혼동을 이유로 동작을 "박싱된 원시 객체(`new String`/`new Number`/`new Boolean`)만 true"로 바꾸는 변경(기존 계약 파괴)

### Never do

- 원시값(문자열·숫자·불리언·심볼·`null`·`undefined`)을 `true`로 판정하지 않는다.
- 실제 원시 타입 판별이 필요한 곳에 이 함수를 `isPrimitiveType`과 혼동해 쓰지 않는다.
