# useSnapshotReference contract

## Requirements

- 반환하는 `RefObject`의 참조 정체성은 리렌더와 `input` 변경에도 항상 동일해야 한다.
- `snapshotRef.current`는 비교 함수(`comparator`, 기본값 `equals`)가 변경으로 판정한 렌더가 커밋될 때 새 `input`으로 교체된다.
- 업데이트 렌더 중에는 `.current`가 직전 커밋 스냅샷을 유지하며, 커밋 이후 `useLayoutEffect`(자식 `useLayoutEffect` 포함)와 `useEffect`보다 먼저 갱신되어야 한다.
- 중단되거나 폐기된 렌더는 `.current`를 변경하지 않는다.

## API Contracts

- `useSnapshotReference(input, omit?, comparator?)`는 명령형 소비자가 마지막 커밋 값을 읽을 안정적인 ref를 반환한다.
  - **커밋 위상 타이밍**: 업데이트 렌더 본문에서 `snapshotRef.current`는 아직 직전 커밋 값을 보유한다. React 18·19에서는 `useCommitEffect`(`useInsertionEffect`)가 커밋 직후 `useLayoutEffect`보다 먼저 `.current`를 갱신하므로, 부모와 자식의 `useLayoutEffect`·`useEffect`·이벤트 핸들러 모두 새 커밋 스냅샷을 읽는다. React 16.14·17에서는 `useLayoutEffect` 단계에서 게시된다.
  - 동일한 스냅샷 참조를 입력하면 비교 함수를 호출하지 않는다. 새 참조에 대해 비교 함수가 `true`를 반환하면 `.current`는 유지된다.
  - 새 입력 참조를 비교한 렌더가 처음 커밋될 때 `omit`과 `comparator`가 함께 고정된다. 원본 입력과 정규화된 키 집합을 받은 사용자 비교 함수가 제외 키의 의미를 정한다.

## Acceptance Criteria

### ref-identity-and-deep-diff — ref 정체성과 깊은 비교

- 반환된 `RefObject` 자체는 리렌더 전반에 걸쳐 동일 참조다.
- 같은 내용의 새 객체·배열·빈 객체 `{}`가 들어와도 `.current`는 이전 참조를 유지하고, 내용 변화나 `{}` → `[]` 전환 등 구조 변화 시 `.current`가 새 참조로 바뀐다.
- 동일 `input` 참조로 반복 리렌더할 때 깊은 비교 getter 읽기가 반복되지 않는다.
- 기본 비교에서 `omit`으로 제외한 키만 바뀌면 `.current`가 유지된다. 사용자 비교 함수의 반환값도 커밋 시점에만 `.current`에 반영된다.

### phase-and-abandoned-render — 커밋 위상과 중단 렌더 격리

- `StrictMode` 업데이트 렌더 본문에서는 `snapshotRef.current`가 직전 커밋 값을 유지하다가, 부모/자식 `useLayoutEffect`와 `useEffect`에서는 새 커밋 값을 읽는다.
- transition 렌더가 Suspense로 중단되면 이벤트 핸들러(커밋 후 `useLayoutEffect`에서 기록된 ref)는 직전 커밋 값만 읽는다.

## Last Updated

useSnapshotReference의 ref 정체성, 커밋 단계 게시 시점, 비교 정책 고정 규칙 또는 중단 렌더 격리 계약이 바뀔 때 갱신합니다.
