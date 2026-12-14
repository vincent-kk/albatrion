# useSnapshot contract

## Requirements

- 직전 커밋된 스냅샷과 깊은 비교(`equals`)상 내용이 같으면 이전 커밋 참조를 반환한다.
- 내용이 달라진 경우 현재 렌더의 입력 `input`을 반환해 해당 렌더와 후속 렌더가 최신 입력을 반영하게 하되, 커밋 기준 스냅샷은 커밋 완료 시점에만 갱신한다.
- 빈 객체 `{}`와 빈 배열 `[]`의 구분 등 구조 차이를 정확히 감지한다.
- `omit`에 지정된 키는 깊은 비교에서 제외한다.

## API Contracts

- `useSnapshot<Input extends object | undefined>(input: Input, omit?: Set<keyof Input> | Array<keyof Input>): Input`:
  - 컴포넌트별 `useRef(input)`와 `input`, `omit`을 내부 `useSnapshotValue` fractal에 전달하고 그 반환 값을 그대로 돌려준다.
  - **동일 참조 생략**: `input`이 마지막 커밋된 `snapshotRef.current`와 참조(`===`)가 같으면 깊은 비교를 건너뛴다.
  - **커밋 시점 게시와 동시성**: 내용 변경 시 렌더 반환값은 새 `input`이지만, `snapshotRef.current`와 비교 기준 기록은 `useCommitEffect`(`useInsertionEffect ?? useLayoutEffect`)에서 커밋 시점에만 갱신된다. 따라서 Suspense 등으로 폐기된 transition 렌더는 다음 긴급 렌더의 입력이 직전 커밋과 같을 때 참조 정체성을 깨뜨리지 않는다.
  - **`omit` 캡처 시점**: `omit`은 첫 마운트(비교 대상이 없어 비교가 발생하지 않음)가 아니라 새로운 `input` 참조로 처음 비교가 커밋될 때 `Set`으로 고정되며, 이후 렌더에서 다른 `omit`을 넘겨도 무시된다.

## Acceptance Criteria

### deep-equality-and-stability — 깊은 비교와 참조 유지

- 동일 참조 또는 깊은 비교상 같은 내용(빈 객체 `{}` 재전달 포함)은 직전 참조를 반환한다.
- 객체 내용 변경, 빈 객체 `{}`에서 빈 배열 `[]`로의 전환 등 구조·내용 변화 시 새 참조를 반환한다.
- `omit`으로 제외된 프로퍼티만 바뀌면 이전 참조를 유지한다.

### concurrent-isolation — 동시성 중단 렌더 격리

- transition 렌더가 새 payload로 `useSnapshot`을 호출한 뒤 Suspense로 중단되어 폐기되어도, 이후 긴급 렌더는 커밋된 payload만 관찰하며 직전 커밋과 같은 내용 입력에 대해 참조 동일성을 유지한다.

## Last Updated

useSnapshot의 깊은 비교 위임 방식, `omit` 고정 시점, 동시성 중단 렌더 격리 또는 반환 값 의미론이 바뀔 때 갱신합니다.
