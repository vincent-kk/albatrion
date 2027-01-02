# isFile contract

## Requirements

- `isFile`은 `File` 전역이 존재하는 환경에서는 `File` 인스턴스만 `true`로 판별하고, `File` API가 없는 환경(구형 Node.js 등)에서도 예외 없이 `false`를 반환한다.
- `@types/node` 18처럼 `Blob`만 있고 `File` 전역 선언이 없는 환경에서도 타입 선언이 오류 없이 해석되어야 한다(`src/__tests__/platformNeutral.round3.test.ts`로 검증).

## API Contracts

- `isFile`의 선언(`FileValue`)은 소비자에게 전역 `File` 선언이 있을 때 그 타입으로 좁히며, 전역 타입이 없는 환경에도 bare `File` 타입을 요구하지 않는다(`never`로 폴백). 런타임 생성자 가드는 바꾸지 않는다.
- 모듈 스코프에서 `globalThis.File`을 한 번 캡처해 두고 `File !== undefined` 가드를 거친 뒤 `isBlob(value)`와 `value instanceof File`로 판별한다. 일반 `Blob` 인스턴스는 `false`다.

## Acceptance Criteria

### isFile — 이 문서의 요구와 API 계약

- `isFile`은 `File` 전역이 존재하는 환경에서는 `File` 인스턴스만 `true`로 판별하고, `File` API가 없는 환경(구형 Node.js 등)에서도 예외 없이 `false`를 반환한다.
- `@types/node` 18처럼 `Blob`만 있고 `File` 전역 선언이 없는 환경에서도 타입 선언이 오류 없이 해석되어야 한다(`src/__tests__/platformNeutral.round3.test.ts`로 검증).
- `isFile`의 선언(`FileValue`)은 소비자에게 전역 `File` 선언이 있을 때 그 타입으로 좁히며, 전역 타입이 없는 환경에도 bare `File` 타입을 요구하지 않는다(`never`로 폴백). 런타임 생성자 가드는 바꾸지 않는다.
- 모듈 스코프에서 `globalThis.File`을 한 번 캡처해 두고 `File !== undefined` 가드를 거친 뒤 `isBlob(value)`와 `value instanceof File`로 판별한다. 일반 `Blob` 인스턴스는 `false`다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`File` 전역 가드, `isBlob` 결합 방식 또는 `FileValue` 조건부 타입 선언이 바뀔 때 갱신합니다.
