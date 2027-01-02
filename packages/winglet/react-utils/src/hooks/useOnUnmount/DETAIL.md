# useOnUnmount contract

## Requirements

- 마운트와 리렌더 중에는 `handler`를 호출하지 않고 컴포넌트 언마운트 시에만 1회 호출한다.
- 리렌더로 새 `handler`가 커밋되면 언마운트 시 가장 최근에 커밋된 핸들러를 실행한다.
- 중단되거나 폐기된 렌더 시도는 기존에 커밋된 정리 핸들러를 대체하지 않는다.

## API Contracts

- `useOnUnmount(handler)`:
  - `useEffect`의 정리 함수를 통해 언마운트 시 passive effect 정리 단계에서 `handlerRef.current()`를 실행한다.
  - 핸들러 갱신은 `useCommittedReference`(`React.useInsertionEffect ?? React.useLayoutEffect`)를 통해 커밋 시점에만 반영된다. 따라서 Suspense 중단, 예외 throw, 트랜지션 폐기, `<Activity mode="hidden">`, `<StrictMode>`의 미커밋 렌더는 언마운트 핸들러를 교체하지 않는다.
  - React 18·19에서는 layout effect 전에 핸들러가 게시되며, React 16.14·17에서는 부모의 layout effect 단계에서 게시된다.
  - 개발 모드 `StrictMode`에서는 React의 이중 효과 검증에 따른 가상 언마운트 시점에도 현재 커밋된 핸들러가 1회 호출될 수 있다.

## Acceptance Criteria

### unmount-only-execution — 언마운트 전용 실행

- 마운트와 리렌더에서는 실행되지 않고 언마운트 시에만 1회 호출된다.

### latest-committed-handler — 최신 커밋 핸들러 실행과 미커밋 격리

- 커밋된 리렌더에서 핸들러가 교체되면 언마운트 시 새 핸들러만 실행된다.
- `StrictMode`·`Suspense`·`Activity`에서 중단되거나 폐기된 렌더가 있어도 직전 커밋의 핸들러가 유지된다.

## Last Updated

언마운트 실행 타이밍(`useEffect`), 커밋 게시 시점 또는 미커밋 렌더 격리 계약이 바뀔 때 갱신합니다.
