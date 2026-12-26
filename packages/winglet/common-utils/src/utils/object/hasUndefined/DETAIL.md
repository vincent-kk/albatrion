# hasUndefined contract

## Requirements

- 입력 구조를 변형하지 않으며, 깊은 중첩이나 순환 참조가 있는 객체·배열에서도 호출 스택 한도에 묶이지 않고 종료한다.
- 루트 값 자체 또는 도달 가능한 어느 위치에서든 첫 `undefined`를 찾으면 즉시 탐색을 멈춘다.

## API Contracts

- `hasUndefined(value)`: `value === undefined`면 즉시 `true`를 반환하고, 그 외는 명시적 스택과 `WeakSet`으로 순회한다.
- `null`, 함수, `undefined` 외 원시값은 내부를 탐색하지 않고 건너뛴다.
- 배열은 `0`부터 `length - 1`까지 모든 인덱스를 검사하므로 희소 배열의 빈 슬롯도 `undefined`로 탐지한다.
- 일반·내장 객체는 `getKeys(current)`로 얻은 own 열거 가능 키의 값만 탐색한다.

## Acceptance Criteria

### hasUndefined — 이 문서의 요구와 API 계약

- 입력 구조를 변형하지 않으며, 깊은 중첩이나 순환 참조가 있는 객체·배열에서도 호출 스택 한도에 묶이지 않고 종료한다.
- 루트 값 자체 또는 도달 가능한 어느 위치에서든 첫 `undefined`를 찾으면 즉시 탐색을 멈춘다.
- `hasUndefined(value)`: `value === undefined`면 즉시 `true`를 반환하고, 그 외는 명시적 스택과 `WeakSet`으로 순회한다.
- `null`, 함수, `undefined` 외 원시값은 내부를 탐색하지 않고 건너뛴다.
- 배열은 `0`부터 `length - 1`까지 모든 인덱스를 검사하므로 희소 배열의 빈 슬롯도 `undefined`로 탐지한다.
- 일반·내장 객체는 `getKeys(current)`로 얻은 own 열거 가능 키의 값만 탐색한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

탐색 방식, 순환 참조 종료 보장 또는 희소 배열·속성 검사 범위가 바뀔 때 갱신합니다.
