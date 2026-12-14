# isNumber — 원시 number 타입 가드

## Purpose

`typeof` 수준에서 값이 원시 `number` 타입인지 판별하는 `isNumber`를 소유한다. 유한성·정수 여부(`NaN`·`Infinity` 제외)가 아니라 JS `number` 타입 여부가 목적이다.

## Conventions

- `typeof value === 'number'`로 판별하므로 `NaN`·`Infinity`·`-Infinity`·`-0`도 `true`로 유지한다.
- 유한한 수나 정수 판별은 `Number.isFinite`나 형제 `isInteger`에 맡긴다.

## Boundaries

### Always do

- `bigint`, 숫자 문자열(`'42'`), 박싱된 `new Number(...)` 객체에 `false`를 반환한다.

### Ask first

- `NaN`이나 `Infinity`를 `false`로 제외하도록 계약을 바꾸는 변경(기존 `typeof` 의미론 파괴)

### Never do

- `Number.isFinite`나 `!Number.isNaN` 조건을 임의로 추가해 `isNumber(NaN)`을 `false`로 바꾸지 않는다.
