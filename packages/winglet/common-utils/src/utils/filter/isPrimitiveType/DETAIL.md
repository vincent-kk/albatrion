# isPrimitiveType contract

## Requirements

- `isPrimitiveType`은 JavaScript의 7가지 원시 타입(`null`, `undefined`, `string`, `number`, `boolean`, `symbol`, `bigint`)만 `true`로 판별하고 `PrimitiveType`으로 타입을 좁힌다.

## API Contracts

- 함수(`typeof === 'function'`)와 모든 객체(박싱된 `new String`/`new Number`/`new Boolean` 포함)는 `false`를 반환한다.
- `null`은 `value == null` 선행 검사로 `true`를 반환한다.

## Last Updated

`PrimitiveType` 유니온 구성이나 원시 타입 판별 범위가 바뀔 때 갱신합니다.
