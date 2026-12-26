# useOnUnmountLayout — 최신 커밋 핸들러 기반 동기 언마운트 정리

## Purpose

컴포넌트가 언마운트될 때 마지막으로 커밋된 정리 핸들러를 브라우저 페인트 전에 동기 실행하는 공개 계약을 소유한다. 비동기 passive 정리용 `useOnUnmount`와 달리 포털 노드 제거·전역 스타일 복구처럼 리플로우와 리페인트 전에 DOM 일관성을 보장해야 하는 정리 작업을 위해 분리되어 있다.

## Conventions

- 최신 커밋 핸들러 보존 규칙은 `useOnUnmount`와 동일하게 `useCommittedReference`에 위임한다.
- 페인트를 차단하므로 시각적 글리치 방지가 필요한 정리 작업에만 사용한다.

## Boundaries

### Always do

- 언마운트 시 `useLayoutEffect` 정리 단계에서 브라우저 페인트 전에 동기 실행한다
- 마지막으로 커밋된 렌더의 `handler`만 호출하며 미커밋 렌더의 덮어쓰기를 차단한다

### Ask first

- 조건부 정리 억제나 비동기 지연 옵션 추가

### Never do

- `useEffect`로 대체해 페인트 전 동기 정리 계약을 깨뜨리는 변경
- 렌더 본문에서 `handlerRef.current`를 직접 대입해 미커밋 렌더가 정리 핸들러를 오염시키게 하는 변경
- `useLayoutEffect` 의존성 배열에 `handler`를 넣어 리렌더마다 정리 함수가 실행되게 하는 변경
