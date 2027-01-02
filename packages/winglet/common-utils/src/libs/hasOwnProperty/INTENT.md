# hasOwnProperty — 프로토타입 안전 own-property 타입 가드

## Purpose

`Object.create(null)` 객체나 `hasOwnProperty` 메서드를 가린(shadowed) 객체에서도 상속 프로퍼티를 오판하지 않고 자기 속성을 판별하는 타입 가드 `hasOwnProperty`를 소유한다.

## Conventions

- 모듈 최상단에 캐시한 `Object.prototype.hasOwnProperty`를 `.call(value, key)`로 호출해 대상 객체의 프로토타입 체인에 의존하지 않는다.
- 반환 타입은 `key is keyof Type` 타입 가드로 좁힌다.

## Boundaries

### Always do

- `Object.prototype.hasOwnProperty.call`을 통해 상속 프로퍼티를 배제한다
- 반환 타입 가드 `key is keyof Type`을 유지한다

### Ask first

- `Object.hasOwn` 전환 여부(지원 런타임 타깃과 폴리필 정책 영향)
- `key` 매개변수 타입(`PropertyKey`)이나 타입 가드 좁히기 계약 변경

### Never do

- `value.hasOwnProperty(key)`처럼 대상 객체의 메서드를 직접 호출(`Object.create(null)` 또는 프로퍼티 가림에서 실패)
- `in` 연산자로 대체해 프로토타입 체인의 상속 프로퍼티를 `true`로 판정
