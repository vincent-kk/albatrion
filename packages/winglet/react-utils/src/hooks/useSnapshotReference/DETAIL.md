# useSnapshotReference contract

## Requirements

- 반환하는 `RefObject`의 참조 정체성은 리렌더와 `input` 변경에도 항상 동일해야 한다.
- `snapshotRef.current`는 깊은 비교상 내용이 실제로 달라진 렌더가 커밋될 때만 새 `input`으로 교체된다.
- 업데이트 렌더 중에는 `.current`가 직전 커밋 스냅샷을 유지하며, 커밋 이후 `useLayoutEffect`(자식 `useLayoutEffect` 포함)와 `useEffect`보다 먼저 갱신되어야 한다.
- 중단되거나 폐기된 렌더는 `.current`를 변경하지 않는다.

## API Contracts

- `useSnapshotReference<Input extends object | undefined>(input: Input, omit?: Set<keyof Input> | Array<keyof Input>): RefObject<Input>`:
  - `useRef(input)`로 생성한 `snapshotRef`를 `useSnapshotValue(snapshotRef, input, omit)`에 넘기고 `snapshotRef` 자체를 반환한다.
  - **커밋 위상 타이밍**: 업데이트 렌더 본문에서 `snapshotRef.current`는 아직 직전 커밋 값을 보유한다. React 18·19에서는 `useCommitEffect`(`useInsertionEffect`)가 커밋 직후 `useLayoutEffect`보다 먼저 `.current`를 갱신하므로, 부모와 자식의 `useLayoutEffect`·`useEffect`·이벤트 핸들러 모두 새 커밋 스냅샷을 읽는다. React 16.14·17에서는 `useLayoutEffect` 단계에서 게시된다.
  - **비교 생략 및 비용**: 같은 `input` 참조가 재전달되면 깊은 비교를 수행하지 않는다(프로퍼티 getter 재호출 없음). 새 참조라도 직전 커밋과 내용이 같으면 `.current` 참조는 기존 값을 유지한다.
  - **`omit` 캡처**: `omit`은 첫 마운트가 아니라 새 `input` 참조로 수행되는 첫 번째 비교가 커밋될 때 `Set`으로 고정된다. 이후 렌더에서 `omit`을 바꿔도 반영되지 않는다.

## Acceptance Criteria

### ref-identity-and-deep-diff — ref 정체성과 깊은 비교

- 반환된 `RefObject` 자체는 리렌더 전반에 걸쳐 동일 참조다.
- 같은 내용의 새 객체·배열·빈 객체 `{}`가 들어와도 `.current`는 이전 참조를 유지하고, 내용 변화나 `{}` → `[]` 전환 등 구조 변화 시 `.current`가 새 참조로 바뀐다.
- 동일 `input` 참조로 반복 리렌더할 때 깊은 비교 getter 읽기가 반복되지 않는다.
- `omit`으로 제외한 키만 바뀌면 `.current`가 유지되며, `omit`은 첫 비교 시점에 캡처된다.

### phase-and-abandoned-render — 커밋 위상과 중단 렌더 격리

- `StrictMode` 업데이트 렌더 본문에서는 `snapshotRef.current`가 직전 커밋 값을 유지하다가, 부모/자식 `useLayoutEffect`와 `useEffect`에서는 새 커밋 값을 읽는다.
- transition 렌더가 Suspense로 중단되면 이벤트 핸들러(커밋 후 `useLayoutEffect`에서 기록된 ref)는 직전 커밋 값만 읽는다.

## Last Updated

useSnapshotReference의 ref 정체성, 커밋 단계 게시 시점, `omit` 고정 규칙 또는 중단 렌더 격리 계약이 바뀔 때 갱신합니다.
