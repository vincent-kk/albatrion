# isArrayBuffer contract

## Requirements

- `isArrayBuffer`는 현재 realm의 `ArrayBuffer` 생성자에 대한 `instanceof` 검사로 원시 이진 버퍼만 `true`로 판별한다.

## API Contracts

- `TypedArray`, `DataView`, `SharedArrayBuffer` 및 일반 배열·원시값에는 모두 `false`를 반환한다.
- `instanceof ArrayBuffer` 기반이므로 다른 realm에서 생성된 `ArrayBuffer`는 `false`로 판정된다.

## Acceptance Criteria

### isArrayBuffer — 이 문서의 요구와 API 계약

- `isArrayBuffer`는 현재 realm의 `ArrayBuffer` 생성자에 대한 `instanceof` 검사로 원시 이진 버퍼만 `true`로 판별한다.
- `TypedArray`, `DataView`, `SharedArrayBuffer` 및 일반 배열·원시값에는 모두 `false`를 반환한다.
- `instanceof ArrayBuffer` 기반이므로 다른 realm에서 생성된 `ArrayBuffer`는 `false`로 판정된다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`ArrayBuffer` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
