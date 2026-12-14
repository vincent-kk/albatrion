# removeUndefined — 중첩 undefined 제거 및 배열 압축

## Purpose

배열과 플레인 객체를 재귀 순회해 `undefined` 값 속성을 빼고 배열의 `undefined` 원소는 제거·압축하는 경계를 소유한다.

## Conventions

- 배열에서는 `undefined` 원소를 홀로 남기지 않고 걸러내 인덱스를 당긴다.
- 플레인 객체는 입력이 `null` 프로토타입이면 `null` 프로토타입을 유지하고, `__proto__` 키는 `setDataProperty`로 자기 데이터 속성으로 복사한다.
- 원시값과 플레인 객체·배열이 아닌 객체(`Date`, `RegExp`, 클래스 인스턴스 등)는 그대로 반환한다.

## Boundaries

### Always do

- `prototype-free dictionary`의 `null` 프로토타입과 own `__proto__` 데이터 속성을 보존하고, 중첩 결과의 프로토타입을 바꾸지 않는다.
- `null` 등 `undefined`가 아닌 falsy 값은 유지한다.

### Ask first

- 배열의 `undefined` 제거를 홀 유지로 바꾸거나, 플레인 객체 외 클래스 인스턴스까지 순회하도록 범위를 넓히는 변경
- 순환 참조 방어(`WeakSet` 추적 등)를 추가해 비용 모델을 바꾸는 변경

### Never do

- 입력 객체·배열을 제자리 변형하거나 `__proto__` 키를 일반 대입해 프로토타입을 교체하지 않는다.
