# isRegex — RegExp 인스턴스 타입 가드

## Purpose

정규식 형태의 문자열이나 `{ source, flags }` 유사 객체와 구분해 `RegExp` 인스턴스를 판별하는 `isRegex`를 소유한다.

## Conventions

- `value instanceof RegExp`로 판별하며 문자열 구문 검사는 형제 `isValidRegexPattern`에 맡긴다.

## Boundaries

### Always do

- 리터럴(`/pattern/`)과 `RegExp` 생성자 인스턴스만 `true`로 판별한다.

### Ask first

- cross-realm `RegExp` 지원을 위해 `getTypeTag` 기반 판별로 전환하는 변경

### Never do

- `'/pattern/'` 같은 문자열이나 `{ source }` 유사 객체를 `true`로 판정하지 않는다.
