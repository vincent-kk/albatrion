# useOnMountLayout contract

## Requirements

- 컴포넌트 마운트 시 `useLayoutEffect(..., [])` 타이밍(DOM 변이 직후·페인트 이전)에 `handler`를 1회 동기 실행한다.
- 리렌더에서는 `handler`를 다시 실행하지 않는다.
- `handler`가 정리 함수를 반환하면 언마운트 시 실행된다.

## API Contracts

- `useOnMountLayout(handler)`:
  - `useLayoutEffect(handler, [])`와 동일한 수명주기를 따른다.
  - 마운트 커밋의 layout 단계에서 브라우저 페인트 전에 `handler`를 동기 호출하며 실행이 끝날 때까지 페인트를 지연시킨다.
  - 후속 리렌더나 `handler` 변경으로는 재실행되지 않는다.
  - `handler`가 반환한 정리 함수는 React `useLayoutEffect` 규칙에 따라 언마운트 시 동기 호출된다(개발 모드 `StrictMode`에서는 이중 검증 사이클이 실행될 수 있다).

## Acceptance Criteria

### mount-only-layout-execution — 마운트 단일 동기 실행

- 마운트 시 1회 실행되고 리렌더가 발생해도 추가 호출되지 않는다.

### cleanup-on-unmount — 반환 정리 함수 실행

- `handler`가 반환한 정리 함수는 언마운트 시에만 1회 호출된다.

## Last Updated

동기 마운트 실행 타이밍(`useLayoutEffect`), 단일 실행 보장 또는 반환 정리 함수 위임 계약이 바뀔 때 갱신합니다.
