# useTimeout contract

## Requirements

- 마운트 직후에는 어떤 타이머도 예약되지 않으며 `isIdle()`은 `true`를 반환한다.
- `schedule()`은 대기 중인 타이머를 취소하고 `timeout` 밀리초 후 최신 커밋 콜백을 실행하도록 재예약한다.
- `callback`이 바뀌어도 실행 중인 타이머는 재시작되지 않으며, 만료 시 최신 커밋 `callback`이 호출된다.
- 컴포넌트 언마운트 시 대기 중인 타이머는 취소되고, 이후 보관된 `schedule()`을 호출해도 아무 동작을 하지 않는다.

## API Contracts

- `useTimeout(callback: Fn, timeout: number = 0)` → `{ isIdle: Fn<[], boolean>; schedule: Fn; cancel: Fn }`:
  - **참조 안정성**: `isIdle`과 `cancel`은 첫 렌더에서 생성된 단일 `TimeoutState` 인스턴스에 묶여 컴포넌트 수명 동안 동일 참조를 유지한다. `schedule`은 `[timeout, state]`에 의존하므로 `timeout`이 바뀔 때만 갱신된다.
  - **재예약과 실행 순서**: `schedule()`은 `state.mounted`가 `false`면 즉시 반환한다. 마운트 상태에서는 `state.idle = false`로 전환하고 기존 `state.timer`가 있으면 `clearTimeout`으로 해제한 뒤 새 `setTimeout`을 등록한다. 타이머 콜백은 먼저 `state.idle = true`, `state.timer = null`을 기록한 뒤 `state.current()`를 호출하므로 `callback`이 예외를 던져도 `isIdle()`은 `true`를 유지한다. `0` 또는 음수 지연 시간도 `setTimeout`으로 비동기 실행된다.
  - **커밋 시점 콜백·마운트 동기화**: `useCommittedReference`로 `state.current`를 갱신하고, `useCommitEffect`(`useInsertionEffect` — React 18·19, `useLayoutEffect` — 이전 peer)에서 `state.mounted = true` 설정과 정리 시 `state.mounted = false` 전환을 수행해 `StrictMode` 재실행과 `Activity` 재표시를 지원한다.
  - **언마운트 정리**: `useEffect(() => state.cancel, [state])`가 정리 시점에 대기 타이머를 취소하고 `idle`을 `true`로 되돌린다. `timeout` 변경 자체는 진행 중인 타이머를 취소하지 않는다.

## Acceptance Criteria

### schedule-and-cancel — 예약·재예약·취소 및 상태

- 초기 상태에서 `isIdle()`은 `true`이며 시간이 지나도 `callback`은 자동 실행되지 않는다.
- `schedule()` 직후 `isIdle()`은 `false`가 되고, 지연 경과 전 다시 `schedule()`하면 기존 타이머가 취소되어 마지막 예약 기준으로 1회만 실행된다.
- `cancel()` 호출 시 대기 타이머가 해제되고 `isIdle()`은 `true`로 돌아온다.
- `callback`이 예외를 던져도 실행 직후 `isIdle()`은 `true`다.

### callback-and-unmount — 커밋 콜백 갱신과 언마운트 격리

- 타이머 대기 중 `callback` prop이 변경되어 커밋되면 만료 시 변경 후 콜백만 호출된다.
- `isIdle`·`cancel`·`schedule`은 동일 props 리렌더에서 참조를 유지하며, `timeout` 변경은 이미 돌고 있는 타이머를 중단시키지 않는다.
- 언마운트 시 대기 타이머가 취소되어 콜백이 실행되지 않고 `isIdle()`은 `true`를 유지한다.

## Last Updated

useTimeout의 예약·재예약·취소 의미론, 마운트/커밋 타이밍, 반환 메서드 안정성 또는 언마운트 정리 계약이 바뀔 때 갱신합니다.
