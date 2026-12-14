# isDate — Date 인스턴스 타입 가드

## Purpose

유효 여부(`NaN` 타임스탬프)와 무관하게 값이 JavaScript `Date` 인스턴스인지 판별하는 `isDate`를 소유한다.

## Conventions

- `value instanceof Date`로 인스턴스 타입만 확인하며, Invalid Date(`isNaN(date.getTime())`) 여부는 검사하지 않는다.

## Boundaries

### Always do

- `new Date('invalid')` 같은 유효하지 않은 `Date` 인스턴스에도 `true`를 반환한다.

### Ask first

- Invalid Date를 `false`로 거절하도록 계약을 바꾸는 변경(타입 가드 의미론 변경)
- cross-realm `Date` 판별을 위한 태그 기반 검사 도입 여부

### Never do

- 날짜 형식 문자열이나 숫자 타임스탬프를 `true`로 판정하지 않는다.
