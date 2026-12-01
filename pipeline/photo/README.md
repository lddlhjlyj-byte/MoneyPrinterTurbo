# 사진 쇼츠 자동 제작 (아이디어 → 대본 → 그림 → 영상)

유튜브 업로드·예약은 하지 않는다. 대본과 영상을 확인한 뒤 따로 예약한다.

## 쓰는 순서 (GitHub 웹)
1. **대본**: 저장소 위 `Actions` → 왼쪽 `photo-short` → `Run workflow` → step `script`, idea에 한 줄 → 초록 `Run workflow`
2. 끝난 실행을 눌러 Summary에서 대본과 '확인할 사실'을 읽는다. 영상 이름(name)이 나온다
3. **그림** (둘 중 하나)
   - 무료 자동: 저장소 Secrets에 `CF_ACCOUNT_ID`, `CF_API_TOKEN` 등록(최초 1회). 4번에서 자동 생성
   - 직접: `projects/<name>/07_video/image_prompts.md`를 제미나이에 붙여넣고, 받은 그림을 `07_video/inbox/`에 `Add file → Upload files`로 올림(4칸 한 장 또는 1~4 네 장)
4. **영상**: `Run workflow` → step `video`, name 입력 → `content/videos/<name>.mp4`

Claude에게 맡길 때는 `request.json`을 고쳐 push하면 같은 일이 실행된다.

## 자동으로 되는 것
대본 형식·숫자·금지어·글자 수 검사, AI 검수 1회, 기존 영상 중복 점검, 캐릭터 표정·동작, 구독 장면, 'AI 이미지' 표시, 음성·자막 싱크, 소리·길이 검사

## 자동으로 안 되는 것 (사람이 확인)
수치·효능의 사실 여부(AI가 적은 출처는 믿지 않는다), 말투의 자연스러움, 그림이 대사와 맞는지, 음성 발음

## 한도·라이선스
- 대본: OpenRouter 무료 모델(품질이 실행마다 다름)
- 그림: Cloudflare Workers AI 무료 하루 10,000 Neurons, 넘으면 오류(유료 플랜 아니면 과금 없음). 계산상 영상 1편(그림 4장) 약 430 → 하루 약 20편. **실제 생성은 아직 시험 전**
- 제미나이 API 이미지 생성은 무료 등급이 없음(2026-12-01 공식 가격표 확인)
- 음성 edge-tts의 수익화 이용 허락은 미확인
