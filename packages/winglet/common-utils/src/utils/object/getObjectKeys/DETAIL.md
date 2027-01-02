# getObjectKeys contract

## Requirements

- 입력 객체가 `undefined`여도 예외를 던지지 않고 빈 배열을 반환하며, 입력 객체나 전달된 `omit` 컬렉션을 변형하지 않는다.
- 열거 가능한 own 문자열 키만 추출한다.

## API Contracts

- `getObjectKeys(object, omit?, sort?)`: `object`가 없으면 `[]`를 반환하고, 있으면 `Object.keys(object)`를 얻는다.
- `omit`이 주어지면 `Set`이면 그대로, 배열이면 `Set`으로 변환해 일치하는 키를 제외한 새 배열을 만든다(SameValueZero).
- `sort` 비교자가 주어지면 필터링된 결과 배열에 `sort`를 적용해 반환한다.

## Acceptance Criteria

### getObjectKeys — 이 문서의 요구와 API 계약

- 입력 객체가 `undefined`여도 예외를 던지지 않고 빈 배열을 반환하며, 입력 객체나 전달된 `omit` 컬렉션을 변형하지 않는다.
- 열거 가능한 own 문자열 키만 추출한다.
- `getObjectKeys(object, omit?, sort?)`: `object`가 없으면 `[]`를 반환하고, 있으면 `Object.keys(object)`를 얻는다.
- `omit`이 주어지면 `Set`이면 그대로, 배열이면 `Set`으로 변환해 일치하는 키를 제외한 새 배열을 만든다(SameValueZero).
- `sort` 비교자가 주어지면 필터링된 결과 배열에 `sort`를 적용해 반환한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`undefined` 입력 처리, `omit` 필터링 또는 정렬 순서 계약이 바뀔 때 갱신합니다.
