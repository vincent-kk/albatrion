# differenceLite contract

## Requirements

- `source`와 `exclude`를 변형하지 않으며, `source`의 원소 순서와 제외되지 않은 중복 원소를 보존한다.
- `Set` 할당 없이 `indexOf`로 비교하므로 소배열(< 100 원소)에 최적화되어 있고 동등성 의미론이 `difference`와 다르다.

## API Contracts

- `differenceLite(source, exclude)`: `exclude.indexOf(e) === -1`로 판정하는 O(n * m) 차집합을 반환한다.
- 강한 동등(`===`)을 사용하므로 `NaN !== NaN`으로 평가되고 `+0 === -0`은 같게 본다. 객체는 참조 동일성으로만 비교한다.

## Acceptance Criteria

### lite-strict-equality — Lite 계열의 강한 동등성 계약

- `differenceLite`는 `indexOf` 기반 비교를 쓰므로 제외 대상에 `NaN`이 있어도 소스의 `NaN`을 걸러내지 못하고 그대로 남긴다.
- 객체는 내용이 아니라 참조 동일성으로만 비교하며, 50/25 크기 배열에서도 정상 동작한다.

## Last Updated

소배열 탐색 전략 또는 강한 동등(`===`) 의미론이 바뀔 때 갱신합니다.
