# useLayoutEffectUntil — 조건 달성 시 영구 중단되는 layout effect

## Purpose

`effect`가 `true`를 반환할 때까지만 브라우저 페인트 전에 동기적으로 layout effect를 실행하고, 한 번 달성되면 컴포넌트 수명 동안 영구 중단하는 공개 계약을 소유한다. 페인트 이후에 실행되는 `useEffectUntil`과 달리 DOM 측정·레이아웃 보정 등 페인트 전 완료가 필수인 조건부 초기화를 위해 분리되어 있다.

## Conventions

- 완료 플래그·재시도·정리 함수 미지원 계약은 `useEffectUntil`과 동일하며 실행 단계만 `useLayoutEffect`로 고정한다.
- 페인트를 차단하므로 시각적 깜박임 방지가 필요한 경우에만 사용한다.

## Boundaries

### Always do

- DOM 변이 직후·브라우저 페인트 이전(`useLayoutEffect`)에 실행한다
- `effect`가 한 번 truthy(`true`)를 반환하면 재마운트 전까지 이후 모든 렌더·의존성 변화에서 실행을 영구 차단한다

### Ask first

- 완료 상태 수동 reset 수단 추가
- 정리 함수 반환 지원 추가

### Never do

- `useEffect`로 대체해 페인트 전 동기 실행 계약을 깨뜨리는 변경
- 완료 이후 의존성 변경으로 `effect`를 재실행하는 경로 추가
- 반환값을 정리 함수로 해석해 호출하는 변경
