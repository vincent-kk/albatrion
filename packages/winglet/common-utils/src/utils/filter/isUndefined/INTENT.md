# isUndefined — 엄격한 undefined 타입 가드

## Purpose

`null`과 구분해 명시적 또는 미초기화 `undefined` 값만 판별하는 `isUndefined`를 소유한다.

## Conventions

- 엄격 동등 비교(`value === undefined`)만 사용해 `null` 및 다른 falsy 값과 구별한다.

## Boundaries

### Always do

- `null`에는 `false`를, 인자 생략 호출(`isUndefined()`)에는 `true`를 반환한다.

### Ask first

- `isNil`과 경계를 합치거나 시그니처를 변경하는 작업

### Never do

- 느슨한 비교(`value == null`)로 바꿔 `null`에 `true`를 반환하지 않는다.
