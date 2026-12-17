# 전반부 기록

이 폴더는 외부 검증의 전반부 근거를 보존합니다. 보고서의 명령은 기록 당시 실행을 설명합니다. `EVIDENCE_ROOT`는 당시 자료 트리를 뜻합니다. 새 실행에는 [브랜치 검증 도구](../tools/LOCATIONS.md)를 사용합니다. 로그와 번들, 임시 파일의 이름은 근거의 출처를 설명합니다.

| 기록 | 내용 |
| --- | --- |
| [외부 재구축 이력](HISTORY-OUTSIDE.md) | 사본의 순서, 단위별 작업과 실행 결과입니다. |
| [정리 전 Git 참조 판정](GIT-REFS.md) | 브랜치와 Git 번들의 보존 근거입니다. |
| [원시 실행 자료 보존 판정](REMOVABLE.md) | 원본 위치의 자료와 가져온 판정 근거를 연결합니다. |
| [이식 확인 결과](MOVE-SUMMARY.md) | 고유 파일 수와 용량, 기준본 해시 검증, 공개 대상 검사 결과를 확인합니다. |
| [시드 전수 검사](seed-sweep-sp4r/REPORT.md) | 중간 사본에서 생성기 5종의 시드 1–96을 실행한 결과입니다. |
| [배열 관측](arr-events/REPORT.md) | 타입 불일치와 명시적 undefined의 차이를 축소 사례로 확인합니다. |
| [병합 관측](observe-122/REPORT.md) | 병합 이후 행의 계산값이 즉시 나타나는 사례입니다. |
| [판정 기준 변경](gates-def-4/CHANGES.md) | 참조 교체와 추가 조건 장면을 기록합니다. |
| [BR7](gates-br7/BR7-report.md) | 길이 0일 때 참조의 배열 원본을 고칩니다. |
| [BR8](gates-br8/BR8-report.md) | 객체 전체를 쓸 때 자기 키의 undefined를 유지합니다. |
| [BR9](gates-br9/BR9-report.md) | 예산 보고의 참가자를 기록합니다. |
| [SP4](gates-sp4/SP4-report.md) | 변경이 닿은 영역의 조건과 선택을 배치합니다. |
| [SP4R](gates-sp4r/SP4R-report.md) | 열거 가능한 출력 키의 존재를 확인합니다. |
| [SP4S](gates-sp4s/SP4S-report.md) | 게시한 자식 조회값을 수정하기 전에 복사합니다. |
| [최종 경과 시간](../steps/05-speed/records/inputs/time-sp4s/REPORT.md) | 시간 항목 18개와 남은 비율을 기록합니다. |
| [최종 통과표](../steps/05-speed/records/inputs/gates-sp4s/out/sp4s-pass-final.txt) | 경계 판정과 실패 행 3개를 확인합니다. |

입력 자료의 큰 표는 200킬로바이트 이내로 나눕니다. 각 부분에 같은 열 제목을 넣고 데이터 행을 모두 보존합니다. 해시로 표시된 값은 원래 자릿수 순서를 유지한 채 8자씩 끊어 적습니다.
