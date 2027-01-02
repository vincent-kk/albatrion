# useEffectUntil contract

## Requirements

- 마운트와 `dependencies` 변화에 맞춰 `useEffect` 타이밍에 `effect`를 실행한다.
- `effect`가 최초로 `true`를 반환하면 완료 상태를 영구 기록해 이후 렌더와 의존성 변화에서 다시 실행하지 않는다.
- 반환값은 완료 여부 판정에만 사용하며 정리 함수(cleanup)를 지원하지 않는다.

## API Contracts

- `useEffectUntil(effect, dependencies?)`:
  - `useEffect`를 통해 브라우저 페인트 이후(passive effect)에 `effect()`를 실행한다.
  - `dependencies`를 생략(`undefined`)하면 완료될 때까지 매 렌더 커밋마다 재실행되고, `[]`를 전달하면 마운트 시 1회만 실행된다.
  - 반환값은 `!!effect()`로 불리언 변환되어 내부 ref에 저장된다. 한 번 `true`가 기록되면 컴포넌트가 언마운트 후 재마운트되지 않는 한 이후 의존성 변경에서도 즉시 반환한다.
  - `effect`가 함수를 반환하더라도 truthy 완료 신호로 간주될 뿐 React effect cleanup으로 등록·호출되지 않는다.

## Acceptance Criteria

### run-until-true — true 반환 시 영구 중단

- `false`를 반환하는 동안에는 재실행되다가 `true`를 반환한 뒤에는 리렌더가 반복되어도 다시 호출되지 않는다.

### dependency-controlled-retry — 의존성 기반 재시도 제어

- 의존성 배열을 전달하면 의존성 변경 시에만 재실행되고, 빈 배열 `[]`을 전달하면 마운트 시 1회만 실행된다.

## Last Updated

완료 플래그 영구 유지, 의존성 생략 동작, 반환값 해석 또는 passive effect 실행 시점이 바뀔 때 갱신합니다.
