# isError — Error 인스턴스 타입 가드

## Purpose

error-like 일반 객체(`{ name, message }`)와 구분해 실제 `Error` 및 그 하위 클래스 인스턴스를 판별하는 `isError`를 소유한다.

## Conventions

- `value instanceof Error`로 판별하며 `name`/`message` 속성 유무에 의한 duck-typing은 사용하지 않는다.

## Boundaries

### Always do

- 기본 `Error`, 내장 에러 하위 클래스(`TypeError`, `RangeError` 등), 사용자 정의 `Error` 하위 클래스를 모두 `true`로 판별한다.

### Ask first

- cross-realm `Error` 지원을 위해 `getTypeTag` 또는 프로토타입 계보 검사를 추가하는 변경

### Never do

- `error.name`/`error.message`를 가진 일반 객체를 `true`로 판정하지 않는다.
