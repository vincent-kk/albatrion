# useMemorize — 값·팩토리 통합 메모이제이션

## Purpose

직접 값 또는 계산 함수를 단일 API로 받아 의존성 배열에 따라 메모이제이션하는 공개 계약을 소유한다. 같은 인자 형태를 받지만 함수를 호출하지 않고 저장하는 `useConstant`와 달리 함수 입력은 호출해 반환값을 메모이제이션하며, 절대 재계산하지 않는 `useLazyConstant`와 달리 `useMemo` 기반의 의존성 재계산과 최적화 힌트 성격을 갖는다.

## Conventions

- `dependencies` 생략 시 기본값은 `[]`로, 의존성 변경에 의한 재계산 없이 초기 결과를 유지한다.
- 함수 입력 판별은 `@winglet/common-utils/filter`의 `isFunction`에 위임한다.

## Boundaries

### Always do

- 함수 입력은 호출한 반환값을, 비함수 입력은 값 자체를 `useMemo`로 메모이제이션하는 이중 계약을 유지한다
- `dependencies` 기본값 `[]`를 보존한다

### Ask first

- 함수 자체를 호출 없이 메모이제이션하는 옵션이나 구분 플래그 추가
- `useMemo` 대신 절대 재계산되지 않는 상태 저장소(`useState`/`useRef`)로 구현 교체

### Never do

- `useConstant`처럼 함수 입력을 실행하지 않고 그대로 반환하도록 변경
- `dependencies` 생략 시 기본값을 `undefined`로 바꿔 매 렌더 재계산하게 만드는 변경
