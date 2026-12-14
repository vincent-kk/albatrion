# isValidRegexPattern contract

## Requirements

- `isValidRegexPattern`은 문자열 패턴을 `new RegExp(pattern)`으로 컴파일해 구문이 유효하면 `true`, `SyntaxError`가 발생하면 예외를 던지지 않고 `false`를 반환한다.

## API Contracts

- 빈 문자열(`''`)은 유효한 정규식 패턴으로 간주되어 `true`를 반환한다.
- 패턴 문자열 자체의 구문만 검증하며 정규식 플래그 유효성이나 정규식 실행 성능(백트래킹 안전성)은 검사하지 않는다.

## Acceptance Criteria

### isValidRegexPattern — 이 문서의 요구와 API 계약

- `isValidRegexPattern`은 문자열 패턴을 `new RegExp(pattern)`으로 컴파일해 구문이 유효하면 `true`, `SyntaxError`가 발생하면 예외를 던지지 않고 `false`를 반환한다.
- 빈 문자열(`''`)은 유효한 정규식 패턴으로 간주되어 `true`를 반환한다.
- 패턴 문자열 자체의 구문만 검증하며 정규식 플래그 유효성이나 정규식 실행 성능(백트래킹 안전성)은 검사하지 않는다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

정규식 구문 검증 범위(빈 문자열·플래그 지원 등)가 바뀔 때 갱신합니다.
