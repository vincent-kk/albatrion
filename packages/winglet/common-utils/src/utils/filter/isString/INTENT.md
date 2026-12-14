# isString — 원시 string 타입 가드

## Purpose

박싱된 `String` 래퍼 객체와 구분해 원시 `string` 값만 판별하는 `isString`을 소유한다.

## Conventions

- `typeof value === 'string'`으로 판별하며 `String` 객체(`instanceof String`)를 포함하지 않는다.

## Boundaries

### Always do

- 빈 문자열(`''`)은 유효한 원시 문자열이므로 `true`를 반환한다.
- 박싱된 `new String(...)` 객체와 인자 생략 호출(`isString()`)에는 `false`를 반환한다.

### Ask first

- `new String(...)` 래퍼 객체를 포함하도록 판별 범위를 넓히는 변경

### Never do

- `String` 객체를 `true`로 판정하거나 문자열이 아닌 값을 강제 변환하지 않는다.
