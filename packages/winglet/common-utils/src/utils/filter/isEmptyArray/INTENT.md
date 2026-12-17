# isEmptyArray — 빈 배열 판별

## Purpose

값이 실제 `Array`이면서 `length === 0`인 빈 배열인지 판별하는 `isEmptyArray`를 소유한다.

## Conventions

- 배열 여부 판별은 형제 `isArray`에 위임하고 `length === 0`과 결합한다.

## Boundaries

### Always do

- 유사 배열 객체(`{ length: 0 }`)와 빈 문자열(`''`)에 `false`를 반환한다.

### Ask first

- 희소 배열(`new Array(3)`)을 빈 배열로 간주하도록 기준을 바꾸는 변경
- 반환 타입을 `value is []` 같은 타입 가드로 바꾸는 변경

### Never do

- `Array.isArray` 검사를 생략하고 `length === 0`만으로 판정하지 않는다.
