# isNotNil — non-nil 타입 가드

## Purpose

`null`과 `undefined`만 제거하고 `0`, `''`, `false`, `NaN` 같은 유효한 falsy 값은 보존하며 타입 `T | null | undefined`를 `T`로 좁히는 `isNotNil`을 소유한다.

## Conventions

- 느슨한 부등 비교(`value != null`)를 사용해 `isNil`과 정확히 대칭되는 필터 술어로 유지한다.

## Boundaries

### Always do

- `0`, `''`, `false`, `NaN`에 `true`를 반환해 `isTruthy`와 역할이 겹치지 않게 한다.

### Ask first

- 제네릭 매개변수 형태(`T | null | undefined` vs `unknown`)를 바꾸는 시그니처 변경

### Never do

- truthiness(`!!value`)로 판별해 `0`·`''`·`false`를 걸러내지 않는다.
