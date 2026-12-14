# forEachReverse — 조기 종료 지원 역순 순회

## Purpose

마지막 원소부터 첫 원소까지 역방향으로 방문하면서 `false` 반환으로 조기 종료할 수 있는 순회 경계를 소유한다.

## Conventions

- 역순으로 순회하더라도 콜백에 전달하는 `index`는 원본 배열의 정방향 인덱스다.
- 콜백이 정확히 `false`(`=== false`)를 반환할 때만 루프를 중단한다.

## Boundaries

### Always do

- `array.length - 1`에서 `0` 방향으로 순회하며 원본 인덱스를 그대로 전달한다.
- 조기 종료 조건을 `=== false`로 유지한다.

### Ask first

- 콜백에 역순 오프셋(`length - 1 - i`)을 인덱스로 전달하도록 변경하는 경우
- 조기 종료 신호를 `false` 외 값으로 확장하는 경우

### Never do

- 역순 순회를 위해 입력 배열을 `reverse()`로 복사하거나 제자리 뒤집기하지 않는다.
