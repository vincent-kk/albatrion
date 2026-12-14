# isPromise contract

## Requirements

- `isPromise`는 현재 realm의 `Promise` 생성자에 대한 `instanceof` 검사로 실제 `Promise` 인스턴스만 `true`로 판별한다.

## API Contracts

- `{ then: () => {} }` 같은 thenable 객체, `Promise`를 반환하는 함수 자체, 다른 realm에서 생성된 `Promise` 인스턴스는 모두 `false`를 반환한다.
- `async` 함수 호출 결과, `Promise.resolve()`, `Promise.reject()` 및 현재 realm의 `Promise` 하위 클래스 인스턴스에는 `true`를 반환한다.

## Acceptance Criteria

### isPromise — 이 문서의 요구와 API 계약

- `isPromise`는 현재 realm의 `Promise` 생성자에 대한 `instanceof` 검사로 실제 `Promise` 인스턴스만 `true`로 판별한다.
- `{ then: () => {} }` 같은 thenable 객체, `Promise`를 반환하는 함수 자체, 다른 realm에서 생성된 `Promise` 인스턴스는 모두 `false`를 반환한다.
- `async` 함수 호출 결과, `Promise.resolve()`, `Promise.reject()` 및 현재 realm의 `Promise` 하위 클래스 인스턴스에는 `true`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

thenable 허용 여부나 cross-realm `Promise` 판별 정책이 바뀔 때 갱신합니다.
