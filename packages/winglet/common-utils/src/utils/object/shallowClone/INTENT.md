# shallowClone — 최상위 배열·플레인 객체 얕은 복제

## Purpose

배열과 플레인 객체의 최상위 컨테이너만 새 인스턴스로 복사하고 중첩 객체·특수 객체·원시값은 참조를 그대로 돌려주는 경계를 소유한다.

깊은 복제는 형제 `clone`·`cloneLite`의 책임이다.

## Conventions

- 배열은 `[...value]`로, 플레인 객체는 `null` 프로토타입이면 `Object.assign(Object.create(null), value)`, 일반 객체면 `{ ...value }`로 최상위만 복사한다.
- 원시값, 함수, 클래스 인스턴스, 내장 특수 객체(`Date`, `Map`, `Set`, `RegExp`, `Error`, 버퍼/뷰, `Promise` 등)는 복사하지 않고 그대로 반환한다.

## Boundaries

### Always do

- `prototype-free dictionary`의 `null` 프로토타입을 유지해 없는 키가 상속 멤버로 바뀌지 않게 한다.
- 최상위 외 중첩 참조와 특수 객체 참조를 그대로 보존한다.

### Ask first

- 희소 배열 홀을 보존하기 위해 `[...value]` 대신 인덱스 복사로 전환하거나, 내장 특수 객체까지 복사 범위를 넓히는 변경

### Never do

- 중첩 속성을 재귀 복제해 `clone`/`cloneLite`와 역할을 중복하지 않는다.
- `null` 프로토타입 플레인 객체를 `{ ...value }`로 복사해 `Object.prototype`을 붙이지 않는다.
