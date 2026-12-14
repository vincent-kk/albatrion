# withTimeout contract

## Requirements

- `withTimeout(fn, ms, { signal? })`은 `fn()`과 `timeout(ms)`를 경주시켜 먼저 정착하는 쪽을 채택하고, 진 쪽의 타이머를 정리한다. `fn`이 동기적으로 throw하면 그 예외는 Promise 거부가 아니라 `withTimeout` 호출 자체의 동기 예외로 전파된다.
- 호출 시점에 외부 `signal`이 이미 abort됐으면 `fn()`을 호출하지 않고 `ms`를 기다리지 않고 즉시 `AbortError`로 거부한다.
- 중단된 외부 `signal`을 먼저 처리한 뒤 전역 `AbortController` 지원을 확인한다. 지원이 없으면 원본 함수를 시작하지 않고 동기 `TypeError`를 던진다. 이 API에는 `AbortController` 또는 호환 폴리필이 필요하며, 내부 controller 생성과 외부 리스너 등록은 원본 함수의 동기 호출 뒤에 유지한다.

## API Contracts

- `withTimeout<T>(fn: AsyncFn<[], T>, ms: number, options?: DelayOptions): Promise<T>` — 먼저 `externalSignal?.aborted`면 `fn()`을 호출하지 않고 `AbortError('SIGNAL_RECEIVED_BEFORE_RUN', 'Aborted before run')`로 거부한다. 이어서 `typeof AbortController !== 'function'`이면 `TypeError`를 동기 throw한다.
- 그다음 `fn()`을 abort 리스너 등록보다 먼저 호출하고(동기 throw가 `externalSignal`에 리스너를 남기지 않기 위함), 내부 `AbortController`를 만들어 외부 `signal`과 연결한다(외부 `signal`이 `fn()` 도중 이미 aborted됐으면 리스너를 등록하지 않고 내부 controller를 바로 abort한다 — `abort` 이벤트는 이미 abort된 signal에서 다시 발생하지 않기 때문이다).
- `Promise.race([pending, timeout(ms, { ...options, signal: controller.signal })])` 이후 `finally`에서 외부 리스너 제거와 내부 `controller.abort()`(대기 중이던 `delay` 타이머 정리)를 수행한다.

## Acceptance Criteria

### with-timeout-race-cleanup — withTimeout의 경주 정리와 동기 throw 격리

- `fn`이 timeout보다 먼저 resolve하면 내부 타이머가 즉시 정리된다(반복 호출에도 타이머가 누적되지 않는다).
- `fn`이 동기적으로 throw하면 `withTimeout` 호출 자체가 그 예외로 동기적으로 throw하고, 호출자가 넘긴 signal에는 abort 리스너가 전혀 등록되지 않는다.
- `fn`이 timeout보다 오래 걸리면 `'Timeout after {ms}ms'`로 거부되고, 외부 signal이 timeout보다 먼저 abort되면 `'Abort signal received'`로 거부된다.
- 호출 전 이미 abort된 signal을 넘기면 원본 함수를 시작하지 않고 timeout을 기다리지 않고 즉시 `AbortError`로 거부된다.

## Last Updated

경주 정리, `AbortController` 확인 순서, 또는 동기 예외 격리 계약이 바뀔 때 갱신합니다.