# 쇼츠 파이프라인 작업 노트

새 세션을 시작하면 이 파일을 먼저 읽는다. 세션이 끝날 때마다 아래 "진행 기록"에 추가한다.

## 목표
- AI로 쇼츠/릴스/틱톡 영상을 대량 생산하는 파이프라인 구축 (무료 우선)
- 도구: MoneyPrinterTurbo(v1.3.9) 포크를 Colab에서 실행

## 계정·저장소 (2026-11-06 변경)
- GitHub 계정: `lddlhjlyj-byte` (구글 로그인으로 생성)
- 저장소: `lddlhjlyj-byte/MoneyPrinterTurbo` (harry0703 원본의 포크, main만 복사)
- Claude GitHub 커넥터: `lddlhjlyj-byte`로 연결 완료, 저장소 접근 "모든 저장소"
- Colab 설치 셀(칸 1-A)의 `git clone` 주소는 이 포크로 바뀌어 있음

## 환경 설정 (확인된 값)
- 영상 소스: **Pixabay** (Pexels 키 발급이 중단되어 변경). 코드에서 소스를 지정하지 않으면 Pexels로 돌아 실패한다
- LLM: OpenRouter, 모델 `nvidia/nemotron-3.5-super-vl:free`
- 음성: `ko-KR-SunHiNeural-Female` (코드에서 지정하지 않으면 `Invalid voice ''` 오류)
- 클립 길이: 8초 (WebUI는 접속할 때마다 3으로 돌아가 있었음)
- 자막 위치: custom 62 (플랫폼 제목·버튼 영역을 피하려는 값)
- 한글 폰트: **한글 자막이 영상에 나오지 않음(2026-11-07 사용자가 영상 확인).** 원인 확인: 기본값 `STHeitiMedium.ttc`를 포함해 `resource/fonts`의 폰트 9개 모두 한글 글자 0/14 지원. 폰트는 `resource/fonts` 안의 파일만 쓸 수 있어서 시스템에 설치된 NanumGothicBold.ttf는 쓰이지 않음 → 한글 폰트 파일을 `resource/fonts`로 복사하고 `font_name`을 코드에서 지정해야 함(수정안은 아래 셀, Colab 실행 확인 전)

## 실행 방법
1. Colab에서 설치 셀(칸 1-A) 실행. 패키지는 `uv` 환경에 설치되므로 일반 파이썬이 아닌 `uv run python`으로 실행해야 한다
2. 일괄 생성 셀의 `TOPICS`에 주제를 추가하고 셀 하나를 실행
3. 결과 영상은 구글 드라이브 `MyDrive/shorts_output`에 저장됨. "저장:" 줄과 폴더 파일로 성공을 판단
4. 웹 화면(WebUI)은 cloudflared 터널 셀로 접속하는 테스트용. 자동화에는 쓰지 않음

## 올인원 셀 (2026-11-07 — 설치·키·폰트·생성을 셀 하나로. Colab 실행은 확인 전)
- 준비(최초 1회): Colab 왼쪽 열쇠 아이콘(보안 비밀)에 `PIXABAY_API_KEY`, `OPENROUTER_API_KEY` 저장 + "노트북 액세스" 켜기. 키는 코드·이 파일에 적지 않는다
- 매일: 이 셀을 붙여넣고 `TOPICS`만 바꿔 실행. 런타임이 초기화돼도 같은 셀이 설치부터 다시 한다
- 확인됨(샌드박스): 셀 문법, config.example.toml 치환 4개 항목이 각각 1회 일치하고 TOML로 정상 해석됨
- 확인됨(Colab 실행): `uv sync --frozen` 설치, 보안 비밀 읽기, 폰트 복사·적용, 영상 생성·드라이브 저장
- 미확인: 영상 속 한글 자막이 실제로 보이는지
```python
import re, shutil, subprocess, textwrap
from pathlib import Path
from google.colab import drive, userdata

# ===== 여기만 수정 =====
TOPICS = [
    {
        "subject": "코엔자임Q10 올바르게 먹는 법 4가지",
        "script": """코엔자임Q10, 공복에 드시나요?
그렇게 드시면 흡수가 떨어집니다
영양제 병을 열기 전에 확인하세요
올바르게 먹는 법 네 가지입니다
하나, 식사 직후에 드세요
아침 식탁의 계란과 함께 삼킵니다
둘, 지방이 있는 음식과 함께
아보카도와 올리브유가 좋습니다
셋, 매일 같은 시간에 드세요
알람 시계를 식탁 옆에 두세요
넷, 복용 중인 약을 확인하세요
약사에게 약 목록을 보여주세요
기억하세요, 식사와 지방이 핵심입니다
식사 직후 물 한 컵과 함께 드세요
오늘 한 가지만 실천해 보세요
도움이 됐다면 팔로우 해주세요""",
        "terms": "supplement bottle, woman taking pill, breakfast table, fried eggs, avocado, olive oil, glass of water, alarm clock, pharmacist, capsules in hand",
    },
]
CLIP_SECONDS = 6
SUBTITLE_POS = 62.0
VOICE = "ko-KR-SunHiNeural-Female"
VIDEO_SOURCE = "pixabay"
FONT = "NanumGothicBold.ttf"
LLM_MODEL = "nvidia/nemotron-3.5-super-vl:free"
# =======================
FORK = "https://github.com/lddlhjlyj-byte/MoneyPrinterTurbo"
REPO = Path("/content/MoneyPrinterTurbo")


def sh(cmd, cwd=None):
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout[-2000:], r.stderr[-2000:])
        raise SystemExit(f"실패: {cmd}")
    return r


def secret(name):
    try:
        return userdata.get(name)
    except Exception:
        raise SystemExit(f"왼쪽 열쇠 아이콘(보안 비밀)에 {name} 을 저장하고 '노트북 액세스'를 켜세요")


pixabay_key = secret("PIXABAY_API_KEY")
openrouter_key = secret("OPENROUTER_API_KEY")

print("1/4 설치 확인...")
if not REPO.exists():
    sh(f"git clone --depth 1 {FORK} {REPO}")
if not (REPO / ".venv").exists():
    sh("pip install -q uv")
    sh("uv sync --frozen", cwd=REPO)

print("2/4 설정 파일 작성...")
cfg = (REPO / "config.example.toml").read_text(encoding="utf-8")
for pattern, value in [
    (r'^pixabay_api_keys = \[\]', f'pixabay_api_keys = ["{pixabay_key}"]'),
    (r'^llm_provider = ".*"', 'llm_provider = "openrouter"'),
    (r'^openrouter_api_key = ""', f'openrouter_api_key = "{openrouter_key}"'),
    (r'^openrouter_model_name = ""', f'openrouter_model_name = "{LLM_MODEL}"'),
]:
    cfg, n = re.subn(pattern, lambda m: value, cfg, count=1, flags=re.M)
    assert n == 1, f"설정 항목을 찾지 못함: {pattern}"
(REPO / "config.toml").write_text(cfg, encoding="utf-8")

print("3/4 한글 폰트 준비...")
sh("apt-get install -y -qq fonts-nanum")
src = next(Path("/usr/share/fonts").rglob(FONT), None)
assert src, "한글 폰트를 찾지 못했습니다"
shutil.copy(src, REPO / "resource" / "fonts" / FONT)

drive.mount("/content/drive")
OUT = Path("/content/drive/MyDrive/shorts_output")
OUT.mkdir(parents=True, exist_ok=True)

script = textwrap.dedent(f'''
import sys, uuid, shutil
from pathlib import Path
sys.path.insert(0, "{REPO}")
from app.config import config
from app.models.schema import VideoParams
from app.services import task as tm

TOPICS = {TOPICS!r}
OUT = Path("{OUT}")
for i, t in enumerate(TOPICS, 1):
    print(f"[{{i}}/{{len(TOPICS)}}] {{t['subject']}} 생성 중...")
    params = VideoParams(video_subject=t["subject"], video_language="ko",
                         video_script=t["script"], video_terms=t["terms"],
                         video_concat_mode="sequential",
                         voice_name="{VOICE}", font_name="{FONT}",
                         video_source="{VIDEO_SOURCE}",
                         video_clip_duration={CLIP_SECONDS},
                         subtitle_position="custom", custom_position={SUBTITLE_POS})
    result = tm.start(task_id=str(uuid.uuid4()), params=params)
    vids = (result or {{}}).get("videos", [])
    if not vids:
        print("   실패: 영상이 만들어지지 않았습니다")
    for v in vids:
        dst = OUT / f"{{i}}_{{Path(v).parent.name}}.mp4"
        shutil.copy(v, dst)
        print("   저장:", dst)
''')
Path("/content/run_batch.py").write_text(script, encoding="utf-8")

print("4/4 영상 생성 중... (약 7분, 주제당)")
r = subprocess.run(f"cd {REPO} && uv run python /content/run_batch.py",
                   shell=True, capture_output=True, text=True)
print(r.stdout[-3000:])
print(r.stderr[-3000:])
```

## 알려진 사항
- 영상 1개 렌더링에 약 7분 걸림 (Colab 무료 환경). 주제를 여러 개 넣으면 개수만큼 늘어남
- Colab 런타임이 끊기면 `/content` 안의 파일과 설정 수정이 사라짐. 영상은 드라이브에 저장되므로 유지됨
- API 키는 이 파일에 적지 않는다

## 아직 못 한 것 / 미확인
- 한글 폰트 수정 후 영상에서 한글 자막·위치(62%)가 나오는지 확인 전
- 사용자 평가: 발성은 정확한 편이나 영상 완성도가 높아 보이지 않음(구체 원인은 아직 파악 전)
- 하이퍼프레임 트랙: 아래 "하이퍼프레임" 섹션 참고. 음성 연동, 일괄 생성, Colab 실행은 미확인
- 스톡 영상 매칭용 대본 규칙(한 줄 15~20자, 시각적 명사/동사)을 일괄 생성 셀에 연결하는 작업

## 하이퍼프레임 (HyperFrames) — 이전 세션 기록을 2026-11-06에 복구
- 역할 구분: MoneyPrinterTurbo = 스톡영상+음성+자막 쇼츠(수량 트랙) / 하이퍼프레임 = 글자·숫자·도형 애니메이션 카드 영상(품질 트랙, "먹는 법 4가지" 같은 정보 카드형에 적합)
- 정체: HeyGen의 무료 오픈소스(Apache 2.0). HTML에 시간·애니메이션 속성을 붙여 MP4로 렌더링. 필요 환경: Node.js 22 이상 + FFmpeg(+Chrome)
- Claude 연동: `claude plugin install hyperframes@hyperframes`, `npx skills add heygen-com/hyperframes`
- 이전 세션 결과: Claude 샌드박스에서 코큐텐 정보카드 24초(1080×1920, 30fps) MP4 렌더링 성공, 한글 깨짐 없음(확인한 프레임은 2장뿐), 렌더 약 26초
- 걸렸던 문제: 한글 폰트는 `@font-face`로 파일을 직접 지정해야 함 / 렌더 브라우저(Chromium) 경로 별도 지정 / GSAP는 CDN 대신 프로젝트에 파일로 넣어야 렌더됨(샌드박스 CDN 차단 탓일 수 있음)
- 미확인: 음성(TTS)·자막 싱크 연동(샘플은 무음), 무료 Colab에서 실행 가능 여부, 조회수 효과
- 결정 대기: ① edge TTS 음성 입히기 ② 대본 10개 → 영상 10개 일괄 생성 구조로 변환 중 어느 쪽으로 갈지
- 원테이크(OneTake AI)는 무료 플랜 없음(월 $92~), 대본→영상 도구 아님, API 미확인이라 제외

## 리모션 (Remotion) — 2026-11-07 추가
- 정체: React로 영상을 코딩해 MP4로 렌더링하는 도구. 개인·3인 이하 팀은 무료(설치 시 안내 문구 기준)
- 만든 것: `shorts-video` 프로젝트(저장소 밖, 사용자에게 zip으로 전달). 1080×1920, 30fps
  - `Shorts` 합성: `src/script.json`(줄별 text/clip/seconds)의 스톡 영상 + 자막 → MP4
  - `Captioned` 합성: `public/input.mp4` + `captions.json` 또는 `.srt` → 자막 번인(말하는 단어 노란색 강조)
  - `npm run transcribe`: 로컬 Whisper(small, 한국어)로 captions.json 생성
- 확인됨(샌드박스): 두 합성 모두 전체 렌더링 성공(Shorts 9초, Captioned 5초, h264 1080×1920), 한글 자막 깨짐 없음, 테스트 프레임 눈으로 확인
- 걸렸던 문제: 샌드박스에서 Remotion 자체 Chrome 다운로드와 Google Fonts가 차단됨 → 시스템 Chrome(`--browser-executable`) 지정, 한글 폰트는 설치 폰트 목록(Noto Sans KR → Noto Sans CJK KR → 맑은 고딕 → Apple SD Gothic Neo)으로 지정
- 미확인: `npm run transcribe`(Whisper 설치·다운로드가 샌드박스에서 막힘), 음성(TTS) 없음, 스톡 영상 자동 검색·일괄 생성 없음(테스트 영상은 색상 패턴), 사용자 PC·Colab에서의 실행
- 역할 겹침: 스톡+음성+자막 자동 생성은 MoneyPrinterTurbo가 이미 동작. 리모션 `Captioned`은 Vrew/CapCut 등으로 만든 영상에 자막만 입히는 용도

## 영상 제작 스킬 지도 (2026-11-09 검색 결과, 설명문 기준 — 내용 직접 열어보기 전)
- 켜져 있음·직접 사용: infomed-shorts-script(후킹 대본 16줄+영어 키워드), shorts-script-stockmatch, Remotion 플러그인(create/markup/captions/render/studio/multimedia/docs), video-making(렌더링 원칙), AI YouTube OS(daily/new-channel/preflight/channel-operations), image-generation, zizi-skills(design-assets/design-guide/orchestration), marketing(content-creation·seo-audit)
- 켜면 쓸 수 있음(꺼져 있음, 스킬만 있고 외부 서비스 불필요로 보임): Social Media Skills(106개: hook-writer·short-form-video-script·youtube-shorts·thumbnail-design·hashtag-strategy·batch-content-plan·platform-specs-and-validation 등), video-shotcraft(Remotion 연출), ffmpeg-llm
- 별도 계정·크레딧이 필요해 보임(무료 우선 원칙과 충돌, 비용 미확인): ManyMotions 계열, Abracadabrax 계열, Arcads, CreativeClaw, CellCog
- 연결돼 있음: Google Drive, Metricool(예약 게시 도구 있음, 플랜 제한 미확인), Zapier
- 비어 있는 단계: 음성(TTS)은 스킬 없음 → scripts/tts.py(edge-tts)로 대체

## 외부 자동화 후보 (2026-11-09 검색, README 요약만 확인 — 실제 실행 전)
- rushindrasinha/youtube-shorts-pipeline (MIT, 별 약 2.3k): 주제→대본→음성→자막→ffmpeg→YouTube 업로드. Edge TTS·Ollama 무료. `--lang ko` 옵션 있으나 한글 음성·자막 품질 미확인. TikTok/Reels 업로드·예약 배치는 v3.1 예정(미출시)
- gyoridavid/short-video-maker (MIT, 별 1.3k): MCP+REST, Docker. 영어만 지원(Kokoro) → 한국어 부적합
- Chamanrajragu/purffle-shorts: 별 14개, 검증 부족
- 목록: sasharun/awesome-faceless, AbdullahNaveed/ai-shorts-generator, SaarD00/AI-Youtube-Shorts-Generator (내용 미확인)
- 꺼져 있는 플러그인: IT Reelsmaker(talking-head 편집용), BlitzReels, TubeAlfred YouTube(읽기 전용 분석), vidIQ(커넥터). 요금 미확인. 켜는 것은 사용자가 직접
- 다음 후보 작업: youtube-shorts-pipeline 포크 → 한국어 영상 1개 생성 → 눈으로 확인 후 InfoCard 방식과 비교

