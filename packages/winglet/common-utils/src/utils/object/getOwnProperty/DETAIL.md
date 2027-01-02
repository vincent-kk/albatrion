# getOwnProperty 계약

## Requirements

상속된 값이 호출자가 넘긴 레코드의 데이터로 해석되는 일을 막는다.

## API Contracts

own 속성만 읽으며 접근자가 있으면 실행한다. 반환값의 undefined는 속성 부재와 own undefined를 구분하지 않는다.

## Acceptance Criteria

### behavior — 값 처리 계약

own 속성만 읽으며 접근자가 있으면 실행한다. 반환값의 undefined는 속성 부재와 own undefined를 구분하지 않는다.

## Last Updated

공개 동작이 바뀔 때 갱신한다.
