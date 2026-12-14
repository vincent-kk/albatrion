# isArrayBuffer — ArrayBuffer 인스턴스 타입 가드

## Purpose

원시 이진 메모리 버퍼인 `ArrayBuffer` 인스턴스를 뷰(`TypedArray`·`DataView`)나 `SharedArrayBuffer`와 구분해 판별하는 `isArrayBuffer`를 소유한다.

## Conventions

- `value instanceof ArrayBuffer`로 판별하며, 버퍼 뷰나 공유 버퍼까지 포괄하는 검사는 두지 않는다.

## Boundaries

### Always do

- `ArrayBuffer` 인스턴스와 `TypedArray`·`DataView`·`SharedArrayBuffer`를 구분한다.
- 어떤 입력에도 예외를 던지지 않고 boolean을 반환한다.

### Ask first

- cross-realm `ArrayBuffer` 판별을 위한 타입 태그(`getTypeTag`) 기반 전환 여부

### Never do

- `ArrayBuffer.isView`나 `SharedArrayBuffer`를 포함해 뷰·공유 버퍼에 `true`를 반환하지 않는다.