## 진행 기록
- 2026-11-07 밤: 사용자 요청 — "머리 크고 몸통 없음, 짧은 다리·팔, 눈썹·코 없음, 눈이 얼굴의 1/3인 귀여운 캐릭터가 설명하는 영상". 오리지널 캐릭터를 SVG로 설계해 `InfoCard`에 적용(`src/Character.tsx`: 노란 얼굴, 눈 깜빡임·통통 튀기·장면별 팔 제스처, 음성 크기에 맞춘 입 움직임). 샌드박스에서 35초 mp4 렌더링 후 출력 파일에서 프레임을 뽑아 눈으로 확인. 합성 테스트 음성으로 입 연동 경로 동작 확인. 실제 한국어 음성·사용자 평가는 확인 전
- 2026-11-07 밤: 사용자 지적 — 애니메이션 형태를 먼저 물었는데 MPT를 우선으로 잡은 것은 잘못. **방향 수정: 애니메이션 정보카드(Remotion `InfoCard`)를 주력, MPT 스톡영상은 보조.** 근거: 정보카드형 주제는 스톡 매칭 문제(연관성)가 없음. `src/cards.json`(장면 JSON)으로 대본 N개→영상 N개 구조. 샌드박스에서 35초 mp4 렌더링·프레임 눈으로 확인(한글 정상, 음성 없음). 음성은 `scripts/tts.py`(edge-tts, 샌드박스는 인터넷 차단으로 실행 못 함, 문법만 확인). 사용자 PC·Colab 실행 확인 전
- 2026-11-07 밤: 사용자 평가 — 후킹 없음, 영상과 내용 연관성 낮음, 허접함. 원인: 주제만 넘겨 무료 LLM이 대본·검색어를 자동 생성함(사용자의 infomed-shorts-script 스킬 미사용). MPT는 `video_script`·`video_terms`를 직접 받으면 그대로 사용(코드 확인) → 셀을 대본·영어 키워드 직접 입력 방식으로 변경, `sequential`(순서대로 배치)·클립 6초 적용. Colab 실행·결과 확인 전
- 리모션·하이퍼프레임·모션그래픽은 MPT 영상에 아직 연결되지 않음(별도 샘플만 존재)
- 2026-11-07: 올인원 셀 Colab 실행 성공(1/4~4/4 통과, 폰트 NanumGothicBold 적용 로그 확인, 최종 렌더 약 5분, 드라이브 shorts_output에 21MB mp4 저장 확인). 영상 속 한글 자막 표시 여부는 사용자 확인 전
- 2026-11-07: 매일 반복 설정을 없애려고 올인원 셀 작성(보안 비밀로 키 읽기). Colab 실행 확인 전
- 2026-11-07: 드라이브 영상 확인 결과 한글 자막 미표시. 원인(번들 폰트 전부 한글 미지원)과 수정 셀 정리, 수정 후 실행은 확인 전
- 2026-11-07: 리모션 템플릿(Shorts, Captioned) 제작·샌드박스 전체 렌더링 확인. MoneyPrinterTurbo 결과 영상의 자막·폰트 확인은 아직 전
- 2026-11-06: GitHub 계정을 `lddlhjlyj-byte`로 전환, 포크 생성, Colab 일괄 생성 셀로 영상 1개 생성해 드라이브 저장까지 확인
- 2026-11-09: InfoCard(shorts-video/)와 워크플로 `.github/workflows/infocard.yml`을 포크에 추가. GitHub Actions 수동 실행 1회 성공(약 2분 30초): edge-tts 음성 8장면 생성(장면 길이 3.5~8초, 총 49.5초=1485프레임), Remotion 렌더링 성공, 산출물 6.0MB(Artifacts의 `infocard`). 샌드박스에서는 산출물 다운로드가 막혀 영상·음성 품질·한글 폰트는 아직 눈/귀로 확인 못 함. 실행 방법: Actions 탭 → infocard-video → Run workflow
- 2026-11-09: 워크플로가 실행 후 장면 사진 10장+probe를 저장소 verify/ 폴더에 자동 커밋하도록 변경(권한 contents: write). 2차 실행 성공: 1080x1920, h264+aac, 49.5초. verify 사진으로 한글 정상 렌더링 확인, 캐릭터 입 모양이 장면마다 다르게 나옴. 실제 음질·싱크는 귀로 확인 전. audio.txt(음량)는 로그 레벨 문제로 빈 파일
- 2026-11-09: 사용자 피드백 반영(흰 가운 캐릭터, 대본 전면 개정: Q10 지용성 원리 장면 추가·항응고제/스타틴 상담, 후킹 '공복에 Q10? 흡수가 떨어집니다', 장면별 동작: 점프해 자막 끌어내림/솟아오름/회전/쿵/땅으로 꺼짐). 의학 내용은 일부만 출처 확인(지용성·식사와 흡수는 리뷰 논문 제목만 확인, 와파린 상호작용은 PubMed 초록 직접 열람 실패 → 게시 전 확인 필요)
- 2026-11-09: 개정판 Actions 실행 성공(run 42543670615): 한국어 음성 포함 78.5초(1080x1920, h264+aac). 장면별 음성 길이: hook 8, why 8.5, title 4.5, item 8/9.5/8/14.5, summary 10.5, outro 7초 → 쇼츠로는 긴 편(항목4·요약 단축 필요). verify 사진으로 한글·가운·장면 배치 확인, 입 모양은 실제 음성에 맞춰 열림/닫힘이 달라짐. 목소리·움직임 느낌은 사용자 확인 전
- 2026-11-09: 사용자 피드백(음성·움직임 좋음) → 팔을 머리 옆에서 가운 옆구리로 이동, 팔 올림 각도 조정, 코믹 요소 추가(착지 별 폭발, 불안 장면 땀방울). 결과 영상은 video 브랜치 infocard.mp4(raw 링크)로 받음. 코믹 방향은 사용자에게 문제없다고 답함, 추가 요소(표정 변화 등)는 반응 보고 결정
- 2026-11-09: 방향 확정(사용자 진술): 채널 주제는 최신 의료 시술·화장품 사용방법. 코큐텐 영상은 테스트용. 유튜브 채널 생성 중(고급 기능 접근은 '기록 쌓기' 선택 권유), 기존 테스트 쇼츠는 비공개 처리. 정책 확인 사항: 템플릿형 대량 생산·건강 조언 AI 페르소나는 수익 창출 제외 위험, 신규 YPP 기준은 2027-02-01부터 상향(8,000시간 또는 쇼츠 2,000만 조회, 구독 1,000). 병원 계정이면 의료광고 규정 확인 필요
- 2026-11-09: 수분앰플 대본 1호(content/ampoule-01.md)를 InfoCard 장면(hook/why/title/item×4/summary/outro)으로 변환해 src/cards.json에 적용(코큐텐판은 cards.q10.json 보관). 병 아이콘(why kind=bottle), 밝은 마무리 동작(item worry:false) 추가. 의학 근거는 뷰티 매체 수준만 확인(게시 전 확인 필요)
- 2026-11-09: 채널 프로필(800x800)·배너(2560x1440) 초안 제작(content/channel/, Remotion Still: Profile/Banner). 채널명 후보 '노랑이 스킨랩'(미확정). 유튜브 계정 유형(브랜드/개인) 확인은 Studio 설정>권한 화면으로. 배너 규격은 블로그 기준(공식 문서 미확인): 권장 2560x1440, 최소 2048x1152, 안전 영역 1235x338, 6MB 이하
- 2026-11-09: 유튜브 채널 설정 완료(이름 '노랑이 스킨랩', 핸들 @noranglab, 프로필·배너 적용, 설명란 문구 적용). 첫 영상(수분앰플 4단계, 66초)을 2026-11-10 18:00 KST 예약 업로드로 설정(사용자 진술). 제목: '앰플 바르는 순서 4단계 (물기, 얇게, 누르기, 크림)'. 연령 제한 없음, 카드·최종 화면 미설정. 업로드 후 24~48시간 뒤 반응 확인 예정. 의학 근거는 뷰티 매체 수준(미확정)
- 2026-11-10: 세션 정리. 다음 할 일: ①첫 영상(수분앰플) 11-10 18:00 예약 업로드 결과 확인 ②두 번째 영상 주제 '선크림 제대로 바르는 법' 후보(근거로 AAD 공식 페이지 확인 필요 — 이 환경에서 aad.org fetch는 차단되어 못 읽음, 검색 결과만 확인) ③두 번째 영상으로 Metricool 예약 시험(무료 플랜 월 20개 게시, 쇼츠 예약은 도움말상 가능, 커넥터로 예약 게시가 되는지·URL로 영상 첨부가 되는지는 미확인, 시험 전 사용자 허락 필요) ④InfoCard 코믹 요소 추가 여부는 사용자 반응 후 결정 ⑤Humanizer 계열 플러그인은 한국어 지원 미확인, 대본에 기준만 적용 예정. 현재 cards.json=수분앰플판, cards.q10.json=코큐텐판
- 2026-11-10: 영상 2(선크림)를 사용자가 붙여준 대본(UVA/UVB, SPF30·PA+++, 15분 전·2시간마다, 실내·흐린 날)으로 cards.json에 적용(수분앰플판은 cards.ampoule.json 보관). 진행 막대를 항목 수에 맞게 동적화, why kind=sun 아이콘 추가. Actions 실행 성공(run 42714313742): 1080x1920, h264+aac, 58초, video 브랜치 infocard.mp4. 음성·움직임은 사용자 확인 전. 출처 미확인: PA+++ 이상, 창문 통과 UVA, UVA 광노화(게시 전 확인 필요). 확인된 것: SPF30+·15분 전·2시간마다·충분한 양(AAD/FDA/식약처)
- 2026-11-10: 렌더링 도구 검토: 현행 Remotion 유지. 대안 HyperFrames(HeyGen, Apache 2.0, HTML+GSAP, 단일 머신 렌더링)는 라이선스 부담이 생길 때 검토. Revideo는 라이선스·유지보수 미확인. 'Rhea'는 정체 미확인. HyperFrames 한글·품질은 직접 시험 전
- 2026-11-10: 사용자 확인 후 영상 2(선크림 58초) 최종본을 content/videos/sunscreen-01.mp4로 보관(video 브랜치는 다음 렌더링 때 덮어써짐). 영상 3 '선크림 세안' 대본(사용자 제공: 워터프루프→오일·밤, 일반→순한 세안, 과한 세안 주의)을 cards.json에 적용(영상2판은 cards.sunscreen.json), 마무리 문구 '인포뷰티'→'노랑이 스킨랩'으로 변경. Actions 렌더링 예정. 출처 미확인: 워터프루프는 오일·밤 권장, 일반 선크림은 순한 세안 충분, 과한 세안·피부 장벽(게시 전 확인 필요). 참고: FDA는 'waterproof' 표기를 쓰지 않고 'water resistant'로 안내(AAD 확인)
- 2026-11-10: 메트리쿨 연결 유튜브 채널 ID UChZyHxpFMZcybO0AYRlkVfQ가 '노랑이 스킨랩'인지 미확인(사용자가 스튜디오 채널 ID 확인 예정). 확인 전 게시 안 함
- 2026-11-10: 포크 저장소의 Actions가 비활성화됨(워크플로 실행 시 422 'Actions has been disabled'). 샌드박스에서는 활성화 불가(프록시 차단) → 사용자가 GitHub Settings > Actions > General에서 켜야 영상 3 렌더링 가능. 원인은 미확인
- 2026-11-11: 사용자가 Settings > Actions > General에서 Actions를 켬(사용자 진술). infocard.yml에 push 트리거 추가(shorts-video/src/cards.json 또는 워크플로 파일 변경 시 main 푸시로 자동 렌더링). 푸시 완료, 영상 3(선크림 세안) 렌더링 시작 여부·결과는 이 환경에서 Actions API가 막혀 확인 못 함 → 사용자가 Actions 탭에서 확인. 대본의 '워터프루프' 내레이션은 FDA 표기(water resistant)와 달라 변경 여부 사용자 답변 대기
- 2026-11-11: 사용자 결정(진술): 영상 3 내레이션의 '워터프루프' 표기는 그대로 유지(FDA는 water resistant 표기 안내). 대본 수정 없음
- 2026-11-11: 영상 3(선크림 세안) 렌더링 성공(52초, 1080x1920, h264+aac; 실패 원인은 영상보다 긴 시각의 확인용 사진 추출로 추정, 수정 후 성공). 영상은 content/videos/sunscreen-02-cleansing.mp4로 보관. 썸네일: Remotion Still `Thumbnail`(1080x1920, cards.json 후킹 문구 사용)을 추가해 content/thumbnails/sunscreen-02-cleansing.png 생성(출력 이미지 눈으로 확인). 명령: `cd shorts-video && npx remotion still Thumbnail ../content/thumbnails/<이름>.png`. Metricool 쇼츠 썸네일 지정은 인증 채널·쇼츠 썸네일 허용 계정만 가능(도구 설명 기준, 시험 전). 예약 업로드(날짜·시간)는 사용자 답변 대기. 유튜브 자동 업로드는 아직 연결 안 됨(렌더링까지만 자동)
- 2026-11-11 20:07: 사용자 지정(진술) 채널 ID UChZyHxpFMZcybO0AYRlkVfQ = Metricool 연결 채널과 일치. 영상 3을 Metricool로 2026-11-11 20:10 KST 공개 쇼츠 예약(post id 424283655, 상태 PENDING). 영상·썸네일 URL(GitHub raw)이 Metricool 저장소로 수집된 것은 응답에서 확인. 실제 유튜브 게시·썸네일 적용 여부는 20:10 이후 확인 전. 제목 '선크림, 제대로 지우고 계신가요? (워터프루프 클렌징)', AI 생성 표시 켬, 아동용 아님
- 2026-11-11 밤: 사용자 요청 4가지 반영(겨울 피부 건조 대본으로 영상 4 제작). ① 동작 다양화: choreo.ts에 shiver/tilt/sway/hop3/nod 추가, 장면별 `move`(run/rise/spinJump/tremble/bounce/shiver/tilt/sway/hop3/nod)와 `gesture`(both/cheer/shy 추가) 지정 가능. ② 장면 연관 그림: Icons.tsx 신규(눈송이·난방기·갈라진 피부·수도꼭지·보습제·가습기·잔주름/들뜸/당김, 눈 내리는 배경 `deco:"snow"`), item 장면 `icon`, why 장면 `kind:"winter"`, 새 장면 `signs`. ③ 파일명: cards.json 최상단 `name`(영문 짧은 이름)·`title`(유튜브 제목)을 두고, 워크플로가 content/videos/<name>.mp4, content/thumbnails/<name>.png로 자동 보관(덮어쓰기 방지), 푸시 전 git pull --rebase 추가. 선크림 세안판은 cards.sunscreen-cleansing.json로 보관. ④ 확인: 샌드박스에서 장면별 정지 화면 10장을 눈으로 확인(글자 넘침·겹침 없음, 아이콘 표시 정상). 움직임(애니메이션)과 음성 싱크는 영상 전체를 재생해 보지 못했고 사용자 확인 전. 의학 문구는 사용자 제공 대본 그대로(출처 확인 안 함)
- 2026-11-11 21:50: 사용자 요구(필수 기록) — 장면 내용에 맞춰 캐릭터의 움직임과 표정을 바꾼다. 영상 4(winter-dry-skin) 장면별 지정: hook=기본 점프·자막 끌어내림(+눈), why=move shiver·gesture shy(+눈), signs=move tilt·gesture pointR, title=기본 쾅 내리꽂기, item1 수도꼭지=hop3·both, item2 보습제=sway·both, item3 성분=spinJump·pointL, item4 가습기=rise·cheer, summary=기본 4번 점프(count), outro=기본 점프·회전(wave, +눈). 표정은 아직 장면별로 바꾸지 못함(구현된 것은 hook의 놀람 표정·땀방울·입 모양뿐) → 표정 변형 추가는 미구현 상태
- 2026-11-11 21:50: 영상 4 푸시(21:33) 후 17분이 지나도 Actions의 결과 커밋이 main에 없음 → 실행이 실패했을 가능성 높음(실행 상태는 이 환경에서 확인 불가). 추정 원인: 새로 추가한 `git pull --rebase`가 tts.py가 수정한 cards.json(미커밋 변경) 때문에 거부됨. `--autostash`로 수정해 재푸시(추정이며 사용자가 Actions 화면으로 확인해야 함)
- 2026-11-12: 역할 분리 파이프라인 도입(pipeline/README.md, pipeline/roles/1~5, 영상별 기록 content/briefs/<name>.md). 영상 4 후킹을 "겨울 거울 앞, 잔주름 더 보이나요? / 챙길 건 4가지뿐"으로 교체(사용자 지적: 후킹·스크립트 약함). 별도 에이전트 검수 결과 반영(글자 한도 4건 수정, 단정 문구 완화, 요약 음성 수정, 제스처 중복 변경). 미반영: 후킹 화면에 거울 그림 없음, 장면별 표정 변형 미구현. 예약: 2026-11-13 15:00 KST 사용자 지정, 최종 렌더링 확인 후 Metricool로 예약 예정(예약 전)
- 2026-11-12: 1차 재렌더링 65초(후킹 장면 7초 이상, 요약 12초 → 늘어짐). 후킹을 한 문장(약 3~4초)으로 줄이고 요약 음성을 단축해 재푸시. 2차 길이·화면은 확인 전
- 2026-11-12 09:37: winter-dry-skin 2차 렌더링 60.5초 확인 후 2026-11-13 15:00 KST 공개 쇼츠 예약(Metricool post id 425127626, PENDING). 제목 '겨울만 되면 피부가 갑자기 늙어 보이는 이유'. 게시 여부는 11-13 15시 이후 getScheduledPosts로 확인 예정(예약 상태는 이 환경에서 11-13 이후 확인 필요)
- 2026-11-12: 지피티용 지시문 pipeline/gpt-prompt.md 추가(지피티가 cards.json 형식으로 대본 출력). GPT→자동 수신은 불가(API는 유료, 공유 링크 읽기는 미시험)이므로 붙여넣기 방식. 지시문대로 지피티가 실제로 올바른 JSON을 내는지는 시험 전
- 2026-11-12: 영상 5(salmon-repair-cream-guide) — 사용자가 지피티에서 받은 cards.json을 붙여넣음. Claude가 title 중복 표기·글자 한도 4건·아이콘 불일치 교정, patch(패치 테스트) 아이콘 추가, 동작 지정(item: nod/run/tilt/tremble), 별도 에이전트 검수. 미반영: 후킹 그림 없음, '재생' 표현 표시광고 위험(확인 불가). 예약 날짜 미정
- 2026-11-12: salmon-repair-cream-guide 렌더링 성공(46초, 1080x1920). 장면 사진 10장 확인(글자 넘침·겹침 없음). 영상 전체 재생·음성 싱크는 미확인. 예약은 날짜 답변 대기(예약 전)
- 2026-11-12 16시: 자동 제작 시스템 구축(사용자 요구: 주제 선정부터 렌더링·업로드까지 Claude가 알아서). 구성: pipeline/auto/{config.json, rules.py(글자 수·금지어·구조 검사), generate.py(주제 선정→대본→검사→LLM 검수→연출 지정→저장), topics.json(후보 30개·사용 기록), upload_youtube.py(비공개+예약 공개 업로드, 자격 정보 없으면 queue에 rendered 대기), SETUP.md}, .github/workflows/daily-shorts.yml(매일 06:30 KST), infocard.yml에 업로드 단계 추가. 시험 결과: rules.py·generate.py를 가짜 LLM 응답으로 시험해 통과(정상 케이스 생성·불량 케이스 3회 실패 후 중단), 업로드 스크립트의 '자격 없음' 대기 경로 시험 통과. 미확인: GitHub Models 호출(models.github.ai, 모델명 openai/gpt-4.1)이 실제로 되는지, Actions에서 끝까지 도는지, YouTube API 업로드(심사 전 비공개 고정 가능성). 의료 주장 출처 확인 없음

- 2026-11-12: winter-dry-skin 예약을 11/13 15:00 → 11/12 16:22 KST로 변경(사용자 요청). Metricool post id 425127626 → 425343665, 상태 PENDING. 실제 게시·썸네일 표시는 미확인.
- 2026-11-13: 영상 7 toner-timing-guide 제작(사용자 요청: 조회수 상위 분석 반영한 스킨토너 사용법). 분석(vidIQ, 같은 주제 한국 쇼츠 약 29개): 상위는 13~45초·제목에 답을 숨김·첫 3초 후킹, 노랑이는 53~67초·답 나열 제목·좋아요율 약 0.16%(표본 3개, 업로드 직후라 방향만 참고). 반영: 7장면(후킹·제목·항목3·요약·마무리) 음성 약 245자(목표 25~40초), 제목 "토너, 바르는 타이밍 놓치고 계신가요?". 근거(확인): 세안 후 젖은 피부에·손 또는 화장솜·T존부터 눈가 입술 제외·아침저녁(CeraVe, Dermstore 페이지). 간접 근거: "3분 안"은 보습 기준(Cleveland Clinic·GQ Korea)을 토너에 적용 → 게시 전 확인 필요. 미확인: 토너 사용량, 손 vs 화장솜 낭비 차이. 동작 지정: hook 기본(놀람 표정)·title 기본 up·item1 run+pointR(faucet)·item2 tilt+both(bottle)·item3 bounce+cheer(cream)·summary sway·outro hop3+wave. 표정 변형은 미구현. 별도 에이전트 검수 4건 반영. 이전판은 cards.winter-numbers-routine.json로 보관. 렌더링·예약은 푸시 후 기록
- 2026-11-13: toner-timing-guide 렌더링 성공(43.5초, 1080x1920, h264+aac, 8.3MB). 영상에서 직접 뽑은 장면 8장으로 한글·글자 넘침·그림(수도꼭지/병/크림) 확인, 음성 싱크·움직임은 전체 재생 확인 전. 영상 content/videos/toner-timing-guide.mp4, 썸네일 content/thumbnails/toner-timing-guide.png. 예약 게시 전(사용자 답변 대기, 후보: 오늘 18:00 KST)
- 2026-11-13: 영상 8 toner-correct-use 제작(사용자가 GPT 분석 대본 제공, 이 대본으로 재제작 요청). GPT 대본의 '반드시·무조건'은 금지어라 표현 변경, 제목은 '스킨토너, 이렇게 바르면 피부에 자극될 수 있어요'로 단정 완화. 4항목(손/화장솜/적당량/보습제), 음성 약 340자. 동작 지정: hook 기본(놀람)·title 기본 up·item1 nod+pointL(bottle)·item2 spinJump+both(patch)·item3 tremble+shy(faucet)·item4 rise+cheer(cream)·summary·outro 기본. 표정 변형 미구현. 근거 미확인: 여러 겹 바르면 보습이 더 좋지 않다·화장솜 반복 문지름 자극(GPT 주장, 완화 표현 사용) → 게시 전 확인 필요. 별도 에이전트 검수 3건 반영. 이전판 cards.toner-timing-guide.json 보관. 렌더링 결과는 푸시 후 기록
- 2026-11-13: toner-correct-use 렌더링 성공(56.5초, 1080x1920, h264+aac, 10.3MB; 요약 음성 중복 표현 수정 후 재렌더링). 영상에서 직접 뽑은 장면 8장으로 한글·글자 넘침·그림(병/솜 패치/수도꼭지) 확인, 항목 4·마무리 장면과 음성 싱크는 확인 전. 길이는 상위 영상 분석 목표(25~40초)보다 16초 이상 김. 영상 content/videos/toner-correct-use.mp4, 썸네일 content/thumbnails/toner-correct-use.png. 예약 게시 전
- 2026-11-13: 사용자 지시(문구 임의 수정 금지, GPT 대본 그대로)로 toner-correct-use 재제작. 이전에 Claude가 문구를 바꾼 판은 cards.toner-correct-use-edited.json로 보관. 이후 사용자가 대본을 제공하면 문구를 바꾸지 않는다(길이·금지어 문제는 알리기만). GPT 원문은 글자 한도 초과·금지어 포함이라 rules.py 미적용. 렌더링 결과는 푸시 후 기록
- 2026-11-13: GPT 대본 문구 그대로 만든 toner-correct-use 렌더링 성공(72.0초, 1080x1920, h264+aac, 13.0MB). 영상에서 직접 뽑은 장면 8장으로 한글·글자 넘침·그림 확인(장면 2 '토너의 역할은'·장면 5 긴 문구는 글자가 작게 표시됨). 음성 싱크·전체 재생은 확인 전. 길이는 분석상 상위 영상 25~40초보다 훨씬 김(문구 불변 지시로 줄이지 않음). 예약 게시 전
- 2026-11-13: 사용자 지시: '오히려 피부에 자극됩니다' 제목 사용 가능(유지). 마무리 문장 '피부관리, 제대로 알고 시작하세요.'는 지적하는 느낌이라 '스킨토너, 모든 화장의 시작입니다.'로 교체(사용자가 제시한 표현 중 선택, 다른 후보: '스킨토너 제대로 사용하는 분이 더욱 좋은 효과를 느낄 수 있습니다.'). 그 외 문구는 GPT 원문 그대로. 재렌더링 후 결과 기록
- 2026-11-13: 마무리 문장 교체판 toner-correct-use 렌더링 성공(72.5초, 1080x1920, h264+aac, 13.1MB). 제목 '스킨토너 이렇게 바르면 오히려 피부에 자극됩니다'는 사용자 허락으로 유지. 마지막 장면 글자 교체 확인(프레임 직접 확인), 음성 싱크는 확인 전. 예약 게시 전
- 2026-11-13: 글자 모션 시스템 추가(shorts-video/src/KText.tsx, InfoCard 연결). 사용자 요청: 캐릭터 움직임이 단순하니 글자를 밀어내거나 손으로 글자를 하나씩 튕기는 모션 연구·적용. 구현(로컬 렌더링으로 장면 직접 확인): push(캐릭터 손이 글자 덩어리를 옆에서 밀어 넣고 빠짐)·flick(손가락이 글자 위를 지나며 한 글자씩 튕겨 올림)·pop(글자별 스프링 팝)·drop(글자별 낙하·바운스)·none. cards.json 장면에 tm 필드로 지정, 미지정 시 기본값: item1 push(왼쪽)·item2 flick·item3 drop·item4 pop, title flick, why/signs pop, summary 행 drop/pop 교대, outro push(오른쪽). hook 장면은 기존 '잡아 끌어내림' 유지. 미확인: 음성 싱크와 영상 전체 재생. 이 영상 toner-correct-use-motion(대본은 toner-correct-use와 동일)으로 보관. 참고 조사: Remotion 공식 규칙은 타자기 효과에 글자별 opacity 대신 문자열 슬라이싱 권장(이번 모션은 타자기가 아님)
- 2026-11-13: toner-correct-use-motion 렌더링 성공(72.5초, 1080x1920, h264+aac, 13.3MB). 최종 영상에서 직접 뽑은 프레임으로 push(손이 글자 밀어 넣기, 항목1)·flick(손가락이 글자를 하나씩 튕김, 항목2)·마지막 장면 글자 확인. drop·pop은 로컬 렌더링으로 확인했고 최종 영상에서는 샘플링하지 않음. 음성 싱크·전체 재생은 확인 전. 예약 게시 전
- 2026-11-13: 사용자 지시로 toner-correct-use-motion을 Metricool 예약(blogId 7554094, YouTube Shorts, 2026-11-13 18:00 KST, post id 426675023, 제목 '스킨토너 이렇게 바르면 오히려 피부에 자극됩니다', 영상·썸네일은 커밋 fea364d의 GitHub raw 주소). 상태: 예약 대기(게시 완료 확인 전). content/queue.json은 저장소에 없어 기록하지 않음. 11-12 게시된 영상 '겨울만 되면…'(9qxiu-3ge6s)은 Metricool에서 게시 완료 상태 확인
- 2026-11-13: taste-skill(design-taste-frontend, MIT) 설치·테스트. 이 세션의 임시 폴더에만 설치(저장소·사용자 계정에는 미설치). 동작 확인: gate·deal·palette·copy-lint·shoot 스크립트 실행 성공(Node 22, Chromium). 한계: 사진 검색은 이 환경에서 네트워크 차단으로 실패('fetch failed'), 폰트 조합이 라틴 위주라 한글은 대체 폰트로 표시, 한글 단어 중간 줄바꿈 발생. 노랑이 영상(Remotion)에는 적용 대상 아님, 병원 HTML 페이지용. 테스트 페이지는 가상 병원(실제 병원 아님)
- 2026-11-13: motionmaxxing(Tejashmakwana/motionmaxxing) 설치·테스트(세션 임시 폴더에만 설치, 저장소 미설치). look.py로 toner-correct-use-motion.mp4 측정: G0 통과, G2 통과, G3 실패(최종 샷 59%)이나 장면 전환이 흰 배경 페이드라 컷이 1개만 감지돼 신뢰 낮음. 실제 참고 가능한 측정: 장면 사이 무음 1.5~1.9초(2.7~3.6·7.2~8.7·13.9~14.8·17.9~19.7·23.6~24.5·27.8~29.7초)와 끝 무음 1.66초, 화면 변화량 1.9(프로 영상 중앙값 6.8)로 정적인 편. 원인 후보: scripts/tts.py가 장면 길이를 음성+0.5초에서 올림(0.5초 단위)으로 맞춤. 규칙 충돌: 이 스킬은 '스프링 최대 1회, 글자 단위 모션 금지, 거의 페이드 안 씀' → KText pop/drop/flick과 충돌. 브랜드 광고 영상(HyperFrames HTML)용이라 Remotion 마스코트 쇼츠에는 부분 적용만 가능. 적용 여부는 사용자 결정 대기
- 2026-11-14: toner-correct-use-motion 게시 완료 확인(Metricool PUBLISHED, YouTube AEULRp8uPnI, 2026-11-13 18:06 KST 게시, 길이 1:13). 조회 44·좋아요 1·댓글 0(게시 약 14시간 후). motionmaxxing·모션 변경은 사용자 지시로 중단(적용 안 함)

