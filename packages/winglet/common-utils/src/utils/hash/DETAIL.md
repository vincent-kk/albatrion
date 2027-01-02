# hash contract

## Requirements

- 이 fractal은 자체 로직을 갖지 않는다. 비암호화 해시 유틸리티인 하위 `murmur3`와 `polynomialHash` fractal의 공개 계약을 이름으로 재수출하는 집계 진입점이다.
- 두 알고리즘 모두 비암호화 해시이므로 캐시 키·짧은 식별자 등 조회 용도에만 사용하며, 보안 목적에 쓰지 않는다.

## API Contracts

- `Murmur3`(값), `polynomialHash`(값)를 각 소유 하위 fractal의 진입점에서 이름으로 재수출한다. 개별 입력 검증·알고리즘·출력 형식 계약은 각 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### reexport-fidelity — 하위 fractal 재수출 충실성

- 이 fractal 루트는 자체 `__tests__`를 갖지 않으며, 각 심벌의 런타임 동작은 소유 하위 fractal의 테스트 스위트가 검증한다.

## Last Updated

재수출하는 해시 하위 fractal 구성이나 공개 표면이 바뀔 때 갱신합니다.