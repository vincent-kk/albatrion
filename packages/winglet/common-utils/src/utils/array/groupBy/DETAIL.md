# groupBy contract

## Requirements

- 입력 배열을 변형하지 않으며, 각 그룹 배열의 원소는 원본 배열에 나타난 상대 순서를 그대로 유지한다.
- 키 이름이 `Object.prototype`의 상속 멤버와 겹쳐도 오동작 없이 own 엔트리로 분류한다.

## API Contracts

- `groupBy(array, getKey)`: 결과 객체는 프로토타입이 없는 상태(`Object.create(null)`)로 생성되고, 각 그룹은 원본 순서를 보존한 배열이다.
- `string`, `number`, `symbol`(`PropertyKey`) 키를 모두 지원한다.

## Acceptance Criteria

### groupby-prototype-safe-keys — groupBy의 상속 이름 키 안전성

- `constructor`/`toString`처럼 `Object.prototype`에서 상속되는 이름을 키로 사용해도 일반 own 엔트리로 정상 그룹화된다.
- 빈 배열을 그룹화하면 빈 객체를 반환한다.

## Last Updated

반환 객체의 프로토타입 계약 또는 키·순서 그룹화 규칙이 바뀔 때 갱신합니다.
