# 도구와 기록의 위치

이식 가능한 검증 도구는 패키지의 `../../tools/step-engine/`에 둡니다. 이식 중에는 적용 연구의 도구 안내에서 명령과 입력을 확인합니다. 브랜치의 최종 진입점과 태그 기준을 지정하는 환경 변수는 이식 후 `../../tools/step-engine/README.md`에 기록합니다.

[전반부 기록](../records/README.md)과 각 단계의 `records/inputs/`에 보고서와 작은 표를 보관합니다. [분류 원본](../archive/task/)에는 기존 테스트 판정의 근거가 있습니다. [모델](../../src/core/engine/assets/MODEL.md)은 점화식을 정의하고, [규모 검사](../../src/core/engine/__tests__/scale-table/)는 변경이 닿는 범위를 계수합니다. [교대 실행 벤치마크](../../bench/alternating/)에서 실행 시간과 메모리를 측정합니다.
