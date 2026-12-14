# isPrimitiveObject contract

## Requirements

- `isPrimitiveObject`는 `Object(value) === value`로 값이 박싱 없이 객체 참조 정체성을 갖는지 판별한다.

## API Contracts

- 이름과 달리 "박싱된 원시 래퍼 객체" 전용 판별자가 아니다. 일반 객체(`{}`), 배열(`[]`), 함수(`() => {}`), `Date`, `RegExp`, 박싱된 원시값(`new String('')`, `new Number(0)`, `new Boolean(false)`) 등 모든 객체에서 `true`를 반환한다.
- 모든 JavaScript 원시값(`string`, `number`, `boolean`, `symbol`, `bigint`, `null`, `undefined`)은 `Object(value)`가 새 객체 또는 래퍼를 생성하므로 `false`를 반환한다. 원시 타입 판별에는 `isPrimitiveType`을 사용한다.

## Last Updated

`Object(value) === value` 판별 의미론이나 이름·동작 계약이 바뀔 때 갱신합니다.
