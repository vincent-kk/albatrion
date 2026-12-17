# isFalsy — falsy 값 판별과 Falsy 타입

## Purpose

JavaScript falsy 값(`false`, `null`, `undefined`, `''`, `0`, `-0`, `NaN`, `0n`)을 `!value`로 판별하고, 반대 판별 `isTruthy`와 공유하는 `Falsy` 타입 유니온을 소유한다.

## Conventions

- 런타임 판별은 `!value` 단일 연산만 사용하며, 박싱된 원시 객체(`new Boolean(false)` 등)의 `valueOf`/`toString`을 풀지 않는다.
- `Falsy` 타입 유니온은 `NaN`을 표현할 타입이 없더라도 `number`를 넣지 않는다(`number`를 넣으면 `isTruthy`의 `Exclude<T, Falsy>`에서 모든 숫자가 제거됨).

## Boundaries

### Always do

- `Falsy` 타입 정의와 `isFalsy`의 `!value` 의미론을 함께 유지한다.
- `0n`(BigInt 0)과 `NaN`·`-0`을 런타임 falsy로 `true` 판정한다.

### Ask first

- `Falsy` 타입 유니온의 멤버 구성을 바꾸는 변경(`isTruthy` 타입 추론에 직접 영향)

### Never do

- `Falsy` 유니온에 `number`를 추가해 `isTruthy`의 숫자 타입 좁히기를 망가뜨리지 않는다.
- 박싱된 원시 객체(`new Boolean(false)`/`new String('')`/`new Number(0)`)를 falsy(`true`)로 판정하지 않는다.
