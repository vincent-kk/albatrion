# unique — Set 기반 중복 제거

## Purpose

배열에서 중복 원소를 제거하고 각 값의 첫 등장 순서를 유지한 새 배열을 반환하는 경계를 소유한다.

## Conventions

- 네이티브 `Set`의 SameValueZero(`NaN === NaN`, `+0 === -0`) 동등성과 삽입 순서 보장을 그대로 사용한다.
- 객체·배열 원소는 내용 비교가 아닌 참조 동일성으로 중복을 판별한다.

## Boundaries

### Always do

- `source`를 변형하지 않고 첫 등장 순서를 유지한 새 배열을 반환한다.
- SameValueZero 동등성 계약을 유지한다.

### Ask first

- 객체 내용 비교나 커스텀 동등성을 이 함수에 추가하는 경우(`uniqueBy`/`uniqueWith`의 책임)

### Never do

- `indexOf` 기반 구현으로 바꿔 `NaN` 중복 제거 계약을 깨뜨리지 않는다.
