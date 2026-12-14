# useOnUnmount — 최신 커밋 핸들러 기반 언마운트 정리

## Purpose

컴포넌트가 언마운트될 때 마지막으로 커밋된 정리 핸들러를 passive effect 정리 시점에 실행하는 공개 계약을 소유한다. 마운트 시점 클로저에 갇히는 `useEffect(() => handler, [])`나 미커밋 렌더의 값으로 오염되는 렌더 중 `ref` 대입과 달리, `useCommittedReference`로 커밋된 최신 핸들러만 안전하게 보존한다. 페인트 전 동기 정리는 `useOnUnmountLayout`이 소유한다.

## Conventions

- 마운트와 리렌더 중에는 `handler`를 호출하지 않고 언마운트 시에만 1회 호출한다.
- 커밋 단계 핸들러 게시는 내부 유틸 `useCommittedReference`에 위임한다.

## Boundaries

### Always do

- 언마운트 시 마지막으로 커밋된 렌더의 `handler`만 실행한다
- 중단·폐기된 렌더가 언마운트 핸들러를 덮어쓰지 못하도록 커밋 단계 게시(`useCommittedReference`)를 유지한다

### Ask first

- 핸들러 반환값 처리나 비동기 정리 상태 추적 추가
- 조건부로 언마운트 정리를 건너뛰는 옵션 추가

### Never do

- 렌더 본문에서 `handlerRef.current = handler`를 직접 대입해 Suspense·트랜지션·`Activity`·`StrictMode`의 미커밋 렌더로 정리를 오염시키는 변경
- `useEffect` 의존성 배열에 `handler`를 포함해 리렌더마다 정리 함수가 실행되게 만드는 변경
- `useLayoutEffect`로 바꿔 브라우저 페인트를 차단하는 변경
