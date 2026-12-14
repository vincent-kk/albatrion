# groupBy — 프로토타입 안전 키 그룹화

## Purpose

계산된 키를 기준으로 배열 원소를 분류하되, `Object.prototype`과 충돌하는 키 이름도 안전하게 저장하는 경계를 소유한다.

## Conventions

- 결과 객체는 `Object.create(null)`로 생성해 `constructor`, `toString`, `__proto__` 같은 키가 상속 멤버와 충돌하지 않게 한다.
- 각 그룹 배열 내부에는 원본 배열의 상대 순서를 보존한다.

## Boundaries

### Always do

- 결과 딕셔너리의 프로토타입을 `null`로 유지한다.
- 입력 배열을 변형하지 않고 새 그룹 객체와 배열을 반환한다.

### Ask first

- 반환 객체를 `Object.prototype`이 있는 일반 객체(`{}`)나 `Map`으로 바꾸는 변경

### Never do

- `result[key]` 조회 시 상속 멤버(`Object.prototype.constructor` 등)를 기존 그룹 배열로 오인해 `.push`를 호출할 수 있는 `{}`로 결과를 초기화하지 않는다.
