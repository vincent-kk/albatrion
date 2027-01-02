# useReference contract

## Requirements

- 반환된 `RefObject`의 정체성은 컴포넌트 수명 동안 변하지 않아 `useEffect`·`useCallback` 의존성 배열에 넣어도 재생성을 유발하지 않는다.
- `current` 속성은 항상 가장 최근에 렌더가 시도된 `value`를 가리킨다.
- 값 갱신은 추가 리렌더를 발생시키지 않는다.

## API Contracts

- `useReference<T>(value: T)` → `RefObject<T>`:
  - 첫 렌더에서 `useRef(value)`로 생성한 ref 객체를 이후 모든 렌더에서 동일 참조로 반환한다.
  - 매 렌더 본문에서 `reference.current = value`를 동기 실행한다. 따라서 같은 커밋의 layout/passive effect나 렌더 직후 동기 코드가 추가 효과 실행 없이도 최신 `value`를 읽는다.
  - 렌더 단계에서 직접 기록하므로 transition, `useDeferredValue`, Suspense 재시도 등으로 React가 최종 커밋을 폐기한 렌더 시도의 값도 `current`에 남는다. 커밋된 UI 상태만 읽어야 하는 소비자는 state나 `useSnapshotReference`·`useHandle` 같은 커밋 기반 훅을 사용해야 한다.

## Acceptance Criteria

### stable-ref-and-sync-update — 참조 안정성과 동기 갱신

- 초기 렌더에서 `result.current.current`는 전달한 초기 값과 동일(`toBe`)하다.
- `value`가 바뀌어 리렌더되면 `result.current` 객체 자체의 참조는 유지된 채 `result.current.current`만 새 값으로 갱신된다.
- 동일한 객체 참조로 리렌더되면 `current`의 객체 참조도 그대로 유지된다.

## Last Updated

useReference의 갱신 시점(render vs commit), 반환 ref의 참조 안정성 또는 중단된 렌더 처리 계약이 바뀔 때 갱신합니다.
