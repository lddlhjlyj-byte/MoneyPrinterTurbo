# 사용자가 준 PDRN 그림 20장 → 장면 번호별 1920x1080 JPG. 빼거나 자르거나 글자를 지우지 않는다.
# 그림 전체를 가운데 두고(흐린 배경으로 16:9를 채움) 화질만 올린다(FSRCNN x2 → 선명화).
# 파일명에 번호가 없어서 장면 내용과 그림 내용으로 1:1 배치했다(MAP). 틀리면 MAP만 고친다.
# 노랑이_PDRN_마무리.png는 채널 캐릭터와 달라서 쓰지 않는다(사용자 지시 12-16).
# 모델: FSRCNN_x2.pb (Saafke/FSRCNN_Tensorflow, 받는 곳 raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/master/models/FSRCNN_x2.pb)
import cv2, sys
from pathlib import Path
SRC = Path(sys.argv[1]); OUT = Path(sys.argv[2]); MODEL = sys.argv[3]
OUT.mkdir(parents=True, exist_ok=True)
MAP = {1: "피부에_PDRN_바르는_여성", 2: "PDRN_바이알_제품", 3: "연어_DNA_원료", 4: "PDRN_현미경_연구",
       5: "PDRN_분자구조", 6: "피부층_전달_과정", 7: "리포좀_캡슐_기술", 8: "피부층_구조와_PDRN",
       9: "피부에_크림_도포", 10: "PDRN_효과_그래프", 11: "제품_안전성_인증자료", 12: "PDRN_임상연구_체크리스트",
       13: "PDRN_아이크림_제형", 14: "PDRN_제품_구매체크리스트", 15: "피부_테스트_장면", 16: "토너_에센스_크림_사용순서",
       17: "피부_사용전후_4주비교", 18: "PDRN_핵심내용_정리", 19: "피부_사용전후_비교", 20: "피부에_PDRN_바르는_여성"}  # 20번: 마무리 노랑이 그림은 채널 노랑이가 아니라서 제외, 1번 그림을 다시 씀
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(MODEL); sr.setModel("fsrcnn", 2)
for n, name in MAP.items():
    im = cv2.imread(str(SRC / f"{name}.png"))
    h, w = im.shape[:2]
    bg = cv2.GaussianBlur(cv2.resize(im, (1920, 1080), interpolation=cv2.INTER_AREA), (0, 0), 30)
    sc = min(1920 / w, 1080 / h)
    fg = cv2.resize(sr.upsample(im), (int(w * sc), int(h * sc)), interpolation=cv2.INTER_AREA)
    blur = cv2.GaussianBlur(fg, (0, 0), 1.2); fg = cv2.addWeighted(fg, 1.25, blur, -0.25, 0)
    y0, x0 = (1080 - fg.shape[0]) // 2, (1920 - fg.shape[1]) // 2
    bg[y0:y0 + fg.shape[0], x0:x0 + fg.shape[1]] = fg
    cv2.imwrite(str(OUT / f"{n:02d}.jpg"), bg, [cv2.IMWRITE_JPEG_QUALITY, 93])
    print(n, name, f"{w}x{h}", flush=True)
