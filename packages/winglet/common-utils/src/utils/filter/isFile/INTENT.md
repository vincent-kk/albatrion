# isFile — File 환경 안전 타입 가드

## Purpose

Web API `File`이 없는 환경에서 예외를 던지지 않고, 전역 `File` 선언이 없는 소비자에서도 타입 검사가 깨지지 않으면서 `File` 인스턴스를 일반 `Blob`과 구분해 판별하는 `isFile`을 소유한다.

## Conventions

- 모듈 스코프에서 `globalThis.File`을 한 번만 캡처하고 `File !== undefined` 가드 뒤 형제 `isBlob` 결과와 `value instanceof File`을 결합한다.
- 반환 타입은 조건부 전역 추론(`FileValue`)을 사용해 `File` 전역 선언 유무에 맞춰 좁힌다.

## Boundaries

### Always do

- `File` 전역 생성자 부재 시 예외 없이 `false`를 반환한다.
- 일반 `Blob` 인스턴스에는 `false`를 반환해 `isBlob`과 구분한다.
- 전역 `File` 선언이 없는 TypeScript 소비자에서도 선언 파일 오류 없이 동작하게 유지한다.

### Ask first

- `isBlob` 선행 가드를 제거하거나 `FileValue` 조건부 타입 추론을 바꾸는 변경
- 매 호출 시 `globalThis.File`을 동적으로 조회하도록 바꾸는 변경

### Never do

- `undefined` 가드 없이 `instanceof File`을 실행해 미지원 환경에서 `ReferenceError`를 유발하지 않는다.
- 반환 타입에 bare `File`을 직접 노출해 DOM/Node18 소비자의 타입 검사를 깨뜨리지 않는다.
