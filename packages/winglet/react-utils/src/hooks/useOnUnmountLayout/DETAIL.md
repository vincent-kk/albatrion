# useOnUnmountLayout contract

## Requirements

- 마운트와 리렌더 중에는 `handler`를 호출하지 않고 언마운트 시에만 브라우저 페인트 전에 1회 동기 호출한다.
- 리렌더로 새 `handler`가 커밋되면 언마운트 시 최신 커밋 핸들러를 실행한다.
- 중단되거나 폐기된 렌더는 커밋된 정리 핸들러를 대체하지 않는다.

## API Contracts

- `useOnUnmountLayout(handler)`:
  - `useLayoutEffect`의 정리 함수를 통해 언마운트 시 브라우저 리플로우·리페인트 이전에 `handlerRef.current()`를 동기 실행하며, 완료될 때까지 페인트를 지연시킨다.
  - 핸들러 갱신은 `useCommittedReference`(`React.useInsertionEffect ?? React.useLayoutEffect`)를 통해 커밋 시점에만 반영되므로 Suspense 중단, 예외 throw, 트랜지션 폐기, `<Activity mode="hidden">`, `<StrictMode>`의 미커밋 렌더에 의해 교체되지 않는다.
  - React 18·19에서는 layout effect 전에, React 16.14·17에서는 부모 layout effect 단계에서 게시된다.

## Acceptance Criteria

### unmount-only-layout-execution — 언마운트 전용 동기 실행

- 마운트와 리렌더에서는 실행되지 않고 언마운트 시에만 1회 호출된다.

### latest-committed-handler — 최신 커밋 핸들러 실행과 미커밋 격리

- 커밋된 리렌더에서 핸들러가 교체되면 언마운트 시 새 핸들러만 실행된다.
- `StrictMode`·`Suspense`·`Activity`에서 중단되거나 폐기된 렌더가 있어도 직전 커밋의 핸들러가 유지된다.

## Last Updated

동기 언마운트 실행 타이밍(`useLayoutEffect`), 커밋 게시 시점 또는 미커밋 렌더 격리 계약이 바뀔 때 갱신합니다.
