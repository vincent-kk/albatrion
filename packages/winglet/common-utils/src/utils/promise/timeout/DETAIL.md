# timeout contract

## Requirements

- `timeout(ms?, { signal? })`은 정상 경로에서 항상 `TimeoutError`로 거부한다; 취소되면 `delay`가 던진 `AbortError`를 그대로 전파한다. 정상 resolve하는 경로는 없다.

## API Contracts

- `timeout(ms = 0, options?: DelayOptions): Promise<never>` — 내부적으로 `await delay(ms, options)`를 실행한 뒤 `TimeoutError('AFTER_DELAY', 'Timeout after ${ms}ms', { delay: ms })`를 던진다.
- `delay`가 취소로 거부하면 그 `AbortError`가 변환 없이 그대로 전파된다.

## Acceptance Criteria

### timeout-always-rejects — timeout의 항상-거부 계약

- 정상 경과 시 `'Timeout after {ms}ms'` 메시지로 거부된다.
- 대기 중 abort되면 `'Abort signal received'` 메시지로 거부된다(`delay`의 `AbortError` 전파).
- 호출 전 이미 abort된 signal을 넘기면 `'Aborted before run'` 메시지로 거부된다.

## Last Updated

`TimeoutError` 형식이나 `delay` 기반 타임아웃 취소 전파 계약이 바뀔 때 갱신합니다.