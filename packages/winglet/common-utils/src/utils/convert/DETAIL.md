# convert contract

## Requirements

- 이 fractal은 `convertMsFromDuration`을 소유하며 자체 로직을 갖지 않는다. 하위 `convertMsFromDuration` fractal의 공개 계약을 이름으로 재수출하는 진입점이다.
- 재수출되는 심벌의 이름과 타입 시그니처는 소유 하위 fractal의 계약과 동일해야 한다.

## API Contracts

- `convertMsFromDuration` — 하위 `convertMsFromDuration` fractal의 진입점에서 이름으로 재수출한다. 변환·폴백 계약은 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### owner-reexport — 소유 fractal 재수출

- 이 fractal 루트는 자체 `__tests__`를 갖지 않으며, 런타임 동작은 하위 `convertMsFromDuration` fractal의 테스트 스위트가 검증한다.

## Last Updated

재수출하는 하위 변환 유틸리티 구성이 바뀔 때 갱신합니다.