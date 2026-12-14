# getEmptyObject — null 프로토타입 빈 딕셔너리 생성

## Purpose

`Object.prototype`을 상속하지 않아 프로토타입 충돌·오염 위험이 없는 순수 딕셔너리 객체를 생성하는 경계를 소유한다.

## Conventions

- `Object.create(null)`을 반환하므로 `toString`, `hasOwnProperty`, `constructor`, `__proto__` setter가 존재하지 않는다.
- 일반 객체 리터럴(`{}`) 대신 프로토타입 없는 룩업 테이블·카운터가 필요할 때만 사용한다.

## Boundaries

### Always do

- 프로토타입 체인이 `null`인 새 빈 객체를 반환한다.

### Ask first

- `Object.prototype`을 가진 일반 객체나 `Map` 반환으로 바꾸는 변경

### Never do

- `{}`를 반환해 상속 속성 충돌이나 `__proto__` setter 동작을 다시 노출하지 않는다.
