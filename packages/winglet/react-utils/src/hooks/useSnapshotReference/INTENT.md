# useSnapshotReference — 커밋 스냅샷 ref 훅

## Purpose

컴포넌트 수명 동안 참조가 변하지 않는 `RefObject`를 반환하고, 기본 깊은 비교 또는 사용자 비교 함수가 변경을 판정한 렌더의 커밋에서 `.current`를 갱신하는 공개 훅 계약을 소유한다.

비교 없이 렌더 중 `.current`를 즉시 쓰는 `useReference`와 달리 커밋된 스냅샷만 명령형 콜백·타이머·effect에 노출하며, 안정화된 값 자체를 반환하는 `useSnapshot`과 달리 ref 객체 정체성을 유지해 의존성 배열 무효화를 막는다. 비교와 커밋 게시는 내부 `useSnapshotValue` fractal에 위임한다.

## Conventions

- 반환 `RefObject` 자체의 참조는 컴포넌트 전체 수명 동안 고정된다.
- `.current` 갱신은 렌더 단계가 아니라 `useSnapshotValue`가 등록하는 `useCommitEffect` 단계에서 수행한다.
- `omit`과 `comparator`는 첫 비교가 커밋될 때 함께 고정된다. `SnapshotComparator` 타입은 비교를 소유하는 `useSnapshotValue`의 경계를 거쳐 공개한다.

## Boundaries

### Always do

- 반환 `RefObject` 정체성을 불변으로 유지하고 `.current` 갱신은 커밋 단계에만 허용한다
- 비교와 커밋 게시는 `useSnapshotValue` 엔트리 포인트에만 위임한다

### Ask first

- `.current` 갱신 시점을 렌더 단계로 앞당기거나 비교 정책을 매 렌더 재평가하도록 변경
- 반환 타입을 읽기 전용 ref 외의 래퍼로 변경

### Never do

- 렌더 본문에서 `snapshotRef.current`를 직접 수정해 중단된 transition 렌더의 값이 명령형 소비자에게 노출되게 하는 변경
- `useSnapshotValue` 내부 유틸(`SnapshotCommit` 등)을 직접 import
