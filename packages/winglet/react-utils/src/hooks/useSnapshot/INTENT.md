# useSnapshot — 비교 정책에 따른 안정 값 훅

## Purpose

기본 깊은 비교 또는 호출자가 지정한 동등성 판단에 따라 스냅샷 참조를 유지하는 공개 훅 계약을 소유한다.

얕은 비교만 수행하는 `useRestProperties`와 달리 중첩 구조와 배열 원소까지 비교하며, 안정화된 ref 객체를 돌려주는 `useSnapshotReference`와 달리 렌더 중 소비자가 바로 의존성이나 props로 넘길 수 있는 값 자체를 반환한다. 실제 비교와 커밋 시점 게시는 내부 `useSnapshotValue` fractal에 위임한다.

## Conventions

- 비교와 정책 캡처, 커밋 게시는 `useSnapshotValue`에 위임한다. `SnapshotComparator`의 공개 타입도 같은 경계를 거쳐 제공한다.
- `omit`과 `comparator`는 첫 비교가 커밋될 때 함께 고정된다. 전달한 집합과 콜백이 참조하는 상태의 비교 의미를 컴포넌트 수명 동안 유지한다.
- 커밋되지 않은 transition·Suspense 렌더의 후보는 해당 렌더의 반환값으로는 쓰이지만 커밋 스냅샷 기준을 바꾸지 못한다.

## Boundaries

### Always do

- 비교와 스냅샷 커밋 로직은 `useSnapshotValue` 엔트리 포인트에만 위임한다
- 비교 정책 캡처 시점이나 커밋 기준 격리 계약을 변경할 때는 DETAIL.md를 먼저 갱신한다

### Ask first

- 비교 정책을 매 렌더 다시 평가하도록 계약 변경
- 객체/`undefined` 이외의 원시값 입력까지 제네릭 제약을 확장하는 변경

### Never do

- `useSnapshotValue` 엔트리 포인트를 우회해 내부 유틸(`SnapshotCommit` 등)을 직접 import
- 렌더 단계에서 스냅샷 기준 ref를 직접 갱신해 중단된 렌더가 커밋 기준을 덮어쓰게 하는 변경
