# isEmptyObject — 고속 빈 객체 판별

## Purpose

내장 객체 구분 비용 없이 own enumerable 키가 하나도 없는 `object`를 빠르게 판별하는 `isEmptyObject`를 소유한다.

## Conventions

- `typeof value === 'object'`와 `value != null` 확인 뒤 `for...in` + `libs/hasOwnProperty`로 첫 own enumerable 키를 만나는 즉시 `false`를 반환한다.
- 내장 인스턴스(`Date`/`Error`/`Map`/`Set` 등)가 `true`로 판정되는 특성은 성능을 위해 의도한 트레이드오프이며, 엄격한 일반 객체 검사가 필요하면 형제 `isEmptyPlainObject`를 선택하게 한다.

## Boundaries

### Always do

- `hasOwnProperty`로 상속 속성과 `Object.prototype` 오염을 배제한다.
- `null`과 원시값·함수를 `false`로 거른다.

### Ask first

- `Date`/`Error`/`Map`/`Set`/`WeakMap`/`WeakSet`/`Promise`를 `false`로 바꾸기 위해 타입 검사를 추가하는 변경(성능 트레이드오프 폐기)

### Never do

- `isEmptyPlainObject`를 호출하거나 내장 객체 분기를 추가해 일반 경로의 속도를 떨어뜨리지 않는다.
- `Object.prototype` 오염에 영향받는 `for...in` 단독 루프로 바꾸지 않는다.
