# isNil contract

## Requirements

- `isNil`은 `value == null` 비교로 `null`과 `undefined`에만 `true`를 반환하고 `value is null | undefined`로 타입을 좁힌다.

## API Contracts

- `0`, `''`, `false`, `NaN` 같은 non-nil falsy 값과 모든 객체·배열·내장 인스턴스에는 `false`를 반환한다.

## Acceptance Criteria

### nil-detection — null과 undefined 판별

- `null`과 `undefined`에 `true`를 반환한다.
- `0`, `''`, `false`, `{}`, `[]`, `Date`, `RegExp`, `Error`, `Map`, `Set`, `WeakMap`, `WeakSet`, `ArrayBuffer`, `DataView`, `Blob`, `File`에 `false`를 반환한다.

## Last Updated

`isNil`의 nil 판정 기준이나 타입 좁힘 계약이 바뀔 때 갱신합니다.
