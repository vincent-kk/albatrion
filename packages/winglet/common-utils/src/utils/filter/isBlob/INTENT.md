# isBlob — Blob 환경 안전 타입 가드

## Purpose

Web API `Blob`이 없는 환경(구형 Node.js 등)에서 예외를 던지지 않고, DOM 전역 선언이 없는 소비자의 타입 검사까지 깨뜨리지 않는 `isBlob`을 소유한다.

## Conventions

- 모듈 스코프에서 `globalThis.Blob`을 한 번만 캡처해 두고 `Blob !== undefined` 가드 뒤 `instanceof Blob`으로 판별한다.
- 반환 타입은 조건부 전역 추론(`BlobValue`)을 사용해 `Blob` 전역 선언 유무에 맞춰 좁힌다.

## Boundaries

### Always do

- `Blob` 전역 생성자 부재 시 예외 없이 `false`를 반환한다.
- 전역 `Blob` 선언이 없는 TypeScript 소비자(ES2022 전용 등)도 선언 파일을 오류 없이 읽을 수 있게 유지한다.

### Ask first

- `File`(Blob 하위 클래스)을 `isBlob` 판정에서 제외하거나 `BlobValue` 타입 추론을 바꾸는 변경
- 매 호출 시 `globalThis.Blob`을 동적으로 조회하도록 바꾸는 변경

### Never do

- `undefined` 가드 없이 `instanceof Blob`을 실행해 미지원 환경에서 `ReferenceError`를 유발하지 않는다.
- 반환 타입에 bare `Blob`을 직접 노출해 DOM 타입이 없는 소비자의 컴파일을 깨뜨리지 않는다.
