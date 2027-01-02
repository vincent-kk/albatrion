# waitAndExecute contract

## Requirements

- `waitAndExecute(fn?, ms?)`은 지연 이후에 `fn`을 호출한다; `fn`이 `undefined`면 지연 후 `undefined`로 resolve한다.
- `AbortSignal` 옵션을 받지 않는다.

## API Contracts

- `waitAndExecute<Return>(fn: Fn<[], Return> | undefined, ms = 0): Promise<Return | undefined>` — `await delay(ms)` 이후 `typeof fn === 'function' ? fn() : undefined`를 반환한다.
- 동기 함수와 비동기 함수 모두 지원하며 `fn`이 던지거나 거부한 오류는 지연 완료 후 호출자에게 그대로 전파된다.

## Acceptance Criteria

### wait-and-execute-timing — waitAndExecute의 지연 실행 계약

- 지정한 지연 이전에는 콜백을 호출하지 않고, 지연 도달 시점에 호출한다(가상 타이머로 경계 검증).
- 기본 지연(`0`)으로 동작하고 `fn`이 `undefined`면 `undefined`로 resolve한다.
- 동기·비동기 콜백의 반환값과 콜백이 던진 에러를 지연 이후 동일하게 전파한다.

## Last Updated

지연 후 실행 순서, 기본 지연값, 또는 `undefined` 함수 처리 계약이 바뀔 때 갱신합니다.