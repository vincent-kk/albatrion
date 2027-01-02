# useCommittedReference contract

## Requirements

- 전달받은 `reference` 객체 자체를 변경 없이 그대로 반환한다.
- `reference.current = value` 기록은 `useCommitEffect`를 통해 렌더가 실제로 커밋될 때만 실행된다.
- `[reference, value]` 의존성이 이전 커밋과 동일(`Object.is`)하면 커밋 단계에서 `reference.current`에 불필요한 재대입을 하지 않는다.

## API Contracts

- `useCommittedReference<Value, Reference extends { current: Value }>(reference: Reference, value: Value): Reference`:
  - 내부적으로 `useCommitEffect(() => { reference.current = value; }, [reference, value])`를 호출한 뒤 `reference`를 반환한다.
  - **중단 렌더·동시성 격리**: transition이 Suspense 등으로 중단되거나 폐기되면 `useCommitEffect`가 실행되지 않으므로, 이벤트 핸들러·타이머·언마운트 정리는 항상 직전 커밋의 `value`만 읽는다.
  - **StrictMode 및 Activity**: `StrictMode` 재마운트와 `<Activity mode="hidden" | "visible">` 전환에서도 마지막 커밋 시점의 값이 일관되게 유지된다.
  - **무변경 생략**: getter/setter 기반 `reference`를 넘기더라도 `reference`와 `value`가 직전과 같으면 setter가 호출되지 않는다.

## Acceptance Criteria

### commit-only-and-skip-equal — 커밋 전용 게시 및 동일 값 쓰기 생략

- 동일 `callback`으로 리렌더할 때 `reference.current` setter에 추가 쓰기가 발생하지 않으며, 새 `callback`으로 변경될 때만 1회 기록된다.
- `StrictMode`, `Suspense` 중단 transition, `<Activity>` 숨김 전환이 겹쳐도 핸들과 언마운트 정리는 중단 전 마지막 커밋 값을 읽는다.

## Last Updated

useCommittedReference의 커밋 게시 위상, 의존성 생략 조건 또는 허용 `Reference` 구조가 바뀔 때 갱신합니다.
