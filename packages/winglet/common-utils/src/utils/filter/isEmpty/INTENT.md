# isEmpty — 범용 빈 값 판별

## Purpose

원시값·배열·객체·로컬 `Map`/`Set`을 하나의 규칙으로 묶어 "값이 비어 있는가"를 판별하는 `isEmpty`를 소유한다.

## Conventions

- 원시값 판별은 형제 `isFalsy`에 위임하고, 컬렉션 판별은 `isMap`·`isSet`에 위임하며, 일반 객체의 own enumerable 키 확인은 `libs/hasOwnProperty`를 사용해 로직을 복제하지 않는다.
- 함수(`typeof === 'function'`)는 비어 있는 값으로 보지 않는다.

## Boundaries

### Always do

- `for...in` 루프에서 `hasOwnProperty`를 함께 검사해 `Object.prototype` 오염이나 상속 속성을 무시한다.
- 빈 일반 객체 경로의 성능을 지키기 위해 `Map`/`Set` 판별은 현재 realm의 `instanceof` 검사만 사용한다.

### Ask first

- 다른 realm의 `Map`/`Set`까지 `size`로 판별하도록 cross-realm 컬렉션 검사를 추가하는 변경
- `0`·`false`·`NaN` 같은 falsy 원시값이나 `Date`·`Error` 같은 내장 객체의 빈 값 의미론을 바꾸는 변경

### Never do

- `hasOwnProperty` 없이 `for...in`만으로 키 유무를 판정하지 않는다.
- 함수를 `true`로 취급하거나 비열거형 속성을 비어 있지 않음으로 판정하지 않는다.
