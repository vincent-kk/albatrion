# isSymbol contract

## Requirements

- `isSymbol`은 `typeof value === 'symbol'`로 원시 `symbol` 값만 `true`로 판별한다.

## API Contracts

- `Symbol()`, `Symbol('desc')`, `Symbol.for('key')`, `Symbol.iterator` 등 모든 원시 심볼에 `true`를 반환하며, 문자열과 박싱된 심볼 객체(`Object(Symbol())`)에는 `false`를 반환한다.

## Acceptance Criteria

### isSymbol — 이 문서의 요구와 API 계약

- `isSymbol`은 `typeof value === 'symbol'`로 원시 `symbol` 값만 `true`로 판별한다.
- `Symbol()`, `Symbol('desc')`, `Symbol.for('key')`, `Symbol.iterator` 등 모든 원시 심볼에 `true`를 반환하며, 문자열과 박싱된 심볼 객체(`Object(Symbol())`)에는 `false`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`isSymbol`의 원시 심볼 판별 범위가 바뀔 때 갱신합니다.
