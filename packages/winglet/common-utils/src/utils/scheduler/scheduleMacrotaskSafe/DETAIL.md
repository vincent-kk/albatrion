# scheduleMacrotaskSafe contract

## Requirements

- `scheduleMacrotaskSafe(callback)`은 `scheduleMacrotask`와 동일한 상대 순서 계약(동기 코드·마이크로태스크 이후 실행)을 지키되, `MessageChannelScheduler` 폴백 대신 항상 네이티브 `setImmediate`/`setTimeout` 계열만 쓴다.
- `scheduleCancelableMacrotaskSafe(callback)`은 스케줄과 동시에 취소 함수를 반환하고, 취소 후에는 콜백이 호출되지 않는다.

## API Contracts

- `scheduleMacrotaskSafe: Fn<[callback: Fn], number>`, `cancelMacrotaskSafe: Fn<[id: number]>` — 모듈 로드 시 1회 감지한다. `globalThis.setImmediate`와 `globalThis.clearImmediate`가 둘 다 함수면 `.bind(globalThis)`로 바인딩하고, 하나라도 없으면 `globalThis.setTimeout.bind(globalThis)`/`globalThis.clearTimeout.bind(globalThis)`로 대체한다.
- `scheduleCancelableMacrotaskSafe(callback: Fn): Fn` — `scheduleMacrotaskSafe`와 `cancelMacrotaskSafe` 위에 boolean `canceled` 가드를 더해 취소 함수를 반환한다.

## Acceptance Criteria

### macrotask-safe-order — scheduleMacrotaskSafe의 상대 실행 순서

- 동기 코드와 마이크로태스크(Promise) 이후, 더 긴 지연의 `setTimeout`보다 먼저 실행된다.
- 여러 콜백의 등록 순서를 지키고, 중첩 스케줄(콜백 안에서 다시 스케줄)도 마이크로태스크 우선순위를 지키며 실행된다.

## Last Updated

네이티브 타이머 감지 조건, `setTimeout` 폴백, 또는 취소 가드 계약이 바뀔 때 갱신합니다.