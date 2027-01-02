# useOnMount — 마운트 전용 passive effect

## Purpose

컴포넌트 마운트 시점에 단 한 번 passive effect를 실행하고 선택적으로 반환된 정리 함수를 언마운트 시 실행하는 공개 계약을 소유한다. 빈 의존성 배열 `useEffect(fn, [])`의 의도를 타입·시그니처 수준에서 고정해 의존성 배열 실수를 막고, 페인트 전 동기 실행을 담당하는 `useOnMountLayout`과 시점 책임을 분리한다.

## Conventions

- 의존성 배열은 항상 `[]`로 고정하며 후속 렌더의 새 `handler`는 무시한다.
- 언마운트 정리는 `handler`가 반환하는 cleanup 함수를 통해 React `useEffect` 수명주기에 위임한다.

## Boundaries

### Always do

- 마운트 커밋 후 passive effect(`useEffect(..., [])`)로 `handler`를 1회 실행한다
- `handler`가 반환한 정리 함수를 언마운트 시 실행한다

### Ask first

- 의존성 배열이나 조건부 재실행 파라미터 추가

### Never do

- 리렌더마다 `handler`를 재실행하거나 최신 `handler` 교체 시 다시 호출해 마운트 전용 계약을 깨뜨리는 변경
- `useLayoutEffect`로 교체해 브라우저 페인트를 차단하는 변경
