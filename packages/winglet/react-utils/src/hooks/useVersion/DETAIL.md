# useVersion contract

## Requirements

- 초기 `version`은 `0`이며 `update`가 호출될 때마다 `1`씩 증가해 리렌더를 트리거한다.
- 반환 튜플 `[version, update]`의 `update` 함수 참조는 `callback` 교체 여부와 관계없이 컴포넌트 수명 동안 고정된다.
- 선택적 `callback`이 주어지면 `update` 호출 시 버전 증가 전에 실행되며, 항상 가장 최근 커밋된 렌더의 `callback`이 호출된다.

## API Contracts

- `useVersion(callback?: Fn)` → `readonly [number, () => void]`:
  - 내부적으로 `useReducer(increment, 0)`으로 버전 상태를 관리해 리듀서 함수를 렌더마다 할당하지 않는다.
  - 첫 렌더에 `{ current: callback, update }` 객체를 `useRef`에 한 번만 생성하고, 이후 매 렌더 `useCommittedReference(holder.current, callback)`으로 `current`를 커밋 시점(`useInsertionEffect`, React 16.14·17에서는 `useLayoutEffect`)에 동기화한다.
  - `update()`는 먼저 `reference.current?.()`를 동기 호출한 다음 `useReducer`의 dispatch를 호출해 리렌더를 예약한다. `callback`이 예외를 던지면 버전 증가가 호출되지 않는다.

## Acceptance Criteria

### version-increment-and-callback — 버전 증가 및 최신 커밋 콜백 실행

- 초기 버전은 `0`이고 `updateVersion()` 호출마다 `1`, `2` 순으로 증가한다.
- 선택 `callback`이 제공되면 `updateVersion()` 호출 시마다 실행되며, 새 `callback`으로 리렌더 후 호출 시 변경된 최신 `callback`이 실행된다.

### updater-identity-stability — 갱신 함수 참조 고정

- 리렌더를 반복하거나 `callback` prop이 다른 함수로 바뀌어도 반환 튜플의 `updateVersion` 참조는 처음과 동일하다.

## Last Updated

useVersion의 버전 증가 방식, `update` 참조 안정성 또는 커밋 콜백 실행 순서가 바뀔 때 갱신합니다.
