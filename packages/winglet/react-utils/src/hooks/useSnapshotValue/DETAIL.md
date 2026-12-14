# useSnapshotValue contract

## Requirements

- 마지막으로 커밋된 `reference.current`와 `input`을 깊은 비교(`equals`)해 내용이 같으면 커밋된 참조를 유지하고, 다르면 새 `input`을 이번 렌더의 결과로 반환한다.
- 비교 기준 스냅샷과 `reference.current`는 커밋 완료 시점에만 갱신되어 중단·폐기된 렌더가 다음 비교 기준을 오염시키지 않는다.
- `omit`은 첫 비교 커밋 시점에 `Set`으로 고정되어 이후 렌더에서 바뀌지 않는다.

## API Contracts

- `useSnapshotValue<Input extends object | undefined>(reference: RefObject<Input>, input: Input, omit?: Set<keyof Input> | Array<keyof Input>): Input`:
  - **동일 참조 단축 경로**: `useMemo` 내부에서 `input === reference.current`이면 `equals`를 호출하지 않고 직전 커밋 레코드(`previous`)를 반환한다.
  - **`omit` 고정**: `previous.omit === null`인 첫 비교에서 `omit`을 `Set`으로 정규화해 기록하고, 이후 비교에서는 `previous.omit`을 재사용한다.
  - **`SnapshotCommit` organ의 역할**: `SnapshotCommit`은 소비자의 공개 `RefObject<Input>`과 내부 비교 상태 `{ value, omit }`을 하나의 `{ current }` 게터/세터 객체로 감싼다. `useCommittedReference(comparison, next)`가 커밋 시점에 `comparison.current = next`를 대입하면 내부 레코드와 `reference.current`가 같은 `useCommitEffect` 안에서 원자적으로 갱신되며, `omit` 메타데이터가 공개 `RefObject`에 노출되지 않는다.
  - **반환값과 커밋 타이밍**: `useSnapshotValue`는 `next.value`를 반환하므로 내용이 바뀐 업데이트 렌더에서는 새 `input`이 즉시 반환되지만, `reference.current`는 `useCommitEffect` 실행 전까지 직전 커밋 값을 유지한다. 동일 레코드(`value === previous.value && keys === previous.omit`)면 `previous` 참조를 유지해 불필요한 커밋 대입을 피한다.

## Acceptance Criteria

### atomic-commit-and-skip — 원자적 커밋 게시 및 비교 생략

- 동일 `input` 참조로 반복 리렌더할 때 깊은 비교를 재실행하지 않는다.
- 업데이트 렌더 중에는 `reference.current`가 직전 커밋 값을 유지하다가 `useLayoutEffect`(자식 포함) 및 `useEffect` 이전에 새 커밋 스냅샷으로 갱신된다.
- Suspense로 중단된 transition 렌더는 `reference.current`와 비교 기준을 변경하지 않는다.

## Last Updated

useSnapshotValue의 깊은 비교 절차, `omit` 캡처 시점, `SnapshotCommit`의 원자적 게시 구조 또는 커밋 타이밍이 바뀔 때 갱신합니다.
