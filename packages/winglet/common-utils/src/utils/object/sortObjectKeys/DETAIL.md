# sortObjectKeys contract

## Requirements

- `sortObjectKeys`가 만드는 사전은 입력이 `null` 프로토타입이면 같은 `null` 프로토타입을 사용한다. 순서만 바꾸는 작업이 없는 키의 상속 조회를 새로 만들지 않는다.
- `sortObjectKeys`는 예약 키(`__proto__`)를 자기 데이터 속성으로 복사하고 중첩 결과의 프로토타입을 바꾸지 않는다.
- 입력 객체를 변형하지 않으며 `null`·`undefined` 입력에도 예외 없이 `{}`를 반환한다.

## API Contracts

- `sortObjectKeys(object, keys, options?)`:
  - `keys` 배열 순서대로 입력 객체에 존재하는(`hasOwnProperty`) 키를 먼저 복사하고, `options.ignoreUndefinedKey`가 `true`가 아니면 나머지 `Object.keys(object)` 키를 원래 열거 순서로 뒤에 추가한다.
  - `options.ignoreUndefinedValue`가 `true`이면 값이 `undefined`인 속성은 `keys` 포함 여부와 무관하게 제외한다.
  - `__proto__` 키는 `setDataProperty`로 정의해 대상 프로토타입을 변경하지 않으며, 심볼 키와 비열거 속성은 포함하지 않는다.

## Acceptance Criteria

### sortObjectKeys — 이 문서의 요구와 API 계약

- `sortObjectKeys`가 만드는 사전은 입력이 `null` 프로토타입이면 같은 `null` 프로토타입을 사용한다. 순서만 바꾸는 작업이 없는 키의 상속 조회를 새로 만들지 않는다.
- `sortObjectKeys`는 예약 키(`__proto__`)를 자기 데이터 속성으로 복사하고 중첩 결과의 프로토타입을 바꾸지 않는다.
- 입력 객체를 변형하지 않으며 `null`·`undefined` 입력에도 예외 없이 `{}`를 반환한다.
- `sortObjectKeys(object, keys, options?)`:

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

키 정렬 우선순위, `ignoreUndefined*` 필터 옵션, null 프로토타입 또는 예약 키 처리 계약이 바뀔 때 갱신합니다.
