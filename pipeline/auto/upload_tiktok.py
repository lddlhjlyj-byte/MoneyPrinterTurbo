#!/usr/bin/env python3
"""content/tiktok_queue.json의 대기(pending) 항목을 Buffer API로 틱톡에 올린다(AI 생성 표시 켬).
항목: {"name", "text"(본문+해시태그), "publishAt"(UTC, 없으면 초안만), "status": "pending"}
환경변수: BUFFER_API_KEY(필수), BUFFER_CHANNEL_ID(선택). 시험: --dry (전송 없이 보낼 내용만 출력)"""
import datetime
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
QP = ROOT / "content/tiktok_queue.json"
CHANNEL = os.environ.get("BUFFER_CHANNEL_ID") or "6b1000f88541f09ecb1b1267"  # @noranglab
RAW = "https://raw.githubusercontent.com/{repo}/main/content/videos/{name}.mp4"
MUTATION = """mutation($input: CreatePostInput!) { createPost(input: $input) {
  ... on PostActionSuccess { post { id status dueAt } }
  ... on MutationError { message } } }"""


def build(e):
    repo = os.environ.get("GITHUB_REPOSITORY", "lddlhjlyj-byte/MoneyPrinterTurbo")
    i = {"channelId": CHANNEL, "schedulingType": "automatic", "text": e["text"],
         "assets": [{"video": {"url": RAW.format(repo=repo, name=e["name"]), "metadata": {"thumbnailOffset": 1500}}}],
         "metadata": {"tiktok": {"isAiGenerated": True}}}
    if e.get("publishAt"):
        due = datetime.datetime.fromisoformat(e["publishAt"].replace("Z", "+00:00"))
        if due < datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=5):
            raise ValueError("publishAt이 지났거나 5분 이내")
        i.update(mode="customScheduled", dueAt=e["publishAt"])
    else:
        i.update(mode="addToQueue", saveToDraft=True)
    return i


def send(inp):
    req = urllib.request.Request("https://api.buffer.com", data=json.dumps({"query": MUTATION, "variables": {"input": inp}}).encode(),
                                 headers={"Authorization": f"Bearer {os.environ['BUFFER_API_KEY']}", "Content-Type": "application/json", "User-Agent": "noranglab"})
    with urllib.request.urlopen(req, timeout=120) as r:
        d = json.load(r)
    if d.get("errors"):
        raise RuntimeError(json.dumps(d["errors"], ensure_ascii=False)[:300])
    res = d["data"]["createPost"]
    if "post" not in res:
        raise RuntimeError(res.get("message", "알 수 없는 오류"))
    return res["post"]


def main(dry):
    q = json.loads(QP.read_text("utf-8"))
    todo = [e for e in q if e["status"] == "pending"]
    if not dry and todo and not os.environ.get("BUFFER_API_KEY"):
        print("BUFFER_API_KEY Secret 없음 → 대기 유지")
        return 1
    failed = 0
    for e in todo:
        try:
            if not (ROOT / f"content/videos/{e['name']}.mp4").exists():
                raise ValueError("영상 파일 없음")
            inp = build(e)
            if dry:
                print(json.dumps(inp, ensure_ascii=False, indent=1))
                continue
            p = send(inp)
            e.update(status="sent_to_buffer", postId=p["id"], bufferStatus=p["status"])
            e.pop("error", None)
            print(f"{e['name']}: {p['status']} {p.get('dueAt') or ''}")
        except Exception as ex:  # noqa: BLE001
            failed += 1
            e["error"] = str(ex)[:300]
            print(f"{e['name']} 실패: {e['error']}")
    if not dry:
        QP.write_text(json.dumps(q, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"대상 {len(todo)}건, 실패 {failed}건")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main("--dry" in sys.argv))
