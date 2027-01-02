# isBlob contract

## Requirements

- `isBlob`은 `Blob` 전역이 존재하는 환경에서는 `Blob` 인스턴스(하위 클래스 `File` 포함)에 `true`를 반환하고, `Blob` API가 없는 환경에서도 예외 없이 `false`를 반환한다.

## API Contracts

- `isBlob`의 선언(`BlobValue`)은 소비자에게 전역 `Blob` 선언이 있을 때 그 타입으로 좁히며, 전역 타입이 없는 환경에도 bare `Blob` 타입을 요구하지 않는다(`never`로 폴백). 런타임 생성자 가드는 바꾸지 않는다.
- 모듈 스코프에서 `globalThis.Blob`을 한 번 캡처해 두고 `Blob !== undefined` 가드를 거친 뒤 `value instanceof Blob`으로 판별한다.

## Acceptance Criteria

### blob-environment-guard — isBlob의 환경 가드

- 실제 `Blob` 인스턴스는 `true`, `null`/`undefined`/일반 객체/배열/`ArrayBuffer`는 `false`다.
- 전역 `Blob`을 `undefined`로 스텁한 상황에서도 예외 없이 `false`를 반환한다.

## Last Updated

`Blob` 전역 가드 방식이나 `BlobValue` 조건부 타입 선언이 바뀔 때 갱신합니다.
