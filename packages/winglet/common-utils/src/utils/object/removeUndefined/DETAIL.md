# removeUndefined contract

## Requirements

- `removeUndefined`는 `prototype-free dictionary`의 `null` 프로토타입을 유지하여 없는 키가 상속된 멤버로 바뀌지 않게 한다.
- `removeUndefined`는 예약 키(`__proto__`)를 자기 데이터 속성으로 복사하고 중첩 결과의 프로토타입을 바꾸지 않는다.
- 입력 구조를 변형하지 않으며 `null`·`0`·`false`·`''` 등 `undefined` 이외의 값은 보존한다.

## API Contracts

- `removeUndefined(input)`:
  - 배열이면 각 원소에 재귀 적용한 뒤 `undefined`가 아닌 결과만 새 배열에 담아 압축한다(인덱스가 이동하며 희소 슬롯도 제거된다).
  - `isPlainObject`면 입력 프로토타입(`Object.prototype` 또는 `null`)을 유지한 새 객체를 만들고 `Object.keys` 키에 대해 재귀 결과가 `undefined`가 아닌 항목만 저장한다(`__proto__`는 `setDataProperty` 경유). 심볼 속성은 처리하지 않는다.
  - 그 외 값(원시값, `Date`, `RegExp`, 사용자 클래스 인스턴스 등)은 그대로 반환한다.
  - 재귀 호출을 사용하므로 순환 참조가 있는 입력은 지원하지 않는다.

## Acceptance Criteria

### removeUndefined — 이 문서의 요구와 API 계약

- `removeUndefined`는 `prototype-free dictionary`의 `null` 프로토타입을 유지하여 없는 키가 상속된 멤버로 바뀌지 않게 한다.
- `removeUndefined`는 예약 키(`__proto__`)를 자기 데이터 속성으로 복사하고 중첩 결과의 프로토타입을 바꾸지 않는다.
- 입력 구조를 변형하지 않으며 `null`·`0`·`false`·`''` 등 `undefined` 이외의 값은 보존한다.
- `removeUndefined(input)`:

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

배열 압축, `null` 프로토타입·예약 키 보존 또는 순회 대상 타입 범위가 바뀔 때 갱신합니다.
