# shallowClone contract

## Requirements

- `shallowClone`은 `prototype-free dictionary`의 `null` 프로토타입을 유지하여 없는 키가 상속된 멤버로 바뀌지 않게 한다.
- 최상위 배열·플레인 객체 외의 타입(원시값, 함수, 클래스 인스턴스, 내장 특수 객체)은 복사하지 않고 원본 그대로 반환한다.

## API Contracts

- `shallowClone(value)`:
  - 배열이면 `[...value]`로 새 배열을 반환한다(스프레드 동작에 따라 희소 배열의 빈 슬롯은 `undefined`로 채워진다).
  - `isPlainObject`이면 입력이 `null` 프로토타입일 때 `Object.assign(Object.create(null), value)`로, 일반 플레인 객체일 때 `{ ...value }`로 열거 가능 own 문자열·심볼 속성을 얕게 복사한다.
  - 중첩 객체·배열 참조는 원본과 공유한다.

## Acceptance Criteria

### shallowClone — 이 문서의 요구와 API 계약

- `shallowClone`은 `prototype-free dictionary`의 `null` 프로토타입을 유지하여 없는 키가 상속된 멤버로 바뀌지 않게 한다.
- 최상위 배열·플레인 객체 외의 타입(원시값, 함수, 클래스 인스턴스, 내장 특수 객체)은 복사하지 않고 원본 그대로 반환한다.
- `shallowClone(value)`:

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

얕은 복사 대상 타입, 프로토타입 보존 또는 희소 배열 처리 계약이 바뀔 때 갱신합니다.
