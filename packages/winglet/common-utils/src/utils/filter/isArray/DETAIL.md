# isArray contract

## Requirements

- `isArray`는 `Array.isArray`에 직접 위임해 실행 컨텍스트(realm)와 무관하게 실제 `Array` 인스턴스만 `true`로 판정한다.
- 유사 배열 객체(`{ length: 2 }`)와 `TypedArray`는 `false`를 반환한다.

## API Contracts

- `<Element>(value: string | readonly Element[]): value is readonly Element[]` 오버로드가 `typeof Array.isArray` 앞에 결합되어 있어, 문자열 또는 읽기 전용 배열 유니온 입력에서 참 분기는 `readonly Element[]`로, 거짓 분기는 `string`으로 좁혀진다. 그 외 입력은 표준 `Array.isArray` 시그니처를 따른다.

## Acceptance Criteria

### array-detection — 배열 판별

- 빈 배열(`[]`)과 요소가 있는 배열(`[1, 2, 3]`)에 `true`를 반환한다.
- `0`, `false`, `null`, `undefined` 등 배열이 아닌 값에 `false`를 반환한다.

## Last Updated

`isArray`의 타입 오버로드 계약이나 `Array.isArray` 위임 방식이 바뀔 때 갱신합니다.
