# isFunction contract

## Requirements

- `isFunction`은 `typeof value === 'function'`으로 모든 JavaScript 함수와 클래스 생성자를 `true`로 판별하고 호출자가 지정한 `Fn` 하위 타입으로 좁힌다.

## API Contracts

- 일반 함수, 화살표 함수, `async` 함수, 제너레이터 함수, 클래스 생성자 모두 `true`를 반환하며, 일반 객체·배열·원시값에는 `false`를 반환한다.

## Acceptance Criteria

### function-detection — 함수 판별

- 화살표 함수에 `true`를 반환한다.
- 숫자(`1`), 일반 객체(`{}`), 배열(`[]`)에 `false`를 반환한다.

## Last Updated

`isFunction`의 제네릭 상한이나 함수 판별 방식이 바뀔 때 갱신합니다.
