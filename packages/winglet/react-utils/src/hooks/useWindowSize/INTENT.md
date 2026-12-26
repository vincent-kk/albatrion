# useWindowSize — 뷰포트 크기 구독 훅

## Purpose

브라우저 `window`의 `innerWidth`·`innerHeight`를 구독해 현재 뷰포트 치수를 반환하는 환경 추적 훅 계약을 소유한다.

단순 `useState` + `useEffect` 조합과 달리 SSR/hydration 일치를 위한 고정 초기값, 브라우저에서 첫 페인트 전에 실제 크기를 확정하는 layout effect 측정, 동일 치수 `resize` 이벤트에서의 리렌더 억제와 객체 참조 유지를 함께 보장한다.

## Conventions

- 초기 및 SSR 상태는 공유 상수 `{ width: 0, height: 0 }`로 시작한다.
- 브라우저(`typeof window !== 'undefined'`)에서는 `useLayoutEffect`, 서버에서는 `useEffect`를 사용해 SSR 경고 없이 페인트 전 초기 측정을 마친다.
- 이전 측정값과 너비·높이가 모두 같으면 상태 갱신을 생략해 불필요한 리렌더를 막는다.

## Boundaries

### Always do

- `width`와 `height`가 직전 측정값과 모두 일치할 때는 `setWindowSize`를 호출하지 않는다
- 언마운트 시 `window.removeEventListener('resize', handleResize)`로 구독을 해제한다

### Ask first

- 디바운스·스로틀 내장 옵션 추가 또는 `clientWidth`/`outerWidth` 등 측정 기준 변경
- SSR 초기값(`{ width: 0, height: 0 }`) 정책 변경

### Never do

- 서버 환경에서 `window`에 무조건 접근하거나 `useLayoutEffect` 경고를 일으키는 경로 추가
- 치수 변화가 없는 `resize` 이벤트마다 새 객체 참조를 만들어 소비자를 리렌더시키는 변경
