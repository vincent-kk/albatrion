# getObjectKeys — 제외·정렬 지원 own 키 추출

## Purpose

객체의 own 열거 가능 문자열 키를 추출하면서 선택적 제외(`omit`)와 정렬(`sort`)을 한 흐름으로 적용하는 경계를 소유한다.

## Conventions

- `object`가 `undefined`(또는 falsy)이면 예외 없이 빈 배열(`[]`)을 반환한다.
- `omit`이 배열로 들어오면 `Set`으로 변환해 필터링하고, 정렬은 필터링 이후에만 적용한다.

## Boundaries

### Always do

- `undefined` 입력을 빈 배열로 안전하게 처리하고 입력 객체와 `omit` 컬렉션을 변형하지 않는다.
- own 열거 가능 문자열 키(`Object.keys`)만 대상으로 유지한다.

### Ask first

- 심볼 키나 비열거 키까지 추출 범위를 넓히는 변경
- `undefined` 입력 시 예외를 던지도록 바꾸는 변경

### Never do

- 정렬을 필터링보다 먼저 수행하거나 입력 객체의 속성 순서를 변경하지 않는다.
