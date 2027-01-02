# useSnapshot contract

## Requirements

- 비교 함수가 직전 커밋 스냅샷과 새 입력에 대해 `true`를 반환하면 이전 스냅샷을 재사용한다. 기본 비교 함수는 `@winglet/common-utils`의 `equals`다.
- 비교 함수가 `false`를 반환하면 해당 렌더에 새 입력을 반환한다. 후속 렌더의 비교 기준은 커밋에서만 갱신된다.
- 빈 객체 `{}`와 빈 배열 `[]`의 구분 등 구조 차이를 정확히 감지한다.
- 기본 비교는 `omit` 키를 제외한다. 사용자 비교 함수에는 원본 입력과 정규화된 키 집합을 넘기며 제외 여부는 함수가 해석한다.

## API Contracts

- `useSnapshot(input, omit?, comparator?)`는 내부 비교가 고른 이번 렌더의 스냅샷을 반환한다.
  - `input`이 마지막 커밋된 스냅샷과 참조(`===`)가 같으면 비교 함수를 호출하지 않는다.
  - **커밋 시점 게시와 동시성**: 내용 변경 시 렌더 반환값은 새 `input`이지만, `snapshotRef.current`와 비교 기준 기록은 `useCommitEffect`(`useInsertionEffect ?? useLayoutEffect`)에서 커밋 시점에만 갱신된다. 따라서 Suspense 등으로 폐기된 transition 렌더는 다음 긴급 렌더의 입력이 직전 커밋과 같을 때 참조 정체성을 깨뜨리지 않는다.
  - 새 참조를 비교한 렌더가 처음 커밋될 때 `omit`과 `comparator`가 함께 고정된다. 마운트의 동일 참조 경로는 정책을 고정하지 않으며 이후 인수 변경도 고정된 정책에 반영되지 않는다.

## Acceptance Criteria

### deep-equality-and-stability — 깊은 비교와 참조 유지

- 동일 참조 또는 깊은 비교상 같은 내용(빈 객체 `{}` 재전달 포함)은 직전 참조를 반환한다.
- 객체 내용 변경, 빈 객체 `{}`에서 빈 배열 `[]`로의 전환 등 구조·내용 변화 시 새 참조를 반환한다.
- `omit`으로 제외된 프로퍼티만 바뀌면 이전 참조를 유지한다.
- 사용자 비교 함수의 반환값은 기본 깊은 비교가 판단할 수 있는 결과와 관계없이 반환 참조를 결정한다.

### concurrent-isolation — 동시성 중단 렌더 격리

- transition 렌더가 새 payload로 `useSnapshot`을 호출한 뒤 Suspense로 중단되어 폐기되어도, 이후 긴급 렌더는 커밋된 payload만 관찰하며 직전 커밋과 같은 내용 입력에 대해 참조 동일성을 유지한다.

## Last Updated

useSnapshot의 비교 정책과 고정 시점, 중단 렌더 격리 또는 반환 값 의미론이 바뀔 때 갱신합니다.
