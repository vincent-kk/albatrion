# isString contract

## Requirements

- `isString`은 `typeof value === 'string'`으로 원시 문자열(`''` 포함)만 `true`로 판별한다.

## API Contracts

- 박싱된 `new String('hello')` 객체(`typeof === 'object'`)와 `null`·`undefined`·숫자·불리언에는 `false`를 반환한다.

## Last Updated

`isString`의 원시 문자열 판별 범위가 바뀔 때 갱신합니다.
