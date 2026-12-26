# useMemorize contract

## Requirements

- 직접 값 또는 0-인자 팩토리 함수를 입력받아 `dependencies`가 유지되는 동안 동일 참조를 반환한다.
- `isFunction(input)`이 참이면 함수를 호출한 반환값을, 거짓이면 입력 값 자체를 메모이제이션한다.
- `dependencies` 생략 시 기본값은 빈 배열 `[]`이다.

## API Contracts

- `useMemorize(input, dependencies = [])`:
  - `useMemo(() => (isFunction(input) ? input() : input), dependencies)`로 동작한다.
  - `dependencies`를 생략하거나 `[]`를 전달하면 마운트 이후 의존성 변화에 따른 재계산이 발생하지 않는다.
  - `dependencies` 요소 중 하나라도 바뀌면 `input`을 다시 평가(함수는 재호출, 값은 새 참조 채택)해 새 결과를 반환한다.
  - 함수 값 자체를 메모이제이션하려는 경우 함수를 직접 전달하면 즉시 호출되므로 `() => fn` 형태로 감싸 전달해야 한다.
  - `useMemo` 위에서 동작하므로 React의 캐시 폐기가 가능한 성능 최적화 힌트이며, 절대 재계산하지 않음이 필수라면 `useLazyConstant`를 사용한다.

## Acceptance Criteria

### value-and-function-memoization — 값과 함수 입력 메모이제이션

- 동일 의존성에서 리렌더하면 객체·중첩 객체·함수 결과 모두 초기 참조(`toBe`)를 유지한다.
- 기본 의존성(`[]`)에서 새 입력 값을 전달해 리렌더해도 첫 렌더의 참조가 유지된다.

### dependency-driven-recomputation — 의존성 변경 기반 재계산

- 단일 또는 다중 의존성이 변하면 팩토리가 재실행되어 새 참조를 반환하고, 의존성이 유지되는 동안에는 직전 참조를 유지한다.

## Last Updated

함수 입력 판별·호출 규칙, 기본 의존성 배열 또는 메모이제이션 보장 수준이 바뀔 때 갱신합니다.
