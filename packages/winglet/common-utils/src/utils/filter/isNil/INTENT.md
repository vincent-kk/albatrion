# isNil — null·undefined 통합 타입 가드

## Purpose

`null`과 `undefined`를 하나의 동등 비교로 묶어 판별하는 `isNil`을 소유한다.

## Conventions

- 느슨한 동등 비교(`value == null`)를 사용해 `null`과 `undefined`만 `true`로 판정하고, 다른 falsy 값은 배제한다.

## Boundaries

### Always do

- `0`, `''`, `false`, `NaN` 같은 non-nil falsy 값에는 `false`를 반환한다.
- 인자 없이 호출(`isNil()`)해도 `true`를 반환한다.

### Ask first

- `isNotNil`과의 대칭 계약을 바꾸는 시그니처·판별 변경

### Never do

- `NaN`이나 `''` 같은 falsy 원시값을 `true`로 취급하지 않는다.
