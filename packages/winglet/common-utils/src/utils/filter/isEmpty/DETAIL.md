# isEmpty contract

## Requirements

- `isEmpty`는 `null`/`undefined`, falsy 원시값, 빈 로컬 `Map`/`Set`, own enumerable 키가 없는 객체·배열을 `true`로 판별하고 함수는 항상 `false`를 반환한다.
- 객체의 키 유무 판정은 `Object.prototype`이나 `Array.prototype` 오염 및 상속 속성의 영향을 받지 않는다.

## API Contracts

- `isEmpty(value)`: `null`/`undefined`는 `true`, 함수는 항상 `false`. 객체가 아닌 원시값은 `isFalsy` 판정에 위임한다. `Map`/`Set`은 현재 realm의 인스턴스만 `size === 0`으로 판단하고, 그 외 객체는 own enumerable 키가 하나도 없을 때만 `true`다.
- 다른 realm의 `Map`/`Set`은 `size`를 인식하지 못하고 own enumerable 키로만 판정합니다. realm 검사는 빈 일반 객체 경로에 비용을 더하므로 이 한계를 유지합니다.
- 비열거형 속성만 가진 객체, 요소 없이 길이만 있는 희소 배열(`new Array(5)`), own enumerable 키가 없는 내장 객체(`Date`/`Error`/`WeakMap`/`WeakSet`)는 `true`를 반환한다.

## Acceptance Criteria

### empty-value-detection — 범용 빈 값 및 오염 내성 판별

- `null`/`undefined`, falsy 원시값(`''`, `0`, `false`, `NaN`), 빈 객체(`{}`, `Object.create(null)`), 빈 배열(`[]`), 빈 `Map`/`Set`에 `true`를 반환한다.
- 함수, truthy 원시값(`'0'` 포함), 비어 있지 않은 `Map`/`Set`, own enumerable 키가 있는 객체·배열에 `false`를 반환한다.
- `Object.prototype`·`Array.prototype`이 오염되거나 상속 프로퍼티만 있는 `Object.create(proto)` 입력에서도 own 속성이 없으면 `true`, own 속성이 있으면 `false`를 반환한다.

## Last Updated

원시값·컬렉션·내장 객체의 빈 값 판정 규칙이나 cross-realm `Map`/`Set` 한계가 바뀔 때 갱신합니다.
