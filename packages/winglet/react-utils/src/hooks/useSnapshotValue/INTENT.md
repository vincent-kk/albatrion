# useSnapshotValue — 내부 깊은 비교 스냅샷 코어 훅

## Purpose

패키지 외부에 공개되지 않는 **내부 fractal**로서, 깊은 동등성 비교·`omit` 키 고정·커밋 시점 스냅샷 게시를 조율하는 공통 코어 계약을 소유한다.

소비 훅 fractal은 `useSnapshot`과 `useSnapshotReference`다. 두 공개 훅이 동일한 비교 캐시와 동시성 커밋 격리 규약을 공유하되 반환 형태(값 vs `RefObject`)만 달리할 수 있도록 핵심 비교·게시 상태를 `SnapshotCommit` organ과 함께 캡슐화한다.

## Conventions

- 공개 훅 배럴이나 패키지 루트로 재수출하지 않고 `useSnapshot`·`useSnapshotReference`만 이 fractal의 `index.ts`를 통해 사용한다.
- `SnapshotCommit` organ이 소비자의 `RefObject`와 내부 `omit` 메타데이터를 하나의 `{ current }` 대상으로 묶어 `useCommittedReference`가 단일 커밋 effect로 함께 게시한다.

## Boundaries

### Always do

- 깊은 비교 결과와 `omit` 메타데이터는 `SnapshotCommit`과 `useCommittedReference`를 통해 커밋 시점에만 게시한다
- `input === reference.current`일 때는 깊은 비교(`equals`)를 생략한다

### Ask first

- 패키지 진입점(export from the package entry) 또는 공개 훅 배럴로 내보내기 추가
- `omit` 캡처 시점을 첫 비교 커밋에서 마운트 시점 또는 매 렌더 동적 평가로 변경

### Never do

- `SnapshotCommit` organ을 이 fractal 외부로 노출
- 렌더 단계에서 `reference.current`를 직접 덮어써 중단된 렌더의 후보가 커밋 기준을 오염시키게 하는 변경
