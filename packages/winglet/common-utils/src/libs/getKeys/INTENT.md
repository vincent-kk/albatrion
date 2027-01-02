# getKeys — 통합 키 추출 유틸리티

## Purpose

배열·객체·원시값을 가리지 않고 일관된 문자열 키 배열을 추출하는 `getKeys` 함수를 소유한다. 희소 배열에서도 `length` 기준 문자열 인덱스를 생성하고 `null`/`undefined`/숫자/불린에는 안전하게 빈 배열을 반환한다.

## Conventions

- own-property 판별은 형제 `hasOwnProperty` fractal의 진입점을 통해서만 사용한다.
- 배열은 `Object.keys`가 아니라 `value.length` 기반 인덱스 문자열 생성 경로를 사용한다.

## Boundaries

### Always do

- 배열, non-null 객체, 그 외 값(`for...in` + `hasOwnProperty`) 순의 분기를 유지한다
- 형제 `hasOwnProperty`는 그 진입점(`../hasOwnProperty`)으로만 가져온다

### Ask first

- 희소 배열에서 hole 인덱스를 건너뛰도록 `Object.keys` 기반으로 바꾸는 변경
- 심볼 키까지 포함하도록 추출 대상을 넓히는 변경

### Never do

- `null`/`undefined`/숫자/불린 입력에서 예외를 던지는 구현으로 변경
- `for...in` 폴백 경로에서 `hasOwnProperty` 검사를 생략해 상속 프로토타입 키를 포함
