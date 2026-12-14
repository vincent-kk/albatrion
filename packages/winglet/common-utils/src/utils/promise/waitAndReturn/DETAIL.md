# waitAndReturn contract

## Requirements

- `waitAndReturn(fn?, ms?)`은 `fn`을 즉시 호출하고 결과 전달만 지정한 최소 지연 시간 이후로 늦춘다. `fn`이 `undefined`면 지연 후 `undefined`로 resolve한다.
- 콜백이 동기적으로 예외를 던지거나 거부된 Promise를 반환해도 지정한 대기 시간이 지난 뒤에만 거부로 드러나며, 대기 도중 `unhandledRejection`을 발생시키지 않는다.
- `AbortSignal` 옵션을 받지 않는다.

## API Contracts

- `waitAndReturn<Return>(fn: Fn<[], Return> | undefined, ms = 0): Promise<Return | undefined>` — `fn`을 `Promise.resolve().then(() => (typeof fn === 'function' ? fn() : undefined))`로 즉시 시작하고 형제 `delay(ms)`와 함께 `Promise.allSettled`로 대기한다. 첫 번째 정착 결과(`pending`)가 `rejected`면 그 `reason`을 던지고, 아니면 `value`를 반환한다.

## Acceptance Criteria

### wait-and-return-timing — 즉시 실행과 최소 대기 보장

- 시간이 흐르기 전(마이크로태스크 경계)에 콜백을 호출하고, 결과는 지정한 지연 이전에는 전달하지 않으며 지연 도달 시점에 전달한다(가상 타이머로 경계 검증).
- `fn`이 `undefined`면 `undefined`로 resolve하고, 동기·비동기 콜백과 콜백이 던진 에러를 최소 지연 후 동일하게 전달한다.

### wait-and-return-rejection-safety — waitAndReturn의 거부 지연과 안전성

- 콜백의 동기 throw는 지정한 대기 시간이 지난 뒤에만 거부로 드러난다(가상 타이머로 경계 검증).
- 콜백이 이미 거부된 Promise를 반환해도 대기 도중 `unhandledRejection`이 발생하지 않는다.

## Last Updated

최소 대기 보장 방식, `Promise.allSettled` 거부 안전성, 또는 인자 계약이 바뀔 때 갱신합니다.