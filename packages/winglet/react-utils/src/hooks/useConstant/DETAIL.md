# useConstant contract

## Requirements

- 첫 렌더에 전달된 입력을 컴포넌트 인스턴스 수명 동안 동일 참조로 유지한다.
- 함수가 전달되어도 호출하지 않고 함수 자체를 상수 값으로 보관한다.
- 의존성 배열 기반 재계산과 `useRef` 컨테이너 직접 노출을 제공하지 않는다.

## API Contracts

- `useConstant(input)`:
  - 첫 렌더에서 `input`을 내부 `useRef`에 저장하고 이후 모든 렌더에서 같은 참조를 반환한다.
  - 후속 렌더에서 다른 값이나 새 객체·함수를 전달해도 첫 렌더의 참조가 그대로 유지된다.
  - `input` 표현식은 호출부에서 매 렌더 평가되지만 첫 렌더 이외의 평가 결과는 버려진다. 지연 계산이 필요하면 `useLazyConstant`를 사용한다.
  - 함수 인자를 팩토리로 호출하지 않으므로 `useConstant(() => value)`는 `value`가 아닌 함수 자체를 반환한다.
  - 참조 동일성만 보장하며 객체나 배열의 런타임 동결(`Object.freeze`)은 수행하지 않는다.

## Acceptance Criteria

### initial-reference-retention — 첫 렌더 참조 유지

- 동일 입력이나 새 객체로 리렌더해도 첫 렌더에 전달된 값의 참조(`toBe`)를 그대로 반환한다.

### ignore-subsequent-inputs — 후속 입력 변경 무시

- 첫 렌더 이후 다른 값이나 중첩 객체를 전달해 리렌더해도 초기 입력 참조가 교체되지 않는다.

## Last Updated

상수 보관 방식, 참조 동일성 보장 또는 함수 인자 미호출 계약이 바뀔 때 갱신합니다.
