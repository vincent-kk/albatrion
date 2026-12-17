# isNull — 엄격한 null 타입 가드

## Purpose

`undefined`와 구분해 명시적인 `null` 값만 판별하는 `isNull`을 소유한다.

## Conventions

- 엄격 동등 비교(`value === null`)만 사용해 `undefined` 및 falsy 값과 구별한다.

## Boundaries

### Always do

- `undefined`와 인자 생략 호출(`isNull()`)에는 `false`를 반환한다.

### Ask first

- `isNil`과 경계를 합치거나 시그니처를 변경하는 작업

### Never do

- 느슨한 비교(`value == null`)로 바꿔 `undefined`에 `true`를 반환하지 않는다.
