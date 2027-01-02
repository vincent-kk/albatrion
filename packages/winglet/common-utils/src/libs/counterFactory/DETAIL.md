# counterFactory contract

## Requirements

- `counterFactory`는 초기값(기본 `0`)을 클로저에 캡슐화하고 `increment`/`decrement`/`reset`/`getValue`로만 조작 가능하다.
- `reset`은 항상 `0`이 아니라 생성 시 지정한 최초 초기값으로 되돌린다.

## API Contracts

- `counterFactory(initialValue = 0)` — 클로저 상태 `value`를 `initialValue`로 초기화하고 조작 객체(`getValue`, `increment`, `decrement`, `reset`)를 반환한다.
- `increment()`/`decrement()`는 `value`를 1씩 증감한 뒤 변경된 값을 반환한다.
- `reset()`은 `value`를 생성 시 전달된 `initialValue`로 재설정하고 그 값을 반환한다.
- 동기 단일 스레드 상태만 다루며 교차 스레드 동기화는 제공하지 않는다.

## Acceptance Criteria

### counter-mutation — counterFactory 상태 전이

- 초기값 없이 생성하면 `getValue()`가 `0`이고, 초기값을 주면 그 값에서 시작한다.
- `increment`/`decrement`는 값을 1씩 바꾸고 바뀐 값을 반환하며, `reset`은 항상 최초 초기값으로 되돌린다.

## Last Updated

카운터의 초기값 보존, 증감 반환값, 초기화 규칙이 바뀔 때 갱신합니다.