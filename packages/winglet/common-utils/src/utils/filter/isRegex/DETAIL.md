# isRegex contract

## Requirements

- `isRegex`는 현재 realm의 `RegExp` 생성자에 대한 `instanceof` 검사로 `RegExp` 인스턴스만 `true`로 판별한다.

## API Contracts

- 정규식 문자열(`'/pattern/'`)과 regex-like 일반 객체(`{ source: 'pattern' }`)에는 `false`를 반환한다.
- `instanceof RegExp` 기반이므로 다른 realm에서 생성된 `RegExp` 인스턴스는 `false`로 판정된다.

## Acceptance Criteria

### isRegex — 이 문서의 요구와 API 계약

- `isRegex`는 현재 realm의 `RegExp` 생성자에 대한 `instanceof` 검사로 `RegExp` 인스턴스만 `true`로 판별한다.
- 정규식 문자열(`'/pattern/'`)과 regex-like 일반 객체(`{ source: 'pattern' }`)에는 `false`를 반환한다.
- `instanceof RegExp` 기반이므로 다른 realm에서 생성된 `RegExp` 인스턴스는 `false`로 판정된다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`RegExp` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
