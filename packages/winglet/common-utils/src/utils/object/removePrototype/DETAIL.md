# removePrototype contract

## Requirements

- `null`·`undefined` 입력에 예외를 던지지 않고 그대로 반환한다.
- 객체 입력의 own 속성은 유지한 채 전체 프로토타입 체인만 제자리에서 제거한다.

## API Contracts

- `removePrototype(object)`: `object != null`이면 `Object.setPrototypeOf(object, null)`으로 대상을 제자리 변형하고 동일한 객체 참조를 반환한다.
- 반환 이후 대상 객체는 `Object.prototype` 메서드와 `instanceof` 판정을 잃으며, 이 변형은 원래 프로토타입 참조 없이는 되돌릴 수 없다.

## Acceptance Criteria

### removePrototype — 이 문서의 요구와 API 계약

- `null`·`undefined` 입력에 예외를 던지지 않고 그대로 반환한다.
- 객체 입력의 own 속성은 유지한 채 전체 프로토타입 체인만 제자리에서 제거한다.
- `removePrototype(object)`: `object != null`이면 `Object.setPrototypeOf(object, null)`으로 대상을 제자리 변형하고 동일한 객체 참조를 반환한다.
- 반환 이후 대상 객체는 `Object.prototype` 메서드와 `instanceof` 판정을 잃으며, 이 변형은 원래 프로토타입 참조 없이는 되돌릴 수 없다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

제자리 변형 여부, 반환 참조 또는 nullish 입력 처리가 바뀔 때 갱신합니다.
