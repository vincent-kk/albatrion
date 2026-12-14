# useSnapshot — 깊은 비교 기반 안정 값 훅

## Purpose

중첩 객체와 배열의 내용을 깊은 동등성으로 비교해 실제 내용이 바뀔 때만 새 참조를 반환하는 공개 훅 계약을 소유한다.

얕은 비교만 수행하는 `useRestProperties`와 달리 중첩 구조와 배열 원소까지 비교하며, 안정화된 ref 객체를 돌려주는 `useSnapshotReference`와 달리 렌더 중 소비자가 바로 의존성이나 props로 넘길 수 있는 값 자체를 반환한다. 실제 비교와 커밋 시점 게시는 내부 `useSnapshotValue` fractal에 위임한다.

## Conventions

- 깊은 비교·`omit` 캡처·커밋 게시 구현은 `useSnapshotValue` 엔트리 포인트를 경유해 재사용하며 자체 구현을 두지 않는다.
- `omit` 인자는 첫 비교 커밋 시점에 캡처되어 컴포넌트 수명 동안 유지되므로 소비자는 상수 집합을 전달해야 한다.
- 커밋되지 않은 transition·Suspense 렌더의 후보는 해당 렌더의 반환값으로는 쓰이지만 커밋 스냅샷 기준을 바꾸지 못한다.

## Boundaries

### Always do

- 깊은 비교와 스냅샷 커밋 로직은 `useSnapshotValue` 엔트리 포인트에만 위임한다
- `omit` 캡처 시점이나 커밋 기준 격리 계약을 변경할 때는 DETAIL.md를 먼저 갱신한다

### Ask first

- `omit`을 매 렌더 동적으로 재계산하도록 계약 변경
- 객체/`undefined` 이외의 원시값 입력까지 제네릭 제약을 확장하는 변경

### Never do

- `useSnapshotValue` 엔트리 포인트를 우회해 내부 유틸(`SnapshotCommit` 등)을 직접 import
- 렌더 단계에서 스냅샷 기준 ref를 직접 갱신해 중단된 렌더가 커밋 기준을 덮어쓰게 하는 변경
