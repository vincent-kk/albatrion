# isArrayLike — 유사 배열 객체 타입 가드

## Purpose

실제 `Array`는 아니지만 숫자 `length`와 인덱스 접근을 제공하는 객체(`arguments`, `NodeList`, `TypedArray`, 커스텀 유사 배열)를 문자열·일반 객체와 구분해 `ArrayLike<unknown>`으로 좁히는 `isArrayLike`를 소유한다.

## Conventions

- `typeof value === 'object'`와 `value !== null` 조건으로 `string`·함수·원시값을 배제한다.
- 비어 있지 않은(`length > 0`) 유사 배열은 O(1) 비용을 유지하기 위해 마지막 인덱스(`length - 1 in value`) 존재 여부만 확인한다.

## Boundaries

### Always do

- 문자열(`''`, `'hello'`)을 유사 배열에서 제외한다(`typeof === 'string'`).
- 음수 `length`나 마지막 인덱스가 없는 `{ length: 2 }`·끝 슬롯이 비어 있는 희소 배열(`new Array(3)`)을 `false`로 판정한다.

### Ask first

- `0..length-1` 전체 인덱스를 순회해 중간 홀을 거부하거나 `length` 상한·정수 여부를 추가로 검증하는 변경
- 원시 `string`을 `ArrayLike`에 포함하도록 정책을 바꾸는 변경

### Never do

- `typeof value.length === 'number'`만으로 판정해 `{ length: 2 }`나 `{ length: -1 }`을 허용하지 않는다.
