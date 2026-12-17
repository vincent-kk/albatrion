# reportHostError contract

## Requirements

- `reportHostError(error)`는 격리된 실패의 원본 값을 호스트 런타임에 전달하여 호출자가 나머지 배치·알림 처리를 계속할 수 있게 한다.
- `globalThis.reportError`가 존재하면 즉시 호출하고, 없으면 네이티브 `setTimeout(..., 0)` 별도 태스크에서 `throw error`로 보고한다.
- 패키지 내부 공용 유틸리티이며 `utils/scheduler/MessageChannelScheduler`와 `utils/function/enhance/getTrackableHandler`만 소비한다.

## API Contracts

- `reportHostError(error: unknown): void` — `typeof globalThis.reportError === 'function'`이면 `globalThis.reportError(error)`를 동기 호출하고, 아니면 `setTimeout(() => { throw error; }, 0)`을 예약한다.
- 원래 던져진 값의 참조와 타입을 보존하며 문자열 변환이나 래핑을 하지 않는다.
- `scheduleMacrotask`나 `MessageChannelScheduler`를 사용하지 않으므로 스케줄러 내부 오류 보고 시 동일 큐로 재귀하지 않는다.

## Acceptance Criteria

### host-error-delivery — 호스트 reportError 및 타이머 폴백

- 호스트에 `reportError`가 있으면 `reportHostError(error)`가 원래 `error` 인자를 그대로 넘겨 호출한다.
- `reportError`가 없으면 호출 시점에는 throw하지 않고, 후속 타이머 실행 시 원래 `error`를 던진다.

## Last Updated

호스트 오류 보고 경로, 폴백 타이머 방식, 또는 소비 경계가 바뀔 때 갱신합니다.