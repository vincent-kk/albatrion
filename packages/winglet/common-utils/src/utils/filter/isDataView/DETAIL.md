# isDataView contract

## Requirements

- `isDataView`는 현재 realm의 `DataView` 생성자에 대한 `instanceof` 검사로 `DataView` 인스턴스만 `true`로 판별한다.

## API Contracts

- `ArrayBuffer`, `TypedArray`, `Blob` 등 다른 이진 데이터 컨테이너에는 `false`를 반환한다.
- `instanceof DataView` 기반이므로 다른 realm의 `DataView`는 `false`로 판정된다.

## Acceptance Criteria

### dataview-detection — DataView 인스턴스 판별

- `new DataView(buffer)` 인스턴스에 `true`를 반환한다.
- `null`, `undefined`, 숫자, 문자열, 일반 객체, 배열, `ArrayBuffer`, `Blob`에 `false`를 반환한다.

## Last Updated

`DataView` 판별 방식이나 cross-realm 지원 정책이 바뀔 때 갱신합니다.