## 모션 스킬 테스트 (animation-principles / spring-animation)
- 설치·내용 확인 완료. animation-principles는 12원칙 설명뿐(Remotion 수치 없음), spring-animation은 Remotion spring 프리셋 제공.
- `choreo.ts`의 `naturalize()`로 예비동작(점프 전 웅크림)·공중 늘어남·팔 따라오기(`lag`)·숨쉬기를 적용해 항목 2(spinJump) 정지 프레임 8장을 전후 비교. 웅크림·늘어남·팔 휘어짐은 육안으로 확인됨, 효과는 작음. 영상 재생·음성 동기는 확인하지 않음.
- 기본값은 꺼짐(`InfoCard.tsx`의 `NAT=false`). 사용자 승인 후 true로 켜서 사용.

## 표정 구현 (ClaudeAnimationBase 참고)
- `Character.tsx`에 `mood` 추가: happy(^ 눈) · sad(팔자 눈꺼풀+찡그린 입) · angry(안쪽 눈꺼풀+입꼬리 내림) · shine(큰 하이라이트) · teary(눈물방울). 장면 시작 시 눈을 살짝 찡그렸다 뜨는 전환.
- cards.json 장면에 `"mood": "happy"` 처럼 지정(미지정=기본, 기존 `surprised`·땀방울은 그대로).
- 정지 프레임으로 6종 모두 확인. 눈꺼풀 가장자리가 머리 윤곽에 살짝 걸리는 미세한 흔적 있음. 영상 재생 확인은 안 함. 실제 영상에는 아직 미적용(다음 영상에서 장면마다 다르게 지정할 것).

## 저장소 정리 (2026-11-14, 사용자 요청: 쓰지 않을 것 삭제)
- 삭제: CI·도커 배포·보안 워크플로, Dockerfile·compose, 업스트림 단위 테스트(`test/`), `scripts/`, 후원 광고·번역 README·릴리스 노트 등 `docs/` 일부. README는 짧은 한글 소개로 교체. 이전 내용은 git 기록에 남아 있음.
- 유지: `shorts-video/`, `pipeline/`, `content/`, 워크플로 2개(infocard, daily-shorts), MPT 본체(`app/`, `webui/`, `resource/`, `docs/MoneyPrinterTurbo.ipynb`).
- 삭제 후 Colab 설치·렌더링 실행은 확인하지 않음.
- 2026-11-14 사용자 지시: 윙크는 어색해서 삭제(쓰지 않음). 표정은 happy·sad·angry·shine·teary 5종.

## skin-barrier-first (피부장벽, 2026-11-14) — 사용자 대본 그대로
- 음성·화면 문구: 사용자가 보낸 대본 그대로(화면 글자는 문장을 둘로 나눔만 함). 제목은 사용자가 주지 않아 첫 문장에서 만듦, 해시태그 6개는 내가 정함.
- 규칙 검사(validate_cards/rules.py): 글자 수 한도 초과 다수·저장/팔로우 유도·면책 note 없음 → 사용자 문구 유지 원칙으로 미적용. 대신 글자 크기 자동 축소(hook·item sub·outro 코드 보정).
- 연출(장면별 move/gesture/mood): hook 기본+sad · why tilt+pointL+teary(winter 그림) · item1 sway+pointR+angry(수도꼭지) · item2 tremble+shy+sad(패치) · item3 hop3+cheer+happy(크림) · item4 rise+up+shine(병) · outro nod+wave+happy
- 모션 보정(`NAT=true`) 켬. 이전 영상 보관: cards.toner-correct-use-motion.json
- 미확인: 영상 재생·음성 싱크, '피부장벽'·'세라마이드/판테놀' 효능 문구의 의학적 근거(대본 원문)
- 2026-11-14 skin-barrier-first: Metricool(blogId 7554094) 유튜브 쇼츠 예약 등록 — 오늘 21:00 KST(사용자 지정, 기본 18시 아님), post id 427936318, 상태 PENDING. 게시 완료 여부는 아직 확인 안 함.

## morning-cleansing-method (아침 세안, 2026-11-14) — 사용자 대본 그대로
- 음성: GPT 나레이션 그대로(장면별로 문장만 나눔). 화면 글자도 나레이션·카드 문구에서 그대로 발췌. 제목('아침 세안, 물세안 vs 클렌저 뭐가 맞을까?')·해시태그 6개는 사용자 미지정이라 내가 정함. 요약 카드 3번째 줄('T존만 가볍게 20초 롤링')은 검사기 규칙(3~4줄) 때문에 나레이션에서 가져와 추가.
- 규칙 검사: 글자 수 한도 초과(사용자 문구 유지)만 남김.
- 연출: hook 기본(놀람)+배너 '물세안 vs 클렌저' · why bounce+pointL+sad(winter) · item1 nod+pointR+happy(수도꼭지) · item2 tremble+shy+angry(크림) · item3 spinJump+both+shine(병) · summary hop3+happy · outro tilt+wave+happy→shine
- 이전 영상 보관: cards.skin-barrier-first.json. 앞선 skin-barrier-first는 '소리가 안 난다'는 사용자 제보가 있었으나 원본 mp4 음성은 정상(-17dB)으로 확인, 원인 미확정.
- 2026-11-14 morning-cleansing-method: Metricool 유튜브 쇼츠 예약 — 2026-11-16(월) 13:00 KST(사용자 지정), post id 427965220, 상태 PENDING. 게시 확인 전.

