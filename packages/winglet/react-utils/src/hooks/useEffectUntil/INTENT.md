# useEffectUntil — 조건 달성 시 영구 중단되는 passive effect

## Purpose

`effect`가 `true`를 반환할 때까지만 마운트 및 의존성 변화에 따라 passive effect를 실행하고, 한 번 달성된 뒤에는 컴포넌트 수명 동안 영구 중단하는 공개 계약을 소유한다. 매 의존성 변경마다 계속 실행되는 `useEffect`와 달리 1회성 조건부 초기화·폴링을 표현하며, 페인트 전 동기 실행을 보장하는 `useLayoutEffectUntil`과 실행 시점을 분리한다.

## Conventions

- `effect`의 반환값은 완료 신호(`boolean`)로만 소비되며 정리 함수(cleanup)는 지원하지 않는다 — 정리가 필요하면 표준 `useEffect`를 사용한다.
- `dependencies` 생략 시 완료될 때까지 매 렌더 커밋 후 재시도하고, `[]` 전달 시 마운트 1회만 시도한다.

## Boundaries

### Always do

- `effect`가 한 번이라도 truthy(`true`)를 반환하면 컴포넌트 재마운트 전까지 이후 모든 렌더·의존성 변화에서 실행을 영구 차단한다
- 실행 타이밍은 `useEffect`(페인트 이후)로 유지한다

### Ask first

- 완료 상태를 수동으로 초기화하는 reset 수단 추가
- 정리 함수 반환 지원으로 시그니처나 반환값 해석 확장

### Never do

- 완료 플래그가 선 뒤 의존성 변경을 이유로 `effect`를 재실행하는 경로 추가
- 반환값을 정리 함수로 해석해 호출하는 변경(완료 불리언 신호 계약과 충돌)
- `useLayoutEffect`로 구현을 바꿔 브라우저 페인트를 차단하는 변경
