# isSet — Set 인스턴스 타입 가드

## Purpose

set-like 일반 객체나 `WeakSet`·`Map`·배열과 구분해 `Set` 인스턴스를 판별하는 `isSet`을 소유한다.

## Conventions

- `value instanceof Set`으로 판별하며 duck-typing(`size`/`has` 유무)을 사용하지 않는다.

## Boundaries

### Always do

- `Set` 인스턴스만 `true`로 판별하고 set-like 일반 객체와 `WeakSet`을 배제한다.

### Ask first

- cross-realm `Set` 판별을 위한 `getTypeTag` 기반 전환 여부(성능 민감 호출자인 `isEmpty`에 직접 영향)

### Never do

- `size`/`has` 메서드를 가진 일반 객체를 `true`로 판정하지 않는다.
