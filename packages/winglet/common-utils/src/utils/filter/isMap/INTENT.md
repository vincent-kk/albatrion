# isMap — Map 인스턴스 타입 가드

## Purpose

map-like 일반 객체나 `WeakMap`·`Set`과 구분해 `Map` 인스턴스를 판별하는 `isMap`을 소유한다.

## Conventions

- `value instanceof Map`으로 판별하며 duck-typing(`size`/`get`/`set` 유무)을 사용하지 않는다.

## Boundaries

### Always do

- `Map` 인스턴스만 `true`로 판별하고 map-like 일반 객체와 `WeakMap`을 배제한다.

### Ask first

- cross-realm `Map` 판별을 위한 `getTypeTag` 기반 전환 여부(성능 민감 호출자인 `isEmpty`에 직접 영향)

### Never do

- `size`/`has`/`get` 메서드를 가진 일반 객체를 `true`로 판정하지 않는다.
