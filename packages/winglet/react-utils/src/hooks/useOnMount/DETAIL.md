# useOnMount contract

## Requirements

- 컴포넌트 마운트 시 `useEffect(..., [])` 타이밍(페인트 이후)에 `handler`를 1회 실행한다.
- 리렌더에서는 `handler`를 다시 실행하지 않는다.
- `handler`가 정리 함수를 반환하면 컴포넌트 언마운트 시 실행된다.

## API Contracts

- `useOnMount(handler)`:
  - `useEffect(handler, [])`와 동일한 수명주기를 따른다.
  - 마운트 커밋 이후 passive effect 단계에서 `handler`를 1회 호출하며, 후속 리렌더나 `handler` 참조 변경에 반응하지 않는다.
  - `handler`가 정리 함수를 반환하면 React `useEffect` 규칙에 따라 언마운트 시 호출된다(개발 모드 `StrictMode`에서는 React의 이중 효과 검증에 의해 마운트-정리-재마운트가 수행될 수 있다).

## Acceptance Criteria

### mount-only-execution — 마운트 단일 실행

- 마운트 시 1회 실행되고 리렌더가 발생해도 추가 호출되지 않는다.

### cleanup-on-unmount — 반환 정리 함수 실행

- `handler`가 반환한 정리 함수는 마운트·리렌더 중에는 호출되지 않다가 언마운트 시 1회 호출된다.

## Last Updated

마운트 실행 타이밍(`useEffect`), 단일 실행 보장 또는 반환 정리 함수 위임 계약이 바뀔 때 갱신합니다.
