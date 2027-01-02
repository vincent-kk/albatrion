# isEmptyPlainObject contract

## Requirements

- `isEmptyPlainObject`는 `isPlainObject`를 통과한 일반 객체 중 own enumerable 키가 없는 경우만 `true`를 반환한다.
- `Object.prototype`에 나중에 추가된 속성의 영향을 받지 않는다.

## API Contracts

- `isEmptyPlainObject(value)`: `isPlainObject` 판정을 먼저 통과해야 하므로 `Date`/`Error`/`Map`/`Set`/`WeakMap`/`WeakSet`/`Promise`·배열(`[]`)·일반 프로토타입이 있는 `Object.create(proto)` 전부에 `false`를 반환하는, `isEmptyObject`보다 더 느리지만 정확한 대안이다.
- `Object.create(null)`은 plain object로 판정되므로 own enumerable 키가 없을 때만 `true`를 반환한다.

## Acceptance Criteria

### empty-plain-object-strictness — 내장 객체와 비일반 객체 배제

- `new Date()`/`new Error()`/`new Map()`/`new Set()`/`new WeakMap()`/`new WeakSet()`/`new Promise(...)` 전부에서 `false`를 반환한다.
- `{}`와 `Object.create(null)`에는 `true`를, `{ a: 1 }`·`[]`·원시값·`Object.create(proto)`에는 `false`를 반환한다.

## Last Updated

`isEmptyPlainObject`의 일반 객체 판별 범위나 빈 값 기준이 바뀔 때 갱신합니다.
