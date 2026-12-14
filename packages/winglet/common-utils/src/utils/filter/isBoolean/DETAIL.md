# isBoolean contract

## Requirements

- `isBoolean`은 `typeof value === 'boolean'`으로 원시 불리언 값(`true`, `false`)만 `true`로 판별한다.

## API Contracts

- `1`, `0`, `'true'`, `'false'`, `null`, `undefined` 및 박싱된 `new Boolean(...)` 객체(`typeof === 'object'`)는 모두 `false`를 반환한다.

## Acceptance Criteria

### isBoolean — 이 문서의 요구와 API 계약

- `isBoolean`은 `typeof value === 'boolean'`으로 원시 불리언 값(`true`, `false`)만 `true`로 판별한다.
- `1`, `0`, `'true'`, `'false'`, `null`, `undefined` 및 박싱된 `new Boolean(...)` 객체(`typeof === 'object'`)는 모두 `false`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`isBoolean`의 원시 불리언 판별 범위가 바뀔 때 갱신합니다.
