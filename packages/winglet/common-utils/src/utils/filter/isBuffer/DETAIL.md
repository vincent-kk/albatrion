# isBuffer contract

## Requirements

- `isBuffer`는 Node.js `Buffer`가 존재하는 환경에서 `Buffer` 인스턴스만 `true`로 판별하며, `Buffer`가 없는 환경에서도 예외 없이 `false`를 반환한다.
- 브라우저 전용 선언 환경에서도 `@types/node` 없이 선언을 읽고 타입 검사할 수 있어야 한다.

## API Contracts

- `isBuffer`의 타입 좁힘은 Node 전역 선언이 있으면 해당 `Buffer` 타입이고, 브라우저 전용 선언에서는 `Uint8Array`입니다. Node 타입 패키지 없이도 선언을 읽을 수 있어야 브라우저 소비자의 타입 검사가 가능합니다.
- 모듈 스코프에서 `globalThis.Buffer`를 한 번 캡처해 두고 `Buffer !== undefined` 가드를 거친 뒤 `Buffer.isBuffer(value)`로 판별하므로, 다른 realm의 `Buffer` 인스턴스도 `true`로 판별되고 일반 `Uint8Array`·`ArrayBuffer`는 `false`다.

## Acceptance Criteria

### buffer-declaration-neutrality — Node 전역 유무에 따른 선언 호환성

- Node 전역이 없는 브라우저 소비자 fixture(`tsconfig`에 `@types/node` 미포함)가 오류 없이 타입 검사된다.
- Node 전역이 있는 환경에서는 `isBuffer(value)` 통과 후 `value`가 `Buffer` 메서드를 보존한 `Buffer` 타입으로 좁혀진다.

## Last Updated

`Buffer` 전역 가드 방식이나 `BufferValue` 조건부 타입 좁힘 규칙이 바뀔 때 갱신합니다.
