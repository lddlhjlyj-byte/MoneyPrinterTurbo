# 노랑이 스킨랩 브랜드 폴더

영상 코드(`shorts-video/`)와 분리해 둔 브랜드 자산입니다. 모든 영상·썸네일·채널아트가 같은 설정에서 이어집니다.

| 폴더 | 내용 | 원본 코드 |
|---|---|---|
| `character/` | 표정 목록(`moods.json`), 표정 시트 이미지 | `shorts-video/src/Character.tsx`, `Expr.tsx` |
| `channel-art/` | 프로필·배너 | `shorts-video/src/Assets.tsx` |
| `voice/` | 음성 엔진·목소리·속도·라이선스 메모 | `shorts-video/scripts/tts.py` |
| `design/` | 배경 색 5종, 글꼴(OFL) | `shorts-video/src/Bg.tsx` |

갱신: `python3 pipeline/brand_build.py --render` (표정을 추가하면 `Expr.tsx`의 `EXPRS`와 `EXPR_LABELS`에 한 줄씩만 더하면 목록·시트·검사기에 자동 반영)
