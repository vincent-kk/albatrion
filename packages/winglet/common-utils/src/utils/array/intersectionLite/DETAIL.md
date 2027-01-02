# intersectionLite contract

## Requirements

- `source`와 `target`을 변형하지 않으며, `source`에 나타난 원소 순서와 일치하는 중복 원소를 보존한다.
- `Set` 할당 없이 `indexOf`로 비교하므로 소배열(< 100 원소)에 최적화되어 있고 동등성 의미론이 `intersection`과 다르다.

## API Contracts

- `intersectionLite(source, target)`: `target.indexOf(e) !== -1`로 판정하는 O(n * m) 교집합을 반환한다.
- 강한 동등(`===`)을 사용하므로 `NaN !== NaN`으로 평가되고 `+0 === -0`은 같게 본다. 객체는 참조 동일성으로만 비교한다.

## Acceptance Criteria

### lite-strict-equality — Lite 계열의 강한 동등성 계약

- `intersectionLite`는 소스와 대상 양쪽에 `NaN`이 있어도 서로 일치시키지 못해 결과에서 제외한다.
- 객체는 내용이 아니라 참조 동일성으로만 비교하며, 50/25 크기 배열에서도 정상 동작한다.

## Last Updated

소배열 탐색 전략 또는 강한 동등(`===`) 의미론이 바뀔 때 갱신합니다.
