# isNumber contract

## Requirements

- `isNumber`는 `typeof value === 'number'`로 원시 `number` 타입 값만 `true`로 판별한다.

## API Contracts

- JavaScript에서 `NaN`과 `Infinity`/`-Infinity`도 `typeof`가 `'number'`이므로 `isNumber(NaN)`과 `isNumber(Infinity)`는 `true`를 반환한다. 산술적으로 유효한 숫자가 필요하면 `Number.isFinite` 또는 `isInteger`를 사용해야 한다.
- `bigint`, 숫자 문자열(`'42'`), 박싱된 `new Number(...)` 객체(`typeof === 'object'`)는 `false`를 반환한다.

## Acceptance Criteria

### isNumber — 이 문서의 요구와 API 계약

- `isNumber`는 `typeof value === 'number'`로 원시 `number` 타입 값만 `true`로 판별한다.
- JavaScript에서 `NaN`과 `Infinity`/`-Infinity`도 `typeof`가 `'number'`이므로 `isNumber(NaN)`과 `isNumber(Infinity)`는 `true`를 반환한다. 산술적으로 유효한 숫자가 필요하면 `Number.isFinite` 또는 `isInteger`를 사용해야 한다.
- `bigint`, 숫자 문자열(`'42'`), 박싱된 `new Number(...)` 객체(`typeof === 'object'`)는 `false`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`NaN`·`Infinity` 취급이나 `bigint` 배제 계약이 바뀔 때 갱신합니다.
