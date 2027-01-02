# scheduler contract

## Requirements

- 이 fractal은 자체 스케줄링 로직을 구현하지 않으며 `MessageChannelScheduler`, `scheduleMacrotask`, `scheduleMacrotaskSafe`, `scheduleMicrotask`, `scheduleNextTick` 다섯 하위 fractal의 공개 심벌을 이름으로 재수출하는 집계 진입점이다.
- 모든 하위 스케줄러는 모듈 로드 시 1회만 `globalThis`의 플랫폼 API를 감지해 바인딩한다. import 이후에 전역 타이머를 패치해도 바인딩은 바뀌지 않는다.
- `scheduleMacrotask`와 `scheduleMacrotaskSafe`는 모두 `globalThis.setImmediate`와 `globalThis.clearImmediate`가 함께 있을 때만 네이티브 `setImmediate`를 선택해, 한쪽만 있는 불완전한 폴리필이 모듈 로드 시 던져 서브패스 전체를 깨뜨리지 않게 한다.
- 취소 가능 래퍼(`scheduleCancelableMacrotask`, `scheduleCancelableMacrotaskSafe`)는 모두 플랫폼 취소와 boolean 실행 가드의 2단계 취소 전략을 공유한다.

## API Contracts

- `MessageChannelScheduler`·`SchedulerOptions`·`setImmediate`·`clearImmediate`·`getPendingCount`·`destroyGlobalScheduler`·`isMessageChannelSchedulerError`, `cancelMacrotask`·`scheduleMacrotask`·`scheduleCancelableMacrotask`, `cancelMacrotaskSafe`·`scheduleMacrotaskSafe`·`scheduleCancelableMacrotaskSafe`, `scheduleMicrotask`, `scheduleNextTick`을 각 소유 하위 fractal 진입점에서 이름으로 재수출한다. 개별 동작 계약은 각 하위 fractal의 `DETAIL.md`를 따른다.
- 브라우저 래퍼(`scheduleMacrotask` 폴백)는 공유 `MessageChannelScheduler`의 오류 소유권을 따른다. 최초 옵션에 `onTaskError`가 있으면 그 처리기가 직접·래퍼 태스크 오류를 모두 받고, 없으면 호스트에 보고한다. import 순서와 무관하며 공유 배치·제한·취소·파괴와 최초 옵션 정책은 유지한다.

## Acceptance Criteria

### partial-globals-import-safety — 불완전한 전역 폴리필 방어

- `setImmediate`만 있고 `clearImmediate`가 없는 불완전한 폴리필 환경에서도 `scheduleMacrotask`/`scheduleMacrotaskSafe` 서브패스 임포트 자체가 실패하지 않는다(모듈 최상위 팩토리가 즉시 실행되므로, 여기서 던지면 서브패스 전체가 깨진다).

### macrotask-wrapper-error-and-order — 래퍼와 MessageChannelScheduler 간 오류·순서 통합

- 브라우저 `MessageChannel` 폴백 경로에서 `scheduleMacrotask`/`scheduleCancelableMacrotask`와 `MessageChannelScheduler.getInstance()`는 import 순서와 무관하게 최초 생성 옵션(`onTaskError` 또는 호스트 `reportError`/별도 타이머 throw)을 공유한다.
- 네이티브 `setImmediate`와 `MessageChannel` 폴백 각각의 마이크로태스크·타이머 상대 실행 순서가 격리 프로세스 검증에서 유지된다.

## Last Updated

재수출하는 스케줄러 하위 fractal 구성, 불완전 전역 방어 규칙, 또는 `MessageChannelScheduler`와 래퍼 간 공유 정책이 바뀔 때 갱신합니다.