# useReference — 렌더 동기 추적 참조 훅

## Purpose

렌더마다 전달된 최신 값을 수동 대입 없이 즉시 추적하는 안정적인 ref 객체를 반환하는 계약을 소유한다.

`useRef`는 초기값만 보관하고 매 렌더 갱신을 소비자에게 맡기며, `useState`는 값 갱신 시 리렌더를 유발한다. 또한 `useCommittedReference`와 달리 커밋 effect가 아니라 렌더 본문에서 `.current`를 쓰므로 같은 렌더의 후속 코드와 effect가 즉시 최신 값을 읽을 수 있다 — 대신 중단된 렌더의 값도 남을 수 있다는 트레이드오프를 의도적으로 수용한다.

## Conventions

- 반환하는 `RefObject` 인스턴스는 컴포넌트 수명 동안 동일 참조를 유지한다.
- `.current` 대입은 effect가 아닌 렌더 단계에서 동기적으로 수행한다.
- 값의 동등성 비교나 메모이제이션 없이 전달된 참조를 그대로 기록한다.

## Boundaries

### Always do

- 반환 `RefObject`의 참조 정체성을 컴포넌트 전체 수명에 걸쳐 고정한다
- `.current` 갱신 시점(render 단계)이나 중단된 렌더에 대한 보장 범위를 바꿀 때는 DETAIL.md를 먼저 갱신한다

### Ask first

- 갱신 시점을 render 단계에서 commit 단계(`useCommitEffect`)로 이동하는 변경
- 반환 타입을 읽기 전용 래퍼로 감싸거나 튜플 형태로 확장하는 변경

### Never do

- 값 변경 시 리렌더를 일으키는 state 기반 구현으로 대체
- 매 렌더마다 새 ref 객체를 생성해 의존성 배열 안정성 계약을 깨는 변경
