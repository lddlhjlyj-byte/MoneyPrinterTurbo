import json
from pathlib import Path
NOTE = "일반 정보이며 피부 상태에 따라 다를 수 있습니다. 이상이 생기면 사용을 중단하고 전문의와 상담하세요."
TAGS = ["레티놀", "레티날", "레티놀레티날차이", "레티노산", "레티놀화장품", "화장품성분", "스킨케어", "노랑이스킨랩"]
HASH = "#Shorts #레티놀 #레티날 #화장품성분 #스킨케어 #피부상식 #노랑이스킨랩"
V = {
 1: ("레티놀 vs 레티날 차이 1편 | 2번과 1번, 뭐가 다를까?",
     "레티놀과 레티날은 글자 하나 차이지만 피부에서 거치는 단계가 다릅니다.\n레티놀은 두 번, 레티날은 한 번 바뀌어야 레티노산이 됩니다.\n\n레티놀 시험: 평균 87세 36명 참여(23명 완료), 0.4% 레티놀을 팔 안쪽에 주 최대 3회 24주. 가짜약 쪽보다 잔주름 감소.\n출처(연구 소개 기사): https://www.sciencedaily.com/releases/2007/05/070521162324.htm\n\n▶ 2편: 레티날 125명 시험 결과"),
 2: ("레티놀 vs 레티날 차이 2편 | 레티날 125명 시험, 자극은?",
     "0.05% 레티날과 0.05% 레티노산(처방 성분)을 비교한 125명 시험에서 주름·거칠기 개선은 비슷했고, 자극은 레티날이 덜했습니다.\n레티놀과 직접 비교한 결과는 아닙니다.\n출처(리뷰 논문 인용): https://pmc.ncbi.nlm.nih.gov/articles/PMC2699641/\n\n◀ 1편: 레티놀 2번 vs 레티날 1번"),
}
for n, (title, body) in V.items():
    m = {"name": f"retinol-retinal-{n}", "title": title, "description": f"{body}\n\n{NOTE}\n\n{HASH}", "tags": TAGS,
         "thumbnail": f"content/thumbnails/retinol-retinal-{n}.png", "playlist": "레티놀 vs 레티날"}
    Path(__file__).with_name(f"retinol-retinal-{n}.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), "utf-8")
