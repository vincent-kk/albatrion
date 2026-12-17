# useSnapshotValue — 내부 스냅샷 비교 훅

## Purpose

내부 훅으로 기본 깊은 비교와 사용자 비교 함수를 조율하고, 두 공개 스냅샷 훅이 공유하는 비교 타입과 커밋 정책을 소유한다.

소비 훅 fractal은 `useSnapshot`과 `useSnapshotReference`다. 두 공개 훅이 동일한 비교 캐시와 동시성 커밋 격리 규약을 공유하되 반환 형태(값 vs `RefObject`)만 달리할 수 있도록 핵심 비교·게시 상태를 `SnapshotCommit` organ과 함께 캡슐화한다.

## Conventions

- `useSnapshot`·`useSnapshotReference`만 내부 훅을 사용하며, 공개 비교 타입인 `SnapshotComparator`를 이름으로 재수출한다.
- `SnapshotCommit`이 공개 ref와 내부의 비교 함수 및 제외 키를 묶어 `useCommittedReference`가 단일 커밋 effect로 함께 게시한다.

## Boundaries

### Always do

- 비교 결과와 정책은 `SnapshotCommit`과 `useCommittedReference`를 통해 커밋에서만 게시한다
- `input === reference.current`일 때는 비교 함수 호출을 생략한다

### Ask first

- 내부 훅을 패키지 진입점 또는 공개 훅 배럴에 추가
- 비교 정책 캡처 시점을 첫 비교 커밋에서 마운트 시점 또는 매 렌더 동적 평가로 변경

### Never do

- `SnapshotCommit` organ을 이 fractal 외부로 노출
- 렌더 단계에서 `reference.current`를 직접 덮어써 중단된 렌더의 후보가 커밋 기준을 오염시키게 하는 변경
