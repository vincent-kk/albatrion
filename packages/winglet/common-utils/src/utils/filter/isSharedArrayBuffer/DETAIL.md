# isSharedArrayBuffer contract

## Requirements

- `isSharedArrayBuffer`는 `SharedArrayBuffer` 전역이 존재하는 환경에서는 `SharedArrayBuffer` 인스턴스만 `true`로 판별하고, 전역이 없는 환경에서도 예외 없이 `false`를 반환한다.

## API Contracts

- 모듈 스코프에서 `globalThis.SharedArrayBuffer`를 한 번 캡처해 두고 `SharedArrayBuffer !== undefined` 가드를 거친 뒤 `value instanceof SharedArrayBuffer`로 판별한다.
- 일반 `ArrayBuffer`, `TypedArray`, `DataView`에는 `false`를 반환한다.

## Acceptance Criteria

### shared-array-buffer-guard — SharedArrayBuffer 판별 및 환경 가드

- 실제 `SharedArrayBuffer` 인스턴스에 `true`를 반환한다.
- `null`, `undefined`, 원시값, 일반 객체, 배열, 일반 `ArrayBuffer`에 `false`를 반환한다.
- 전역 `SharedArrayBuffer`를 `undefined`로 스텁한 상황에서도 예외 없이 `false`를 반환한다.

## Last Updated

`SharedArrayBuffer` 전역 가드 방식이나 판별 정책이 바뀔 때 갱신합니다.
