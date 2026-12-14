# isInteger — 정수 타입 가드

## Purpose

암묵적 형변환 없이 실제 숫자 타입의 정수(`NaN`·`Infinity` 제외)를 판별하고 `value is number` 타입 좁히기를 제공하는 `isInteger`를 소유한다.

## Conventions

- `Number.isInteger`를 `(value?: unknown) => value is number` 타입 가드로 캐스팅해 재사용한다.

## Boundaries

### Always do

- 문자열 숫자(`'42'`)와 비유한 값(`NaN`, `Infinity`, `-Infinity`)에 `false`를 반환한다.

### Ask first

- `Number.isSafeInteger`로 교체해 안전 정수 범위(`MAX_SAFE_INTEGER`)를 넘는 정수를 거부하는 변경

### Never do

- 전역 `isNaN`/`parseInt`처럼 문자열을 숫자로 암묵 변환해 판정하지 않는다.
