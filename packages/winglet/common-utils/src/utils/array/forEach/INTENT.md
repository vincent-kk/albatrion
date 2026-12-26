# forEach — 조기 종료 지원 정방향 순회

## Purpose

콜백 반환값으로 루프를 조기 중단할 수 있는 정방향 배열 순회 경계를 소유한다.

표준 `Array.prototype.forEach`가 제공하지 않는 `return false` 기반 중단 제어를 부수 효과 루프에 제공한다.

## Conventions

- 반환값이 엄격히 `false`(`=== false`)일 때만 루프를 중단하며, `undefined`나 다른 falsy 값은 순회를 이어간다.
- 반환값 없이 콜백 호출만 수행하며 입력 배열을 자체적으로 변형하지 않는다.

## Boundaries

### Always do

- 조기 종료 판정은 정확히 `=== false` 비교만 사용한다.
- 콜백에 `(item, index, array)`를 순서대로 전달한다.

### Ask first

- `false` 외의 falsy 반환값을 중단 신호로 취급하도록 변경하는 경우
- 역순·이중 배열 순회 기능을 이 단위로 합치는 경우

### Never do

- 순회 결과로 새 배열이나 요약 값을 반환하도록 계약을 바꾸지 않는다.
