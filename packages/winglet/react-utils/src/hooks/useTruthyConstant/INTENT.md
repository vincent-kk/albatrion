# useTruthyConstant — truthy 확보 시점 고정 상수 훅

## Purpose

보유 값이 falsy인 동안 매 렌더마다 입력을 재평가하다가, 첫 truthy 값이 확보되는 순간 그 값을 영구 캐시하는 계약을 소유한다.

함수를 호출하지 않고 그대로 저장하는 `useConstant`, falsy 결과라도 단 1회만 실행하고 고정하는 `useLazyConstant`, 의존성 배열에 따라 재계산하는 `useMemorize`와 달리, 선행 조건이 준비되기 전까지 `null`·빈 값 등을 반환하며 재시도하다가 준비된 인스턴스만 고정하려는 경우에 쓴다.

## Conventions

- 함수 입력은 팩토리로 간주해 렌더 본문에서 즉시 호출하고, 비함수 입력은 값 그대로 취급한다.
- 재평가 여부는 JavaScript truthiness(`!ref.current`)로만 결정한다.
- 결과 캐시는 `useRef`에 보관하며 리렌더를 유발하지 않는다.

## Boundaries

### Always do

- 보유 값이 falsy인 동안 매 렌더 재평가하고 첫 truthy 값이 기록된 뒤에는 재평가 없이 동일 참조를 유지한다
- 함수 입력 판별과 truthy 재시도 조건 변경 시 DETAIL.md를 먼저 갱신한다

### Ask first

- `0`, `false`, `''` 같은 특정 falsy 값을 캐시 가능 대상으로 바꾸는 변경
- `useState` 기반 저장 또는 의존성 배열 도입

### Never do

- 함수 입력을 호출하지 않고 함수 자체를 저장하는 경로 추가(`useConstant`의 계약)
- 첫 렌더의 falsy 반환값을 캐시해 재시도 목적을 깨는 변경(`useLazyConstant`의 계약)
