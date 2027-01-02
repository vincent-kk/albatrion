# isDataView — DataView 인스턴스 타입 가드

## Purpose

버퍼 뷰 중 `TypedArray`와 달리 임의 바이트 오프셋과 엔디안 제어를 제공하는 `DataView` 인스턴스를 `ArrayBuffer` 및 `TypedArray`와 구분해 판별하는 `isDataView`를 소유한다.

## Conventions

- `value instanceof DataView`로 판별하며, `ArrayBuffer.isView`로 대체하지 않는다.

## Boundaries

### Always do

- `DataView` 인스턴스만 `true`로 판별하고 `ArrayBuffer`·`TypedArray`에는 `false`를 반환한다.

### Ask first

- cross-realm `DataView` 지원을 위해 `getTypeTag` 기반 판별로 전환하는 변경

### Never do

- `ArrayBuffer.isView`를 사용해 `TypedArray`까지 `true`로 판정하지 않는다.
