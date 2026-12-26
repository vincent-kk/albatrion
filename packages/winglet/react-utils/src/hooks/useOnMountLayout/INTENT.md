# useOnMountLayout — 마운트 전용 동기 layout effect

## Purpose

컴포넌트 마운트 시점의 브라우저 페인트 이전에 동기적으로 1회 부수효과를 실행하고 선택적 반환 정리 함수를 언마운트 시 실행하는 공개 계약을 소유한다. 비동기 passive effect를 쓰는 `useOnMount`와 달리 FOUC 방지·초기 DOM 측정·스크롤/포커스 설정처럼 첫 페인트 전에 끝나야 하는 초기화를 분리 표현한다.

## Conventions

- 의존성 배열은 항상 `[]`로 고정하며 `useLayoutEffect` 실행 타이밍을 보장한다.
- 페인트를 차단하므로 시각적 일관성이 필요하지 않은 초기화는 `useOnMount`를 사용한다.

## Boundaries

### Always do

- 마운트 시 DOM 변이 직후·브라우저 페인트 이전(`useLayoutEffect(..., [])`)에 `handler`를 1회 동기 실행한다
- `handler`가 반환한 정리 함수를 언마운트 시 실행한다

### Ask first

- 의존성 배열이나 조건부 재실행 파라미터 추가

### Never do

- `useEffect`로 대체해 페인트 전 동기 실행 계약을 깨뜨리는 변경
- 리렌더마다 `handler`를 재실행해 마운트 전용 계약을 위반하는 변경
