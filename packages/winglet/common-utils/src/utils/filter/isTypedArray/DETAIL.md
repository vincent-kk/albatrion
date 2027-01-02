# isTypedArray contract

## Requirements

- `isTypedArray`는 realm과 무관하게 typed array의 내장 타입 슬롯을 확인하며 `DataView`는 제외합니다. 인스턴스의 사용자 정의 태그나 프로퍼티를 타입 증거로 삼지 않습니다. 네이티브 태그 getter는 다른 모든 값에 `undefined`를 반환하므로 별도의 view 검사를 반복하지 않습니다.

## API Contracts

- 모듈 초기화 시 `Uint8Array.prototype`의 프로토타입(`%TypedArray%.prototype`)에서 네이티브 `Symbol.toStringTag` 접근자의 `get` 함수를 바인딩(`getTypedArrayName`)하고, 반환값이 `undefined`가 아닌 경우만 `true`로 판정한다.
- `TypedArray` 유니온은 `Uint8Array`, `Uint8ClampedArray`, `Uint16Array`, `Uint32Array`, `BigUint64Array`, `Int8Array`, `Int16Array`, `Int32Array`, `BigInt64Array`, `Float32Array`, `Float64Array` 11종을 포함한다.
- `ArrayBuffer`, `DataView`, 일반 배열, 원시값 및 `[Symbol.toStringTag]`를 위조한 일반 객체는 모두 `false`를 반환한다.

## Acceptance Criteria

### typed-array-cross-realm — realm 독립 TypedArray 및 DataView 구분

- 로컬 realm과 `node:vm` 새 컨텍스트에서 생성한 `DataView`, `Uint8Array`, `Int16Array`에 대해 `isTypedArray` 결과가 동일하다(`Uint8Array`·`Int16Array`는 `true`, `DataView`는 `false`, `src/__tests__/publicTypedArray.round4.test.ts`로 검증).

## Last Updated

`TypedArray` 대상 타입 목록이나 네이티브 타입 슬롯 판별 방식이 바뀔 때 갱신합니다.
