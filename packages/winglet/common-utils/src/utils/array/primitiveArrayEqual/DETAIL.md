# primitiveArrayEqual contract

## Requirements

- 두 입력 배열을 변형하지 않으며, 길이가 다르면 원소를 비교하지 않고 즉시 `false`를 반환한다.
- 중첩 객체나 배열의 깊은 동등성은 비교하지 않는다.

## API Contracts

- `primitiveArrayEqual(base, target)`: 길이와 각 인덱스를 `!==`로 비교하는 얕은 비교이며, 객체는 참조로만 같음을 판단한다.
- `!==`를 사용하므로 타입 강제 변환은 일어나지 않고, `NaN`을 포함한 배열끼리는 `false`, `-0`과 `+0` 비교는 `true`를 반환한다.

## Acceptance Criteria

### primitiveArrayEqual — 이 문서의 요구와 API 계약

- 두 입력 배열을 변형하지 않으며, 길이가 다르면 원소를 비교하지 않고 즉시 `false`를 반환한다.
- 중첩 객체나 배열의 깊은 동등성은 비교하지 않는다.
- `primitiveArrayEqual(base, target)`: 길이와 각 인덱스를 `!==`로 비교하는 얕은 비교이며, 객체는 참조로만 같음을 판단한다.
- `!==`를 사용하므로 타입 강제 변환은 일어나지 않고, `NaN`을 포함한 배열끼리는 `false`, `-0`과 `+0` 비교는 `true`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

얕은 비교 동등성 연산자나 조기 종료 계약이 바뀔 때 갱신합니다.
