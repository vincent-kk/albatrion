# chunk — 고정 크기 배열 분할

## Purpose

배열을 지정한 최대 크기의 하위 배열들로 분할하는 경계를 소유한다.

정수 판별은 형제 `filter`의 `isInteger`에 위임하고, 유효하지 않은 크기 입력에서도 예외 대신 원본 배열을 감싼 단일 청크를 반환한다.

## Conventions

- 크기 검증에는 `filter`의 `isInteger`를 그대로 재사용하며 자체 정수 판별을 구현하지 않는다.
- 입력 배열은 변경하지 않고 `slice`로 만든 새 청크 배열을 반환한다(단, 유효하지 않은 크기 대체 반환은 `[array]`로 원본 참조를 감싼다).

## Boundaries

### Always do

- 양의 정수(`isInteger(size) && size >= 1`)가 아닌 크기에 대해 예외를 던지지 않고 `[array]`를 반환한다.
- `size` 검증은 `filter`의 `isInteger`를 사용한다.

### Ask first

- 유효하지 않은 `size`에 대해 예외를 던지거나 빈 배열을 반환하도록 실패 계약을 바꾸는 변경
- 유효하지 않은 크기일 때 `[array.slice()]`처럼 복사본을 만들도록 참조 계약을 바꾸는 변경

### Never do

- `filter`의 `isInteger` 대신 자체 정수 검사 로직을 중복 구현하지 않는다.
- 원본 배열을 `splice` 등으로 제자리에서 변형하지 않는다.
