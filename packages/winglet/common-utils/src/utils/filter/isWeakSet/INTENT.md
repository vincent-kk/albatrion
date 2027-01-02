# isWeakSet — WeakSet 인스턴스 타입 가드

## Purpose

`Set`이나 `WeakMap`·배열과 구분해 `WeakSet` 인스턴스를 판별하는 `isWeakSet`을 소유한다.

## Conventions

- `value instanceof WeakSet`으로 판별하며 `add`/`has`/`delete` 메서드 유무에 의한 duck-typing은 사용하지 않는다.

## Boundaries

### Always do

- `WeakSet` 인스턴스만 `true`로 판별하고 `Set`과 `WeakMap`에는 `false`를 반환한다.

### Ask first

- cross-realm `WeakSet` 지원을 위해 `getTypeTag` 기반 판별로 전환하는 변경

### Never do

- `Set` 인스턴스나 메서드 형태가 유사한 일반 객체를 `true`로 판정하지 않는다.
