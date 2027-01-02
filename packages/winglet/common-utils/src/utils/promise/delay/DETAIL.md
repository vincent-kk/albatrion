# delay contract

## Requirements

- `delay(ms?, { signal? })`는 지정한 `ms` 이후 resolve하는 Promise를 반환하고, `AbortSignal`로 취소하면 `AbortError`로 거부한다 — 호출 시점에 이미 abort된 signal은 타이머를 생성하지 않고 즉시 거부한다.
- 유한 지연이 호스트 타이머의 `2^31 − 1`ms(`0x7fffffff`) 한도를 넘으면 그 한도 이하의 구간으로 나누어 전체 시간을 기다린다. `Infinity`는 취소될 때까지 대기한다. 각 구간의 타이머와 abort 리스너를 정리하여 긴 대기가 즉시 끝나는 타이머 오버플로를 막는다.

## API Contracts

- `delay(ms = 0, options?: DelayOptions): Promise<void>` — `options.signal`이 호출 전 이미 `aborted`면 `AbortError('SIGNAL_RECEIVED_BEFORE_RUN', 'Aborted before run')`로 즉시 거부한다(타이머 미생성). 대기 중 abort되면 `clearTimeout` 후 `AbortError('SIGNAL_RECEIVED', 'Abort signal received')`로 거부하고, 정상 만료 시 `removeEventListener`로 리스너를 제거한 뒤 resolve한다.
- `DelayOptions`는 `signal?: AbortSignalValue`를 정의하며 형제 `timeout`·`withTimeout`이 함께 참조한다.
- `ms > 0x7fffffff`이면 `delay(0x7fffffff, options).then(() => delay(ms - 0x7fffffff, options))`로 재귀 분할한다.

## Acceptance Criteria

### delay-abort-contract — delay의 AbortSignal 계약

- 100ms delay는 99ms 시점에는 resolve되지 않고 100ms에 resolve된다(가상 타이머로 경계 검증).
- 대기 중 abort되면 `'Abort signal received'` 메시지로 거부된다.
- 호출 전 이미 abort된 signal을 넘기면 `'Aborted before run'` 메시지로 즉시 거부되고 `setTimeout`이 전혀 호출되지 않는다.

## Last Updated

지연 구간 분할, `AbortSignal` 리스너 정리, 또는 `AbortError` 거부 계약이 바뀔 때 갱신합니다.