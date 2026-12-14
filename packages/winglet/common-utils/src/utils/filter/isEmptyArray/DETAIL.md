# isEmptyArray contract

## Requirements

- `isEmptyArray`는 `isArray(value)`가 `true`이고 `value.length === 0`인 경우에만 `true`를 반환한다.

## API Contracts

- `isArray`를 사용하므로 cross-realm 빈 배열도 `true`로 판별한다.
- 요소 없이 길이만 할당된 희소 배열(`new Array(3)`)이나 `[undefined]`는 `length > 0`이므로 `false`를 반환한다.
- 빈 문자열(`''`), 빈 객체(`{}`), 유사 배열(`{ length: 0 }`)은 배열이 아니므로 `false`를 반환한다.

## Acceptance Criteria

### empty-array-detection — 빈 배열 판별

- `[]`에는 `true`를 반환하고, `[1, 2, 3]`과 배열이 아닌 값(`1`, `''`, `{}`)에는 `false`를 반환한다.

## Last Updated

`isEmptyArray`의 희소 배열 취급이나 반환 타입 계약이 바뀔 때 갱신합니다.
