# transformValues contract

## Requirements

- 입력 객체를 변형하지 않으며, 원본 객체가 own `'__proto__'` 키를 가져도 프로토타입 오염이나 손실 없이 own 엔트리로 유지한다.

## API Contracts

- `transformValues(object, getValue)`: `Object.keys(object)` 각 키에 대해 `getValue(value, key, object)` 반환값을 같은 키에 저장한 `Object.create(null)` 객체를 반환한다.
- 심볼 키와 비열거 속성은 순회하지 않는다.

## Acceptance Criteria

### transformValues — 이 문서의 요구와 API 계약

- 입력 객체를 변형하지 않으며, 원본 객체가 own `'__proto__'` 키를 가져도 프로토타입 오염이나 손실 없이 own 엔트리로 유지한다.
- `transformValues(object, getValue)`: `Object.keys(object)` 각 키에 대해 `getValue(value, key, object)` 반환값을 같은 키에 저장한 `Object.create(null)` 객체를 반환한다.
- 심볼 키와 비열거 속성은 순회하지 않는다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

반환 객체의 프로토타입 계약이나 순회 대상 범위가 바뀔 때 갱신합니다.
