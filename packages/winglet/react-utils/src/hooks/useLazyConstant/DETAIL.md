# useLazyConstant contract

## Requirements

- 초기 렌더에서만 `factory`를 실행하고 이후 렌더에서는 첫 커밋 결과를 동일 참조로 반환한다.
- `factory`가 `null` 같은 falsy 값이나 함수를 반환해도 재평가 없이 해당 결과를 그대로 유지한다.
- 컴포넌트 인스턴스마다 독립된 값을 소유한다.

## API Contracts

- `useLazyConstant(factory)`:
  - `useState(factory)[0]`를 통해 초기 렌더에서 `factory`를 실행하고, setter가 없으므로 컴포넌트 수명 동안 상태와 참조가 교체되지 않는다.
  - `useMemo`와 달리 메모리 회수 등을 이유로 React가 값을 폐기하고 재계산하지 않는다.
  - 후속 렌더에서 다른 `factory` 함수를 전달해도 무시되며 초기 결과를 계속 반환한다.
  - `factory`가 함수를 반환하면 React `useState`의 지연 초기화 규칙에 따라 그 반환된 함수 자체가 값으로 저장된다.
  - 개발 모드의 `StrictMode`에서는 이중 렌더 검증으로 인해 `factory`가 두 번 호출될 수 있으나, 커밋되는 인스턴스에는 하나의 결과만 남는다. 따라서 팩토리 내부에는 외부 부수효과를 두지 않고 리소스 할당은 생성된 인스턴스 내부에서 지연 수행해야 한다.

## Acceptance Criteria

### single-evaluation-and-identity — 단일 평가와 참조 유지

- 여러 번 리렌더해도 `factory`는 1회만 호출되고 동일 참조(`toBe`)를 반환한다.
- 후속 렌더에 다른 팩토리를 전달해도 초기 팩토리의 결과가 유지된다.

### falsy-and-function-retention — falsy·함수 반환 보존

- `factory`가 `null`을 반환해도 이후 렌더에서 재호출 없이 `null`을 유지한다.
- `factory`가 함수를 반환하면 그 함수 참조 자체가 저장·반환된다.

### instance-isolation — 인스턴스별 독립성

- 서로 다른 컴포넌트 인스턴스는 각각 독립된 평가 결과를 보유한다.

## Last Updated

단일 평가 보장, 상태 보관 메커니즘, `StrictMode` 전제 또는 falsy·함수 반환 계약이 바뀔 때 갱신합니다.
