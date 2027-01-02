# isObject contract

## Requirements

- `isObject`는 `value !== null && typeof value === 'object'`로 `null`과 함수·원시값을 제외한 모든 객체를 `true`로 판별한다.

## API Contracts

- 일반 객체(`{}`, `Object.create(null)`), 배열, `Date`, `RegExp`, `Map`, `Set` 등 내장·커스텀 객체 인스턴스는 모두 `true`를 반환한다.
- `null`, 원시값(`undefined`, `number`, `string`, `boolean`, `symbol`, `bigint`), 함수는 `false`를 반환한다.

## Acceptance Criteria

### object-detection — 비널 비함수 객체 판별

- `{}`, `{ a: 1 }`, `new Object()`, `Object.create(null)`, 배열, `Date`, `RegExp`, `Map`, `Set`에 `true`를 반환한다.
- `null`, 원시값, 함수(`() => {}`, `function () {}`)에 `false`를 반환한다.

## Last Updated

`isObject`의 배열·내장 객체 포함 여부 또는 함수·`null` 제외 규칙이 바뀔 때 갱신합니다.
