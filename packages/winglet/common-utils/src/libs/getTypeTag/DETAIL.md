# getTypeTag contract

## Requirements

- `getTypeTag`는 `null`/`undefined`를 단축 반환하고, 그 외 값은 `Object.prototype.toString.call(value)` 결과를 그대로 반환한다.

## API Contracts

- `getTypeTag<Type>(value: Type): string` — `value === null`이면 `NULL_TAG`, `value === undefined`이면 `UNDEFINED_TAG`를 반환하며 그 외에는 `Object.prototype.toString.call(value)` 결과를 반환한다.
- 원시값과 객체·함수(`async function` 포함) 모두 네이티브 `[[Class]]`/`Symbol.toStringTag` 문자열(`[object ...]`)을 보존한다.

## Acceptance Criteria

### type-tag-detection — getTypeTag의 네이티브 태그 반환

- `getTypeTag(null)`/`getTypeTag(undefined)`는 각각 `NULL_TAG`/`UNDEFINED_TAG`를 반환한다.
- 원시값(숫자·문자열·불린·심볼)과 객체(`{}`/`[]`/`Date`/`RegExp`/`Map`/`Set`)에서 각각 대응하는 `[object X]` 문자열을 반환한다.
- 화살표 함수·일반 함수는 `'[object Function]'`, `async function`은 `'[object AsyncFunction]'`을 반환한다.

## Last Updated

`null`/`undefined` 단축 규칙이나 네이티브 타입 태그 조회 방식이 바뀔 때 갱신합니다.