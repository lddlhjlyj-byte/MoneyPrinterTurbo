# 롱폼 자동 제작 (GPT 원고 -> 영상 초안)

## 쓰는 방법 (3단계)
1. `GPT지시문.md`를 GPT에 붙여넣고 원고를 받습니다.
2. 아래 주소를 열고, 파일 이름(예: `pdrn-01.md`)을 적은 뒤 원고를 붙여넣고 **Commit changes**를 누릅니다.
   https://github.com/lddlhjlyj-byte/MoneyPrinterTurbo/new/longform/longform/inbox
3. 저장소의 **Actions** 탭 -> `longform` 실행 -> 맨 아래 **Artifacts**에서 영상을 내려받습니다.

그다음 Claude에게 "롱폼 확인해줘"라고 하면 점검 결과를 읽고 고칠 점을 알려드립니다.

## 알아 둘 것
- 이 저장소는 **공개**입니다. 올린 원고는 누구나 볼 수 있습니다.
- 배경 영상(Pixabay)은 저장소 Secrets에 `PIXABAY_API_KEY`가 있어야 나옵니다. 없으면 단색 배경입니다.
- 원고 문구는 프로그램이 고치지 않습니다. 문제는 `10_verify/report.md`에 알리기만 합니다.
- 자동 업로드는 하지 않습니다. 영상은 14일 뒤 Artifacts에서 지워집니다.

## 폴더 (`projects/<파일이름>/`)
01_research 조사 · 02_topic 주제 · 03_plan 기획 (이 셋은 지금은 비어 있음)
04_script 원고 원본 · 05_narration 대사 · 06_voice 음성·자막 · 07_sound 효과음(아직 없음)
08_scene 장면 영상 · 09_video 완성본 · 10_verify 점검

## 도구와 상업 이용
- MeloTTS-Korean(음성): MIT. https://huggingface.co/myshell-ai/MeloTTS-Korean
- Pixabay(영상): Pixabay Content License. 올리기 전 현재 약관 확인 필요
- FFmpeg(합성), 나눔고딕(자막, OFL)
