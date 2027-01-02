# useHandle contract

## Requirements

- 컴포넌트 인스턴스 수명 동안 변하지 않는 래퍼 함수 참조를 반환한다.
- 호출 시 인자를 그대로 전달하고 반환값을 메모이제이션 없이 매번 반환한다.
- 핸들러가 제공되지 않았거나 함수가 아니면 예외를 던지지 않고 `null`을 반환한다.
- 후속 렌더의 핸들러 교체는 해당 렌더가 커밋된 이후에만 반영한다.

## API Contracts

- `useHandle(handler)` / `useHandle(handler?)`:
  - 첫 렌더에서 래퍼 함수와 참조 슬롯을 1회 생성하며, 이후 모든 리렌더에서도 동일한 래퍼 함수 참조를 반환한다.
  - 첫 렌더 중에 호출되면 이전 커밋이 없으므로 첫 렌더 자신의 `handler`를 실행한다.
  - 후속 렌더 중에 호출되면 아직 커밋되지 않은 새 핸들러가 아니라 직전 커밋의 `handler`를 실행한다.
  - 커밋 게시는 `useCommitEffect`(`React.useInsertionEffect ?? React.useLayoutEffect`)를 사용한다. React 18·19에서는 layout effect 전에 반영되지만, React 16.14·17에서는 부모의 layout effect에서 반영되므로 자식 layout effect는 이전 커밋의 핸들러를 읽을 수 있다.
  - Suspense 중단, 예외 throw, 트랜지션 폐기, `<Activity mode="hidden">` 및 `<StrictMode>`의 미커밋 렌더는 커밋된 핸들러를 교체하지 않는다.
  - `handler` 참조가 직전과 같으면 커밋 게시 효과가 다시 쓰기를 수행하지 않는다.
  - 호출 시점의 핸들러가 함수가 아니면 아무 작업도 하지 않고 `null`을 반환한다(선택적 인자 오버로드의 반환 타입 `R | null`).

## Acceptance Criteria

### stable-identity-and-passthrough — 참조 안정성과 인자·호출 전달

- `handler`가 바뀌어 리렌더되어도 반환 함수 참조는 동일하며, 호출 시 인자를 그대로 전달하고 매번 실제 핸들러를 실행한다.

### missing-handler-null — 미제공 핸들러의 null 반환

- 핸들러 없이 호출한 `useHandle()`의 반환 함수를 실행하면 예외 없이 `null`을 반환한다.

### committed-publication — 커밋 단계 게시와 미커밋 렌더 격리

- `StrictMode`·`Suspense`·`Activity` 환경에서 중단되거나 폐기된 렌더는 커밋된 핸들러를 변경하지 않고 이전 커밋의 핸들러를 유지한다.

## Last Updated

래퍼 함수 참조 안정성, 커밋 게시 타이밍, 미커밋 렌더 격리 또는 미제공 핸들러의 `null` 반환 계약이 바뀔 때 갱신합니다.
