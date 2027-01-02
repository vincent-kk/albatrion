# isBoolean — 원시 boolean 타입 가드

## Purpose

truthy/falsy 강제 변환이나 `Boolean` 래퍼 객체와 구분해 원시 `boolean` 값만 판별하는 `isBoolean`을 소유한다.

## Conventions

- `typeof value === 'boolean'`으로 판별하며 truthiness 변환이나 박싱된 객체 해제를 수행하지 않는다.

## Boundaries

### Always do

- 오직 원시 `true`/`false`에만 `true`를 반환한다.
- 인자 없이 호출(`isBoolean()`)해도 `false`를 반환한다.

### Ask first

- 박싱된 `new Boolean(...)` 인스턴스를 포함하도록 판별 범위를 넓히는 변경

### Never do

- `1`/`0`/`'true'`/`'false'`나 `Boolean` 객체를 `true`로 판정하지 않는다.