## 유튜브 자동 업로드 설정 진행 (2026-11-14, 중단 — 내일 이어서)
- 목적: Metricool 월 20개 한도(무료) 회피. `upload_youtube.py`가 쓰는 GitHub Secret 3개(YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN) 등록.
- 완료(사용자가 Google Cloud 콘솔에서 직접): 프로젝트 noranglab, YouTube Data API v3 사용 설정, OAuth 동의 화면(외부)·브랜딩(앱 이름·이메일·로고·홈페이지/개인정보/약관 링크=저장소 PRIVACY.md·TERMS.md, 승인된 도메인 github.com), 프로덕션 게시 시도(앱 인증 안내 문구 뜸, 제출 안 함), OAuth 클라이언트(웹, 리디렉션 https://developers.google.com/oauthplayground) 생성.
- 미완료: OAuth Playground에서 Refresh token 발급 — Step 2 Exchange 후 토큰이 안 나옴(오류 문구 미확인). 다음: Authorize APIs 재실행 후 즉시 Exchange, 톱니바퀴의 클라이언트 ID/비밀번호 확인, Response 오류 문구 확인. 그다음 GitHub Secrets 3개 등록 → 영상 1편으로 공개 예약 업로드 시험(미심사 API 프로젝트는 비공개 고정될 수 있음, 미확인).
- 대상 화면 게시 상태가 실제 '프로덕션'인지 미확인.
- 그때까지는 Metricool 예약 유지. 예약 현황: skin-barrier-first(11/14 21:00, id 427936318 — 사용자가 소리 안 난다고 제보, 위치 미확인), morning-cleansing-method(11/16 13:00, id 427965220).

## 유튜브 자격 정보 점검·자동 제작 실패 원인 (2026-11-15)
- GitHub Secrets 3개(YT_CLIENT_ID/SECRET/REFRESH_TOKEN) 등록 확인, 구글 토큰 교환 성공(범위 youtube.upload). `yt-check` 워크플로로 확인(영상 업로드 없음). 공개 예약 가능 여부는 영상 업로드로 아직 미확인.
- `upload_youtube.py`는 `content/queue.json`의 대기 항목만 업로드 → 사용자 대본 영상은 queue에 없어 건너뜀(연결 필요).
- daily-shorts 실패 원인: GitHub Models가 2026-07-30 종료(공식 문서 확인). 호출은 200 'OK'만 돌려줌. 조치: GitHub Models 제거, OpenRouter 무료 라우터(`openrouter/free`)로 변경. **OPENROUTER_API_KEY(무료) Secret 등록 필요** — 미등록 상태에선 계속 실패.

## 자동 제작 첫 실행 성공 (2026-11-15)
- OpenRouter 키 등록 후 daily-shorts 수동 실행: 빈 응답 재시도·시도 6회로 수정 후 통과. 영상 `lip-flake-care`('입술 각질, 뜯지 말고 이 순서로 관리하세요') 자동 생성·렌더링·유튜브 업로드 완료(videoId 1qiphD26ViM, 공개 예약 2026-11-15 18:00 KST, queue 상태 uploaded). 음성 -19dB 확인.
- 연출은 코드 자동 지정(move/gesture만, mood 미지정). 표정(mood)은 자동 제작에 아직 연결 안 됨.
- 미확인: 유튜브에서 실제로 '예약됨(공개)'인지 '비공개 고정'인지(스튜디오 확인 필요), 영상 전체 재생, 의학 문구 근거. 마지막 장면 '저장하고 팔로우하세요' 문구가 규칙 검사에서 허용된 것으로 보임(확인 필요).
- 2026-11-15 사용자 확인: lip-flake-care 유튜브 스튜디오에 '예약됨'으로 표시됨(비공개 고정 아님). 실제 18시 공개 여부는 공개 후 확인.
- 2026-11-15 사용자 지시: lip-flake-care(시험용 자동 생성 영상)는 유튜브 스튜디오에서 삭제(예약 18시 전). 삭제는 사용자가 직접(토큰은 업로드 권한만). queue 상태 deleted.

### 2026-11-16 cleanser-by-skin-type (피부 타입별 클렌징 폼)
- 사용자 대본 원문 그대로 사용. 제목·해시태그는 내가 만든 것(대본에 없음).
- 예약: 유튜브 직접 업로드, 2026-11-17(화) 13:00 KST (시각은 사용자 미지정, 월요일 영상과 동일하게 가정). queue 항목에 publishAt 지정, upload_youtube.py가 이 값을 우선 사용.
- 장면별 동작/표정: hook 기본 / 지성 rise·pointR·happy / 건성 shiver·shy·sad / 복합성 sway·both·shine / 민감성 tremble·up·teary / 세안시간 bounce·pointL·happy / 점검 tilt·angry / 마무리 hop3·wave·happy
- 레이아웃 보정: 긴 제목 자동 축소, 그림 라벨 축소(문구 불변).

### 2026-11-16 자동 제작 일정 변경
- daily-shorts: 매일 → 월·수·금 06:30 KST, 2026-11-23(월)부터 적용(그 전 예약 실행은 건너뜀). 수동 실행(workflow_dispatch)은 항상 가능.
- 사용자 확인: skin-barrier-first 소리 정상(들어보니 나옴).

### 2026-11-16 moisturizing-habit-check (보습 습관 점검)
- 사용자 대본 원문 그대로. 제목·해시태그·화면 요약 제목("보습 순서의 기본" 등)은 내가 만든 것.
- 예약: 유튜브 직접 업로드, 2026-11-18(수) 13:00 KST (시각은 사용자 미지정, 가정).
- 장면별 동작/표정: 1번 rise·pointL·happy / 2번 spinJump·count·shine / 3번 shiver·shy·sad / 정리 nod·happy / 마무리 bounce·cheer·shine
- 틱톡: 당분간 사용자가 직접 업로드(영상 파일은 content/videos/).

### 2026-11-16 공개 시각 18:30 통일
- 사용자 지시: 모든 공개 예약 18:30 KST. config.json publish_hour_kst=18, publish_minute_kst=30 (이후 자동 업로드 기본값).
- 이미 올라간 2개(cleanser 11/17, moisturizing 11/18)는 사용자 결정으로 13:00 그대로 유지(큐 기록도 13:00 KST로 되돌림). 18:30은 다음 영상부터.

### 2026-11-17 자동 제작에 표정·후킹 규칙 연결
- 분석에서 확인된 결함 수정: ① `gpt-prompt.md`의 숫자 규칙이 코드블록 밖에 있어 `generate.py`가 읽는 프롬프트에 빠져 있었음 → 블록 안으로 이동, 시각 명사·한 문장 한 대상 규칙 추가 ② `rules.py`에 숫자 규칙(hook·item마다 숫자 필수)·mood 값 검사·`facts` 필수 추가 ③ `generate.py`: 표정(`assign_moods`) 자동 지정(why/signs=sad·teary, 주의 문구 item=angry·sad, 일반 item=happy·shine, summary=happy·shine, outro=shine·happy, hook은 기본 놀람 유지), 연속 장면·직전 영상 같은 위치 표정과 겹침 방지, 사용 기록 `moods` 저장, 브리프에 장면별 표정과 '게시 전 확인할 사실' 기록
- 시험: 가짜 LLM 응답으로 ① 숫자 없는 대본이 6회 모두 거부됨 ② 수정한 대본은 통과·cards.json에 mood 반영·브리프 생성 ③ 두 번째 영상 표정이 직전과 겹치지 않음. 실제 LLM(OpenRouter 무료 라우터)이 새 규칙을 통과하는 대본을 6회 안에 내는지는 미확인(다음 daily-shorts 실행 때 확인, 2026-11-23). 사용자 대본에는 `rules.py`를 적용하지 않음(변경 없음)
- 숫자 규칙은 infomed-shorts-script 스킬의 필수 규칙을 그대로 옮긴 것. 스킬의 16줄·영어 키워드는 스톡(MPT) 경로용이라 InfoCard 자동 제작에는 적용하지 않음

### 2026-11-17 영상 완료 판정 검사 추가
- `pipeline/verify_video.py`: 영상 파일에서 해상도·코덱·영상/오디오 길이 차·전체 음량·장면별 소리 유무·음성 시작 지연·장면 길이 합 vs 영상 길이를 측정. 실패(무음 영상·무음 장면·길이 어긋남·음성이 장면보다 김)면 종료 코드 1, 길이 25~40초 초과·음성 시작 지연·긴 무음은 경고만(사용자 대본 유지 원칙). `infocard.yml`에 렌더링 직후 단계로 연결(실패 시 업로드·보관 전에 중단), 결과는 `verify/report.txt`
- 시험: 합성 영상(톤)으로 정상=통과, 장면 소리 없음=실패, 장면 길이 합 불일치=실패, 음성 늦게 시작=소리 없음 실패+지연 경고, 기존 실제 영상(morning-cleansing-method)은 기본 검사 통과·길이 경고. 미확인: 실제 Actions 실행에서의 동작(임계값이 정상 영상을 잘못 막는지), '음성이 장면보다 김' 경로 시험, 발음·자막 일치(측정 못 함)

### 2026-11-17 유튜브 분석 조회 연결
- 구글 콘솔(noranglab)에서 YouTube Analytics API 사용 설정, OAuth Playground로 refresh token 재발급(권한: youtube.upload + yt-analytics.readonly, 응답 scope에 둘 다 확인), GitHub Secrets `YT_REFRESH_TOKEN`·`YT_CLIENT_SECRET` 교체(사용자 진술). 토큰·비밀번호가 채팅에 한 번 노출됨 → 공유할 일이 생기면 콘솔에서 비밀번호 삭제·재발급, myaccount.google.com/permissions 에서 앱 권한 해제 후 재발급
- `pipeline/analytics/fetch_analytics.py` + `.github/workflows/analytics.yml`: 영상별 지표(조회·평균 시청 시간·평균 시청 비율·좋아요 등), 영상별 시청 유지율 곡선(audienceWatchRatio), 유입 경로, 콘텐츠 유형별 조회를 가져와 `content/analytics/latest.json`·`report.txt`에 저장. 워크플로는 수동 실행(workflow_dispatch) 또는 스크립트 파일 푸시 때 실행
- 시험: 가짜 API 응답으로 요약·일부 조회 실패 처리·토큰 문자열 미출력 확인. 실제 API 응답(쇼츠에서 유지율 곡선이 나오는지)은 첫 실행 결과 기록 후 갱신
- 참고: 푸시로 infocard 렌더링이 자동 실행되어 moisturizing-habit-check.mp4가 재렌더링·덮어써짐(유튜브 업로드본은 영향 없음, 업로더는 uploaded 항목을 건너뜀). 이 실행에서 verify_video.py가 실제 Actions에서 통과(58.5초, -18dB, 장면 합 일치) — 완료 판정 검사의 첫 실제 실행 확인
- 2026-11-17 분석 워크플로 첫 실행 성공(약 45초, 쇼츠에서도 시청 유지율 곡선 조회됨). 조회 기간 11-09~11-17, 영상 5편(+정체 미확인 영상 3개, 조회 10·2·2) 결과: 평균 시청 시간 19~30초(영상 길이 50~73초와 무관하게 비슷), 평균 시청 비율 31.8~61.1%, 시청 유지율(영상 길이 대비) 25% 지점 0.33~0.69·50% 지점 0.22~0.52·95% 지점 0.05~0.41. 앰플(67초, 조회 1,231): 35.1%·95% 지점 0.05 / 피부장벽(50초, 320): 61.1%·0.41 / 선크림 세안(53초, 283): 48.1%·0.17 / 토너(73초, 165): 36.8%·0.06 / 겨울(61초, 97): 31.8%·0.06. 5편 모두 구독 증가 0. 유입: 쇼츠 피드 1,919회(약 91%), 검색 89, 채널 47. 아침 세안·클렌저·보습 영상은 아직 데이터 없음(지연 또는 게시 전)
- 해석(추정, 표본 5편): 영상 후반(50% 이후)은 시청자의 절반 미만이 봄 → 핵심과 행동 유도(저장·팔로우)를 25초 안에 둘 것. 설정 장면(why·signs·title)이 많은 영상(겨울·앰플)의 시청 비율이 낮고, 설정 없이 바로 팁으로 들어가는 선크림 세안·피부장벽이 높았으나 원인 확정은 아님. 저장된 cards.*.json의 장면 seconds는 게시본 길이와 달라(예: 겨울 75초 vs 게시 61초) 장면별 이탈 지점 대조는 못 함
- 아직 못 가져오는 것: '조회 vs 스와이프 이동' 비율(API 지표 문서에 없음, 직접 시험은 안 함)


### 2026-11-18 사람 동작 100개 추가 (사용자 요청: 기존 SVG 노랑이에 동작 약 100개 코딩)
- 추가 파일: `shorts-video/src/motions.ts`(동작 100개), `shorts-video/src/MotionSheet.tsx`(동작 확인용 사진판, 영상 제작에는 안 쓰임). 수정: `choreo.ts`(Pose 선택값 추가), `Character.tsx`(새 선택값 반영·효과 그림 8종), `InfoCard.tsx`(move에 새 이름 허용), `Root.tsx`(MotionSheet 등록)
- 사용법: `src/cards.json` 장면의 `"move"`에 동작 영문 이름을 넣으면 됨(기존 move 이름과 같이 사용 가능). 동작 이름 전체는 `motions.ts`의 `MOTIONS` 키(100개)
- 분류: 인사·소통 12, 이동 14, 감정 24, 일상 20, 운동·춤 25, 연출 5(합계 100, 코드에서 개수 확인함)
- 새로 가능해진 것: 팔 각도 강제(aL/aR), 다리 각도(lgL/lgR), 머리 기울기·숙임(hr/hy), 시선(look/lookY), 눈 감김(lid), 입 벌림(mouthMin), 볼 붉어짐(blush), 팔을 머리 앞에 그리기(front), 머리 주변 효과(fx: zzz·물음표·느낌표·하트·음표·화남·반짝·어지러움)
- 확인한 것: `tsc --noEmit` 오류 없음. 사진판 9장(동작당 프레임 32·50·70)을 눈으로 확인했고 100개 모두 그려짐. 실제 InfoCard 화면에서는 walk·applyCream·zigzag·cartwheel 등 일부 정지 프레임만 확인함
- 확인 전: 영상 전체 재생·움직임의 자연스러움(정지 프레임만 봄), 음성 싱크, 100개 전부를 실제 영상에 넣은 렌더링, 기존 영상 렌더 결과가 이전과 같은지(선택값이 없으면 기존과 같게 짰으나 영상 비교는 안 함)
- 알려진 점: 사진판은 칸 폭이 좁아 이동 동작(문워크·지그재그·서성임·옆으로 재주넘기)이 잘려 보이나, 실제 1080 화면에서는 안에 들어옴(지그재그·재주넘기 끝 위치로 확인). 지그재그 이동폭 260→220, 재주넘기 300→230으로 줄임. `teleport`는 중간에 캐릭터가 사라지는 것이 의도
- 아직 안 한 것: `pipeline/auto/generate.py`의 자동 선택(MOVES 9개)에는 새 동작을 연결하지 않음. 연결하면 장면 내용에 맞는 동작이 자동 지정됨(주제 키워드와 동작 매핑 필요)
- 이전에 지정한 동작·표정 기록 규칙: 영상에 새 동작을 쓰면 해당 영상 기록에 이름을 남길 것

### 2026-11-18 자동 제작에 사람 동작 100개 연결
- `pipeline/motion_names.py`(신규): `motions.ts`의 동작 이름을 읽는 공용 모듈. `pipeline/validate_cards.py`가 이 목록을 허용 move에 포함(이전에는 기존 10개만 허용되어 새 동작이 오류가 됨)
- `pipeline/auto/generate.py`: item 장면의 move를 장면 글(voice+head) 키워드로 먼저 고르고(예: 세안→washFace, 선크림→spreadSunscreen, 물→drink, 시간→checkWatch, 핵심→eureka), 맞는 키워드가 없으면 일반 설명용 목록에서 고름. 주의 문구(자극·따가·붉 등)는 tremble·worry·scared·confused·shocked·shrug 중에서 고름
- 피하는 것(되도록): 같은 영상 안 중복(검수 오류 조건과 같음), 직전 영상 같은 위치 동작, 최근 3편에서 쓴 동작. 후보가 모자라면 단계적으로 완화
- 시험(실제 LLM 호출 아님, 가짜 장면 글 4편): 중복 없음, 모든 이름이 motions.ts에 존재, 키워드 장면은 내용에 맞는 동작이 선택됨, 키워드 없는 장면은 일반 목록에서 선택됨. `validate_cards.py`는 새 동작 이름을 오류로 보지 않음(move 관련 오류 0건)
- 확인 전: 실제 자동 제작 실행(11-23 월 06:30 첫 실행)에서 선택된 동작이 장면 내용에 어울리는지, 새 동작이 들어간 영상의 전체 재생
- 참고: 현재 `shorts-video/src/cards.json`은 이 변경과 무관하게 검수 오류(summary row 글자 수 등)가 이미 있음(변경 전후 종료 코드 모두 1)

### 2026-11-18 시청 유지 규칙(2~3초마다 환기) 적용 (사용자 요청: 평균 시청 지속률 70%↑ 목표, 대본·연출에 반영)
- 대본 쪽: `pipeline/gpt-prompt.md`에 "[시청 유지 규칙]" 추가(문장 15~22자 단위, hook 첫 문장 약 20자·인사 금지, item마다 새 사실+숫자, 첫 문장은 질문·반전·숫자, summary·outro는 새 정보 없이 짧게). `pipeline/auto/rules.py`에 검사 추가(문장 40자 초과 오류, 비hook 40자 이상 음성이 문장 1개면 오류, hook 첫 구절 24자 초과 오류). `generate.py` 검수자 불합격 기준에 "한 호흡으로 안 끊김" 추가
- 렌더링 쪽: `shorts-video/src/Beats.tsx`(신규). 장면 voice를 약 20자 비트로 쪼개 비트마다 ①자막이 새로 등장(3가지 방식 교대, 숫자는 1.28배·빨강) ②화면 펀치 줌 5.5% ③효과음(장면 시작 휘익, 비트마다 틱, 숫자 비트에 딩). 자막은 y≈1075 띠(내용 아래·캐릭터 위). `scripts/tts.py`가 ffmpeg로 말하는 구간(speechStart/End)을 재서 cards.json에 기록, 비트 시각은 글자 수 비율로 추정. 효과음은 `scripts/make_sfx.py`가 코드로 합성(`public/sfx/*.wav`, 저작권 없음)
- 확인한 것: `tsc --noEmit` 오류 없음. 10초 시험 렌더(음성 없이)에서 h264+aac 생성, 효과음 시작 시각 2.5·4.5·7.0·9.7초 검출, 프레임 20장 확인(자막 띠 위치·비트별 자막 교체 확인). 옛 형식 cards.json에 새 규칙이 오류를 내는 것 확인
- 확인 전: 실제 음성과 비트 자막 싱크(로컬에서 TTS 접속 불가), 효과음과 음성의 음량 균형, 무료 LLM이 새 규칙을 통과하는 대본을 내는지(6회 안에 못 하면 해당 회차 영상 없음), 시청 유지율이 실제로 오르는지. 1.5~2초 구간에서 캐릭터 등장 모션이 자막 띠와 잠깐 겹침(일시적)
- 길이 목표는 CLAUDE.md의 25~40초 그대로(사용자 예시는 60초). 변경 여부 미결정

### 2026-11-18 시청 유지 규칙 첫 실제 실행 결과 (hand-cream-timing)
- 확인한 것(Actions 실제 실행): daily-shorts 수동 실행 2번째에 성공(1번째는 OpenRouter 무료 라우터가 빈 응답을 내는 모델에 연결되어 4회 모두 실패 → `generate.py`가 실패 시 무료 모델 목록에서 다른 모델로 바꿔 시도하도록 수정). 생성 대본이 새 `rules.py` 검사를 통과, infocard 렌더링·`verify_video.py` 통과(48.5초, -18.6dB, 장면 8개), 유튜브 예약 업로드 완료(videoId 25w-cgbsINM, publishAt 2026-11-19 18:30 KST; 오늘 18:30은 지나 다음 날로 설정). 업로드 항목의 대본 허용 시험은 `rules.py` 통과로만 확인
- 지정한 동작·표정: item1 washFace/happy, item2 relief/shine, item3 salute/happy, item4 bounce/shine, summary happy, outro shine(hook·title 기본)
- 실제 영상 프레임(2초 간격 24장)에서 발견: hook의 경고 알약·summary 4번 줄이 비트 자막과 겹침 → 자막 위치를 장면별로 분리(hook 560, summary 1185, 그 외 1075, `InfoCard.tsx`). 수정 후 정지 프레임으로 겹침 해소 확인. 이미 업로드된 영상에는 아직 미반영(겹침 있는 상태로 예약됨)
- 확인 전: 비트 자막과 실제 음성 싱크(소리 들어 확인 못 함), 효과음·음성 음량 균형(전체 평균 -18.6dB·최대 -2.9dB만 확인), 길이 48.5초는 목표 25~40초 초과(경고), 의학 문구 출처는 미확인

### 2026-11-18 사용자 불만 반영: 자막 겹침·대본 품질 (hand-cream-timing 평가: "저장하세요 자막 겹침, 대본 엉망")
- 원인(확인): outro는 화면에 같은 문구가 이미 있는데 비트 자막이 중복으로 겹침 → outro는 비트 자막을 끔(`InfoCard.tsx`). 대본은 title에 빈말("순서대로 보겠습니다", "느낌이 달라질 수 있습니다"), 딱딱한 ~습니다 체, 길이 48.5초
- 수정: `gpt-prompt.md` — 말투를 의사·뷰티 전문가의 ~요/~죠 체로, 빈말 금지, title voice도 숫자 든 한 문장, outro voice 한 문장, hook은 뜨끔한 문장, voice 합계 300자(약 35~40초). `rules.py` — 빈말 문구 오류, outro voice 25자 초과 오류, voice 합계 330자 초과 오류. 현재 cards.json(hand-cream-timing)에 적용하면 빈말 3건이 오류로 잡힘(확인함)
- 확인 전: 새 규칙으로 무료 LLM이 통과하는 대본을 내는지, 새 영상의 자막·싱크. 이미 예약된 hand-cream-timing(videoId 25w-cgbsINM, 11-19 18:30 KST)은 업로더에 삭제 기능이 없어 자동 삭제 못 함(유튜브 스튜디오에서 삭제/비공개 필요)

### 2026-11-19 우선 주제 3개 등록 (사용자 제공 아이디어)
- `topics.json`의 `priority`에 3개 등록: ①속건조 잡는 나이트 스킨케어 루틴과 성분 궁합 ②블랙헤드와 피지 줄이는 클렌징 오일 유화법과 마사지 ③찬바람에 붉어지는 홍조와 무너진 피부장벽 복구법. `generate.py`는 priority에 안 쓴 주제가 있으면 순서대로 하나씩 먼저 사용(그 뒤 backlog). 코드 구문 검사만 했고 실제 생성 실행은 확인 전

### 2026-11-19 사용자 지시: 자동 생성 대본 폐기, 자동 제작 중지
- 지시: "내가 짠 대본 모두 폐기, 다른 지시 있기 전까지 사용자가 보내주는 대본으로만 제작". `pipeline/auto/PAUSE` 파일을 만들어 `generate.py` 자동 생성을 중지(재개하려면 이 파일 삭제). 우선 주제 3개(priority)는 보관만 함
- 폐기 처리: queue의 hand-cream-timing(25w-cgbsINM), winter-sunscreen-why(1nEQmr0E_HA)를 `discarded`로 표시. 유튜브에서 삭제하는 `yt-delete.yml` 워크플로 추가(실행 결과는 아래에 확인 후 기록)

### 2026-11-19 사용자 대본 3편 제작·예약 (출처: 사용자가 보낸 ChatGPT 대본, 순서 2→1→3, 날짜 각각 다르게)
- voice는 원문과 글자 단위로 일치함을 코드로 대조 확인(15개 장면 전부). 화면 문구(head·sub·tags·line·outro text)와 해시태그 8개, 장면 구성(hook·item·outro, 3번은 원인 why)은 내가 만들었음. 원문에 구독 유도 문장이 없어 outro voice에는 저장·팔로우 없음(화면 sub에만 표시). rules.py 미적용, 길이·글자 수 문제는 알리기만
- 11/20 18:30 KST: cleansing-oil-emulsify(클렌징 오일 유화법 3단계) videoId LhRibenhSbs, 64.5초. 동작/표정: item1 present/count/happy, item2 patFace/pointR/shine, item3 eureka/up/shine, outro deepBreath/shine 없음→기본
- 11/21 18:30 KST: night-moisture-order(밤 보습 순서) videoId akVDrhXQGR8, 69.0초. item1 mirror/up/happy, item2 thinking/pointL/shine, item3 pointForward/both/happy, outro proud
- 11/22 18:30 KST: winter-redness-barrier(겨울 홍조 피부장벽), 결과는 queue.json 참고. why shiver/shy/sad, item1 washFace/pointR/happy, item2 shakeNo/up/shine, outro nodYes. voice 510자(500자 초과 경고)
- 렌더링 중 apt 설치 단계가 멈추는 문제가 있어 infocard.yml에 시간 제한·재시도 추가(재시도 후에도 여러 번 멈춘 뒤 성공한 원인은 확인하지 못함)
- 모두 60초 초과(쇼츠 권장 한도 초과 경고), 자막·음성 싱크는 영상 1편의 정지 프레임만 확인(소리 확인 전). 의학 문구 출처: ChatGPT가 적은 참고 자료(Cleveland Clinic, AAD 등) 직접 확인 못함 → 미확인

### 2026-11-20 사용자 대본 2차 3편 제작·예약 (출처: 사용자가 보낸 ChatGPT 대본, 기존 시리즈와 연결되게 순서 지정)
- voice는 원문과 일치 확인(코드 대조, 대본 문장 누락 없음). 화면 문구·해시태그·장면 구성은 내가 만듦. 2편(블랙헤드) why 장면 voice에 금지어 '무조건'이 있으나 사용자 대본이라 그대로 둠(알림만). 3편 외 outro voice에 저장·팔로우 유도 없음
- 순서: 11/23 블랙헤드(blackhead-gentle-care, 11/20 클렌징 오일 유화 영상의 후속, videoId _i0FV5zmtiI, 60.5초) → 11/24 겨울 미스트(heater-mist-usage, 보습·히터 건조 계열 후속, HJXPWFfZeiw, 55.0초) → 11/25 기초 흡수 습관(skincare-30sec-habit, 11/21 밤 보습 순서·앰플 영상 후속). 모두 18:30 KST
- 동작/표정: 블랙헤드 why confused/up/sad, item beckon/pointR/happy, dizzy/count/shine, wipe/pointL/happy, outro happy. 미스트 why worry/shy/sad, item balance/pointR/happy, wiggle/both/shine, applyCream/up/happy, outro relief. 흡수 item checkWatch/pointL/happy, spin/count/shine, love/both/happy, joy/cheer/shine, why scratchHead/up/happy, outro happy
- 확인 전: 자막·음성 싱크, 의학 문구 출처(미확인), 3편 영상 상세 프레임

### 2026-11-21 토너 패드 A안·B안 둘 다 제작·예약 (사용자 대본, ChatGPT 기획 2안; 날짜는 ChatGPT 제안(11/26)이 아니라 우리 일정 순서)
- voice는 원문 문장 그대로(A안 조합: hook/title/item3개/outro, B안: hook/item3개/outro). 화면 문구·해시태그는 내가 만듦. outro voice에 저장·팔로우 없음
- 11/26 18:30 KST A안 toner-pad-bad-habits(mMxQU2KCrMI, 52.0초): title shrug/count/angry, item stomp/pointR/angry, shocked/up/sad, sitDown/shy/happy
- 11/27 18:30 KST B안 toner-pad-3steps(영상 길이는 verify 참고): item hello/pointR/happy, meditate/pointL/shine, floatUp/up/happy
- 확인 전: 자막·음성 싱크, 의학 문구 출처(미확인), 영상 프레임 확인

### 2026-11-21 9단계 폴더 구조 도입 (사용자 요청: 기존 5역할 폴더가 디테일 부족)
- 영상 1개 = `projects/<name>/`: 01_research · 02_topic · 03_plan · 04_script · 05_narration · 06_voice · 07_video · 08_verify(facts·script_review·voice_check·video_check·license) · 09_publish + `status.json`. 설명은 `pipeline/README.md`, 빈 틀은 `projects/_template/`
- 추가·수정: `pipeline/project.py`(new/from-cards/sync/check), `generate.py`(렌더링 전 01~05·08 기록, 기존 `content/briefs` 쓰기 대체), `infocard.yml`(영상 보관 뒤 `sync`, continue-on-error), `daily-shorts.yml`(projects 커밋), 역할 문서 5개, CLAUDE.md
- 확인함: 가짜 LLM 응답으로 generate.py → 폴더 24개 파일 생성, 가짜 영상·verify 파일로 sync → 06·07·09 채움 확인(로컬 시험 폴더). 워크플로 YAML 문법 통과
- 확인 전: GitHub Actions에서 실제 실행(infocard.yml의 sync 단계, daily-shorts의 projects 커밋), 실제 LLM 호출
- 한계: 자동 제작은 웹 조사를 하지 않아 01_research는 pending, 03_plan의 후킹 후보 3개는 미기록, 음성 오독·라이선스(08)는 자동 확인 불가라 pending/미확인. 기존 영상 기록은 `content/briefs/`에 그대로 둠(이동 안 함)

### 2026-11-21 전체 점검·개선 (사용자 요청: 영상 오류·중복·레거시 점검)
- 영상 점검(ffprobe/ffmpeg 직접 측정, 영상 23개): 전부 1080x1920·소리 있음·평균 -18~-19dB·최대 -2.5~-3.6dB(클리핑 없음). 길이는 대본 복원된 20편 중 18편이 40초 초과(36.5~72.5초, 목표 25~40초). 이 점검은 발음·자막 내용·화면 품질은 보지 못함
- 확인된 오류: 이미 업로드된 4편(cleansing-oil-emulsify, heater-mist-usage, night-moisture-order, winter-redness-barrier)의 outro `mood`에 동작 이름(deepBreath·relief·proud·nodYes)이 들어가 표정이 기본값으로 나감, outro `move`는 미지정. 유튜브 영상은 교체 불가라 그대로 두고 재발만 막음. 사용자 대본 문구는 건드리지 않음
- 확인된 중복·레거시: ①enum 상수(ICONS·MOODS 등)가 rules.py·validate_cards.py에 따로 있었고 validate_cards.py는 heater 아이콘 누락·mood 검사 없음·어느 워크플로에서도 안 쓰임 → `pipeline/schema.py` 한 곳으로 통합 ②유튜브 토큰 교환 코드가 upload_youtube.py·yt-check.yml·yt-delete.yml 3곳 → `pipeline/auto/yt.py` 1곳 ③cards 보관본 `shorts-video/src/cards.<name>.json` 16개와 projects 보관 중복(새로 만들지 않도록 generate.py 보관 로직 삭제, 기존 파일은 삭제하지 않음) ④roles/4-producer.md·SETUP.md의 Metricool 안내와 영상 길이 50~60초 기준이 현재 규칙(유튜브 직접 업로드, 25~40초)과 달랐음 → 정정
- 개선: infocard.yml에 형식 게이트(`validate_cards.py --schema-only`, 틀린 값이면 렌더링 전 중단)·동시 실행 직렬화(concurrency)·워크플로 파일 수정으로는 재렌더링하지 않도록 paths에서 자기 자신 제거(직전 푸시로 toner-pad-3steps.mp4가 다시 렌더링돼 덮어써짐) 적용. `project.py backfill all`로 기존 영상 projects/ 소급 정리(대본 복원 20편, sunscreen-01·02는 이력에 name이 없어 복원 못 함)
- 시험: 모든 py 컴파일, 워크플로 YAML 5개 문법, 복원 cards 21개에 형식 검사 → 위 4건만 검출·거짓 양성 0, 가짜 LLM으로 generate.py 재시험 통과, 가짜 HTTP로 yt.py·업로더 경로 시험. 확인 전: Actions에서 새 형식 게이트·yt.py 실제 실행, 실제 유튜브 호출
- 발견했으나 손대지 않은 것: `pipeline/auto/PAUSE`가 켜져 있어(11-19 사용자 지시) 11-23 자동 제작은 실행되지 않음. 영상 3편(lip-flake-care 삭제, hand-cream-timing·winter-sunscreen-why 폐기)과 queue에 없는 10개 영상 파일이 저장소에 남음. mp4가 저장소에 쌓여 .git 389MB·content 269MB(영상당 약 10MB). 토너 영상 4편(toner-correct-use·-motion은 길이·대본이 거의 같음), `app/`·`webui/`·`resource/`(198MB)는 MoneyPrinterTurbo 원본 코드로 주력 경로가 아님

### 2026-11-22 못 한 일 처리 (사용자 요청: 할 수 있는데 안 한 것만)
- 기록 보정: `project.py backfill`이 이미 status.json이 있어도 04가 비어 있으면 다시 채우도록 수정. toner-pad-3steps 04·05·06 채움(auto). sunscreen-01·02는 git 이력에 cards가 없어 복원 불가(pending 유지)
- 분석 갱신: `analytics.yml` REST로 실행 성공(2026-11-09~21 데이터, content/analytics/ 보관). 영상 8편 측정: 조회 1,221(jISNX7riT5A)·457·286·244·172·98·81·28, 평균 시청 비율 30.6~65.9%, 25% 지점 유지율 0.32~0.76. 업로드 후 1~3일 지연 가능
- 공개 여부: 조회 3종(YouTube oEmbed)이 세션 허용 목록에 없어 확인 못 함 → 업로드 영상 공개 상태는 **미확인**. 현재 토큰(업로드 권한만)으로는 상태 조회 불가
- 길이 기준 정정(실측): 영상 21편 음성 글자수÷영상 길이 중앙값 4.9자/초(3.9~5.5). 기존 한도 330자는 약 65초라 40초 목표와 어긋났음. 공백 제외 200자(약 40초)로 `rules.py`·`gpt-prompt.md`·roles 2·5 수정. 자동 제작은 PAUSE 중이라 실제 영향은 재개 후
- 스킬: `.claude/skills/shorts-script-quality/SKILL.md` 추가(훅 10개 이상 후보, 기승전결, 실측 길이, 쇼츠/릴스 제목, 해시태그 7개, 출처 미확인 표기)
- 시술·성분 대본 초안 3편(`projects/retinol-first-use`, `retinol-vitc-combo`, `rejuran-healer-guide`): 웹 조사(출처 기사 1~2건)로 01~03 작성, 05는 `script_draft.md` 초안만(약 152~178자). 렌더링·업로드 안 함. 미확인: retinol-vitc-combo의 병용 안전성은 의료 출처 미확보(렌더링 금지), 리쥬란은 기사 1건 근거, 프로젝트 자료 수치 대조 전

### 2026-11-22 문맥점검 규칙 추가 (사용자 지시)
- 사용자 지시: 각 세션마다 문맥점검을 하고 반드시 기록. CLAUDE.md "문맥점검"과 스킬에 규칙 추가(일상어 여부·첫 3초 이해·앞뒤 일관성·출처 확인, 결과는 NOTES.md에 기록)

### 2026-11-22 문맥점검 규칙 보강 (사용자 지시: 점검만 하지 말고 수정하고 기록)
- 문맥점검은 점검에서 끝내지 않고 일상 용어·대화체·앞뒤 문장 뉘앙스에 맞게 수정하며, 수정 전→후와 이유를 기록하도록 CLAUDE.md·스킬 보강. 사용자가 직접 준 대본은 기존 규칙대로 문구를 바꾸지 않고 안만 알림

### 2026-11-23 이시연 스토리 시리즈 전체 삭제 (사용자 지시)
- 이시연 편 영상·프로젝트·대본·작업 기록을 모두 삭제함(업로드된 영상은 영향 없음). 삭제 내용은 git 이력에 남아 있음. 교훈은 CLAUDE.md에 정리됨: 전체 검사 후 렌더링, 대본은 처음부터 끝까지 읽고 날짜·시점·말투 연속성 확인, 부분 수정 반복 금지, 사용자 요청 없이 렌더링 금지

## 2026-11-24 클렌징 워터·화장솜 사용법 3편 (출처: 사용자가 보낸 대본 1198자, 스토리형 아님)
- 사용자 대본(약 3분 30초~4분)은 쇼츠 한 편 형식에 안 들어가 섹션 경계로 3편으로 나눔(문구는 한 글자도 바꾸지 않음, 원문과 공백 제외 1198자 일치 확인). A cleansing-water-wet-cotton(오프닝+본론1, 65.5초) / B cleansing-water-melt-grip(본론2+3, 77.0초) / C cleansing-water-direction-wrapup(본론4+엔딩, 87.5초). verify 3편 통과(소리·길이·장면 타이밍만)
- 내가 만든 것(사용자 대본에 없음): 영상 name·title·해시태그, 화면 글자(제목·부제·태그·요약 3줄·outro 문구), A·B outro 음성 "저장하고 다음 편도 확인하세요."
- 검사 결과: 형식 검사 3편 통과 / 전체 검사 오류 = B 음성 535자·C 594자(500자 한도 초과), C 장면2 금지어 '반드시'(대본 문장 "반드시 아래에서 위로 닦아야 한다는…"). 사용자 대본이라 규칙에 따라 바꾸지 않고 알림. 경고: 후킹·길이, C outro 저장·팔로우 유도 없음(원문 엔딩 그대로)
- 출처 확인: 문지르기·마찰 줄이기·스크럽 주의는 AAD/질병관리청 확인 항목. "5~10초 기다리기", "방향은 절대 규칙 없음", 보풀 있는 솜 자극, 물세안 필요 여부는 확인 안 함(미확인, 대본 문구는 제품 안내를 먼저 보라고 단서가 달려 있음)
- 연출: A hook sad·item normal(마찰 nodYes/적시기 applyCream/솜 확인 scratchHead)·outro normal / B hook angry·item normal(present·checkWatch·pointForward·shakeNo) / C hook normal·item(tilt·tiptoe·confused·nodYes)·outro happy. 신규 아이콘 cotton(화장솜)·clock(시계) 사용
- 장면 사진 확인: 글자·아이콘·표정 대체로 대사와 맞음. 문제: ①훅 자막이 캐릭터 머리와 겹침(전 편) ②C item3 제목 "토너 패드는 다름"이 27초 프레임에서 글자가 흩어져 보임(등장 애니메이션 중 프레임으로 추정, 38초에는 정상. 이전 영상에서도 같은 현상) ③B 64초 프레임에서 자막이 태그와 겹침(장면 전환 순간으로 추정). 음성 억양·싱크·전체 재생: 확인 전
- 업로드 대기열에 넣지 않음(유튜브에 올라가지 않음)

## 2026-11-24 중복 검토 (사용자 지시) — 클렌징 워터 3편 대 기존 영상
- 결과: 같은 제목·같은 주제의 업로드/예약/제작 영상은 없음(클렌징 워터·화장솜 주제는 기존에 없음). 기계 점검(대사 3글자 겹침): 기존 영상과 0.6 이상 겹친 장면은 C 마지막 요약 문장("세 가지만 기억하세요", toner-timing-guide와 0.7)과 A·B outro 문구(서로 동일 "저장하고 다음 편도 확인하세요")뿐
- 조언 단위 겹침(직접 읽고 확인): A "솜 충분히 적시기" ≈ toner-correct-use "화장솜은 충분히 적셔서", B·C "세게 문지르지 말기·마찰" ≈ toner-pad-bad-habits 첫째·toner-pad-3steps, C "토너 패드는 목적이 다름" ≈ 토너 패드 2편. 제품(클렌징 워터 대 토너)과 상황이 달라 중복으로 보지 않고 3편 유지, 사용자에게 보고
- 발견한 중복: 이 작업 전에 같은 대본으로 만들어 둔 단일 영상 초안(cleansing-water-low-friction, 미렌더링·미커밋 상태였고 backfill로 projects에 들어감)이 있었는데 모르고 3편으로 다시 만듦 → 3편이 대체하므로 초안 프로젝트 삭제. 재발 방지: 만들기 전 기존 초안·projects 확인(CLAUDE.md "중복 검토")
- 도구: pipeline/dup_check.py 추가(같은 제목 또는 장면 절반 이상 겹침이면 exit 1)

## 2026-11-24 중복 검토 — winter-numbers-routine (사용자 지시: 이미 올라간 영상과 겹치지 않게)
- 상태: 11-12 렌더링만 됨(content/videos/winter-numbers-routine.mp4), queue 항목 없음 → 업로드·예약 안 함
- 기계 점검(dup_check.py): 겹침 없음(대사 3글자 조각 기준). 직접 읽은 결과: 조언 단위로 겹침. ①winter-dry-skin(11-12 게시, 유튜브 9qxiu-3ge6s): 같은 주제·같은 4팁 중 3개(미지근한 물 세안·촉촉할 때 보습·실내 습도), 후킹도 "겨울만 되면"으로 같은 방향 ②moisturizing-habit-check(11-18)·night-moisture-order(11-21): "세안 직후 보습" 조언 반복 ③heater-mist-usage(11-24)는 난방·미스트 주제라 일부만 겹침
- 새로운 내용은 숫자 4개(샤워 5~10분·실내 18~22도·습도 40~60%)뿐. 출처: 샤워·3분 보습은 Cleveland Clinic·GQ Korea 확인, 습도 40~60%는 국내 자료(Cleveland Clinic은 30~50%), 18~22도는 2차 자료(20~22도 표기도 있음)
- 사용자 결정 대기: 11-12 대화에서 "기존 영상 삭제 후 교체"를 고르셨으나 그 뒤 12일간 영상이 늘어 기준이 바뀜. 유튜브 삭제는 되돌릴 수 없어 다시 확인 전에는 하지 않음

## 2026-11-24 겨울 영상 교체 (사용자 지시: 기존 영상 삭제 후 교체)
- 삭제 시도: `yt-delete.yml`(videoId 9qxiu-3ge6s) 실행 → 실패(HTTP 403 insufficientPermissions, 현재 유튜브 토큰은 업로드 권한만 있음). 영상은 아직 공개 상태. 대안으로 vidIQ로 비공개 전환을 시도했으나 YouTube 본인 인증이 필요해 사용자 승인 대기(미완료)
- 교체본: `winter-skin-4-numbers`(제목 "겨울 피부 숫자 4개, 이것만 기억하세요"). 기존 미업로드 초안 winter-numbers-routine(376자·약 60초, 규칙 초과)은 폐기·삭제(git 이력에 남음). 새 대본 6장면·공백 제외 138자, 형식·전체 검사 오류 없음, dup_check 겹침 없음(기계)
- 숫자·출처: 샤워 5~10분·씻고 3분 이내 보습(Cleveland Clinic·GQ Korea 확인), 습도 40~60%(국내 자료. Cleveland Clinic은 30~50%), 실내 18~22도(질병관리청 인용 2차 자료, 20~22도 표기도 있음). 물 온도·세안 시간은 근거 없어 미사용
- 문맥점검: 후킹 "겨울만 되면 피부가 당기나요?"(일상어), "숫자 네 개"로 통일(화면 "숫자 4개"). 앞 초안의 어색한 "겨울 거울 앞"은 폐기. 효능 단정 없음("맞춰 보세요·목표로 해 보세요")
- 연출: hook sad·worry / item1 faucet washFace·pointR·happy / item2 cream applyCream·both·shine / item3 heater thinking·pointL·normal / item4 humidifier stretch·up·happy / outro happy·waveBoth
- 예약: queue에 status generated, publishAt 2026-11-28T09:30Z(18:30 KST)로 추가(11-25~27 슬롯은 기존 영상이 차지). 렌더링 후 업로드 결과·장면 사진 확인 전
- 2026-11-24 17:22: vidIQ 인증 후 winter-dry-skin(9qxiu-3ge6s)을 비공개로 전환함(vidIQ 응답 privacyStatus private 확인, 조회 98·좋아요 2). 삭제는 아님(되돌릴 수 있음). 교체본 winter-skin-4-numbers 렌더링 결과는 확인 전

## 2026-11-24 2주 실험 시작(사용자 승인) + 교체본 결과
- 실험 규칙을 CLAUDE.md("2주 실험")·스킬 shorts-script-quality·gpt-prompt.md·roles 2·5에 반영. 스토리 규칙은 폐기. `rules.py`는 item 1~4·title/summary 선택, `validate_cards.py`는 item 1~2개 권장 경고로 변경(시험: 현재 cards.json 검사 통과, 경고 1건)
- 측정 계획: 12-08 `analytics.yml`로 조회·평균 시청 비율·구독 증가를 실험 전(11-09~21: 총 조회 약 2,600, 구독 0)과 비교
- 교체본 winter-skin-4-numbers: 첫 렌더링은 apt 서버 시간 초과로 실패(대본 문제 아님) → 재실행 성공. verify 통과(길이 31.5초, 평균 -18.5dB, 장면 6개; 발음·자막 내용·장면 사진은 확인 전). 유튜브에 비공개+예약(2026-11-28 18:30 KST)으로 업로드됨(videoId nmCLihc_6xA). 이 영상은 item 4개라 실험 규칙(1~2개)에는 안 맞지만 31.5초라 그대로 두고, 실험 규칙은 다음 영상부터 적용
- 다음: 캐릭터 시안 2~3종, 검수 에이전트로 다음 대본 작성

### 2026-11-26 사용자 기획서(노랑이 겨울 3편) 중 1편 제작·예약 (office-heater-direction)
- 출처: 사용자 기획서. 2편(샤워 세안)은 winter-dry-skin·winter-skin-4-numbers와 겹쳐 사용자 지시로 제외. 3편(바셀린)은 vaseline-cheek-care로 뒤이어 제작
- 점검: `validate_cards.py --allow-existing` 오류 없음, `dup_check.py` '만들지 않음' 0건(공통 outro 장면만 겹침), 별도 검수 에이전트 지적 10건 반영(상세 `projects/office-heater-direction/08_verify/script_review.md`)
- 지정한 동작·표정: hook sad/worry, item1 normal/shakeNo/pointL(heater), item2 happy/wipe/both(humidifier), outro happy/waveBoth
- 사실 출처: 가습기 정기 청소만 AAD 직접 확인. 히터 방향 효과·난방과 습도 관계는 미확인(권유형으로 씀). 숫자는 '오후 3시' 상황 설정과 '한 가지' 개수 표현뿐, 의학 수치 아님
- 예약: queue에 status generated, publishAt 2026-11-29T09:30Z(11-29 18:30 KST). 렌더링·업로드 결과, 장면 사진, 음성은 확인 전
- 1편 office-heater-direction 결과(2026-11-26, Actions 실제 실행): 렌더링 성공(2m50s), verify 통과(길이 26.0초, 평균 -18.9dB, 장면 4개), 유튜브 비공개+예약 업로드 완료(videoId GfCqjFuuT7c, publishAt 2026-11-29 18:30 KST). 장면 사진 4장(2·9·18·22초)을 직접 확인: 화면 글자 깨짐 없음, 표정·대사 일치. 발견: hook 큰 제목 '얼굴이 당기면'과 비트 자막 '얼굴이 당기나요?'가 같은 말 반복(규칙 위반, 1편은 이미 예약되어 그대로 둠). 음성 발음·전체 재생은 확인 전. 영상 길이 26.0초로 실험 목표 30~35초에 못 미침(허용 25~40초 안)

### 2026-11-26 3편 vaseline-cheek-care 제작·예약 (사용자 기획서 3편)
- 점검: validate_cards 오류 없음, dup_check '만들지 않음' 0건(공통 outro만 겹침), 별도 검수 지적 반영(상세 projects/vaseline-cheek-care/08_verify/script_review.md)
- 후킹 자막 반복 방지: 제목 '크림 먼저, 바셀린은 한 겹'으로 변경
- 지정한 동작·표정: hook sad/worry, item1 normal/thinking/pointR(pimple), item2 happy/applyCream/both(cream), outro shine/waveBoth
- 사실 출처: 여드름 피부는 얼굴에 바셀린 피하기만 AAD 직접 확인. 크림 먼저 순서·수분 증발 감소는 미확인(권유형). 숫자는 '한 겹'·'한 가지' 표현, 의학 수치 아님
- 예약: queue status generated, publishAt 2026-11-30T09:30Z(11-30 18:30 KST). 결과·장면 사진·음성은 확인 전
- 3편 vaseline-cheek-care 결과(2026-11-26, Actions 실제 실행): 렌더링 성공, verify 통과(길이 27.0초, 평균 -18.4dB, 장면 4개), 유튜브 비공개+예약 업로드 완료(videoId wbIlRBSi6qc, publishAt 2026-11-30 18:30 KST). 장면 사진 4장(2·9·18·22초) 직접 확인: 글자 깨짐 없음, 표정·대사 일치. 후킹 큰 제목 '크림 먼저,'가 비트 자막 '…크림 먼저,'와 같은 말로 반복됨(제목을 바꿨지만 반복은 남음, 이미 예약되어 그대로 둠). 다음 영상부터 hook 제목과 첫 대사에 같은 구절을 쓰지 않는다. 음성 발음·전체 재생은 확인 전. 영상 길이 27초로 실험 목표 30~35초에 못 미침(허용 25~40초 안)

### 2026-11-27 후킹 자막 반복 수정 교체본 (사용자 지시: 자막 반복은 고친다)
- office-heater-direction-v2: hook 대사만 변경 '오후 3시만 되면 얼굴이 당기나요? 히터 바람부터 돌려 보세요.' → '사무실 책상에서 얼굴이 쩍쩍 마르나요? 히터 바람부터 돌려 보세요.'(큰 제목 '오후 3시, 얼굴이 당기면'과 같은 말 반복 제거). 나머지는 원본과 같음. validate 오류 없음, dup_check는 원본과 '제목 같음'(교체본이라 정상)
- 원본 GfCqjFuuT7c(11-29 18:30 KST 예약)와 교체본이 같은 시각에 중복 공개되지 않도록 원본을 비공개로 돌려야 함 — 사용자 승인 대기(삭제 아님, 되돌릴 수 있음)
- 1편 교체본 office-heater-direction-v2 결과(2026-11-27, Actions 실제 실행): 렌더링 성공, verify 통과(길이 26.5초, 평균 -19.0dB, 장면 4개), 유튜브 비공개+예약 업로드 완료(videoId euCP07XuV9s, publishAt 2026-11-29 18:30 KST). 장면 사진·음성은 확인 전
- vaseline-cheek-care-v2: hook 제목 '크림 먼저,/바셀린은 한 겹' → '크림 먼저,/얇게 한 겹', hook 대사 '볼 각질에 바셀린만 바르나요? 크림 먼저, 한 겹만 얹어 보세요.' → '볼이 하얗게 일어나서 바셀린을 찾나요? 순서만 바꿔 보세요.'(제목과 같은 구절 반복 제거). validate 오류 없음. 원본 wbIlRBSi6qc(11-30 예약)는 비공개로 돌릴 예정(사용자가 "알아서 하라"고 위임, 삭제 아님)

### 2026-11-29 사용자 6개 지적 대응 (중복·지침·폴더·글꼴·제작방식·재발방지)
- 중복 점검(사람이 읽음): 3편(vaseline-cheek-care, v2)의 "크림 먼저+바셀린 얇게" 장면이 night-moisture-order(#4 크림 한 번 더+바셀린 소량)와 같은 조언 → 폐기하고 vaseline-face-check로 교체(여드름 피부 주의 + 건조 피부는 로션보다 연고, 둘 다 AAD 직접 확인, 기존 영상에 없음). 1편(office-heater-direction)은 heater-mist-usage와 소재(히터 바람)만 같고 조언(방향 돌리기+가습기 물통 청소)이 달라 유지. dup_check는 outro 공통 문구만 겹침
- 문맥점검·검수(vaseline-face-check): 별도 에이전트 지적 6건 반영(상세 projects/vaseline-face-check/08_verify/script_review.md). 고친 것: '보습이 잘 되고'→'효과적이고 자극도 덜한 편'(근거 범위), '피하세요. 쓰기 전에 물어보세요'→'피하는 게 좋아요. 쓰고 싶다면 약국에 먼저 물어보세요'(모순), '바셀린 전에'→'바셀린 체크', '연고 제형'→'연고 타입', outro에 시리즈 예고 추가
- 지정한 동작·표정: hook sad/worry, item1 normal/thinking/pointR(pimple), item2 happy/nodYes/both(bottle), outro shine/waveBoth
- 글꼴: 제목 Black Han Sans·항목 제목 Do Hyeon·자막 Jua(모두 OFL, public/fonts에 번들). 로컬 `remotion still`로 hook·item 장면 사진 2장 직접 확인(글자 깨짐 없음, hook 자막 66px는 긴 문장에서 2줄로 줄바꿈). 조회수가 오르는지는 미확인
- 폴더: pipeline/README에 사용자 9단계↔폴더 대응표 추가, 대체된 원본 status.json에 superseded_by 기록
- 재발 방지: CLAUDE.md "재발 방지" 절에 반성 7건과 규칙 기록
- 미확인: v3 렌더링·업로드 결과, 장면 사진·음성, 새 글꼴이 실제 시청 유지에 주는 효과. 제작 방식 확장(새 장면 유형 등)은 아직 코드 없음

### 2026-11-30 중복 영상 예약 해제 시도 (실패 기록)
- 바셀린 v1(wbIlRBSi6qc)·v2(8R6bZE4-A2o)가 v3(BFwKTyVryss)와 같은 시각(11-30 18:30 KST)에 공개 예정. vidIQ `update_video`는 크레딧 부족(4개 남음, 5개 필요)으로 실패
- 유튜브 API 직접 전환도 실패: 저장소 YT_REFRESH_TOKEN 권한이 업로드 전용이라 videos.update가 403 `insufficient authentication scopes`. 같은 이유로 yt-delete도 권한 부족일 가능성이 높음(미확인). 시도한 비공개 전환 코드는 되돌림
- 남은 방법: 사용자가 YouTube 스튜디오에서 직접 비공개 전환, 또는 vidIQ 크레딧 충전 후 재시도
- 2026-11-30 영상(N2HVpnh1uiY) 읽기 시도 실패: 작업 환경은 유튜브 접속 차단, vidIQ 크레딧 부족, GitHub Actions의 yt-dlp·youtube-transcript-api는 유튜브가 "봇 확인/IP 차단"으로 거절(쿠키 없이는 불가). 쓸모없어 워크플로는 되돌림

### 2026-12-01 바셀린 영상 불만·삭제
- 사용자: "이번에 올라간 바세린 진짜 엉망이다" → "열받아서 지웠다". 어느 videoId를 지웠는지, 남은 바셀린 영상(wbIlRBSi6qc·8R6bZE4-A2o·BFwKTyVryss)의 현재 상태는 확인 전
- Claude 확인(저장 파일·장면 사진): ①세 영상이 모두 11-30 18:30 KST 예약이었고 원본 비공개 전환은 실패한 기록뿐 ②흰 배경에 빈 공간이 크고 보조 글씨가 작음 ③11-29 결정한 실사 사진+큰 제목 스타일이 코드에 없음(vaseline-face-check는 그 뒤 기존 스타일로 렌더링) ④face-check 훅 음성에 '바셀린'이 없고 2번 장면이 '피하라→연고가 낫다→단'으로 흐름이 꼬임
- 1편도 GfCqjFuuT7c·euCP07XuV9s가 11-29 같은 시각 예약이었고 원본 비공개 전환 기록이 없음 → 중복 공개 여부 확인 필요
- 예약 대기 영상 없음(queue 확인), 자동 제작은 PAUSE 유지

### 2026-12-01 오후 수정 화장 쇼츠 (사용자 대본, TTS 빠르게) — 브랜치 shorts/afternoon-makeup
- 요청: 사용자 대본 그대로, TTS를 기존보다 빠르게 하고 영상도 맞춤. 대본 문구는 바꾸지 않음(공백 제외 217자 일치 확인)
- 결과: `content/videos/afternoon-makeup-touchup.mp4`(브랜치에 있음), 33.6초, 1080x1920, SunHi +25%(기존 +10%). 기존 속도의 원본 음성 합계 41.3초(앞뒤 무음 포함). verify 통과(소리·길이·장면 타이밍), 평균 -18.0dB·최대 -2.9dB
- 새 방식: `scripts/tts_sync.py`(edge-tts 단어 시각으로 자막 싱크, 앞뒤 무음 제거), `src/MakeupFix.tsx`(전용 장면 그림 SVG, 큰 제목, 노랑이 작게+말풍선), 워크플로 `makeup.yml`(브랜치 전용, 업로드 없음). 1차 실행은 장면 여유 0.12초가 검사 기준(0.2초)에 걸려 실패 → 0.22초로 수정 후 통과
- 11-29 결정한 실사 사진 스타일은 적용 못 함(쓸 수 있는 실사 사진을 이 환경에서 확보하지 못해 직접 그린 그림 사용)
- 지정한 표정·동작: hook sad/worry, why normal/shakeNo, 1단계 happy/pointForward, 비비기 sad/thinking, 2단계 happy/applyCream, 3단계 happy/nodYes, 얇게 normal/present, 핵심 shine/joy, outro shine/waveBoth
- 문맥점검: 대본은 사용자 원문 그대로. Claude가 만든 것: 영상 name·title·해시태그, 화면 제목, 말풍선, 그림 속 글자, 자막 줄 나눔. 장면 사진(1초 간격)에서 글자 깨짐·가림 없음. 첫 프레임은 노랑이가 화면 왼쪽에서 들어오는 중이라 일부 잘림
- 중복: dup_check 겹침 없음, 기존 대본에서 수정 화장·쿠션·티슈 주제 없음
- 미확인: 음성 발음·전체 재생 청취, 화장법 효과의 출처(검색했으나 해당 조언을 직접 뒷받침하는 자료 확인 못 함), edge-tts 음성의 상업적(수익화) 이용 허락
- 음성 대안 후보(미시험): Supertonic 3(한국어 지원, 모델 라이선스 Open RAIL-M, 사용 제한 조항 있음)
- 업로드 대기열에 넣지 않음

### 2026-12-01 오후 수정 화장 v2 (실사 사진) — 브랜치 shorts/afternoon-makeup
- 사용자 지적: 원한 것은 여자 사진이지 그림이 아님(11-29 결정한 실사 스타일). 앞으로 사람 장면은 실사 사진을 쓴다. 사진이 없으면 그림으로 바꾸기 전에 먼저 묻는다
- 처음 보낸 일러스트 스토리보드를 자르던 중 사용자가 실사 4칸 이미지로 바꿔 보냄 → 실사만 사용. 4칸의 자막 위 영역만 잘라(약 510x220) Real-ESRGAN으로 4배 확대 → `shorts-video/public/photos_makeup/`
- 결과: `content/videos/afternoon-makeup-touchup-v2.mp4`(브랜치), 33.6초, 1080x1920, 음성·대본은 v1과 같음(SunHi +25%). verify 통과, 평균 -18.0dB. 장면 사진(1초 간격) 확인: 글자 가림 없음
- 화면: 흐린 사진 배경 + 가운데 사진(확대·이동) + 빨간 점선 표시·X/O·비교 칩 + 흰 상자 자막 + 노랑이. 원본 이미지의 자막은 오류(반복 문장)가 있어 쓰지 않음
- 문맥점검: 대본 원문 유지. 새 화면 글자 없음(v1의 제목·말풍선 재사용, 요약 칸 글자 동일)
- 미확인: 음성 청취·전체 재생, 사진의 생성 도구·상업 이용 조건, edge-tts 수익화 이용 허락, 화장법 효과 출처
- 업로드 대기열에 넣지 않음. AI 생성 실사 영상이면 유튜브 업로드 때 '변경·합성 콘텐츠' 공개 설정 필요(YouTube 도움말 14328491). 현재 `upload_youtube.py`에는 이 설정이 없음

### 2026-12-01 AI 이미지 표시·노랑이 구독·자동화 (v3, main에 합침)
- 요청: ①우측 하단에 작게 'AI 이미지' ②노랑이 구독 유도 문장 ③제미나이 아이디어→GPT 대본→제미나이 이미지 수작업 자동화. 이어서 "수정해"(알린 대사 2곳)
- 사용자 진술: 장면 사진은 제미나이로 만든 AI 이미지
- 결과: `content/videos/afternoon-makeup-touchup-v3.mp4`, 39.2초, 1080x1920, 평균 -17.9dB, verify 통과(소리·길이·장면 타이밍). 2주 실험 목표(30~35초)보다 김(사용자 대본+구독 장면). v1·v2·v3는 같은 영상의 판본이므로 v3만 사용
- 추가: `src/Subscribe.tsx`(AI 이미지 26px 표시, 노랑이가 자라고 구독 버튼이 눌리는 장면, 동작 love·표정 shine), 4번 동작 thinking→worry, 저장 장면 waveBoth→present
- 대사·화면 글자 수정 전→후와 별도 검수 결과: `projects/afternoon-makeup-touchup-v3/08_verify/script_review.md`
- 장면 사진 확인(렌더 결과 약 2.5초 간격): 대사와 표정 맞음(문제 대사 sad, 해결 happy/shine), 글자 가림 없음. 장면 전환 직후 약간의 시간 동안 제목이 작게 나타나고 요약 장면은 흰 칸이 먼저 보임(등장 애니메이션)
- 자동화: `pipeline/photo/make.py`, 워크플로 `photo-short.yml`(makeup.yml은 삭제·통합), 사용법 `pipeline/photo/README.md`. 업로드는 하지 않음
  - 확인됨(Actions 실제 실행): step=script — OpenRouter 실제 호출로 `winter-mask-pack-time` 초안 생성(시험용, 미렌더링). step=video — v3 재렌더 성공
  - 확인됨(로컬, 가짜 응답): 4칸 격자 그림 자르기, 그림 없을 때 중단, 형식 위반 대본 거절, 장면 사진 렌더
  - 미확인: Cloudflare 이미지 생성(키 없음), 올린 그림으로 새 영상을 Actions에서 끝까지 만들기, 웹 'Run workflow' 버튼 실행
  - 초안 품질 문제: AI가 확인 안 된 출처("대한피부과학회")를 적음 → 프롬프트에 금지 추가, 사실 목록에 [확인 전] 표시. 보강 후 재호출 시험은 안 함
- `upload_youtube.py`: cards.json 또는 queue에 `synthetic`이면 `status.containsSyntheticMedia=true`. 실제 업로드로는 미확인
- `dup_check.py`: 고정 구독 장면은 비교에서 제외
- 조사(공식 문서): 제미나이 이미지 API 무료 등급 없음, Cloudflare Workers AI 하루 10,000 Neurons 무료, FLUX.2 klein 4B 모델 Apache 2.0
- 미확인(영상): 음성 청취·전체 재생, edge-tts 수익화 허락, 화장법 효과 출처
- 세션 12시간 초과(07:59~21시) → 임시 파일 정리, 작업 커밋 완료

### 2026-12-01 대본 붙여넣기 입력 (사용자 선택 A: 아이디어 제미나이·대본 GPT는 수동, 이후 자동)
- 추가: `pipeline/photo/paste.py`, 입력 파일 `pipeline/photo/script.txt`(GitHub 웹에서 붙여넣고 커밋하면 실행, 처리 후 비움), `pipeline/photo/GPT지시문.md`
- 동작: 대사 문구 불변, 자막 줄만 17자 이하로 나눔. 지시문 형식이면 화면 제목·말풍선·그림 설명을 그대로 쓰고, 일반 대본이면 무료 AI가 채움(사진 4장을 여러 장면이 함께 사용). 구독 장면 자동 추가, 중복이면 중단
- 확인됨(Actions 실제 실행, 시험 브랜치 `test/paste`, 병합 안 함): 일반 대본 2건 처리(OpenRouter 실제 호출), 올린 4칸 그림→음성→영상까지 성공(19.4초, -18.0dB, verify 통과). 장면 사진 5장 확인: 대사·표정 맞음. 그림은 다른 영상의 시험용이라 내용 불일치(예상한 것)
- 확인됨(로컬): 기존 메이크업 대본의 자막=원문(공백 제외 217자), 같은 대본은 중복 중단, 지시문 형식은 AI 작성 없이 처리
- 품질: 무료 AI가 쓴 화면 글자는 어색함. 1차 시험 '마디 갈라?'·'꾸며!' → 지시 보강·검수 후 1회 재작성 추가 → 2차 시험 '깨끗하게 해요!'·'반듯하게 해요!'(여전히 어색, 검수는 지적 없음으로 판정). GPT 지시문 형식 사용을 권장
- 미확인: 사용자가 GPT 지시문으로 받은 실제 답의 처리, GitHub 웹에서 사용자가 직접 붙여넣기, 음성 청취, Cloudflare 이미지 생성

### 2026-12-02 사무실 수정 화장 1분 보습 (사용자 A안, 대본 `script-1202-0758`) — 그림 대기
- 사용자 대본(시나리오 A)을 문구 불변으로 처리. 기존 `afternoon-makeup-touchup`(v3)와 조언이 5장면 모두 겹친다고 보고했고(기계 점검은 "겹침 없음"이라 사람이 읽고 판단), 사용자가 "A안"으로 제작 지시 → script.txt에 '중복 허용' 표시. 이전 요청(크림 두껍게 바르기 대본)은 `moisturizing-habit-check` 등과 겹쳐 사용자 중단
- 장면 6개(사용자 스토리보드 구성에 맞춰 둘째 단계를 2장면으로 나눔). 화면 제목·말풍선은 Claude가 작성, 별도 검수 에이전트 지적 3건 반영: 말풍선 "톡톡요!"→"조금만요!", 4번 제목 "많이 말고/소량만"→"손끝으로/톡톡", 5번 제목 "문지르지 말고/톡톡"→"10초 뒤/퍼프로", 1번 제목 물음표 제거
- 연출: 훅 sad/worry, 1단계 sad/shakeNo, 2단계 happy/applyCream, 3단계 normal/patFace, 4단계 happy/checkWatch, 마무리 shine/present, 구독 shine/love(자동 지정). 렌더링 후 장면 사진 확인 전
- 알림: 금지어 '무조건'(사용자 대본이라 유지), 대사 공백 제외 291자(약 45초 추정), '디메치콘' 없음. 효능 문구·근거(미국피부과학회 등)는 출처 확인 못 함(미확인). 사용자 스토리보드 그림은 첨부되지 않아 렌더링 전
- 추가: 6칸 격자 그림 자르기(가로2×세로3), 문장 끝에서 자막 줄바꿈, 마무리 장면은 항상 shine/present
- 미확인: 영상 렌더링·음성

### 2026-12-02 office-moisture-touchup 영상 완성 (사용자 텍스트파일 기준 재작성)
- 이전 처리본 `script-1202-0758`(제가 화면 글자를 줄여 쓴 것)은 삭제하고, 사용자 텍스트파일의 '화면 자막'·'영상 연출'로 다시 작성. 대사는 원문 그대로, 직접 쓴 것은 말풍선 6개뿐
- 그림: 사용자가 만든 6칸(가로2×세로3) 한 장을 자동으로 잘라 장면 1~6에 순서대로 사용(1 걱정, 2 티슈, 3 보습제 덜기, 4 볼에 톡톡, 5 퍼프, 6 미소). 'AI 이미지' 표시 포함, `synthetic` true
- 연출(자동 지정): 훅 sad/worry, STEP1 sad/shakeNo, STEP2 happy/applyCream, 소량 normal/patFace, STEP3 happy/checkWatch, 마무리 shine/present, 구독 shine/love
- 렌더링: 46.8초, 평균 -18.2dB, 장면 7개 타이밍 통과(Actions). 장면 사진 7장 중 6장 직접 확인: 제목 글자 맞음·그림과 대사 일치. 구독 장면과 음성 발음·싱크 청취는 확인 전
- 경고: 길이 46.8초는 2주 실험 목표(30~35초)보다 김(사용자가 40~55초로 요청). 금지어 '무조건' 유지(사용자 대본). 성분·효능 근거 미확인. 기존 v3와 조언 겹침(사용자가 알고 지시)
- 첫 실행 실패 원인: Actions 서버의 apt 미러가 느려 ffmpeg 설치 실패(확인됨). 워크플로를 이미 있으면 건너뛰고 apt 2회 실패 시 pip 정적 ffmpeg 사용으로 변경, 재시도 성공
- 업로드·예약: 하지 않음(queue 미등록)
- 2026-12-02 길이 단축(사용자 "시간을 줄이는 쪽"): 대사는 그대로 두고 음성 속도 +25%→+40%. 46.8초→42.1초(Actions, 소리·타이밍 통과, -18.3dB). 영상 장면 구성·그림 동일. 빨라진 음성의 알아듣기는 청취 확인 전. 같은 이름 파일을 덮어씀(이전 46.8초본은 git 이력에 있음)
- 렌더링 2회 실패 원인(확인됨): Actions 서버 apt 미러 지연으로 ffmpeg 설치 실패. 워크플로가 GitHub 정적 ffmpeg 빌드를 먼저 받도록 변경해 성공
- 10초 카운트다운: 사용자 문의에 설명함, 아직 넣지 않음(결정 대기)
- 2026-12-02 시험용·폐기 정리(사용자 지시): 삭제 `projects/winter-mask-pack-time`(시험 초안), `afternoon-makeup-touchup`·`-v2`(v3로 대체된 이전 버전)와 해당 영상 파일, 원격 브랜치 `test/paste`·`feature/photo-paste`·`shorts/afternoon-makeup`(병합 완료). 유지: `afternoon-makeup-touchup-v3`(완성본, 중복 점검 기준), `content/queue.json`의 폐기·삭제 기록(업로드 이력). 삭제분은 git 이력에서 복구 가능

### 2026-12-03 앰플·크림 수부지/악건성 (사용자 GPT 대본, 1번 "중복 알고 제작") — 이름 `ampoule-cream-skin-type`
- 사실: 12-03 10:11 대본을 붙여 주셨고, 일부(악건성=night-moisture-order, 흡수 대기=skincare-30sec-habit)가 겹친다고 알린 뒤 사용자가 1번을 선택. 신규 부분은 수부지 구성과 타입 구분
- 사고(제 잘못): 대화 정리 중 붙여넣은 대본 원문이 사라졌고, 원문을 파일로 저장하지 않은 것이 원인. 11:03~11:10 사이 사용자가 다시 붙여넣어 복구. 원문은 `pipeline/photo/pasted/2026-12-03-ampoule-cream.txt`, 그림 5칸 분할본은 `pipeline/photo/pasted/img-2026-12-03/` (재발 방지 규칙은 CLAUDE.md)
- 처리: 대사·화면 자막은 원문 그대로(자막 줄만 분할). 직접 쓴 것은 말풍선 5개·제목·해시태그뿐
- 그림: 사용자 5칸(세로 1 + 2x2)을 칸 경계 좌표로 잘라 1~5번 장면에 순서대로 사용
- 별도 검수 에이전트 지적 반영(말풍선 전→후): "당기고 번들대요!"→"당기고 번들거려요…"(표준어·걱정 장면에 맞는 어조), "얇게 쓸게요!"→"얇게 바를게요!", "한 번 더요!"→"볼엔 한 번 더!"(무엇을 더 하는지 명확히), "기다려요!"→"흡수 기다려요!". "저장 꾹!"·제목·해시태그는 문제없음
- 제목(Claude가 씀): 앰플·크림, 수부지와 악건성은 이렇게 다르게! / 해시태그 8개: #Shorts #수부지 #악건성 #앰플 #수분크림 #스킨케어루틴 #겨울철피부관리 #노랑이스킨랩
- 알림: 대사 공백 제외 약 432자(구독 장면 포함 470자) — 앞서 330자로 말한 것은 틀린 추정이었음. 2주 실험 목표(30~35초)보다 훨씬 김. 음성 속도 +40% 적용(직전 영상과 같게). 금지어·효능 문구 판단은 하지 않음(사용자 대본). 글리세린·히알루론산·판테놀·세라마이드 효능 출처는 미확인
- `validate_cards.py`는 InfoCard용 형식이라 사진 쇼츠 cards.json에는 맞지 않아 오류가 나옴(장면 type·글자 수 한도). 사용자 대본은 규칙 적용 대상 아님
- 렌더링(Actions 실제 실행, 12-03 17:13): `content/videos/ampoule-cream-skin-type.mp4`, 64.5초, 1080x1920, 평균 -17.8dB, 장면 6개(구독 장면 포함), verify 통과(소리·길이·장면 타이밍). 경고: 목표 25~40초·쇼츠 권장 60초 초과(사용자 대본이라 알리기만)
- 연출(자동 지정): 훅 sad/worry, STEP1 sad/applyCream, STEP2 happy/present, STEP3 normal/checkWatch, 요약 shine/present, 구독 shine/love
- 장면 사진 6장(17:13 새 파일, 장면당 1장) 직접 확인: 제목·말풍선 글자 깨짐 없음, 그림과 대사 순서 일치, 'AI 이미지' 표시 있음. 요약 장면(5)은 마지막 자막 "노랑이 스킨랩이었습니다!"가 사진 아래쪽에 반투명 상자로 겹쳐 보임(가독성 확인 필요). STEP 2(악건성) 장면의 표정이 웃는 눈(happy)인데 대사는 건조·장벽 관리 설명이라 어긋날 수 있음 — 다음 수정 후보
- 확인 전: 음성 청취·발음(+40%)·싱크, 전체 재생, 성분 효능 출처, edge-tts 수익화 허락
- 업로드·예약: 하지 않음(queue 미등록). 사용자 확인 후 진행

### 2026-12-03 ampoule-cream-skin-type 길이 단축(사용자 "길이가 너무 길다 줄여봐" → A안 선택, "30초보다 끈적임" 문장 유지 요청)
- 대사 공백 제외 432자 → 359자(구독 장면 제외, 구독 장면 포함 397자). 원문 대비 뺀 것: 장면2 "글리세린이나 히알루론산이 들어간"·"이때", 장면3 "글리세린이나 판테놀 성분이 들어간"·"함유된"·"피부", 장면4 "그리고"·"피부에 가볍게", 장면5 "내 피부 타입에 맞는 방법을 오늘 밤부터 적용해 보세요". 사용자 요청으로 장면4의 "정해진 30초보다 피부에 남은 끈적임과 제형의 궁합이 중요합니다."는 유지. 줄임안 전문: `pipeline/photo/pasted/2026-12-03-ampoule-cream-short.txt`
- 별도 검수 에이전트 지적: 장면2 "유분이 적은 제형" 삭제로 뜻이 약해짐 → 원문 문구 복원(반영). 장면4 "정해진 30초"가 앞에서 설명되지 않아 처음 듣는 사람은 뜻을 모를 수 있음 → 원문 문장이라 그대로 두고 사용자 결정(미결정)
- 연출 수정: STEP 2(악건성) 표정 happy → 기본(normal)으로 변경(대사가 건조·장벽 설명이라 웃는 눈이 어긋남)
- 음성 속도 +40% 유지(더 올리면 알아듣기 어려움)
- 렌더링(Actions 실제 실행, 12-03 19:51): `content/videos/ampoule-cream-skin-type.mp4`, 55.4초(이전 64.5초), 평균 -17.9dB, 장면 6개, verify 통과(소리·길이·장면 타이밍). 경고: 목표 25~40초보다 김(사용자 대본이라 알리기만). 60초 초과 경고는 사라짐. 예상 51초보다 4초 더 길게 나옴(추정이 낙관적이었음)
- 장면 사진 6장(19:51 새 파일) 직접 확인: STEP 2 표정이 기본으로 바뀜(웃는 눈 해소), 5번 장면 마지막 자막은 겹침 없이 정상(이전 겹침은 등장 애니메이션 순간 캡처로 추정, 확정 아님), 글자 깨짐 없음
- 확인 전: 음성 청취·발음·싱크(+40%), 전체 재생, 성분 효능 출처
- 업로드·예약: 하지 않음(queue 미등록)

### 2026-12-04 ampoule-cream-skin-type 예약 (사용자 "이대로예약")
- 사실: 썸네일 `content/thumbnails/ampoule-cream-skin-type.png`(1080x1920, 검은 한도 폰트 "앰플과 크림, / 수부지 vs 악건성!", 사진은 사용자 1번 그림 크롭)을 새로 만듦. 첫 시도에서 "·" 글자가 폰트에 없어 비고, 얼굴이 잘려 글자·크롭을 고쳐 다시 만든 것을 눈으로 확인
- queue 등록: status rendered, publishAt 2026-12-04T09:30:00Z(12-04 18:30 KST), synthetic true. 제목·설명문·해시태그 7개는 Claude 작성(설명문은 대본 내용만 요약, 금지어 검사 통과). 업로드는 upload-short 워크플로 실행 결과를 확인한 뒤 아래에 기록
- 업로드 결과(Actions 실제 실행, 12-04 00:07 KST): 성공, videoId `OzduNb6w0Ho`, 비공개+예약 공개 2026-12-04T09:30:00Z(18:30 KST), queue status uploaded. 확인 전: 유튜브 스튜디오에서 예약·썸네일 적용·'변경·합성 콘텐츠' 표시가 실제로 반영됐는지(로그·queue 기준만 확인)

### 2026-12-04 조회수 급감 조사 (사용자 "알고리즘에서 배제된 것 아니냐", "합성 표시가 주원인 같다")
- 방법: `analytics.yml`을 실제 실행(REST로 호출, 12-04 12:13·12:15)하고, `fetch_analytics.py`에 일별 조회수(채널·쇼츠 피드·queue 영상별)를 추가함. 결과는 `content/analytics/report.txt`·`latest.json`
- 확인된 사실: 분석 API 데이터는 2026-12-01까지만 있음(1~3일 지연). 12-02 이후(사무실 영상 jICugFgH_d4, 앰플 영상)는 아직 API로 볼 수 없음(사용자가 스튜디오에서 본 값: 게시 38시간 16회)
- 영상별 공개 첫 이틀 조회(API): 11-20 cleansing-oil 878, 11-21 night-moisture 920, 11-22 winter-redness 147, 11-23 blackhead 292, 11-24 heater-mist 124, 11-25 skincare-30sec 111, 11-26 toner-pad-bad 161, 11-27 toner-pad-3steps 333, 11-28 winter-skin-4-numbers 163
- 확인된 사실: 11-29 공개 office-heater-direction-v2(euCP07XuV9s), 11-30 공개 vaseline-cheek-care-v2(8R6bZE4-A2o)·vaseline-face-check(BFwKTyVryss)는 12-01까지 일별 조회 0(원본 GfCqjFuuT7c·wbIlRBSi6qc도 0). 이 영상들은 합성 표시를 켜지 않았음(표시는 12-02 사무실 영상부터)
- 결론(확인된 범위): 합성 표시가 조회수 급감의 시작 원인이라는 증거 없음(감소가 표시 이전에 시작). 표시를 켠 영상의 효과는 12-02 이후 데이터가 API에 반영돼야 판단 가능. 알고리즘 배제 여부는 확인 못 함(스튜디오 제한사항 표시 확인 필요, 미확인)
- 원인 후보(추정, 미확인): 11-27~11-30 사이 같은 주제를 삭제 후 재업로드한 영상(교체본)을 연달아 올린 것 — 증명되지 않음. 11-29 이전 영상들도 첫 이틀 조회가 11-23 이후 줄어드는 경향
- 유튜브 고객센터(확인): 화면 문구는 공개 방법으로 인정한다는 언급 없음, AI 사용 공개 설정이 공식 방법. 공개 자체는 시청자층·수익 창출 자격에 영향 없다고 명시. 계속 미공개 시 라벨 직접 적용·삭제·파트너 프로그램 정지 가능. 실제 사람처럼 보이는 AI 사진은 표시 유지
- 정정(12-04 12:23, 사용자 스튜디오 캡처 확인): 목록에 "비공개·업로드됨·조회 0" 영상 2편이 있음 — 제목이 "사무실에서 오후 3시만 되면 얼굴이 당긴다면? 히…"와 "볼 각질에 바셀린만 바르고 있다면? 크림 먼저, 바…"(날짜 11.26 업로드). 이 영상들은 공개된 적이 없어 조회 0이 정상이며, 위의 "교체본 연달아 업로드가 원인 후보"는 이 영상들에 한해 근거가 못 됨(철회). videoId(euCP07XuV9s 등 어느 것인지)와 비공개 전환 주체는 캡처에 ID가 없어 확인 못 함(기록상 Claude의 API·vidIQ 비공개 전환은 실패였고, 11-24 winter-dry-skin만 vidIQ로 성공)
- 미확인: 11-30 공개 예정이던 vaseline-face-check(BFwKTyVryss)와 12-02 사무실 영상의 목록 행(캡처 위쪽에 잘려 있음), 제한사항 열(캡처에서 모든 행이 "—")
- 사용자 스튜디오 캡처(12-04 12:26, 목록 맨 위) 확인: 12.4 앰플·크림 예약됨 0회 / 12.2 사무실 영상 공개 16회 / 11.28 숫자4개 166 / 11.27 토너패드 347 / 11.26 토너패드3가지 173. 11.29~12.01 날짜의 공개 영상 행이 없음(교체본·바셀린 등은 비공개 또는 삭제 상태로 보임, 삭제 대상은 사용자 말씀대로 하나 이상, 어느 ID인지는 확인 못 함). 따라서 11-29~12-01은 새 공개 영상이 없던 기간이고, 그 기간 API 조회 0은 이상 신호가 아님
- 현재 사실상 비교 표본: 직전 공개 영상들 첫 이틀 111~333 vs 12-02 사무실 영상 38시간 16회. 이 영상만 합성 표시·실사 AI 사진 형식·맞춤 썸네일·3일 공백·'사무실/오후 3시' 주제 겹침이 동시에 바뀌어 원인 분리 불가. 12-04 18:30 앰플 영상(같은 방식)의 24시간 수치가 두 번째 표본
- 사용자 선택(12-04 12:28, "1"): 앰플 영상(OzduNb6w0Ho) 결과를 보고 판단(대조 영상은 만들지 않음, 해석: 안내한 번호 1). 측정 계획: 12-05 18:30 이후 스튜디오 조회수·노출 캡처(사용자) 또는 분석 API(1~3일 지연이라 12-07 이후) 비교. 그때까지 새 영상 제작·교체·삭제 없음
- 효과음 확장(12-04 17:5x, 사용자 "상업용으로 쓸 수 있는 것들이야"): 조사 결과 — Kenney Interface Sounds는 GitHub 페이지에 CC0 1.0 명시·저장소 LICENSE.txt 확인(상업 가능은 CC0 문구 기준, 유튜브 수익화 사례는 미확인). Remotion @remotion/sfx는 파일이 remotion.media 주소(샌드박스 403)이고 개별 소리 라이선스가 따로라 보류, Pixabay는 다운로드 불가·전체 약관 미확인으로 보류, ElevenLabs 무료 플랜은 상업 불가라 제외
- 적용: Kenney 8개를 `shorts-video/public/sfx/k_*.wav`로 복사(+`LICENSE-Kenney-CC0.txt`). `Beats.tsx`의 `KSFX` 표가 비트 글자 키워드(금지/질문/저장/한 번 더/바르기/촉촉)에 맞는 소리를 틱 대신 낸다. 기존 휘익·틱·딩 3개는 코드 합성(`scripts/make_sfx.py`)이라 저작권 없음. 옛 `projects/*/08_verify/license.md`의 "효과음 출처 미확인"은 이 사실로 정정 대상
- 미확인: 렌더링·소리 크기(대사 묻힘)·실제 청감 — 렌더링하지 않았음(사용자 요청 전). tsc는 기존 미사용 변수 FONT 경고 1건 외 새 오류 없음 확인

### 2026-12-05 유튜브/틱톡 분리 렌더링 + 틱톡 자동화 (사용자 지시)
- 구현: `MakeupFix.tsx`에 `variant: youtube`(사진 대신 노랑이 만화 화면, 'AI 이미지' 표시 없음), `photo-short.yml`이 2개 렌더링, `upload_youtube.py`는 `.youtube.mp4` 우선(합성 표시 끔, 사진 썸네일 미사용), `upload_tiktok.py`+`upload-tiktok.yml`+`content/tiktok_queue.json`
- 확인됨(Actions 실제 실행): ampoule-cream-skin-type 2개 렌더링 성공, 유튜브판 55.4초·-17.8dB·verify 통과, 장면 사진 6장 확인(글자 깨짐 없음, 사진 없음). 이미 유튜브에 예약된 OzduNb6w0Ho는 건드리지 않음
- 확인됨: Buffer 커넥터로 틱톡 초안 생성 성공(postId 6b135064440ea3142941d6d9, isAiGenerated true, 발행 안 함). Buffer 틱톡 게시 이력 sent 14건(조회 시점)
- 미확인: `upload_tiktok.py`의 실제 API 전송(BUFFER_API_KEY 없음, dry·입력 생성만), 무료 플랜 API 키 발급, 초안의 실제 틱톡 발행, 유튜브판 업로드, 음성 청취
- 조사: 유튜브 고객센터(answer/14328491)는 애니메이션·비현실 콘텐츠는 공개 의무 없음, 공개만으로 시청자층 제한 없다고 명시. 일반 AI 음성의 공개 의무는 해당 페이지에 명시 없음(미확인). 틱톡 한국 크리에이터 리워드(제3자 글 socialcrawl): 팔로워 1만·30일 조회 10만·1분 이상(공식 확인 못 함)

### 2026-12-05 레티놀 vs 레티날 2부작 (사용자 대본, 실사 없이 노랑이+일러스트)
- 브랜치 `shorts/retinol-retinal`(main 미병합). `shorts-video/src/Retinal.tsx`, `retinal1.json`, `retinal2.json`, 워크플로 `retinal-voice.yml`(SunHi, 렌더링만, 업로드 없음)
- 대사는 사용자 원문, 추가 문장: 1편 끝 "그럼 효과와 자극도 레티날이 더 셀까요? 2편에서 확인하세요!", 2편 시작 "레티날은 레티놀보다 10배 강할까요?". 화면 제목·표 글자는 Claude 작성
- 무음 미리보기 1편 28.8초·2편 35.5초, 장면 사진에서 글자 가림 3곳 수정
- 2편 끝이 "다음 편"을 예고하므로 3편 필요. 전환 단계 근거 PMC11788006 확인, '입문용'·피부톤 표현은 미검증. edge-tts 수익화 허락 미확인
- 음성 렌더링(Actions run 47521889810 성공): `content/videos/retinol-retinal-1.mp4` 25.4초, `-2.mp4` 31.3초, 둘 다 음성 트랙 있음·평균 -17.8dB. 장면 사진 8장 확인(글자 깨짐 없음, 2편 비교표 장면은 이번 사진에 없음). 음성 청취·발음·싱크·전체 재생 확인 전. verify_video.py·dup_check·별도 검수 에이전트는 실행하지 않음. 업로드·예약 없음. 첫 쓰기 권한 요청 2회는 자동 권한 검사에서 거절, 사용자 "다시해봐" 후 3번째에 허용

### 2026-12-05~06 레티놀 2부작 v2 (사용자 평가: 관심 안 감·수치 없음·연결 없음·편 표시 필요 → "렌더링 해봐")
- 별도 검수 에이전트 지적 6건 반영: 훅 "바뀌는 횟수"→"피부에서 거치는 단계", 레티노산 설명 보강, 레티놀 연구에 23명 완료·주 최대 3회·가짜약 비교 추가, "레티날은 얼마나 셀까"(근거 없는 질문)→"어땠을까", 2편 "1편에서 보셨죠" 훅 삭제, 3편 예고 삭제(2부작)→"성분 이름과 함량 확인"
- 화면: 상단 고정 배지 "레티놀 vs 레티날 차이 1편/2편", 숫자 카드, 출처 줄. AI 그림 제거(코드 일러스트만)라 'AI 이미지' 표시 삭제
- 동작/표정: 1편 worry sad, present normal, checkWatch happy, hello shine / 2편 shakeNo sad, present normal, patFace happy, shakeNo normal, bow shine
- 근거: Kafi 2007(ScienceDaily 소개 기사만 확인, 원문 미확인), Creidi 1998(PMC2699641 리뷰 인용, 원문 미확인). 레티놀-레티날 직접 비교 근거 없음
- 장면 정지 화면 9장 확인(렌더 전), 가림 수정
- v2 음성 렌더링 성공: 1편 29.2초, 2편 29.4초, 평균 -17.3dB, 완성 영상 장면 8장 확인. 음성 청취·발음·싱크·전체 재생 확인 전, dup_check·verify_video 미실행, 업로드·예약 없음
- 2026-12-06 썸네일 2장을 세션 안에서 렌더링: content/thumbnails/retinol-retinal-1.png, -2.png (1080x1920, src/RetinalThumb.tsx, --frame=30). 눈으로 확인. 유튜브 업로드·적용 없음

### 2026-12-06 필수 제작 항목 규칙화·채널 점검
- CLAUDE.md에 필수 항목 추가, `pipeline/meta_check.py` 신설, `content/metadata/retinol-retinal-1·2.json` 작성(queue 미등록), 업로드 코드에 defaultAudioLanguage=ko 추가(실제 업로드로는 미확인)
- 확인(vidIQ·채널 공개 페이지): 구독 6, 영상 18. 11-04~12-03 쇼츠 조회 6.1K, 평균 시청 비율 54.6%, 유입 피드 76.2%·검색 10.4%. 채널 설명·키워드 있음, 키워드에 '피부재생'·'재생크림'·'피부미백' 포함. 링크·이메일은 페이지에서 확인 안 됨
- 확인 못 함: 스튜디오의 업로드 기본설정, 기능 사용 자격, 재생목록, 워터마크, 예고편. vidIQ 크레딧 4 남음

### 2026-12-06 레티놀 vs 레티날 2부작 v3 렌더링
- 대본은 v2 그대로(문구 변경 없음). 화면만 보강: 숫자 카드를 말하기 전에도 흐리게 표시, 훅 장면 칩 2단계, 2편 훅·주의 장면 칩 추가. 커밋 b528b55, Actions 성공, 결과 dad5455.
- 측정: 1편 29.2초, 2편 29.4초, 평균 음량 -17.3dB(둘 다), meta_check 통과.
- 장면 사진(8컷씩) 직접 확인: 숫자 카드·칩 정상 표시. 남은 문제: 1편 steps 장면 시작 직후(약 6초) 그림 영역이 비어 있음, 1편 훅 약 2.5초에 자막이 캐릭터 몸과 일부 겹침.
- 미확인: 음성 발음·싱크·전체 재생, 라이선스(edge-tts 상업 이용). 업로드·예약 안 함.

### 2026-12-06 레티놀 2부작 v4 렌더링
- v3 지적 2건 수정(커밋 ca2b911): 1편 steps 장면 시작 시 단계 틀 3개를 흐리게 미리 표시(빈 화면 해소, 장면 사진으로 확인), 훅 칩 위치 260→230.
- 1편 29.2초. 약 2.5초 프레임에서 칩 2개가 교체되는 순간 흐릿한 글자가 캐릭터 아래에 잠깐 보임(전환 중 한 프레임, 원인 미확정). 2편은 코드 변경 없음(재렌더링만).
- 미확인: 음성 발음·싱크·전체 재생. 업로드·예약 안 함.

### 2026-12-06 레티놀 2부작 독립 검수(별도 에이전트, 파일만 읽음) — 업로드 보류
- 수치(125명·0.05%·36명·23명·87세·0.4%·24주) 두 편 대사·자막·설명문 일치. 출처 기사(sciencedaily) 수치 일치, PMC 리뷰는 125명·동등·레티노산 자극 더 큼 확인. 2편 "0.05%"·시험 기간은 원문에서 미확인.
- 지적(수정 전→후, 아직 미적용): ①1편 예고 "그럼 한 번만 바뀌는 레티날은?"→"레티날은 다른 시험이 있어요. 레티놀이 아니라 처방 성분과 비교한 시험이라, 2편에서 알려드릴게요" ②2편 "레티노산"→"레티노산(처방 성분)" ③1편 3번 숫자 6개를 문장 분리 ④"가짜약"→"성분 없는 로션"(대조군은 레티놀 없는 로션) ⑤1편에 "87세 고령자 팔 시험" 한계 명시 ⑥hook 표정(sad)이 대사와 불일치, 2편 warn gesture count 불일치, cliff 인사 동작 어색 ⑦1편 hook 자막이 title과 같은 말 반복 ⑧2편 제목이 직접 비교로 읽힐 수 있음
- 사용자 확인 전이라 렌더링·업로드 보류. AI 표시는 사용자 지시(실사 AI 사진 없음)로 끔(queue에 synthetic 미지정).

### 2026-12-06 레티놀 2부작 v6 업로드 예약 완료
- 검수 지적 반영 후 재렌더링(1편 32.5초, 2편 30.3초). 반영: "가짜약"→"성분 없는 로션", "고령자" 명시, 1편 예고를 "처방 성분과 비교한 시험"으로, 2편 "(처방 성분)", 훅 표정·동작·제목 중복 수정, 제목 변경(1편 "변신 2단계 vs 1단계", 2편 "레티날 vs 처방 성분…"). 미반영: 1편 3번 문장 분리(타이밍 때문에 보류).
- 업로드(Actions upload-short): 1편 xyUQ1uVXm6U 공개 예약 2026-12-07 18:30 KST, 2편 sfIpure0Oj8 2026-12-08 18:30 KST. AI 합성 표시(containsSyntheticMedia) 지정 안 함(일러스트만 사용, 사용자 지시). 재생목록 "레티놀 vs 레티날"은 자동 지정 기능 없음 → 스튜디오에서 수동 지정 필요(미확인 상태).
- upload-short 1회 실패(커밋 단계 rebase 충돌, 업로드 자체는 성공) → 워크플로가 현재 브랜치로 push하도록 수정. 스튜디오에서 실제 예약·AI 표시 꺼짐 여부는 직접 확인 못 함.

### 2026-12-08 대본 모음·영어 폴더
- `pipeline/export_scripts.py` 신설 → `scripts/final/` 19편 + `scripts/INDEX.md`(올린/렌더링 완료 영상). `scripts/drafts/`에 사용자 신규 대본(레티놀 처음 2편 분할본, 4단계 통합본은 superseded).
- 발견한 오류: `projects/vaseline-cheek-care-v2/04_script/cards.json`이 사무실 히터 영상(office-heater-direction-v2) 대본으로 backfill되어 실제 대본 확인 불가("확인 필요"로 표기, 미수정). 설명문은 v1 바셀린 영상과 같은 내용.
- `english/` 신설: 영상별 HTML 20개(한국어 원문 | 영어 번역 나란히), index.html, template.html, translations.json. 영어 번역은 Claude 작성·원어민 검수 전. 영어 음성·폰트 라이선스 미정.
- 12-07 사용자가 준 "레티놀 처음이라면" 2편 분할 대본은 `pasted/`와 `scripts/drafts/`에 저장만 함. dup_check·검수·제작 전. 12-07 스튜디오 "게시됨" 문의는 스크린샷 대기.

### 2026-12-08 대본·영어 자동 갱신
- `upload-short.yml`에 단계 추가(continue-on-error): export_scripts → translate_en → export_english → scripts/·english/ 커밋. `drafts/<name>.txt`는 해당 영상이 queue에 들어가면 `final/<name>.original.txt`로 자동 이동.
- 시험: 가짜 영상(zz-test)·가짜 LLM 응답으로 이동·번역·HTML 생성 확인 후 원복. 실제 Actions·실제 LLM(OpenRouter) 호출은 미확인. 아직 업로드 후 자동 실행을 한 번도 돌려보지 않음.
- 한계: 업로드 워크플로 때만 자동 실행. 렌더링만 한 영상은 수동 실행 필요.

### 2026-12-08 레티놀 3·4편 준비(렌더링 전)
- 번호 확정(사용자): "처음이라면 바르기 전 2가지"=레티놀 3편(`retinol-series-3`), "바른 다음 보습"=레티놀 4편(`retinol-series-4`). 대사는 사용자 원문 그대로(문구 변경 없음). 원문은 `pipeline/photo/pasted/`와 `scripts/drafts/`. 사용자 첨부 참고 이미지 2장도 pasted/에 저장(영상에는 아직 사용 안 함).
- 근거 확인: Healthline 기사(피부과 전문의 인용)에서 완두콩 크기, 완전히 마른 피부, 주 1~2회부터, 보습제는 레티놀 위에, 자외선 차단 확인(2차 기사, 요약 도구로 확인). '레티놀 전 보습', '사용 중단', 훅의 '따갑고 붉어질 수 있음', 레티날 적용은 출처 미확인.
- 독립 검수 반영(화면 글자·표정·제목만): 3편 hook line2 "이 2가지만"→"이 2가지부터", tag "부드럽게 닦기"→"마른 뒤 바르기", item2 mood shine→normal(주의 대사), outro sub→"다음 편: 보습 마무리·사용 횟수", 제목 "바르기 전"→"바를 때". 4편 hook "레티놀 바르고/끝내셨나요?"(대사와 동일)→"레티놀 바른 뒤/이 단계 빠졌죠?", move worry→shiver, item2 tag "매일 X"→"매일은 금지", move bounce→tilt, outro sub→"저장하고 · 낮엔 자외선 차단", 제목 "해야 피부가 편안합니다"→"꼭 챙길 2가지, 보습과 횟수". facts에 미확인 항목 추가.
- 사용자 결정 대기(대사라 안 바꿈): 4편 "레티놀 전후로 보습제"(전 부분 출처 미확인), 길이(공백 제외 3편 약 223자·4편 약 196자, 상한 170자 초과, 약 36~45초 예상), 참고 이미지 사용 여부. 렌더링·업로드 전.

### 2026-12-08 레티놀 3·4편 렌더링 완료(업로드 전)
- 렌더링: 3편 45.0s(평균 -18.2dB), 4편 40.5s(-18.7dB), verify 통과(소리·길이·타이밍만). 음성 발음·싱크·전체 재생은 확인 전. 썸네일 2개 눈 뜬 것 확인.
- 메타데이터 `content/metadata/retinol-series-3·4.json` 작성, meta_check 통과. 재생목록 "레티놀 시리즈"는 Studio에서 수동 지정 필요. AI 합성 표시 끔(일러스트만).
- 미해결: 4편 "전후" 문구 출처 미확인, 두 편 모두 170자 초과(사용자 원문이라 유지), 업로드 미예약.

### 2026-12-09 레티놀 3·4편 사진판(틱톡용, 사용자 그림 사용)
- 사용자 그림 2장(pasted/2026-12-08-retinol-3-ref-image1·2.png)을 장면별로 잘라 `shorts-video/public/photo/retinol-series-3-photo·4-photo/`에 사용. 대사는 사용자 원문 그대로.
- 렌더링(photo-short, Actions 재활성 후): 3편 사진판 32.2초, 4편 사진판 28.8초(-18.2dB). 장면 사진 직접 확인: 제목·번호 배지 겹침과 자막 2줄 넘침을 고쳐 재렌더링. 음성 발음·싱크는 확인 전.
- 실사풍 AI 그림이라 'AI 이미지' 표시 포함 → 틱톡용. 유튜브 예약본(3편 12-10, 4편 12-12)은 그림 없는 만화판 그대로.
- 틱톡 업로드는 아직 안 함.

### 2026-12-10 레티놀 처음이라면 3·4편 — 레티놀 1편 형식으로 재제작
- 사용자 지시: 레티놀 1편처럼 배경에 그림을 넣고 노랑이가 설명하는 형식, 대본에 맞게 그림 배치. `Retinal.tsx`에 `art:"pic"`(블러 배경+그림+번호 배지+칩+노랑이) 추가, `retinal-first.yml`로 렌더링. 대사는 사용자 원문 그대로.
- 결과: retinol-first-3 34.5초(-17.8dB), retinol-first-4 30.8초(-18.2dB). 장면 사진 직접 확인(제목·자막·그림 배치). 음성 발음·싱크·전체 재생은 확인 전.
- 배치: 3편 걱정 얼굴→수건 물기→완두콩 크림→마무리 / 4편 걱정 얼굴→크림 바르기→볼 감싸기→엄지. AI 표시 없음(일러스트풍).
- 유튜브: 예전 사진판(48DIu_Tl0iM 12-10, 9LxrU7GdJ8U 12-12)을 Studio에서 삭제한 뒤 새 판 예약 필요(사용자 확인 대기).

### 2026-12-16 진행 기록 (cosmetic-fridge-storage)
- 12-15 세션 실수 기록: 저장소 시스템(cards.json·노랑이·edge-tts)을 읽지 않고 PIL 슬라이드쇼를 별도로 만들어 "완성"이라 보고함. 사용자 지적 후 기존 시스템으로 재작업. ElevenLabs는 사용하지 않음(NOTES 기존 결정: 무료 플랜 상업 불가)
- 영상: 사용자 대본 원문 그대로(`pipeline/photo/pasted/2026-12-15-cosmetic-fridge-storage.txt`). 렌더링 33.5초, verify 통과(소리·길이·타이밍만). 음성 발음·자막 싱크는 확인 전
- 대본 검사에 남은 항목(원문 유지): 금지어 '무조건', 숫자 없음, item 3개, hook 음성 42자. 화면 hook 줄1은 9자→"화장품 냉장고"(7자)로 고침(화면 글자라 수정)
- 동작·표정: hook sad/tilt, item1 normal/shiver/pointR/cream, item2 normal/sway/both/bottle, item3 happy/rise/pointL/document, outro happy/bounce/wave
- 사용자 지시(12-16): ①이번 건 업로드 → videoId Sz35nw_sEzk, 공개 예약 2026-12-16 18:30 KST(썸네일 지정 실패 로그는 없었으나 YouTube에서 직접 확인 전). 틱톡은 미등록 ②썸네일 전체 점검: 기존 41개가 같은 얼굴·같은 자세·같은 배경 템플릿이었음 → `Assets.tsx` Thumbnail을 영상별 색 5종·훅 표정·손동작·주제 그림·햇살 무늬·외곽선 큰 글자로 교체(이번 영상만 적용, 기존 영상 썸네일은 재생성 전)
- 남은 지시: ③표정 48종(`pipeline/photo/pasted/2026-12-16-toning-expressions-48.png`)처럼 표정·동작 다양화 ④디자인·채널아트·캐릭터시트·음성 파일 분리 ⑤첨부 영상(쇼츠01_내고민엔누구_v2)처럼 배경·동작이 자연스럽게 → 아직 시작 전
- (12-16 오후) 표정 47종 추가(`Expr.tsx`, 시트 `brand/character/expression-sheet.png`), 장면 배경 연출(`Bg.tsx`: 색 5종·햇살·방울·물결), 브랜드 폴더 `brand/`(캐릭터·채널아트·음성·디자인) 분리, `pipeline/brand_build.py`. 검사기 허용 표정은 Expr.tsx에서 자동 읽음
- v2 영상 `cosmetic-fridge-v2`(동작·표정 hook worry / item1 caution / item2 think / item3 aha / outro greet) 업로드 videoId 0KE-U_CyE84, 공개 예약 2026-12-16 18:30 KST. 렌더 프레임 직접 확인(전환 중에도 배경 유지), 음성·자막 싱크는 확인 전
- v1(Sz35nw_sEzk)은 같은 18:30 예약이 남아 있음. 비공개 전환 워크플로가 403으로 실패 → Studio에서 직접 삭제 필요. 그대로 두면 같은 주제 2개가 동시에 공개됨
- 12-16 교훈: 배경을 Fade 안에 넣어 전환 때 흰 화면이 생김 → 밖으로 이동. 코드 변경만으로는 infocard 렌더링이 안 돌므로 workflow_dispatch(REST API)로 실행
- (12-17) 채널 프로필·배너 새 디자인(`Assets.tsx` Profile·Banner, 결과 `brand/channel-art/`): 햇살 배경, 노랑이 인사·윙크·아하 표정, 문구 "피부과 시술 · 화장품 사용법, 1분 정리". 유튜브 적용은 미확인(스튜디오에서 사용자가 직접 업로드)
- (12-17) 기존 썸네일 재생성: `Thumbnail`이 영상별 cards를 props로 받도록 바꾸고 `shorts-video/scripts/thumbs.mjs`로 한 번에 렌더링. 37개 교체(영상별 색·표정·손동작·주제 그림). 제외 5개(retinol-first-3·4, retinol-retinal-1·2, sunscreen-02-cleansing)는 cards.json이 없어 그대로. 이미 올라간 영상의 유튜브 썸네일은 바뀌지 않음(재지정 필요, 미실행). 사용법: `cd shorts-video && CHROME=<브라우저> node scripts/thumbs.mjs <출력폴더> <cards.json들>`

- 2026-12-18 음성 속도 원칙 위반 수정: cosmetic-fridge-storage·v2는 `tts.py` 기본 +10%로 만들어짐(확인함: projects/*/06_voice/voice.json rate +10%). 기존 원칙은 +40%(12-02 확정). tts.py RATE·project.py 기본값·brand/voice를 +40%로 고치고 CLAUDE.md에 원칙 추가. cosmetic-fridge-v3로 재렌더링(결과는 아래 기록). 음성 청취·싱크는 확인 전
- 2026-12-18 v3(+40%) 렌더링 성공: 27.0초(v2는 33.5초, +10%), verify 통과(-18.2dB). 음성 청취·싱크 확인 전. 업로드 안 함(v1·v2가 이미 공개 → 중복 방지). 원칙 추가: 같은 내용 재업로드 금지·작업 전 기록 직접 확인·모델 분담(CLAUDE.md), pipeline/preflight.py 신규
- 2026-12-18 비판텐 대본(사용자 원문 pasted/2026-12-18-bepanthen.txt 보관): 문구 그대로 projects/bepanthen-no-mix/04_script/cards.json 초안(제목·해시태그·화면글자·outro 화면글자는 내가 만듦). 렌더링 안 함(사용자 확인 전). validate: voice 269자(한도 170 초과), 후킹 41자, outro 저장·팔로우 유도 없음 — 사용자 대본이라 수정 안 함. dup_check 겹침 없음, 단 vaseline-face-check의 '여드름 피부 얼굴 피하기'와 일부 조언 겹침(직접 읽어 확인). 효능 문구 전부 출처 미확인. 동작·표정: hook firm/shakeNo, item1 caution/shiver/pointR/stop, item2 worry/worry/both/pimple, outro happy/waveBoth
- 2026-12-18 비판텐 최종 대본(사용자 원문 pasted/2026-12-18-bepanthen-final.txt, 앞선 대본 대체): 문구 그대로 반영, 렌더링 안 함. 화면 제목(비판텐,/쓰기 전 꼭 확인!)은 글자 한도 때문에 내가 만듦. 덱스판테놀 5%는 Vidal(프랑스) 표기로만 확인, 한국 제품 미확인. voice 269자(한도 170 초과), 후킹 50자, outro 저장·팔로우 유도 없음, '효과' 주의어 — 사용자 대본이라 수정 안 함
- 2026-12-18 사용자 지시: 비판텐 후킹에서 '다른 화장품과 함께 바를 때 주의할 점이 있습니다.' 삭제. 후킹 음성 = '비판텐 쓰기 전에 꼭 !!!확인하세요.' 렌더링 안 함
- 2026-12-18 사용자 지시: 비판텐 마무리는 '저장하고 팔로우' 대신 기존 영상과 같은 구독 멘트('다음 피부 팁이 궁금하다면 구독을 눌러 노랑이를 키워주세요. 노랑이의 힘이 되어 주세요!', office-moisture-touchup 기준)로 바꿈. 현재 InfoCard는 subscribe 타입이 없어(validate: 알 수 없는 type) outro 장면에 같은 문구를 넣음. 안전한 사용법 문장은 item3으로 이동. voice 289자. 렌더링 안 함, 사용자가 영상 먼저 보겠다고 함. 앞으로 '저장하고 팔로우' 쓰지 않는다
- 2026-12-18 사용자가 +40%(speed-40) 음성을 듣고 선택('두번째가 낫네'). 비판텐 렌더링 시작(+40%), 결과는 아래 기록
- 2026-12-19 비판텐 렌더링 성공(Actions b7868cb): content/videos/bepanthen-no-mix.mp4 37.0초, -18.5dB, 장면 5개 타이밍 통과, 썸네일 생성됨(눈 확인 전). 장면 사진 5장 직접 확인: 제목·그림 맞음, 단 item1 아이콘이 젖병 모양(bottle)이라 연고 설명과 안 맞음 → 수정 필요. 음성 청취·싱크 확인 전. 업로드 안 함(사용자 확인 전)
- 2026-12-19 사용자 '됐다 랜더링해라 기록해두고': 아이콘(젖병)은 그대로 두기로 함. 썸네일 직접 확인(눈 뜸·제목 맞음, 젖병 아이콘 보임). 메타데이터 content/metadata/bepanthen-no-mix.json 생성(제목·설명·태그·재생목록 '화장품 보관·사용법'), meta_check 결과 위 실행. 업로드·예약은 사용자 지시 전이라 안 함. 동작·표정: hook caution/shakeNo, item1 think/shiver/pointR/bottle, item2 worry/worry/both/pimple, item3 happy/applyCream/pointL/cream, outro shine/love
- 2026-12-20 사용자 '업로드해': 비판텐을 queue에 추가(rendered, 공개 예약 2026-12-20 18:30 KST), upload_request.txt 푸시로 upload-short 실행. 결과는 아래 기록
- 2026-12-20 업로드 성공(Actions upload-short): videoId QDmmQOIROJw, 공개 예약 2026-12-20 18:30 KST. 유튜브 Studio에서 예약 상태·썸네일 적용은 직접 확인 전
- 2026-12-20 사용자 확인: 비판텐(QDmmQOIROJw) Studio 썸네일이 내 썸네일이 아님(업로드 때 지정 요청은 오류 없이 지나갔으나 안 붙음). yt.py thumb·yt-thumb.yml 추가해 재지정, 응답 확인
- 2026-12-21 덱스판테놀 대본(사용자 원문 pasted/2026-12-21-dexpanthenol.txt): 문구 그대로 projects/dexpanthenol-barrier/04_script/cards.json 초안. 마무리는 사용자 지시('구독 좋아요 관련된거 기억하지 그대로')대로 기존 구독 멘트를 outro 음성 끝에 그대로 붙임(기록상 문구에 '좋아요'는 없음, 구독만). 화면 제목·항목 글자·해시태그·outro 화면 글자는 내가 만듦. validate 오류 없음, 경고: 후킹 47자, voice 262자(한도 170 초과), outro 저장·팔로우 유도 없음(의도). dup_check: bepanthen과 outro 구독 멘트만 겹침, 내용 겹침 없음. 출처: 논문 제목(PubMed 12113650·19753737)으로만 확인, 본문 미확인. 동작·표정: hook curious/tilt, item1 explain/present/pointR/cream, item2 worry/shiver/both/mirror, outro shine/love. 렌더링·업로드 안 함(사용자 지시 전)
- 2026-12-21 사용자 '영상을 보여줘야지': 덱스판테놀 렌더링 시작(+40%)
- 2026-12-21 덱스판테놀 렌더링 성공(Actions b32bb29): content/videos/dexpanthenol-barrier.mp4 32.5초, -18.3dB, 장면 4개 타이밍 통과, 썸네일 생성(눈 확인 전). 장면 사진 4장 직접 확인: 제목·그림(크림·거울)·표정 맞음, 거울 그림은 '피부 상태' 장면과 약하게 연관. 음성 청취·싱크 확인 전. 업로드 안 함
- 2026-12-21 사용자 지적: 덱스판테놀 outro 화면 글자 '덱스판테놀 기억하세요' → '노랑이를 키워주세요'(기존 영상과 같게) 수정 후 재렌더링. 음성은 그대로. 앞으로 outro 화면 글자는 구독 멘트와 같게 '노랑이를/키워주세요'로 고정
- 2026-12-21 덱스판테놀 재렌더링 성공(Actions 53654fc): 32.5초, verify 통과. 마지막 장면 사진 직접 확인: 화면 글자 '노랑이를 키워주세요'·'구독으로 노랑이의 힘이 되어 주세요' 맞음. 음성 청취·싱크 확인 전. 업로드 안 함
- 2026-12-21 개인정보 점검(사용자 지시): 저장소 파일·커밋 이력에서 API 키·토큰 유출 없음(Secrets만 참조). 공개 저장소에 Gmail 주소 노출 확인 → PRIVACY.md·TERMS.md 문의처를 저장소 Issues 링크로 교체. 과거 커밋 3건의 작성자 이메일은 이력이므로 그대로(강제 재작성 안 함). GitHub 계정 설정(이메일 비공개)은 사용자가 직접 설정, 적용 여부 미확인
- 2026-12-22 시카 크림 영상(cica-cream-know-how) 제작 시작(사용자 요청 '노랑이는 어디갔어'): 대본은 사용자 원문 그대로, 내레이션 말투만 '~요'체(사용자 확인). 원문 `pipeline/photo/pasted/2026-12-22-cica-cream-original.txt`. 그림은 사용자가 올린 `content/images/cica-shorts/` 일러스트 4장(SVG→PNG 1080x1920 변환해 inbox). 채팅에 붙인 실사 4칸 이미지는 쓰지 않고 `pasted/`에 보관
- 2026-12-22 자동 생성값 수정: cards.json `rate` +25%→+40%(음성 속도 원칙), `synthetic` true→false(사용자 일러스트라 AI 표시 안 함, 2026-12-09 지시). 구독 장면은 paste가 자동 추가
- 2026-12-22 문구 점검: 사용자 원문이라 고치지 않음. 알림만: 금지어 '무조건'(5번 장면), 2·4·5번 장면 화면 제목이 길어 글자가 작아질 수 있음, 대사 공백 제외 305자(구독 장면 포함)·예상 약 47초로 목표 30~35초보다 김. 5번 장면은 그림이 없어 4번 그림 재사용. 사실(병풀 성분 4종)은 웹 자료 3곳 일치, '시카는 마케팅 용어'는 1곳 확인
- 2026-12-22 반성: 같은 날 앞서 저장소 파이프라인을 쓰지 않고 로컬 ffmpeg로 노랑이 없는 무음 시안을 만들어 보냄(노랑이 규칙 `CLAUDE.md` 무시). 그 시안은 폐기하고 InfoCard·photo-short 파이프라인으로 다시 만듦
- 2026-12-22 사용자 지적: 사용자가 직접 만든 사진 4칸(채팅 첨부)을 쓰지 않고 GitHub의 일러스트를 임의로 선택함(제 잘못). 사진 4컷(왼쪽→오른쪽, 위→아래 = 장면 1~4)으로 교체해 같은 이름(cica-cream-know-how)으로 재렌더링. 대본·말풍선·화면 제목·음성 +40%는 그대로. 어떤 그림을 쓸지 모호하면 임의로 고르지 말고 사용자가 직접 준 것을 쓴다
- 2026-12-23 선크림(눈 시림·좁쌀) 영상 sunscreen-eye-sting-pimples: 사용자 대본 원문 그대로 프로젝트 생성(원문 `pasted/2026-12-23-sunscreen-eye-sting-pimples-original.txt`). 해시태그·말풍선·그림 지시문만 Claude가 씀. rate +40%·synthetic false로 수정(자동 생성값은 +25%). 중복: 선크림 영상 3개(sunscreen-01·sunscreen-02-cleansing·winter-sunscreen-why)와 키워드(눈 시림·좁쌀·유기/무기자차) 겹침 없음(기계 점검+키워드 대조, 전체 대사 직접 읽기는 미확인). 그림 5장 없음·Cloudflare 키 없음 → 렌더링 요청 안 함, 사용자가 그림 올릴 때까지 대기. 문구 점검: 사용자 원문이라 수정 안 함

- 2026-12-23 sunscreen-eye-sting-pimples: 사용자 첨부 5컷 콜라주(`pipeline/photo/pasted/2026-12-23-sunscreen-collage-chat.png`)를 원본 해상도로 5장 잘라 inbox 01~05로 사용(순서=장면 1~5). 사람 피부 사진처럼 보이는 컷(볼·관자놀이·손등)이 있어 `synthetic:true`(AI 이미지 표시)로 둠. rate +40%. 렌더링 요청 retry 1. 음성·길이·장면 전환은 렌더링 후 확인.

- 2026-12-23 메타·썸네일: cica-cream-know-how, sunscreen-eye-sting-pimples의 `content/metadata/<name>.json`(제목·설명·태그·재생목록 '화장품 보관·사용법')과 `content/thumbnails/<name>.png` 작성(Remotion Thumbnail, 눈 뜬 노랑이 확인; cica는 mood surprised로 지정). 두 영상 `meta_check` 통과. 설명의 사실 문구는 대본 기준·출처 미확인이라고 설명에 적음. 제목·설명은 Claude가 작성(사용자 대본 아님). 업로드·queue 등록은 하지 않음.

- 2026-12-23 징크 vs 티타늄 용도 대본 초안 `scripts/drafts/zinc-vs-titanium-uses.txt` (Claude 작성, 렌더링·업로드 안 함). 근거: ScienceInsights 1곳(UVB 290nm/UVA 360nm, 굴절률 2.6 vs 2.0). '오래 야외면 징크 확인'은 근거 해석이라 출처 직접 확인 안 됨. 문맥점검·독립 검수·make.py 검증 전.
- 2026-12-24 징크 vs 티타늄 대본 전체 재작성(사용자 '문맥 부자연' 지적): 연결어(먼저/반면/그래서), 말투 ~요 통일, 후킹은 사용자 문구를 짧게 풀어 씀. 문구 수정 전 후킹 원문은 pasted/2026-12-24-zinc-titanium-hook.txt. 독립 검수 전.
- 2026-12-24 징크 vs 티타늄 대본 쉬운 말로 재작성(사용자: 썬크림 표기, 일반인 눈높이): 나노미터·백탁·UVA/UVB 용어 제거, '자외선 A·B 2종류'로 풀이. 290/360nm 수치는 빼서 출처 수치가 대본에 없음. 독립 검수 전.
- 2026-12-24 대본 장면2 '땅에 닿는 자외선은 A, B 2종류'로 수정(사용자 지적: UVC 존재). 근거 WHO(who.int/uv/faq/whatisuv): UVC는 대기에서 완전히 걸러져 지표에 도달 안 함.
- 2026-12-24 zinc-vs-titanium-uses: projects/ 생성(make.py paste, cards rate +40%), 영어 이미지 프롬프트 4장(inbox 비어 있음, 사진 대기), 썸네일·메타데이터 작성. 영상 파일 없음(meta_check의 영상 항목은 렌더링 후 통과). request.json 건드리지 않음=렌더링 안 함. synthetic true(피부 컷 포함 가능), 사진 확인 후 결정.
- 2026-12-24 zinc-vs-titanium-uses: 사용자 첨부 2x2 콜라주(pasted/2026-12-24-zinc-titanium-collage-chat.png)를 4컷으로 잘라 inbox 01~04 적용(순서=장면 1~4). 볼 피부 컷 있어 synthetic true 유지. 렌더링 요청 retry 1.
- 2026-12-25 사용자 '스튜디오에 없다' 지적: 3편(zinc·sunscreen·cica)은 렌더링만 하고 queue 등록·업로드를 안 했던 것이 원인. queue에 등록(공개 예약 12/26·27·28 18:30 KST, 하루 1편). 유튜브는 .youtube.mp4(만화판)+만화 썸네일 사용. 업로드는 upload_request.txt push로 1편씩.
- 2026-12-25 유튜브 예약 업로드 완료(비공개+예약): zinc dcwAih9xU3Y(12/26 18:30), cica gZrdwsg_hcc(12/27), sunscreen 아래 참조(12/28). 만화판+만화 썸네일. 업로드 전에 queue 등록을 빠뜨린 것이 3일 지연 원인. Studio 화면 확인은 못 함.

### 2026-12-26 틱톡 예약 (사용자 지시: 유튜브에만 있는 영상을 2일 간격으로)
- BUFFER_API_KEY 등록 확인. Buffer 중복 초안(6b135064…) 삭제
- 예약 10건: 12-27부터 1-14까지 2일 간격 19:30 KST, 전부 Buffer 상태 scheduled 확인. 냉장 보관은 +40% 음성의 cosmetic-fridge-v3 사용. 실제 게시는 확인 전
- 남음: cica-cream-know-how, sunscreen-eye-sting-pimples (Buffer 무료 예약 10건이 가득 참. 자리가 나면 1-16, 1-18)
- 렌더링 후 틱톡 자동 등록 코드는 아직 없음
- 2026-12-26 22:18 순서 정정(사용자 지시): 틱톡은 **유튜브 공개일 오래된 순**으로 올린다. Buffer 10건의 시각만 변경(12-27 toner-pad-bad-habits → … → 1-14 zinc). 다음은 1-16 cica, 1-18 sunscreen
- 2026-12-28 사용자 지시로 규칙 수정: 유튜브는 기본으로 사용자 사진이 든 본편 업로드(youtube_cartoon:true일 때만 만화판). CLAUDE.md·upload_youtube.py 반영. 이미 올라간 3편(만화판)은 그대로(교체 여부 사용자 결정 대기).
- 2026-12-28 pipeline/status_check.py 추가(영상별 렌더·썸네일·메타·목록·업로드 상태표). CLAUDE.md에 완료 보고 전 필수 점검 규칙 추가.

### 2026-12-31 알로에젤 1편 유튜브 업로드
- 사용자 지시("당장 1편은 올려라")로 즉시 공개 업로드. videoId NGZu0OugNcY, 제목 "세안 후 알로에젤, 왜 당길까?" (제목·설명·태그·썸네일은 Claude 작성, 대사 변경 없음, 합성 표시 안 켬)
- 업로드 전 확인: 장면 사진, 평균 -18.1dB, 25.2초(2주 실험 목표 30~35초보다 짧음). 음성 청취·입 싱크 확인 전. 별도 검수 에이전트·dup_check 미실행
- 틱톡 미업로드, 2편 미업로드


### 2026-12-31 알로에젤 2편 유튜브 예약
- 1/1 18:00 KST 예약, videoId fPNlQUYTQgs. 설명의 "근거 확인하지 못함" 참고 문단은 일반 안내 문장으로 바꿈(30초·밀림·레티놀 문구의 근거는 여전히 미확인). 음성 청취·입 싱크 확인 전, 틱톡 미업로드
- 알로에 3편: 대본만 있음(shorts/aloe-gel-01 브랜치 NOTES.md), 영상 미제작

### 2026-12-31 알로에 3편 유튜브 예약
- 1/2 18:00 KST, videoId lUHf59utCIU. 제목·설명·태그·썸네일은 Claude 작성, 합성 표시 안 켬. 틱톡 미업로드, 청취 확인은 사용자 "좋네"

### 2026-12-31 틱톡 업로드 중단 확인
- 틱톡 공개 목록(@noranglab) 최신 게시는 12-27 toner-pad-bad-habits. 12-29 toner-pad-3steps 미게시
- Buffer 커넥터: 채널 0개·게시물 0개. BUFFER_API_KEY로 toner-pad-3steps 재예약 시도(Actions 실행) → 'Channel not found'
- tiktok_queue.json의 나머지 'sent_to_buffer/scheduled' 표시는 현재 Buffer 상태와 다름(게시 안 될 수 있음)
- 다음: 사용자가 Buffer에 틱톡 재연결 → 새 채널 ID를 upload_tiktok.py에 반영 → 유튜브 공개일 순 재예약

### 2027-01-02 틱톡 재시도
- 01-02 08:36 KST toner-pad-3steps 재시도(Actions) → Channel not found. Buffer 커넥터 채널 0개. 틱톡 최신 게시는 12-27 그대로
- 대안: vidIQ 틱톡 직접 연결 링크를 사용자에게 안내(연결 여부 확인 전)

### 2027-01-02 틱톡 업로드 복구
- 원인: Claude Buffer 커넥터가 lddmm76@naver.com 계정이었음. 틱톡(@noranglab)은 lddlhjlyj@gmail.com Buffer 계정에 연결. 커넥터를 Gmail 계정으로 교체, BUFFER_API_KEY 동작 확인(Actions 예약 성공)
- 새 채널 ID 6b31e7e3ff36e1dda20a1b61 (upload_tiktok.py 반영)
- 10건 예약(Buffer 상태 scheduled 확인): 1/2~1/20 이틀 간격 19:30 KST, 유튜브 공개일 순. 실제 게시는 확인 전
- 남음 4건(무료 예약 10건 한도): sunscreen-eye-sting-pimples(1/22), aloe-gel-after-wash(1/24), aloe-gel-mix-cream(1/26), aloe-gel-color(1/28). 자리 나면 등록. 자동 등록 코드는 없음
- 2027-01-02 중복 정리(사용자 지적): toner-pad-3steps는 12-27 toner-pad-bad-habits와 조언 중복 → Buffer 예약 삭제. 나머지 9건을 이틀씩 당김(1/2~1/18), sunscreen 1/20 추가. 남음: aloe 3편(1/22·24·26)

### 2027-01-02 틱톡 게시분 중복 점검
- 틱톡 페이지(@noranglab)를 직접 열어 확인: 영상 19개, 조회수 목록이 vidIQ 목록과 일치. 페이지에서는 설명글이 안 보여 내용 대조는 vidIQ 설명글·길이와 저장소 대본으로 함(대응은 추정, 영상 음성 대조는 안 함)
- 중복 의심: ①11/14 수분앰플 4단계(8회)=11/21 앰플 4단계(94회) ②11/26 수분크림 덧바름≒11/29 건조 밤 순서 ③11/27 클렌징 오일 유화≒12/02 블랙헤드 ④앰플 4단계≒12/06 30초 습관 ⑤겨울 장벽 3편 일부 겹침
- 12/01 47초 영상 내용 미확인
- 예약 winter-skin-4-numbers가 11/23 winter-dry-skin과 겹쳐 Buffer 임시저장(draft)으로 내림. 남은 9건을 01-02~01-18 격일 19:30으로 당김(list_posts로 확인). 알로에 3편은 대본 대조 전이라 미예약
- 2027-01-02 17:47 사용자 지시로 retinol-retinal-1을 틱톡에 바로 게시(Buffer status sent 확인, https://tiktok.com/@noranglab/video/7726128735920917768). 게시분 중복 정리는 사용자 지시로 보류
- 2027-01-02 틱톡 누락분 재대조(content/videos 전체): aloe-gel-after-wash(1/20)·aloe-gel-color(1/22) Buffer 예약 확인, 예약 10건 한도 참. 남은 후보(틱톡 미게시): vaseline-face-check, dexpanthenol-barrier, cleansing-water 3편, salmon-repair-cream-guide, office-heater-direction-v2. aloe-gel-mix-cream은 after-wash와 순서(젤 얇게→크림)가 겹쳐 사용자 결정 대기. 제외 의견: afternoon-makeup-touchup-v3, toner-timing-guide(게시 영상과 주제 겹침), sunscreen-01(대본 기록 없음)
