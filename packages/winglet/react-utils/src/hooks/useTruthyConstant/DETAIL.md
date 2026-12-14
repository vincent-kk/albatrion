# useTruthyConstant contract

## Requirements

- 첫 truthy 값이 기록될 때까지 매 렌더마다 입력(함수면 호출 결과, 값이면 그 값)을 평가해 `ref.current`에 저장한다.
- 일단 `ref.current`가 truthy가 되면 이후 모든 렌더에서 입력을 다시 평가하거나 함수를 재호출하지 않고 같은 참조를 반환한다.
- 평가는 반환 값이 실제로 읽히는지와 무관하게 훅이 호출되는 렌더 본문에서 즉시 실행된다.

## API Contracts

- `useTruthyConstant<Return>(input: Fn<[], Return>): Return` / `useTruthyConstant<Type>(input: Type): Type`:
  - `isFunction(input)`이 true면 `input()`을 호출한 반환값을, false면 `input` 자체를 `ref.current`에 대입한다. 따라서 함수 값 자체를 상수로 보관하는 용도에는 사용할 수 없다.
  - `if (!ref.current)` 가드를 사용하므로 `null`, `undefined`, `0`, `''`, `false`, `NaN` 등 모든 JS falsy 값은 캐시되지 않고 다음 렌더에 재시도된다.
  - `useRef`에 직접 기록하므로 truthy 값이 저장된 뒤에도 추가 리렌더를 일으키지 않으며 객체 참조 동일성을 유지한다.

## Acceptance Criteria

### truthy-caching-and-retry — truthy 캐시와 falsy 재시도

- 비함수 값 입력 시 그 값을 그대로 반환하고 이후 리렌더에서도 같은 객체 참조를 유지한다.
- 함수 입력이 truthy 값을 반환하면 1회만 호출되고 이후 리렌더에서는 재호출되지 않는다.
- 반환 값을 전혀 사용하지 않는 컴포넌트에서도 팩토리는 렌더 시 즉시 1회 실행된다.
- 팩토리가 `null` 같은 falsy 값을 반환하는 동안에는 매 렌더마다 다시 호출된다.

## Last Updated

useTruthyConstant의 truthy 판정 기준, 함수 입력 호출 방식 또는 캐시 저장 매체가 바뀔 때 갱신합니다.
