# inRange — 폐구간 포함 여부 판별

## Purpose

숫자가 `[min, max]` 폐구간 안에 있는지 무검증으로 판별하는 경계 조건 술어를 소유한다. 경계값 포함 여부와 `NaN`·역전 경계 처리 계약을 일관되게 유지한다.

## Conventions

- `min`과 `max` 양쪽 경계를 모두 포함한다(`value >= min && value <= max`).
- 경계 순서(`min <= max`)를 검증하거나 자동 정규화하지 않는다.

## Boundaries

### Always do

- 양쪽 경계 포함 의미론과 `NaN` 입력 시 `false` 반환을 유지한다.

### Ask first

- 반열린 구간(`[min, max)`)으로 변경하거나 `min > max` 자동 정규화를 도입하는 변경

### Never do

- `min > max` 입력에 예외를 던지거나 경계를 몰래 뒤집어 비교하지 않는다.
