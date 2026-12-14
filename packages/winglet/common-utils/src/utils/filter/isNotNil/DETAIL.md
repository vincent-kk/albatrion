# isNotNil contract

## Requirements

- `isNotNil`은 `value != null` 비교로 `null`과 `undefined`에만 `false`를 반환하고 `T | null | undefined`를 `T`로 좁힌다.

## API Contracts

- `isNil`의 정확한 역연산으로, `0`, `''`, `false`, `NaN` 등 falsy이지만 nil이 아닌 모든 값에 `true`를 반환한다.

## Last Updated

`isNotNil`의 타입 좁힘 시그니처나 nil 제외 기준이 바뀔 때 갱신합니다.
