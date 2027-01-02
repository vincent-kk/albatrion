# getFirstKey — 첫 열거 가능 키 조기 조회

## Purpose

객체 전체 키 배열을 할당하지 않고 `for...in`으로 첫 번째 열거 가능 문자열 키를 즉시 얻거나 빈 객체 여부를 빠르게 확인하는 경계를 소유한다.

## Conventions

- `for...in`을 사용하므로 own 키뿐 아니라 프로토타입 체인의 열거 가능 상속 키도 반환될 수 있다.
- 열거 가능 키가 없으면 `undefined`를 반환하고, 심볼 키는 대상에 포함하지 않는다.

## Boundaries

### Always do

- 첫 키를 찾자마자 즉시 반환해 `O(1)` 조기 종료를 유지한다.
- 입력 객체를 변형하지 않는다.

### Ask first

- `hasOwnProperty` 검사를 추가해 own 키만 반환하도록 의미를 바꾸는 변경

### Never do

- `Object.keys(object)[0]`처럼 전체 키 배열을 생성해 비어 있음 확인의 성능 이점을 잃지 않는다.
