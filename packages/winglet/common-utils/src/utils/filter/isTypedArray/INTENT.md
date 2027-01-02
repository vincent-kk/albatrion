# isTypedArray — realm 독립 TypedArray 타입 가드

## Purpose

다른 실행 컨텍스트(vm·iframe)에서 넘어온 인스턴스까지 포함해 모든 표준 `TypedArray` 뷰를 `DataView` 및 위조 태그 객체와 구분해 판별하고 `TypedArray` 유니온을 소유한다.

## Conventions

- `%TypedArray%.prototype`의 네이티브 `Symbol.toStringTag` getter를 모듈 로드 시 한 번 바인딩해(`getTypedArrayName`) 내부 타입 슬롯을 읽는다.
- `ArrayBuffer.isView`로 감싼 뒤 `DataView`를 빼는 이중 검사 대신 네이티브 getter가 `DataView`와 일반 객체에 `undefined`를 반환하는 성질을 직접 활용한다.

## Boundaries

### Always do

- realm과 무관하게 표준 `TypedArray` 11종만 `true`로 판별하고 `DataView`는 `false`로 배제한다.
- 인스턴스의 사용자 정의 `Symbol.toStringTag` 속성을 타입 증거로 인정하지 않는다.

### Ask first

- `TypedArray` 유니온 타입 멤버를 추가·변경하거나 판별 메커니즘을 교체하는 변경

### Never do

- `ArrayBuffer.isView` 단독으로 판정해 `DataView`를 포함시키지 않는다.
- 인스턴스의 프로퍼티 조회(`value[Symbol.toStringTag]`)로 위조 가능한 태그를 신뢰하지 않는다.
- 개별 `TypedArray` 11종에 대한 `instanceof` 체인으로 바꿔 cross-realm 호환성을 깨뜨리지 않는다.
