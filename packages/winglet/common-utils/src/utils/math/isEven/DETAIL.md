# isEven contract

## Requirements

- 입력을 검증하지 않고 `value % 2 === 0` 판별 결과를 그대로 반환하며 예외를 던지지 않는다.

## API Contracts

- `0`과 양·음의 짝수 정수는 `true`를 반환한다.
- 소수점 숫자(`2.1` 등), `Infinity`, `-Infinity`, `NaN`은 나머지가 `0`이 아니므로 `false`를 반환한다.

## Acceptance Criteria

### isEven — 이 문서의 요구와 API 계약

- 입력을 검증하지 않고 `value % 2 === 0` 판별 결과를 그대로 반환하며 예외를 던지지 않는다.
- `0`과 양·음의 짝수 정수는 `true`를 반환한다.
- 소수점 숫자(`2.1` 등), `Infinity`, `-Infinity`, `NaN`은 나머지가 `0`이 아니므로 `false`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

패리티 판별식이나 비정수·특수값 처리 정책이 바뀔 때 갱신합니다.
