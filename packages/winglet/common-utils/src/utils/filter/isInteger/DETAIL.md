# isInteger contract

## Requirements

- `isInteger`는 `Number.isInteger`에 위임해 타입 변환 없이 `number` 타입의 정수 값만 `true`로 판별하고 `value is number`로 좁힌다.

## API Contracts

- `-0`과 `1.0`은 `true`를 반환하며, `NaN`, `Infinity`, `-Infinity`, 소수, 숫자 문자열(`'42'`), 비숫자 타입에는 `false`를 반환한다.
- `Number.isSafeInteger`가 아니라 `Number.isInteger` 기반이므로, 안전 정수 범위를 넘는 큰 정수(`2 ** 53` 이상)도 정수로 표현된 경우 `true`를 반환한다.

## Acceptance Criteria

### isInteger — 이 문서의 요구와 API 계약

- `isInteger`는 `Number.isInteger`에 위임해 타입 변환 없이 `number` 타입의 정수 값만 `true`로 판별하고 `value is number`로 좁힌다.
- `-0`과 `1.0`은 `true`를 반환하며, `NaN`, `Infinity`, `-Infinity`, 소수, 숫자 문자열(`'42'`), 비숫자 타입에는 `false`를 반환한다.
- `Number.isSafeInteger`가 아니라 `Number.isInteger` 기반이므로, 안전 정수 범위를 넘는 큰 정수(`2 ** 53` 이상)도 정수로 표현된 경우 `true`를 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

정수 판별 범위(안전 정수 제한 도입 등)가 바뀔 때 갱신합니다.
