# libs contract

## Requirements

- 이 fractal은 자체 로직을 갖지 않는다. 공통된 상위 개념으로 묶이지 않는 7개 하위 fractal의 공개 심벌을 이름으로 재수출하는 집계 진입점이다.
- 재수출되는 심벌의 이름과 타입 시그니처는 소유 하위 fractal의 계약과 동일해야 하며, 이 진입점에서 별도로 변형하지 않는다.
- 패키지 매니페스트의 공개 subpath는 디렉터리명 `libs`(복수)가 아니라 `@winglet/common-utils/lib`(단수)다.

## API Contracts

- `cacheMapFactory`·`cacheWeakMapFactory`·`counterFactory`·`getKeys`·`getTypeTag`·`hasOwnProperty`·`getRandomBoolean`·`getRandomNumber`·`getRandomString`을 각 소유 하위 fractal의 진입점에서 이름으로 재수출한다. 개별 동작 계약은 각 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### reexport-fidelity — 하위 fractal 재수출 충실성

- 이 fractal 루트는 자체 `__tests__`를 갖지 않으며, 재수출되는 각 심벌의 런타임 동작은 소유 하위 fractal의 테스트 스위트가 검증한다.

## Last Updated

재수출하는 하위 fractal 구성이나 `@winglet/common-utils/lib` 공개 표면이 바뀔 때 갱신합니다.