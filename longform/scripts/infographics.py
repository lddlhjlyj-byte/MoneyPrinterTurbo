#!/usr/bin/env python3
"""PDRN 인포그래픽 5종을 코드로 그린다 (글자는 AI가 아니라 폰트로 직접 씀 -> 오탈자 없음).
GPT 전달 명세(longform/inbox/PDRN_visual_assets_handoff.md)를 그대로 따른다.
크기 1920x840 (아래 240px은 자막 자리). 실행: python longform/scripts/infographics.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "assets"
W, H = 1920, 840
BG, INK, SUB = (255, 255, 255), (27, 20, 22), (90, 90, 100)
RED, BLUE, YEL, GRAY = (229, 50, 45), (35, 99, 190), (255, 225, 77), (235, 236, 240)
FONT = next(p for p in ["/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf",
                        "/usr/share/fonts/truetype/nanum/NanumGothic.ttf"] if Path(p).exists())
f = lambda s: ImageFont.truetype(FONT, s)


def canvas():
    im = Image.new("RGB", (W, H), BG)
    return im, ImageDraw.Draw(im)


def center(d, y, text, size, fill=INK, x0=0, x1=W):
    w = d.textlength(text, font=f(size))
    d.text(((x0 + x1 - w) / 2, y), text, font=f(size), fill=fill)


def box(d, xy, fill, line=INK, r=36, width=6):
    d.rounded_rectangle(xy, radius=r, fill=fill, outline=line, width=width)


def arrow(d, x, y0, y1, color):
    d.line([(x, y0), (x, y1 - 30)], fill=color, width=14)
    d.polygon([(x - 36, y1 - 36), (x + 36, y1 - 36), (x, y1)], fill=color)


def skin(d, x0, x1, top):
    """설명용 피부 단면: 각질층 · 표피 · 진피"""
    y = top
    for name, h, col in [("각질층", 46, (245, 205, 170)), ("표피", 100, (240, 180, 150)), ("진피", 168, (225, 140, 130))]:
        d.rectangle([x0, y, x1, y + h], fill=col, outline=INK, width=4)
        d.text((x0 + 18, y + h / 2 - 20), name, font=f(38 if h > 60 else 30), fill=INK)
        y += h


def g1():
    im, d = canvas()
    center(d, 18, "주사 PDRN과 화장품 PDRN은 전달 방식이 다릅니다", 58)
    top = 410
    for x0, x1, title, color, sub in [(60, 930, "주사 시술", RED, "주사로 피부 내부에 전달"),
                                      (990, 1860, "화장품", BLUE, "피부 표면에 바르고 각질층을 통과해야 함")]:
        box(d, (x0, 105, x1, 735), GRAY)
        center(d, 120, title, 62, color, x0, x1)
        center(d, 200, sub, 40, INK, x0, x1)
        skin(d, x0 + 60, x1 - 60, top)
    d.rectangle([475, 270, 515, 340], fill=(200, 200, 210), outline=INK, width=4)   # 주사기 몸통(단순화)
    d.rectangle([491, 340, 499, 400], fill=INK)                                       # 바늘
    arrow(d, 495, 395, 500, RED)                                                      # 피부 안으로 (깊이는 일부러 고정하지 않음)
    d.ellipse([1380, 300, 1470, 336], fill=(255, 255, 255), outline=BLUE, width=5)    # 바르는 제품
    arrow(d, 1425, 336, top + 4, BLUE)                                                # 표면에서 시작
    center(d, 760, "※ 설명용 단면도입니다. 실제 깊이와 비율을 나타내지 않습니다.", 34, SUB)
    return im


def g2():
    im, d = canvas()
    center(d, 18, "PDRN 나노리포좀 연구 (특정 실험 조건)", 58)
    center(d, 95, "입자 크기 약 125nm · 캡슐화 효율 약 81.3%  (일반 PDRN = 1.00 기준)", 34, SUB)
    scale, y0 = 280, 665
    for gi, (label, perm, ret, col) in enumerate([("일반 PDRN", 1.00, 1.00, GRAY), ("나노리포좀 PDRN", 1.22, 1.40, YEL)]):
        gx = 220 + gi * 820
        center(d, 150, label, 46, INK, gx, gx + 490)
        for k, (name, val) in enumerate([("24시간 피부 투과량", perm), ("피부 잔류량", ret)]):
            x = gx + k * 270
            h = val * scale
            d.rectangle([x, y0 - h, x + 220, y0], fill=col, outline=INK, width=6)
            center(d, y0 - h - 74, f"{val:.2f}배", 58, RED if gi else INK, x, x + 220)
            center(d, y0 + 12, name, 30, INK, x - 25, x + 245)
    d.line([(150, y0), (1780, y0)], fill=INK, width=6)
    center(d, 735, "해당 연구의 실험 조건(실험실 피부 투과 실험)에서의 결과입니다.", 34, SUB)
    center(d, 780, "사람 대상 임상 효과나 주름 개선을 뜻하지 않습니다.", 34, SUB)
    return im


def g3():
    im, d = canvas()
    center(d, 22, "ppm은 몇 퍼센트일까?", 70)
    rows = [("1,000 ppm", "0.1 %"), ("10,000 ppm", "1.0 %"), ("100,000 ppm", "10.0 %")]
    for i, (a, b) in enumerate(rows):
        y = 150 + i * 170
        box(d, (200, y, 1720, y + 140), GRAY)
        d.text((290, y + 34), a, font=f(70), fill=INK)
        d.text((880, y + 34), "=", font=f(70), fill=SUB)
        d.text((1020, y + 24), b, font=f(84), fill=RED)
    center(d, 668, "질량비 기준의 단순 환산입니다.", 40)
    center(d, 722, "제품의 ppm이 원료 용액 기준인지, 순수 PDRN 기준인지 확인해야 비교할 수 있습니다.", 36, SUB)
    return im


def g4():
    im, d = canvas()
    center(d, 22, "구매 전 확인 4가지", 70)
    items = [("1", "전성분명", "소듐디엔에이 (Sodium DNA)"), ("2", "실제 함량과 ppm 기준", "완제품 기준인지 확인"),
             ("3", "완제품 인체적용시험", "참여자 수와 기간 확인"), ("4", "용량 · 제형 · 원료 규격", "시험 자료를 공개하는지")]
    for i, (n, a, b) in enumerate(items):
        y = 130 + i * 140
        box(d, (150, y, 1770, y + 122), GRAY)
        d.ellipse([180, y + 16, 270, y + 106], fill=RED)
        d.text((207, y + 28), n, font=f(58), fill=(255, 255, 255))
        d.text((310, y + 12), a, font=f(54), fill=INK)
        d.text((310, y + 76), b, font=f(34), fill=SUB)
    center(d, 710, "전성분 표시 순서만으로 PDRN 함량을 단정할 수 없습니다.", 38)
    center(d, 765, "(1% 이하 성분은 표시 순서의 예외가 있습니다)", 30, SUB)
    return im


def g5():
    im, d = canvas()
    center(d, 22, "기초 사용 순서 (예시)", 70)
    steps = [("세안", GRAY), ("토너\n(필요 시)", GRAY), ("PDRN\n제품", YEL), ("보습\n크림", GRAY)]
    w, gap, x = 330, 90, 90
    for i, (t, col) in enumerate(steps):
        box(d, (x, 220, x + w, 520), col)
        lines = t.split("\n")
        for j, ln in enumerate(lines):
            center(d, 320 + j * 70 - (35 if len(lines) == 2 else 0) + (20 if len(lines) == 1 else 0), ln, 60, INK, x, x + w)
        if i < 3:
            d.polygon([(x + w + 14, 345), (x + w + 76, 370), (x + w + 14, 395)], fill=INK)
        x += w + gap
    box(d, (400, 570, 1520, 660), (255, 244, 214))
    center(d, 585, "아침에는 마지막에 자외선 차단제를 추가합니다", 44)
    center(d, 710, "제품 설명서의 사용법이 우선입니다. 특별한 흡수 순서가 입증된 것은 아닙니다.", 34, SUB)
    return im


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in [("pdrn_01_injection_vs_topical", g1), ("pdrn_02_liposome_study", g2), ("pdrn_03_ppm_conversion", g3),
                     ("pdrn_04_buying_checklist", g4), ("pdrn_05_routine_order", g5)]:
        fn().save(OUT / f"{name}.png")
        print("만듦:", name)
