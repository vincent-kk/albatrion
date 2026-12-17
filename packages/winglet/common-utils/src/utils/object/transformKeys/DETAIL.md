# transformKeys contract

## Requirements

- 입력 객체를 변형하지 않으며, 콜백이 `'__proto__'` 같은 예약 이름을 반환해도 프로토타입 오염이나 손실 없이 own 엔트리로 보관한다.

## API Contracts

- `transformKeys(object, getKey)`: `Object.keys(object)` 각 키에 대해 `getKey(value, key, object)` 결과를 키로, 기존 `value`를 값으로 하는 `Object.create(null)` 객체를 반환한다.
- 서로 다른 원본 키가 같은 새 키로 매핑되면 순회 순서상 나중 값이 덮어쓴다. 심볼 키와 비열거 속성은 순회하지 않는다.

## Acceptance Criteria

### transformKeys — 이 문서의 요구와 API 계약

- 입력 객체를 변형하지 않으며, 콜백이 `'__proto__'` 같은 예약 이름을 반환해도 프로토타입 오염이나 손실 없이 own 엔트리로 보관한다.
- `transformKeys(object, getKey)`: `Object.keys(object)` 각 키에 대해 `getKey(value, key, object)` 결과를 키로, 기존 `value`를 값으로 하는 `Object.create(null)` 객체를 반환한다.
- 서로 다른 원본 키가 같은 새 키로 매핑되면 순회 순서상 나중 값이 덮어쓴다. 심볼 키와 비열거 속성은 순회하지 않는다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

반환 객체의 프로토타입 계약, 키 충돌 처리 또는 순회 대상 범위가 바뀔 때 갱신합니다.
