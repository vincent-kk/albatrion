# useWindowSize contract

## Requirements

- 서버 렌더 및 최초 hydration 렌더에서는 `{ width: 0, height: 0 }`을 반환한다.
- 브라우저 마운트 시 첫 페인트 전에 현재 `window.innerWidth`와 `window.innerHeight`를 측정해 반영한다.
- `window`의 `resize` 이벤트로 크기가 바뀌면 새 `{ width, height }` 객체로 갱신하되, 두 치수가 모두 같으면 상태를 갱신하지 않고 직전 객체 참조를 유지한다.
- 언마운트 시 등록한 `resize` 이벤트 리스너를 제거한다.

## API Contracts

- `useWindowSize(): WindowSize` (`{ width: number; height: number }`):
  - **SSR 및 초기 상태**: 모듈 공유 상수 `INITIAL_SIZE` (`{ width: 0, height: 0 }`)로 상태와 `measuredRef`를 초기화한다. 서버와 클라이언트 첫 렌더 값이 같지만, `{ 0, 0 }`을 기준으로 UI 분기를 직접 나누는 소비자는 마운트 게이트나 1회 보정 렌더를 감안해야 한다.
  - **동형 effect 타이밍**: `typeof window !== 'undefined'`일 때는 `useLayoutEffect`, 그 외 환경에서는 `useEffect`로 마운트 직후 `handleResize()`를 즉시 호출하고 `resize` 리스너를 붙인다. 브라우저에서 `0 × 0` 프레임이 깜빡이는 현상을 방지한다.
  - **동일 치수 억제**: `handleResize`가 `measuredRef.current`와 `width === measured.width && height === measured.height`로 일치함을 확인하면 `setWindowSize`를 호출하지 않고 조기 반환한다. 디바운스/스로틀은 내장하지 않는다.

## Acceptance Criteria

### initial-and-resize-measurement — 초기 측정과 resize 갱신

- 마운트 후 `window.innerWidth`·`window.innerHeight`를 즉시 반영한 `{ width, height }`를 반환한다.
- `resize` 이벤트 발생 시 변경된 창 크기로 반환 값이 갱신된다.

### deduplication-and-cleanup — 동일 치수 억제와 리스너 정리

- 크기가 변하지 않은 상태에서 `resize` 이벤트가 발생해도 추가 리렌더가 일어나지 않으며 반환 객체 참조가 유지된다.
- 언마운트 시 `window.removeEventListener('resize', ...)`가 호출되어 리스너가 해제된다.

## Last Updated

useWindowSize의 측정 기준(`innerWidth`/`innerHeight`), SSR 초기값, effect 위상 또는 리스너 정리 계약이 바뀔 때 갱신합니다.
