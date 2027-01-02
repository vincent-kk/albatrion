# isArrayLike contract

## Requirements

- `isArrayLike`는 `null`이 아닌 객체(`typeof value === 'object'`) 중 숫자 `length` 속성을 갖고, `length === 0`이거나 `length - 1 in value`를 만족하는 값만 `ArrayLike<unknown>`으로 판별한다.
- 원시 문자열은 `.length`와 인덱스 접근이 가능하지만 객체가 아니므로 제외한다.

## API Contracts

- `length > 0`일 때 `value.length - 1 in value`만 검사하므로 중간 인덱스의 존재 여부는 확인하지 않는다. 반대로 끝 슬롯이 비어 있는 희소 배열(`new Array(3)`)이나 인덱스 키가 없는 `{ length: 2 }`·`{ length: -1 }`은 `false`를 반환한다.

## Acceptance Criteria

### array-like-detection — 유사 배열 객체와 경계 입력 판별

- 배열(`[]`, `[1, 2, 3]`)과 인덱스가 채워진 유사 배열 객체(`{ 0: 'first', 1: 'second', length: 2 }`)에 `true`를 반환한다.
- 문자열(`''`, `'hello'`), `null`, `undefined`, 일반 객체(`{}`, `{ a: 1, b: 2 }`), 숫자, 불리언에 `false`를 반환한다.
- 숫자가 아닌 `length`나 음수 `length`(`{ length: -1 }`)를 가진 객체에 `false`를 반환한다.

## Last Updated

유사 배열 인덱스 검증 범위나 문자열 제외 정책이 바뀔 때 갱신합니다.
