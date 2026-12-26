# maxLite contract

## Requirements

- 입력을 검증하지 않고 두 스칼라를 단일 삼항 연산으로 비교해 반환하며 예외를 던지지 않는다.
- 형제 모듈(`countDecimals`, `gcd`, `lcm`)이 진입점을 통해 참조하는 경량 스칼라 비교 계약이다.

## API Contracts

- `maxLite(left, right)`는 `left > right ? left : right`로 평가하므로 비교가 `false`가 되는 `NaN` 입력에서는 두 번째 인자 `right`를 반환한다(`maxLite(NaN, 5)` → `5`, `maxLite(5, NaN)` → `NaN`).
- 배열을 받는 `max`와 인자 형태가 다르며 서로 대체할 수 없다.

## Acceptance Criteria

### maxLite — 이 문서의 요구와 API 계약

- 입력을 검증하지 않고 두 스칼라를 단일 삼항 연산으로 비교해 반환하며 예외를 던지지 않는다.
- 형제 모듈(`countDecimals`, `gcd`, `lcm`)이 진입점을 통해 참조하는 경량 스칼라 비교 계약이다.
- `maxLite(left, right)`는 `left > right ? left : right`로 평가하므로 비교가 `false`가 되는 `NaN` 입력에서는 두 번째 인자 `right`를 반환한다(`maxLite(NaN, 5)` → `5`, `maxLite(5, NaN)` → `NaN`).
- 배열을 받는 `max`와 인자 형태가 다르며 서로 대체할 수 없다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

두 수 비교 규칙 또는 `NaN` 입력 시 반환 피연산자 정책이 바뀔 때 갱신합니다.
