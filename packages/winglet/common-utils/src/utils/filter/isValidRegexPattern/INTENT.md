# isValidRegexPattern — 정규식 패턴 문자열 구문 검증

## Purpose

잘못된 정규식 패턴 문자열을 `new RegExp(pattern)`으로 검증할 때 발생하는 `SyntaxError`를 외부로 전파하지 않고 안전한 boolean으로 변환해 반환하는 `isValidRegexPattern`을 소유한다.

## Conventions

- `try/catch` 안에서 `new RegExp(pattern)` 생성 성공 여부로 구문 유효성을 판단하며 flags 검증이나 의미론적 검사(ReDoS 등)는 수행하지 않는다.

## Boundaries

### Always do

- 잘못된 구문(`[`, `(`, `*`, `{5,2}` 등)에서도 예외를 삼키고 `false`를 반환한다.
- 빈 문자열(`''`)은 유효한 빈 정규식(`/(?:)/`)으로 컴파일되므로 `true`를 반환한다.

### Ask first

- flags 매개변수 추가 또는 빈 문자열을 무효로 거절하는 정책 변경

### Never do

- 컴파일 실패 예외를 호출자에게 던지지 않는다.
