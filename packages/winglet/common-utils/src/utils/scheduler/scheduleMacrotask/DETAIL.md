# scheduleMacrotask contract

## Requirements

- `scheduleMacrotask(callback)`은 마이크로태스크 큐가 빈 뒤 매크로태스크로 `callback`을 실행하고 취소 가능한 ID를 반환한다; `cancelMacrotask(id)`로 취소한다.
- `scheduleCancelableMacrotask(callback)`은 스케줄과 동시에 취소 함수를 반환하고, 2단계 가드(boolean 플래그 + `cancelMacrotask`)로 큐 등록 후 실행 직전까지의 취소를 보장한다.
- 브라우저 `MessageChannel` 폴백을 쓰는 전역 래퍼의 콜백 예외는 `MessageChannelScheduler`의 최초 옵션(`onTaskError`) 또는 호스트 `reportError`/별도 throw 태스크로 보고해 네이티브 타이머처럼 관찰 가능하게 한다.
- 네이티브 `setImmediate`는 태스크 사이에 microtask checkpoint를 둘 수 있으므로 앞 태스크가 예약한 마이크로태스크가 다음 태스크보다 먼저 실행될 수 있다. 브라우저 `MessageChannel` 폴백의 동기 배치는 한 메시지 안에서 실행되어 이 순서가 다르다. `scheduleCancelableMacrotask`도 해당 호스트의 순서를 따른다.

## API Contracts

- `scheduleMacrotask: Fn<[callback: Fn], number>`, `cancelMacrotask: Fn<[id: number]>` — 모듈 로드 시 1회 감지한다. `globalThis.setImmediate`와 `globalThis.clearImmediate`가 둘 다 함수면 `.bind(globalThis)`로 바인딩하고, 하나라도 없으면 형제 `MessageChannelScheduler`의 `setImmediate`/`clearImmediate`로 대체한다. (Node에서 네이티브 `setImmediate`가 반환하는 실제 값은 `Immediate` 객체이므로 산술 연산에 쓰지 않고 `cancelMacrotask`에만 넘긴다.)
- `scheduleCancelableMacrotask(callback: Fn): Fn` — boolean `canceled` 가드와 `scheduleMacrotask`/`cancelMacrotask`를 결합해 멱등 취소 함수를 반환한다.

## Acceptance Criteria

### macrotask-messagechannel-fallback — setImmediate/clearImmediate 부재 시 폴백

- `globalThis.setImmediate`/`clearImmediate`가 모두 없으면 `scheduleMacrotask`는 `MessageChannelScheduler` 기반 폴백으로 동작하고, flush 이후 마이크로태스크에서 추가로 등록한 태스크도 유실 없이 실행된다.
- 그 폴백 경로에서 마지막 대기 태스크를 취소해도 이후 새로 스케줄한 태스크는 정상 실행된다.

### macrotask-vs-microtask-order — scheduleMacrotask의 상대 실행 순서

- 동기 코드와 마이크로태스크(Promise) 이후, 더 긴 지연의 `setTimeout`보다 먼저 실행된다.
- 여러 콜백의 등록 순서를 지키고, 중첩 스케줄(콜백 안에서 다시 스케줄)도 마이크로태스크 우선순위를 지키며 실행된다.

### cancelable-macrotask-guard — scheduleCancelableMacrotask의 2단계 취소 가드

- 취소 함수를 즉시 호출하면 콜백이 실행되지 않는다.
- 마이크로태스크 큐가 비워진 뒤, 실행 직전까지도 취소가 유효하다.
- 여러 스케줄을 섞어 일부만 취소해도 취소하지 않은 콜백은 정상 실행되고 순서가 유지되며, 콜백 내부의 중첩 스케줄도 지원한다.

## Last Updated

매크로태스크 호스트 감지 조건, `MessageChannelScheduler` 폴백 연결, 또는 취소 가드 계약이 바뀔 때 갱신합니다.