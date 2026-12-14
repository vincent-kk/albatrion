# isTruthy — truthy 값 판별 타입 가드

## Purpose

JavaScript truthiness(`!!value`)를 검사하고, 형제 `isFalsy`가 소유하는 `Falsy` 유니온을 이용해 결과 타입에서 falsy 멤버를 제외(`Exclude<T, Falsy>`)하는 `isTruthy`를 소유한다.

## Conventions

- 런타임 판별은 `!!value` 단일 연산을 사용하며 `isFalsy`와 정확히 대칭되는 의미론을 유지한다.
- 타입 좁히기에 `../isFalsy`의 `Falsy` 타입을 재사용하고 별도 유니온을 중복 정의하지 않는다.

## Boundaries

### Always do

- 박싱된 원시 객체(`new Boolean(false)` 등)를 객체로서 truthy(`true`)로 판정한다.
- `Falsy` 타입 정의를 `isFalsy`와 공유한다.

### Ask first

- `0`, `''`, `NaN` 등의 truthiness 기준이나 `Exclude<T, Falsy>` 타입 좁히기 계약을 바꾸는 변경

### Never do

- `Falsy` 타입을 자체 복사해 `isFalsy`와 정의가 어긋나게 하지 않는다.
- 박싱된 원시 객체를 falsy(`false`)로 판정하지 않는다.
