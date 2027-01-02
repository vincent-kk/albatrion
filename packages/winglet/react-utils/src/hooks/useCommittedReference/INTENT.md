# useCommittedReference — 내부 커밋 시점 참조 동기화 훅

## Purpose

패키지 외부에 공개되지 않는 **내부 fractal**로서, 호출자가 소유한 안정적 `{ current: Value }` 참조에 현재 렌더 값을 커밋 단계(`useCommitEffect`)에만 게시하는 계약을 소유한다.

소비 훅 fractal은 `useHandle`, `useOnUnmount`, `useOnUnmountLayout`, `useTimeout`, `useVersion`, `useSnapshotValue`이며, HOC fractal `withUploader`도 함께 소비한다. 렌더 본문에서 `.current`를 쓰는 `useReference`와 달리 중단된 transition·Suspense 렌더의 값이 명령형 소비자에게 노출되는 것을 막는다.

## Conventions

- 공개 훅 배럴이나 패키지 루트로 재수출하지 않고 내부 소비 fractal이 이 fractal의 `index.ts`를 통해 사용한다.
- `reference`와 `value`가 모두 직전과 동일하면 `useCommitEffect` 의존성 `[reference, value]`에 의해 커밋 쓰기를 건너뛴다.

## Boundaries

### Always do

- `reference.current = value` 대입은 `useCommitEffect` 내부에서만 수행하고 전달받은 `reference` 자체를 그대로 반환한다
- React `RefObject`뿐 아니라 getter/setter를 가진 커스텀 `{ current }` 홀더 객체도 동일하게 지원한다

### Ask first

- 패키지 진입점(export from the package entry) 또는 공개 훅 배럴로 내보내기 추가
- 대입 시점을 passive `useEffect`나 렌더 단계로 변경

### Never do

- 렌더 본문에서 `reference.current`를 직접 수정해 중단된 렌더의 값을 노출하는 경로 추가
- `reference`나 `value`의 `Object.is` 동등성을 무시하고 매 커밋 무조건 setter를 호출하는 변경
