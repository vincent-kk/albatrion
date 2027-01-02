# countObjectKey — own 열거 가능 키 개수

## Purpose

`Object.keys(object).length`와 같은 own 열거 가능 속성 개수를 중간 배열 할당 없이 계산하는 경계를 소유한다.

## Conventions

- `for...in` 순회에 `libs/hasOwnProperty` 가드를 적용해 null 프로토타입 객체나 `hasOwnProperty`가 가려진 객체에서도 안전하게 own 속성만 센다.
- 상속 속성·비열거 속성·심볼 속성은 제외한다.

## Boundaries

### Always do

- own 속성 판별에 `libs/hasOwnProperty`를 사용해 `Object.prototype` 메서드 유무에 의존하지 않는다.
- 중간 배열 생성 없이 카운트한다.

### Ask first

- 상속 속성을 포함하거나 심볼 키까지 세도록 범위를 바꾸는 변경

### Never do

- `object.hasOwnProperty(key)`를 직접 호출해 `Object.create(null)`이나 `__proto__`/`hasOwnProperty` 덮어쓰기 입력에서 `TypeError`를 일으키지 않는다.
