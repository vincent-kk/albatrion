# isNull contract

## Requirements

- `isNull`은 `value === null` 비교로 `null`에만 `true`를 반환하고 `value is null`로 좁힌다.

## API Contracts

- `undefined`, `0`, `''`, `false`, `NaN` 및 모든 객체에는 `false`를 반환한다.

## Acceptance Criteria

### isNull — 이 문서의 요구와 API 계약

- `isNull`은 `value === null` 비교로 `null`에만 `true`를 반환하고 `value is null`로 좁힌다.
- `undefined`, `0`, `''`, `false`, `NaN` 및 모든 객체에는 `false`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`isNull`의 `null` 판별 계약이 바뀔 때 갱신합니다.
