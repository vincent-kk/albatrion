# useSnapshotValue contract

## Requirements

- 비교 함수에 마지막으로 커밋된 `reference.current`와 `input`을 전달한다. `true`는 커밋된 참조를 재사용하며, `false`는 새 입력을 이번 렌더의 결과로 반환한다. 기본 비교 함수는 `equals`다.
- 비교 기준 스냅샷과 `reference.current`는 커밋 완료 시점에만 갱신되어 중단·폐기된 렌더가 다음 비교 기준을 오염시키지 않는다.
- `omit`과 `comparator`는 처음 실제 비교를 수행한 렌더가 커밋될 때 함께 고정된다. 비교 결과가 기존 참조를 유지하더라도 비교 정책은 게시한다.

## API Contracts

- `useSnapshotValue(reference, input, omit?, comparator?)`에서 `input === reference.current`이면 비교 함수 호출과 정책 캡처를 모두 건너뛴다.
- `SnapshotComparator<Input>`은 순수 함수다. 배열로 받은 `omit`은 `Set`으로 정규화하며, 집합을 받으면 그대로 전달한다. 두 값만 받는 비교 함수는 제외 키를 해석하지 않는다. 고정된 집합과 비교 함수가 닫아 둔 상태의 비교 의미는 수명 동안 유지해야 한다.
- `SnapshotCommit`의 세터는 `useCommittedReference`의 효과에서 스냅샷과 정책을 함께 게시한다. 렌더 후보가 먼저 반환되더라도 명령형 읽기는 커밋까지 이전 값을 관찰한다.
- 고정 전에는 렌더가 받은 비교 인수가 메모의 입력이다. 고정 후에는 해당 인수의 변경을 의존성에서 제외해 인라인 배열이나 함수로 인해 동일 입력을 다시 비교하는 일을 막는다.

## Acceptance Criteria

### atomic-commit-and-skip — 원자적 커밋 게시 및 비교 생략

- 동일한 커밋 참조에서는 비교 함수를 호출하지 않는다. 정책이 고정된 후 동일한 렌더 입력의 비교 결과는 인라인 인수가 바뀌어도 재사용한다.
- 업데이트 렌더 중에는 `reference.current`가 직전 커밋 값을 유지하다가 `useLayoutEffect`(자식 포함) 및 `useEffect` 이전에 새 커밋 스냅샷으로 갱신된다.
- Suspense로 중단된 첫 비교는 스냅샷과 비교 정책을 게시하지 않는다. 후속 커밋이 전달한 두 인수가 정책이 된다.

## Last Updated

useSnapshotValue의 비교 절차, 정책 캡처 시점, `SnapshotCommit`의 게시 구조 또는 커밋 타이밍이 바뀔 때 갱신합니다.
