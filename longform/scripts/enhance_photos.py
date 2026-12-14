# 압축 해제한 PDRN 그림 → 장면 번호별 1920x1080 JPG (글자 제거·자르기·EDSR x2 확대)
import cv2, numpy as np, sys, time
from pathlib import Path
SRC = Path("/tmp/pdrnzip"); OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel("/tmp/lfwork/FSRCNN_x2.pb"); sr.setModel("fsrcnn", 2)
# 장면: (파일, 글자 지울 사각형들[x0,y0,x1,y1 비율], 자를 영역 [x0,y0,x1,y1 비율])
SPEC = {
 1: ("피부에_PDRN_바르는_여성", [], (0.38, 0.06, 1.0, 0.50)),
 3: ("연어_DNA_원료", [], (0.0, 0.0, 1.0, 0.71)),
 4: ("PDRN_현미경_연구", [], None),
 5: ("PDRN_분자구조", [(0.48, 0.0, 1.0, 0.36)], None),
 6: ("리포좀_캡슐_기술", [(0.42, 0.0, 1.0, 0.36)], None),
 9: ("피부에_크림_도포", [], None),
 11: ("PDRN_바이알_제품", [], (0.0, 0.10, 1.0, 0.80)),
 12: ("피부층_구조와_PDRN", [], (0.0, 0.36, 1.0, 0.95)),
 13: ("PDRN_아이크림_제형", [(0.55, 0.0, 1.0, 0.40)], None),
 15: ("피부_테스트_장면", [(0.45, 0.0, 1.0, 0.36)], None),
 17: ("피부층_전달_과정", [], (0.0, 0.34, 1.0, 0.97)),
 18: ("토너_에센스_크림_사용순서", [], (0.0, 0.25, 1.0, 0.90)),
 19: ("PDRN_제품_구매체크리스트", [], "pad"),
 20: ("피부에_PDRN_바르는_여성", [], (0.38, 0.06, 1.0, 0.50)),
}
def cover169(im, box=None):
    h, w = im.shape[:2]
    if box: x0, y0, x1, y1 = box; im = im[int(y0*h):int(y1*h), int(x0*w):int(x1*w)]; h, w = im.shape[:2]
    tw = min(w, int(h*16/9)); th = int(tw*9/16)
    if th > h: th = h; tw = int(h*16/9)
    x = (w-tw)//2; y = (h-th)//2
    return im[y:y+th, x:x+tw]
for n, (name, rects, box) in SPEC.items():
    t = time.time()
    im = cv2.imread(str(SRC/f"{name}.png"))
    h, w = im.shape[:2]
    im = im[int(0.015*h):, int(0.05*w):]; h, w = im.shape[:2]
    if rects:
        m = np.zeros((h, w), np.uint8)
        for x0, y0, x1, y1 in rects: m[int(y0*h):int(y1*h), int(x0*w):int(x1*w)] = 255
        im = cv2.inpaint(im, m, 15, cv2.INPAINT_TELEA)
        im = np.where(cv2.GaussianBlur(m, (0, 0), 25)[..., None] > 20, cv2.GaussianBlur(im, (0, 0), 6), im).astype(np.uint8)
    if box == "pad":   # 전체가 보이게: 흐린 배경 위에 원본을 가운데 배치
        bg = cv2.GaussianBlur(cv2.resize(cover169(im), (1920, 1080)), (0, 0), 30)
        sc = 1080 / im.shape[0] * 0.96; fg = cv2.resize(sr.upsample(im), (int(im.shape[1]*sc), int(im.shape[0]*sc)), interpolation=cv2.INTER_AREA)
        y0 = (1080-fg.shape[0])//2; x0 = (1920-fg.shape[1])//2; bg[y0:y0+fg.shape[0], x0:x0+fg.shape[1]] = fg
        cv2.imwrite(str(OUT/f"{n:02d}.jpg"), bg, [cv2.IMWRITE_JPEG_QUALITY, 93]); print(n, name, "pad", flush=True); continue
    im = cover169(im, box)
    up = sr.upsample(im)
    up = cv2.resize(up, (1920, 1080), interpolation=cv2.INTER_AREA)
    blur = cv2.GaussianBlur(up, (0, 0), 1.2); up = cv2.addWeighted(up, 1.25, blur, -0.25, 0)  # 약한 선명화
    cv2.imwrite(str(OUT/f"{n:02d}.jpg"), up, [cv2.IMWRITE_JPEG_QUALITY, 93])
    print(n, name, im.shape[1], "x", im.shape[0], "→ 1920x1080", f"{time.time()-t:.0f}s", flush=True)
