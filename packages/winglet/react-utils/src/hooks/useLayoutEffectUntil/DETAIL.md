# useLayoutEffectUntil contract

## Requirements

- 마운트와 `dependencies` 변화에 맞춰 `useLayoutEffect` 타이밍(브라우저 페인트 이전)에 `effect`를 동기 실행한다.
- `effect`가 최초로 `true`를 반환하면 완료 상태를 영구 기록해 이후 렌더와 의존성 변화에서 실행하지 않는다.
- 반환값은 완료 신호로만 사용하며 정리 함수(cleanup)를 지원하지 않는다.

## API Contracts

- `useLayoutEffectUntil(effect, dependencies?)`:
  - `useLayoutEffect`를 사용하므로 DOM 변이 직후·브라우저 페인트 이전에 동기 실행되며 완료될 때까지 페인트를 차단한다.
  - `dependencies`를 생략하면 완료될 때까지 매 렌더 커밋마다 재실행되고, `[]`를 전달하면 마운트 시 1회만 실행된다.
  - 반환값은 `!!effect()`로 평가되어 내부 ref에 저장되며, 한 번 `true`가 되면 재마운트 전까지 이후 의존성 변경에서도 조기 반환한다.
  - `effect` 반환값은 정리 함수로 등록·호출되지 않는다.

## Acceptance Criteria

### run-until-true — true 반환 시 영구 중단

- `false`를 반환하는 동안에는 재실행되다가 `true`를 반환한 뒤에는 리렌더되어도 다시 호출되지 않는다.

### dependency-controlled-retry — 의존성 기반 재시도 제어

- 의존성 배열을 전달하면 의존성 변경 시에만 재실행되고, 빈 배열 `[]`을 전달하면 마운트 시 1회만 실행된다.

## Last Updated

동기 layout 실행 타이밍, 완료 플래그 영구 유지, 의존성 처리 또는 반환값 해석이 바뀔 때 갱신합니다.
