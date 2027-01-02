# isWeakMap — WeakMap 인스턴스 타입 가드

## Purpose

`Map`이나 `WeakSet`·일반 객체와 구분해 `WeakMap` 인스턴스를 판별하는 `isWeakMap`을 소유한다.

## Conventions

- `value instanceof WeakMap`으로 판별하며 `get`/`set`/`has` 메서드 유무에 의한 duck-typing은 사용하지 않는다.

## Boundaries

### Always do

- `WeakMap` 인스턴스만 `true`로 판별하고 `Map`과 `WeakSet`에는 `false`를 반환한다.

### Ask first

- cross-realm `WeakMap` 지원을 위해 `getTypeTag` 기반 판별로 전환하는 변경

### Never do

- `Map` 인스턴스나 메서드 형태가 유사한 일반 객체를 `true`로 판정하지 않는다.
