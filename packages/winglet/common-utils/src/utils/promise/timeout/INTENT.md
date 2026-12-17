# timeout — 항상 TimeoutError로 거부하는 타이머

## Purpose

지정 시간이 경과하면 항상 `TimeoutError`로 거부하는 `timeout` 함수를 소유한다. `Promise.race` 기반 타임아웃 구성과 형제 `withTimeout`의 기반 프리미티브로, 패키지의 `TimeoutError` 계약을 소비하는 canonical 위치다.

## Conventions

- 내부 지연과 `AbortSignal` 취소 정리는 형제 `delay` 진입점에 위임한다.
- 정상 resolve하는 경로를 두지 않고 항상 `TimeoutError` 또는 전파된 `AbortError`로 거부한다.

## Boundaries

### Always do

- `TimeoutError`를 `@/common-utils/errors/TimeoutError` 개별 파일 경로에서 직접 import한다
- `delay`가 `AbortError`로 거부할 때 가로채지 않고 그대로 호출자에게 전파한다

### Ask first

- `TimeoutError` 코드(`AFTER_DELAY`), 메시지(`Timeout after ${ms}ms`), 또는 `extra.delay` payload 구조 변경

### Never do

- `timeout()`이 조건에 따라 정상 resolve하도록 반환 계약을 변경
- `delay`를 우회해 독자적인 `setTimeout`/`AbortSignal` 정리 로직을 중복 구현
