# isWeakMap contract

## Requirements

- `isWeakMap`은 현재 realm의 `WeakMap` 생성자에 대한 `instanceof` 검사로 `WeakMap` 인스턴스만 `true`로 판별한다.

## API Contracts

- `Map`, `WeakSet`, 일반 객체에는 `false`를 반환한다.
- `instanceof WeakMap` 기반이므로 다른 realm의 `WeakMap` 인스턴스는 `false`로 판정된다.

## Acceptance Criteria

### isWeakMap — 이 문서의 요구와 API 계약

- `isWeakMap`은 현재 realm의 `WeakMap` 생성자에 대한 `instanceof` 검사로 `WeakMap` 인스턴스만 `true`로 판별한다.
- `Map`, `WeakSet`, 일반 객체에는 `false`를 반환한다.
- `instanceof WeakMap` 기반이므로 다른 realm의 `WeakMap` 인스턴스는 `false`로 판정된다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`WeakMap` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
