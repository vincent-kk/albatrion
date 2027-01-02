# factorial — 캐시 기반 계승 계산

## Purpose

음이 아닌 정수의 계승 `n!`을 모듈 스코프 `Map` 캐시와 함께 제공한다. 항상 작은 인자부터 오름차순으로 동일한 곱셈 순서를 밟아 캐시 워밍 이력과 무관한 부동소수점 재현성을 보장한다.

## Conventions

- 모듈 스코프 `Map` 캐시와 `highestCachedInput`은 프로세스 수명 동안 유지되며 비우지 않는다.
- `n > 170`은 캐시에 쓰지 않고 `Infinity`를 반환한다.
- 유효하지 않은 입력은 캐시를 오염시키지 않고 고정 메시지 `Error`를 던진다.

## Boundaries

### Always do

- 새 항을 채울 때 `highestCachedInput + 1`부터 `n`까지 오름차순으로 곱해 선행 호출 순서에 따른 반올림 오차 차이를 막는다.

### Ask first

- 캐시 제거 정책(LRU 등) 도입 또는 `BigInt` 지원 추가
- 입력 검증 오류 메시지 변경

### Never do

- 내림차순(`n * factorial(n - 1)`) 재귀나 임의 시작점 곱셈으로 캐시 이력 의존 부동소수점 불일치를 만들지 않는다.
- 예외가 발생할 입력이나 `Infinity` 결과를 `Map` 캐시에 저장하지 않는다.
