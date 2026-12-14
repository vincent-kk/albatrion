# constant contract

## Requirements

- `utils/math` 내부 전용 상수 모듈로, 부모 엔트리 포인트에서 외부로 노출하지 않는다.
- 형제 소비자 `gcd`, `lcm`, `toBase`만 이 모듈의 진입점을 통해 상수를 참조한다.

## API Contracts

- `BASE_36_DIGITS`는 `'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'`(길이 36)이며, `toBase`가 나머지 `0..35`를 대문자 ASCII 문자로 인덱싱하는 데 사용한다.
- `MAX_FRACTION_DIGITS`는 `Number.prototype.toFixed`가 `RangeError` 없이 수용하는 최대 소수 자릿수 상한 `100`이며, `gcd`와 `lcm`이 반올림 생략 경계로 사용한다.

## Acceptance Criteria

### constant — 이 문서의 요구와 API 계약

- `utils/math` 내부 전용 상수 모듈로, 부모 엔트리 포인트에서 외부로 노출하지 않는다.
- 형제 소비자 `gcd`, `lcm`, `toBase`만 이 모듈의 진입점을 통해 상수를 참조한다.
- `BASE_36_DIGITS`는 `'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'`(길이 36)이며, `toBase`가 나머지 `0..35`를 대문자 ASCII 문자로 인덱싱하는 데 사용한다.
- `MAX_FRACTION_DIGITS`는 `Number.prototype.toFixed`가 `RangeError` 없이 수용하는 최대 소수 자릿수 상한 `100`이며, `gcd`와 `lcm`이 반올림 생략 경계로 사용한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

내부 소비자 목록, 상수 값 또는 부모 엔트리 포인트 노출 여부가 바뀔 때 갱신합니다.
