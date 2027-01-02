# orderedMerge — 우선순위 기반 문자열 키 병합

## Purpose

`preferred` 배열의 순서를 우선 유지하면서 `source`의 나머지 고유 키를 뒤에 붙여 중복 없이 합치는 경계를 소유한다.

입력 배열들이 정렬되어 있기를 요구하지도, 알파벳순 정렬을 수행하지도 않는다. JSON Schema 속성 순서 결합처럼 기준 순서를 지키는 합집합에 쓰인다.

## Conventions

- 합산 길이 `20`(`SMALL_ARRAY_THRESHOLD`) 미만은 선형 탐색, 이상은 `Set` 기반 경로를 사용하며 두 경로의 출력은 동일하다.
- `preferred`와 `source` 각각의 내부 중복과 두 배열 간 중복 모두 첫 등장을 유지해 제거한다.

## Boundaries

### Always do

- 두 알고리즘 경로(선형 탐색·Set)의 결과 내용과 순서를 동일하게 유지한다.
- 임계값이나 Big-O 계약을 바꿀 때는 `DETAIL.md`를 먼저 갱신하고 벤치마크로 무회귀를 확인한다.

### Ask first

- `SMALL_ARRAY_THRESHOLD` 변경 또는 단일 경로 통합
- `preferred` 내부 중복 제거 또는 우선순위 규칙 변경

### Never do

- 두 입력 배열을 정렬하는 동작을 추가하거나 입력 배열을 제자리 변형하지 않는다.
