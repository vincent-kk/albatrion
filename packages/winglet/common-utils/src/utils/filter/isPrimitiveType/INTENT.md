# isPrimitiveType — JavaScript 7대 원시 타입 가드

## Purpose

객체와 함수를 제외하고 JavaScript의 7대 원시 타입(`null`, `undefined`, `string`, `number`, `boolean`, `symbol`, `bigint`)을 판별하며 `PrimitiveType` 유니온을 소유한다.

## Conventions

- `value == null || (typeof value !== 'object' && typeof value !== 'function')`로 박싱된 원시 객체(`new String` 등)와 함수를 배제한다.

## Boundaries

### Always do

- `null`을 `typeof null === 'object'` 함정에서 구제해 원시 타입(`true`)으로 판별한다.
- `PrimitiveType` 유니온과 런타임 판별 7종을 일치시킨다.

### Ask first

- `PrimitiveType` 유니온이나 박싱된 원시 객체 배제 정책 변경

### Never do

- `new String('')`/`new Number(0)`/`new Boolean(false)` 같은 래퍼 객체나 함수를 `true`로 판정하지 않는다.
