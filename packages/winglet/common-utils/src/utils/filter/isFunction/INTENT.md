# isFunction — 함수 타입 가드

## Purpose

일반·화살표·비동기·제너레이터 함수와 클래스 생성자를 `object`와 구분하고 제네릭 함수 시그니처(`Fn`)로 타입을 좁히는 `isFunction`을 소유한다.

## Conventions

- `typeof value === 'function'`으로 판별하고 제네릭 기본 상한은 `@aileron/declare`의 `Fn<any[], any>`를 사용한다.

## Boundaries

### Always do

- 호출 가능한 모든 JS 함수 표현(`async`, generator, class constructor 포함)에 `true`를 반환한다.

### Ask first

- `Fn` 제네릭 상한이나 호출 가능 객체(callable proxy 등) 판별 범위 변경

### Never do

- callable 속성을 가진 일반 객체를 `true`로 판정하지 않는다.
