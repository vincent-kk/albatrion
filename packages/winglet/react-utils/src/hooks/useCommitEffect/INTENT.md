# useCommitEffect — 내부 커밋 위상 effect 추상화

## Purpose

패키지 외부에 공개되지 않는 **내부 fractal**로서, 지원하는 React peer 버전(`>=16.14 <20`)에서 사용 가능한 가장 이른 커밋 단계 effect(`useInsertionEffect ?? useLayoutEffect`)를 제공하는 계약을 소유한다.

소비 훅 fractal은 `useCommittedReference`, `useRestProperties`, `useTimeout`이다. React 18·19에서는 `useInsertionEffect`를 선택해 부모와 자식의 `useLayoutEffect`보다 먼저 커밋 값을 게시하며, `useInsertionEffect`가 없는 React 16.14·17에서는 `useLayoutEffect`로 폴백한다.

## Conventions

- 공개 훅 배럴이나 패키지 루트로 재수출하지 않고 내부 훅 fractal의 `index.ts` 경유 소비만 허용한다.
- 시그니처 타입은 `typeof React.useLayoutEffect`와 동일하게 유지해 소비 측이 별도 분기 없이 동일하게 호출한다.

## Boundaries

### Always do

- `React.useInsertionEffect`가 존재하면 우선 선택하고 없을 때만 `React.useLayoutEffect`로 폴백한다
- 커밋 위상 선택 기준이나 peer 호환 범위가 바뀌면 DETAIL.md를 먼저 갱신한다

### Ask first

- 패키지 진입점(export from the package entry) 또는 공개 훅 배럴로 내보내기 추가
- `useEffect`(passive phase) 폴백 허용 또는 조건부 effect 분기 도입

### Never do

- `useInsertionEffect`가 금지하는 `setState` 호출이나 DOM ref 가정에 의존하는 로직을 이 모듈에 추가
- 지원 React 16.14·17 환경에서 `React.useInsertionEffect`가 `undefined`일 때 런타임 오류를 내는 직접 참조
