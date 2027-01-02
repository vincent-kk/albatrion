# isBuffer — Node.js Buffer 환경 안전 타입 가드

## Purpose

Node.js 환경에서는 `Buffer`를 `Buffer` 타입으로 좁히고, Node 타입 패키지가 없는 브라우저·플랫폼 중립 소비자에서도 선언 오류와 런타임 예외 없이 동작하는 `isBuffer`를 소유한다.

## Conventions

- 모듈 스코프에서 `globalThis.Buffer`를 한 번 캡처하고 `Buffer !== undefined` 가드 뒤 `Buffer.isBuffer(value)`에 위임한다.
- 반환 타입 `BufferValue`는 `globalThis.Buffer.isBuffer` 존재 시 해당 타입으로, 부재 시 `Uint8Array`로 추론해 `@types/node` 없는 소비자를 보호한다.

## Boundaries

### Always do

- 브라우저 및 플랫폼 중립 소비자(`@types/node` 미설치)가 선언 파일을 오류 없이 타입 검사할 수 있게 유지한다.
- `Buffer`가 없는 환경에서도 예외 없이 `false`를 반환한다.

### Ask first

- `Buffer.isBuffer` 대신 `instanceof Buffer`로 교체해 cross-realm `Buffer` 판별을 바꾸는 변경
- `BufferValue` 폴백 타입(`Uint8Array`) 변경

### Never do

- 반환 타입에 bare `Buffer`를 직접 사용해 브라우저 전용 빌드의 타입 검사를 깨뜨리지 않는다.
- 일반 `Uint8Array`나 `ArrayBuffer`에 `true`를 반환하지 않는다.
