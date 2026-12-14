# getTypeTag — 네이티브 타입 태그 조회

## Purpose

`typeof`로 구분되지 않는 내장 객체와 `null`/`undefined`를 빠르고 정확하게 판별하기 위해 내부 `[[Class]]` 타입 태그 문자열을 반환하는 `getTypeTag` 함수를 소유한다.

## Conventions

- `null`과 `undefined`는 `Object.prototype.toString.call` 호출 없이 패키지 상수(`NULL_TAG`, `UNDEFINED_TAG`)를 즉시 반환한다.
- 그 외 모든 값은 `Object.prototype.toString.call(value)` 결과를 변형 없이 그대로 반환한다.

## Boundaries

### Always do

- `null`과 `undefined` 단축 분기에는 `constant/typeTag`의 상수를 사용한다
- 함수·비동기 함수·내장 객체의 태그를 네이티브 `toString` 결과 그대로 유지한다

### Ask first

- `Symbol.toStringTag`나 커스텀 타입 태그를 재해석하거나 변형하는 로직 추가

### Never do

- `[object X]` 형식의 네이티브 태그 문자열을 임의의 소문자/축약 이름으로 변환해 반환
- `null`/`undefined` 단축 분기를 제거해 불필요한 `toString.call` 오버헤드를 추가
