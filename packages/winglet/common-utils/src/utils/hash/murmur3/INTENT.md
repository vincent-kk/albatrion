# murmur3 — 32비트 증분 MurmurHash3 해시

## Purpose

문자열·`ArrayBuffer`·`Uint8Array` 입력에 대해 MurmurHash3(x86_32) 32비트 해시를 증분(`hash` 체이닝 + `result`) 및 원샷(`Murmur3.hash`)으로 계산하는 `Murmur3` 클래스를 소유한다. 다른 realm에서 넘어온 바이너리 값 판별은 `utils` organ의 `normalizeForeignBytes`에 위임한다.

## Conventions

- `DataView` 정렬 최적화 경로(`32`바이트 이상, 4바이트 정렬)는 비정렬 경로와 비트 단위로 동일한 해시를 내야 한다.
- 다른 realm의 `ArrayBuffer`와 `Uint8Array`도 동일 realm 입력과 같은 바이트열로 정규화한다.
- 비암호화 해시로, 캐시 키·식별자 생성 등 빠른 조회 용도에만 사용한다.

## Boundaries

### Always do

- 믹싱·파이널라이제이션 수정 시 자체 회귀 테스트(`murmur3.test.ts`)뿐 아니라 독립 레퍼런스 벡터 스위트(`murmur3.reference.test.ts`)를 함께 통과시킨다
- `result()`의 꼬리 블록 처리 여부를 `k1` 부호가 아닌 `__remainder__ > 0`으로 판정한다(`0x8000` 이상 문자는 `k1`을 음수 int32로 만든다)
- 32비트 곱셈에는 `Math.imul`을 사용한다

### Ask first

- 출력 비트 폭(32비트 부호 없는 정수) 또는 문자열 UTF-16 코드 단위 결합 방식 변경 — 기존 해시값 호환성이 깨진다
- 지원 입력 타입 확장 또는 `TypeError` 예외 계약 변경

### Never do

- 암호화·보안 검증(비밀번호, 서명, 인증 토큰) 목적으로 사용하는 경로 추가
- `result()` 호출이 내부 상태(`__h1__`, `__k1__`, `__remainder__`, `__length__`)를 변이시켜 반복 조회나 이어지는 `hash()`를 망가뜨리는 변경
