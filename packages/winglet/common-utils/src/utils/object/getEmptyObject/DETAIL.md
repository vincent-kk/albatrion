# getEmptyObject contract

## Requirements

- 매 호출마다 프로토타입이 `null`인 독립 빈 객체를 반환한다.

## API Contracts

- `getEmptyObject()`: `Object.create(null)`을 반환한다.
- 반환 객체는 `Object.prototype` 메서드를 직접 가지지 않으며(`instanceof Object`는 `false`), `__proto__`·`constructor`·`toString` 같은 키를 일반 속성으로 안전하게 저장할 수 있다.

## Acceptance Criteria

### getEmptyObject — 이 문서의 요구와 API 계약

- 매 호출마다 프로토타입이 `null`인 독립 빈 객체를 반환한다.
- `getEmptyObject()`: `Object.create(null)`을 반환한다.
- 반환 객체는 `Object.prototype` 메서드를 직접 가지지 않으며(`instanceof Object`는 `false`), `__proto__`·`constructor`·`toString` 같은 키를 일반 속성으로 안전하게 저장할 수 있다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

빈 딕셔너리 생성 방식이나 프로토타입 계약이 바뀔 때 갱신합니다.
