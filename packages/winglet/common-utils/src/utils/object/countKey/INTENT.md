# countKey — 상속 포함 열거 가능 키 개수

## Purpose

중간 배열을 생성하지 않고 객체의 모든 열거 가능 속성(상속된 프로토타입 체인 속성 포함) 개수를 세는 경계를 소유한다.

own 속성만 세는 형제 `countObjectKey`와 이름이 유사하므로 상속 포함 여부가 핵심 구분점이다.

## Conventions

- `for...in`으로 순회해 own과 상속 열거 가능 문자열 키를 모두 센다.
- 심볼 키와 비열거 속성은 세지 않으며 중간 배열을 할당하지 않는다.

## Boundaries

### Always do

- 배열 할당 없는 `O(1)` 추가 공간 순회를 유지한다.
- 입력 객체를 변형하지 않는다.

### Ask first

- `hasOwnProperty` 필터를 추가해 own 속성만 세도록 변경하는 경우(`countObjectKey`와 중복됨)

### Never do

- `Object.keys(object).length`처럼 중간 배열을 생성해 메모리·할당 특성을 바꾸거나, 상속 속성 포함 계약을 조용히 바꾸지 않는다.
