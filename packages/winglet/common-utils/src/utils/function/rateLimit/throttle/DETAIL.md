# throttle contract

## Requirements

- `throttle(fn, ms, options?)`는 타이머가 소유하는 시간 창(window)마다 leading 실행과 대기 인자의 trailing 실행을 제어한다. `leading`이면 창이 시작될 때 즉시 실행되고, `trailing`이면 창이 끝날 때 그 사이 발생한 마지막 호출의 인자로 한 번 더 실행된다.
- `signal`이 호출 시점에 이미 abort됐거나 실행 도중 abort되면 이후 실행이 일어나지 않는다.
- 반환 래퍼는 `execute`(즉시 실행)·`clear`(예정 실행 취소)·`dispose`(취소와 abort 리스너 해제) 제어 메서드를 노출하며 래핑된 함수의 반환값은 버린다(`void`).

## API Contracts

- `throttle<F extends Fn<any[]>>(fn: F, ms: number, { signal, leading = true, trailing = true }: ExecutionOptions = {}): ThrottledFn<F>`
- 호출 시 `signal?.aborted`면 즉시 반환한다. 아니면 `isIdle = context.isIdle`을 먼저 읽고 `context.setArguments(this, args)`로 최신 인자를 저장한다. `isIdle`일 때만 `context.schedule(trailing)`으로 창을 열고, `leading && isIdle`이면 `context.execute()`를 호출한다.
- `throttled.execute()`는 `context.execute()`를 호출해 활성 타이머를 건드리지 않고 저장된 인자로 즉시 실행만 한다.
- `throttled.clear()`는 `context.clear()`를 호출해 현재 창과 대기 인자를 초기화한다.
- `throttled.dispose()`는 `signal?.removeEventListener('abort', handleAbort)` 후 `context.clear()`를 호출한다. 생성 시 `signal?.addEventListener('abort', handleAbort, { once: true })`를 등록한다.

## Acceptance Criteria

### throttle-window — 쓰로틀 윈도우와 leading/trailing

- 첫 호출은 즉시 실행되고(leading 기본값 `true`), 같은 창 안의 추가 호출은 실행되지 않는다.
- 창이 끝날 때 그 사이 호출이 있었다면 마지막 인자로 한 번 더 실행되고(trailing), 없었다면 추가 실행되지 않는다.
- 반복되는 창마다 leading·trailing 패턴이 동일하게 재현된다. 타이머가 만료된 정확한 시점의 호출도 새 창을 예약한다.
- `clear()` 이후의 호출은 새 창을 예약하여 새 wrapper와 같은 leading·trailing 패턴을 유지한다. 원본 함수가 재진입해도 예약을 먼저 등록하므로 동기 재귀가 이어지지 않는다.
- abort된 signal이거나 실행 후 abort되면 이후 실행이 일어나지 않는다.

## Last Updated

쓰로틀의 기본 옵션, 시간 창 예약, 또는 제어 메서드(`execute`/`clear`/`dispose`) 계약이 바뀔 때 갱신합니다.