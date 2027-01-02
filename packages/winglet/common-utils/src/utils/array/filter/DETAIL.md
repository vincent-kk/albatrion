# filter contract

## Requirements

- 입력 배열을 변형하지 않고 콜백을 통과한 원소만 원래 순서대로 담은 새 배열을 반환한다.
- 조건에 일치하는 원소가 없거나 입력이 빈 배열이면 빈 배열을 반환한다.

## API Contracts

- `filter(array, callback)`: `0`부터 `array.length - 1`까지 순회하며 `callback(array[i], i, array)`가 truthy인 원소를 새 배열에 추가한다.
- 모든 원소가 조건을 통과해도 입력 배열과 다른 새 배열 인스턴스를 반환한다.

## Acceptance Criteria

### filter — 이 문서의 요구와 API 계약

- 입력 배열을 변형하지 않고 콜백을 통과한 원소만 원래 순서대로 담은 새 배열을 반환한다.
- 조건에 일치하는 원소가 없거나 입력이 빈 배열이면 빈 배열을 반환한다.
- `filter(array, callback)`: `0`부터 `array.length - 1`까지 순회하며 `callback(array[i], i, array)`가 truthy인 원소를 새 배열에 추가한다.
- 모든 원소가 조건을 통과해도 입력 배열과 다른 새 배열 인스턴스를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

순회 범위, truthy 판정 또는 새 배열 반환 계약이 바뀔 때 갱신합니다.
