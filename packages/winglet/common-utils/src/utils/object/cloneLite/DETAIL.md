# cloneLite contract

## Requirements

- `cloneLite`는 own `__proto__` 키를 가진 입력의 클론에서 그 키를 열거 가능한 own 데이터 속성으로 보존하고, 클론의 프로토타입은 입력의 프로토타입과 동일하다.
- 플레인 객체(`Object.prototype` 또는 `null` 프로토타입)와 배열만 복제하며, 심볼 속성은 복사하지 않고 미지원 타입은 원본 참조를 그대로 반환한다.

## API Contracts

- `cloneLite(target, maxDepth?)`:
  - `maxDepth === 1`이면 1단계만 복제하고, 그 외는 깊이 256 미만까지 재귀 호출한 뒤 256 이상 깊은 비순환 객체·배열은 명시적 작업 프레임으로 복제해 호출 스택의 한도에 묶이지 않는다.
  - 유한한 깊이 제한(`Number.isFinite(maxDepth)`)이 없으면 깊은 작업 프레임이 현재 경로의 순환을 만날 때 `RangeError`를 던진다. 유한한 깊이 제한은 원본 루트에서 계산하고 경계 밖(`depth >= maxDepth`) 값은 참조를 유지한다.
  - 희소 배열의 홀(`!(i in value)`)을 보존한다.
  - own `__proto__` 키는 데이터 속성으로 복제한다 — 프로토타입 대입이 아니다.
  - 일반 키 경로의 성능이 존재 이유다: 재귀 및 얕은 복제 경로에서 예약 멤버 분기는 키가 `__proto__`일 때만 발생한다.

## Acceptance Criteria

### clone-lite-reserved — cloneLite 예약 멤버 정합 (RC-4 단위)

- own `__proto__`를 가진 입력의 클론이 모든 own 키를 보존하고 프로토타입이 입력과 동일하다.
- 기존 `cloneLite` 스위트(깊이 제한, 희소 배열, 중첩)가 전량 통과한다.
- 일반 키 경로 bench에 유의미한 회귀가 없다.

## Last Updated

깊이 전환 임계값, 순환 검출 계약, 지원 타입 범위 또는 예약 멤버 복제 규칙이 바뀔 때 갱신합니다.
