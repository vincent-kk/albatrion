# removeUndefined 계약

## Requirements

플레인 레코드의 undefined 값을 제거한다. 예약 키를 데이터 속성으로 써서 상속된 setter가 실행되거나 중첩 결과의 프로토타입이 바뀌는 일을 막는다.

## API Contracts

- `arrays: 'compact'`는 기본값이며 재귀 처리한 결과에서 undefined와 일반 hole을 제거한다.
- `arrays: 'preserve'`는 길이, hole과 명시적인 undefined를 유지하면서 배열 내부를 복사한다.
- `arrays: 'retain'`은 배열 원소를 읽지 않고 배열 참조를 반환한다.
- `objectPrototype: 'preserve'`는 기본값이며 null 프로토타입을 유지한다. `'ordinary'`는 모든 복사 레코드의 프로토타입을 Object.prototype으로 정규화한다.
- 모든 모드에서 레코드의 열거 가능한 문자열 키만 처리하며 불투명 객체와 함수는 참조를 유지한다. 순환 참조는 지원하지 않는다.

## Acceptance Criteria

### removal-modes — 제거 및 복사 정책

- 기본 모드, 두 배열 복사 정책 및 프로토타입 선택은 중첩 레코드에도 적용된다. 예약 키는 모두 own 데이터로 복사한다.

## Last Updated

배열·프로토타입 정책 또는 순회 범위가 바뀌면 갱신한다.
