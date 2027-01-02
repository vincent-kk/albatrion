# debounce contract

## Requirements

- `debounce(fn, ms, options?)`는 마지막 호출 후 `ms`만큼 조용한 시간이 지나야 실행된다. 연속 호출은 매번 대기 시간을 재설정한다.
- `signal`이 호출 시점에 이미 abort됐거나 대기 중 abort되면 예정된 실행이 취소되고 이후 호출은 아무 효과가 없다.
- 반환 래퍼는 `execute`(즉시 실행)·`clear`(예정 실행 취소)·`dispose`(취소와 abort 리스너 해제) 제어 메서드를 노출하며 래핑된 함수의 반환값은 버린다(`void`).

## API Contracts

- `debounce<F extends Fn<any[]>>(fn: F, ms: number, { signal, leading = false, trailing = true }: ExecutionOptions = {}): DebouncedFn<F>`
- 호출 시 `signal?.aborted`면 즉시 반환한다. 아니면 `leading && context.isIdle`을 먼저 판정한 뒤 `context.setArguments(this, args)`와 `context.schedule(trailing)`으로 타이머를 재설정하고, 즉시 실행 대상이면 `context.execute()`를 호출한다.
- `debounced.execute()`는 `context.manualExecute()`를 호출해 대기 중인 타이머를 취소하고 저장된 마지막 인자로 즉시 실행한다(저장된 인자가 없으면 아무 일도 하지 않는다).
- `debounced.clear()`는 `context.clear()`를 호출해 대기 타이머와 인자를 비운다.
- `debounced.dispose()`는 `signal?.removeEventListener('abort', handleAbort)` 후 `context.clear()`를 호출한다. 생성 시 `signal?.addEventListener('abort', handleAbort, { once: true })`를 등록한다.

## Acceptance Criteria

### debounce-timing — 디바운스 타이밍과 재설정

- delay 이내에 연속 호출되면 원본 함수는 마지막 호출 기준으로 한 번만 실행되고 마지막 인자가 전달된다.
- `leading: true, trailing: true`면 첫 호출은 즉시 실행되고, 이어지는 호출이 있으면 delay 이후 한 번 더 실행된다.
- `clear()` 호출 이후에는 예정된 실행이 일어나지 않는다.
- 원래 함수 안에서 다시 호출하면 그 호출은 사라지지 않고 delay 이후 실행된다(타이머 만료와 `execute()` 모두).
- 예외를 던진 leading 실행은 trailing에서 같은 인자로 다시 실행되지 않는다.
- `signal`이 abort되면(호출 도중이든 호출 이전이든) 실행되지 않는다.

## Last Updated

디바운스의 기본 옵션, 타이머 재설정, 또는 제어 메서드(`execute`/`clear`/`dispose`) 계약이 바뀔 때 갱신합니다.