# isSharedArrayBuffer — SharedArrayBuffer 환경 안전 타입 가드

## Purpose

크로스 오리진 격리가 없거나 구형 런타임에서 `SharedArrayBuffer` 전역이 비활성화된 환경에서도 예외 없이 `ArrayBuffer`·뷰와 구분해 `SharedArrayBuffer` 인스턴스를 판별하는 `isSharedArrayBuffer`를 소유한다.

## Conventions

- 모듈 스코프에서 `globalThis.SharedArrayBuffer`를 한 번만 캡처해 두고 `SharedArrayBuffer !== undefined` 가드 뒤 `instanceof SharedArrayBuffer`로 판별한다.

## Boundaries

### Always do

- `SharedArrayBuffer` 전역 부재 시 예외 없이 `false`를 반환한다.
- 일반 `ArrayBuffer`, `TypedArray`, `DataView`에 `false`를 반환한다.

### Ask first

- cross-realm `SharedArrayBuffer` 지원을 위해 `getTypeTag` 기반으로 전환하는 변경
- 매 호출 시 `globalThis.SharedArrayBuffer`를 동적으로 조회하도록 바꾸는 변경

### Never do

- `undefined` 가드 없이 `instanceof SharedArrayBuffer`를 실행해 미지원 환경에서 `ReferenceError`를 유발하지 않는다.
- 일반 `ArrayBuffer` 인스턴스에 `true`를 반환하지 않는다.
