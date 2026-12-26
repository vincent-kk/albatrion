# isPlainObject contract

## Requirements

- `isPlainObject`는 프로토타입과 내부 문자열 태그를 검사해 클래스 인스턴스·내장 객체·배열을 제외한 순수 일반 객체만 `true`로 판별한다.

## API Contracts

- `isPlainObject(value)`: 프로토타입이 `null`이거나 `Object.prototype`이거나 그 조부모가 `null`이며(`Object.getPrototypeOf(proto) === null`), 내부 타입 태그(`Object.prototype.toString.call(value)`)가 `[object Object]`인 경우만 `true`다 — 커스텀 `Symbol.toStringTag`를 가진 객체는 제외된다.
- 프로토타입의 프로토타입이 `null`인 경우를 허용하므로 다른 realm의 `{}`나 `Object.create(Object.create(null))`도 `true`로 판정된다.

## Acceptance Criteria

### plain-object-detection — 순수 일반 객체 판별

- `{}`와 `Object.create(null)`에 `true`를 반환한다.
- 숫자(`1`), 문자열(`''`), 배열(`[]`)에 `false`를 반환한다.

## Last Updated

프로토타입 계보 허용 범위나 `Symbol.toStringTag` 검사 정책이 바뀔 때 갱신합니다.
