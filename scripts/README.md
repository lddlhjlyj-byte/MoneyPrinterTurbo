# scripts/ — 대본 보관 폴더
- `final/<name>.md` : 올렸거나 렌더링이 끝난 영상의 **최종 대본**(장면별 화면 글자·대사). `python3 pipeline/export_scripts.py` 가 자동 생성한다. `INDEX.md`가 전체 목록.
- `drafts/` : 사용자가 준 대본 중 아직 영상으로 만들지 않은 것(원문 그대로). 레티놀 "처음이라면" 2편 분할본(`retinol-first-1-two-rules`, `retinol-first-2-moisturize`)이 현재 최신, 4단계 통합본은 `_superseded`.
- 사용자 대본 원문(붙여넣은 그대로)은 `pipeline/photo/pasted/`에 따로 있다. 여기 `drafts/`는 그 사본이다.
- 규칙: 대본을 확정하거나 영상을 올릴 때마다 `export_scripts.py`를 돌려 갱신하고 커밋한다.
- 알려진 문제: `vaseline-cheek-care-v2`는 projects 폴더의 대본이 다른 영상(사무실 히터) 것으로 잘못 들어가 있어 실제 대본을 못 찾음("확인 필요").
