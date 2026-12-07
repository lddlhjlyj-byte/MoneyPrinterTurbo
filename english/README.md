# english/ — 영어 제작용 HTML
- `index.html` : 전체 목록. 영상별 `<name>.html` 은 한국어 최종 대본 | 영어 대본 | 영어 화면 글자를 나란히 보여준다.
- `translations.json` : 영어 번역 원본(수정은 여기서). 수정 후 `python3 pipeline/export_english.py` 로 HTML 재생성.
- `template.html` : 새 영어 영상 대본 빈 양식.
- 영어 번역은 Claude가 작성했고 원어민 검수 전이다. 음성(영어 TTS)·폰트는 아직 정하지 않았다(상업 이용 라이선스 확인 필요).
