# orderedMerge contract

## Requirements

- `preferred`와 `source`를 변형하지 않고 항상 새 배열을 반환한다.
- 정렬을 요구하거나 수행하지 않으며, `preferred`의 순서를 최우선으로 하고 아직 포함되지 않은 `source` 키를 원래 순서대로 뒤에 붙인다.

## API Contracts

- `orderedMerge(preferred, source)`: `preferred` 우선순위를 지키며 `preferred`·`source` 양쪽의 중복을 제거한다.
- 두 배열의 길이 합이 `20` 미만이면 선형 탐색, `20` 이상이면 `Set` 기반 경로를 쓰지만 출력은 두 경로에서 동일하다.

## Acceptance Criteria

### orderedmerge-threshold — orderedMerge 알고리즘 선택 임계값

- `preferred`와 `source`의 길이 합이 19(선형 탐색 경로)와 20(Set 경로) 경계에서 동일한 순서·내용의 결과를 낸다.
- `preferred`에 있는 키는 `source`에도 나타나더라도 `preferred` 쪽 순서가 우선하며 중복은 제거된다.

## Last Updated

알고리즘 선택 임계값, 우선순위 규칙 또는 중복 제거 계약이 바뀔 때 갱신합니다.
