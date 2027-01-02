# isEmptyObject contract

## Requirements

- `isEmptyObject`는 `null`이 아닌 `object` 중 own enumerable 키가 전혀 없는 경우만 `true`를 반환한다.
- `Object.prototype`에 나중에 추가된 속성이나 상속 속성의 영향을 받지 않는다.

## API Contracts

- `isEmptyObject(value)`: own enumerable 키 유무만 확인한다 — `Date`/`Error`/`Map`/`Set`/`WeakMap`/`WeakSet`/`Promise` 인스턴스도 own enumerable 키가 없어 `true`를 반환한다(문서화된 성능 트레이드오프이며 고칠 계획이 없다).
- 빈 배열(`[]`)과 `Object.create(null)`도 `typeof === 'object'`이고 own enumerable 키가 없으므로 `true`를 반환한다.

## Acceptance Criteria

### empty-object-builtin-tradeoff — isEmptyObject의 내장 객체 트레이드오프

- `isEmptyObject(new Date())`/`new Error()`/`new Map()`/`new Set()`/`new WeakMap()`/`new WeakSet()`/`new Promise(...)`는 모두 `true`를 반환한다(own enumerable 키가 없기 때문이며, 성능을 위해 고치지 않기로 한 알려진 사례).
- `{}`와 `[]`에는 `true`, `{ a: 1 }`과 원시값(`1`, `''`, `Symbol()`)에는 `false`를 반환한다.

## Last Updated

`isEmptyObject`의 성능-정확성 트레이드오프나 own enumerable 키 판별 규칙이 바뀔 때 갱신합니다.
