# useDebounce contract

## Requirements

- `dependencyList` 변경(또는 생략 시 매 렌더)마다 디바운스 타이머를 스케줄해 콜백 실행을 제어한다.
- `immediate: true`(기본)는 유휴 상태에서 즉시 1회 실행 후 쿨다운 타이머를 시작하며, 대기 중 추가 변경이 발생한 경우에만 만료 시 후행 1회를 실행한다.
- `immediate: false`는 즉시 실행 없이 마지막 변경 이후 `ms` 경과 시 1회 실행한다.
- `callback` 변경은 실행 중인 타이머를 재설정하지 않으며 만료 시 최신 커밋 콜백을 실행한다.
- 언마운트 시 대기 중인 타이머를 자동 정리한다.

## API Contracts

- `useDebounce(callback, dependencyList?, ms?, options?)` → `{ isIdle, cancel }`:
  - `options?.immediate`(기본 `true`)는 마운트 시 1회만 캡처되며 이후 렌더에서 변경해도 동작이 바뀌지 않는다.
  - `dependencyList`가 `undefined`이면 매 렌더 커밋마다 효과가 실행되며, `[]`이면 마운트 시에만 실행된다. `ms` 생략 시 `useTimeout` 기본값 `0`이 적용된다(음수도 즉시 만료 타이머로 동작).
  - `immediate: true`에서 `isIdle()`이 `true`일 때 트리거되면 즉시 `callback`을 실행하고 `ms` 타이머를 시작한다. 타이머 종료 전 추가 변경이 없으면 만료 시 재실행하지 않고 유휴 상태(`isIdle() === true`)로 돌아간다. 타이머가 활성(`isIdle() === false`)인 동안 의존성이 바뀌면 타이머를 리셋하고 만료 시 후행 1회를 실행한다.
  - `immediate: false`에서는 마운트와 매 의존성 변경마다 타이머만 리셋하고, 마지막 변경 후 `ms`가 지나면 최신 커밋 콜백을 1회 실행한다.
  - 이미 진행 중인 타이머는 `ms`가 바뀌어도 남은 시간이 변경되지 않으며 다음 스케줄부터 새 `ms`가 적용된다.
  - `isIdle`과 `cancel`은 컴포넌트 수명 동안 동일 참조를 유지한다. `cancel()`은 대기 타이머를 취소하고 `isIdle()`을 `true`로 되돌린다(`immediate: true`에서는 다음 변경이 다시 선행 실행으로 동작). 언마운트 시에도 대기 타이머가 취소된다.

## Acceptance Criteria

### immediate-leading-trailing — immediate: true 선행·후행 전이

- 유휴 상태에서 마운트·의존성 변경 시 즉시 1회 실행되고 추가 변경 없이 타이머가 끝나면 총 1회만 실행된다.
- 타이머 진행 중 의존성이 여러 번 바뀌면 유예 기간 중 추가 호출 없이 마지막 변경으로부터 `ms` 후 후행 1회가 실행된다.

### delayed-trailing-mode — immediate: false 후행 지연

- 마운트와 연속 의존성 변경 동안 즉시 실행되지 않고, 마지막 변경 이후 `ms` 경과 시 1회만 실행된다.

### cancel-and-unmount-cleanup — 취소와 언마운트 정리

- `cancel()` 호출 또는 언마운트 시 대기 중인 후행 콜백이 실행되지 않고 `isIdle()`이 `true`가 된다.

### stable-controls-and-latest-callback — 제어 참조 안정성과 최신 콜백

- `isIdle`과 `cancel`은 리렌더 간 동일 참조를 유지하며, 타이머 대기 중 `callback`이 바뀌면 만료 시 최신 커밋 콜백이 호출된다.

## Last Updated

선행·후행 상태 전이, `options` 캡처 시점, `isIdle`/`cancel` 참조 안정성 또는 타이머 정리 계약이 바뀔 때 갱신합니다.
