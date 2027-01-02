# range — 배열 최대-최소 범위 계산

## Purpose

데이터셋의 산포(`max - min`)를 계산하는 통계 함수를 소유한다. 수열 생성기(`lodash.range`)가 아니며, 형제 `max`·`min`을 진입점으로 조합해 빈 배열에서 `NaN`을 반환한다.

## Conventions

- `max`와 `min` 형제 모듈을 각 진입점으로 재사용한다.
- 빈 배열에는 `Infinity - (-Infinity)`를 피하고 `NaN`을 반환한다.

## Boundaries

### Always do

- `max(numbers) - min(numbers)` 산포 의미론과 빈 배열 `NaN` 가드를 유지한다.

### Ask first

- 단일 패스로 `max`/`min`을 동시에 찾는 인라인 루프로 바꾸는 변경
- `[-Infinity, Infinity]` 같은 무한대 쌍의 반환 규칙 변경

### Never do

- 수열 배열 생성 함수(`range(start, end)`)로 시그니처나 의미를 바꾸지 않는다.
- 빈 배열 가드를 제거해 `max([]) - min([]) === -Infinity`가 반환되게 만들지 않는다.
