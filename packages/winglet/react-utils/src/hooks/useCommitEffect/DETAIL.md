# useCommitEffect contract

## Requirements

- React 18·19 환경에서는 `React.useInsertionEffect`를, 이를 제공하지 않는 React 16.14·17 환경에서는 `React.useLayoutEffect`를 제공한다.
- `typeof React.useLayoutEffect`와 호환되는 시그니처와 정리(cleanup) 계약을 유지한다.
- 렌더 본문이 아니라 커밋 단계에서만 실행되어 폐기되거나 중단된 렌더에서는 effect와 cleanup이 실행되지 않는다.

## API Contracts

- `useCommitEffect: typeof React.useLayoutEffect`:
  - 모듈 평가 시점에 `React.useInsertionEffect ?? React.useLayoutEffect`를 바인딩한다.
  - **위상 보장**: React 18·19(`useInsertionEffect`)에서는 동일 커밋의 부모·자식 `useLayoutEffect`와 `useEffect`보다 먼저 실행된다. React 16.14·17(`useLayoutEffect`)에서는 컴포넌트 자신의 layout phase에 실행되므로, 부모의 `useCommitEffect`는 자식의 `useLayoutEffect` 이후에 실행될 수 있다.
  - **사용 제약**: `useInsertionEffect` 규약상 이 훅에 전달하는 effect는 DOM ref 읽기·상태 갱신(`setState`)을 수행하지 않고 ref·내부 레코드 동기화나 마운트 표지 기록만 수행해야 한다.

## Acceptance Criteria

### insertion-phase-priority — insertion effect 우선 선택

- React 18·19 런타임에서 `useCommitEffect`는 `React.useInsertionEffect`와 동일(`toBe`)하다.
- `useCommitEffect`로 값을 게시하는 훅(예: `useSnapshotReference`)은 같은 커밋의 부모 `useLayoutEffect`, 자식 `useLayoutEffect`, `useEffect`보다 먼저 새 값을 반영한다.

## Last Updated

useCommitEffect의 커밋 위상 선택 규칙 또는 지원 React peer 호환 계약이 바뀔 때 갱신합니다.
