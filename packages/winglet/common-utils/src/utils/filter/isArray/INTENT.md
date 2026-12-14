# isArray — 배열 타입 가드

## Purpose

다른 실행 컨텍스트(iframe·vm)에서 넘어온 배열까지 포함해 값이 JavaScript `Array`인지 판별하고, `string | readonly Element[]` 입력에서도 요소 타입과 `readonly` 계약을 잃지 않는 `isArray`를 소유한다.

## Conventions

- 런타임 구현은 `Array.isArray` 별칭을 그대로 사용하고, 자체 duck-typing이나 `instanceof Array`로 대체하지 않는다.
- 타입 시그니처에 `<Element>(value: string | readonly Element[]): value is readonly Element[]` 오버로드를 `typeof Array.isArray`와 교차시켜 `readonly` 배열과 문자열 유니온의 분기 추론을 유지한다.

## Boundaries

### Always do

- `Array.isArray`를 직접 재사용해 realm 독립성과 네이티브 성능을 유지한다.
- `readonly` 배열 입력의 분기 좁히기 계약을 보존한다.

### Ask first

- `TypedArray`나 유사 배열 객체(`ArrayLike`)를 포함하도록 판별 범위를 넓히는 변경
- `string | readonly Element[]` 오버로드 제거 또는 시그니처 변경

### Never do

- `instanceof Array`로 교체해 cross-realm 배열 판별을 깨뜨리지 않는다.
- `length` 속성 유무로 판별하는 유사 배열 검사를 섞지 않는다.
