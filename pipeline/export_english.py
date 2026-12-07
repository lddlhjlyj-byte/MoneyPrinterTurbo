"""영어 제작용 HTML 생성기. 사용: python3 pipeline/export_english.py
english/translations.json(영상별 [화면글자, 영어 대사] 목록) + scripts/final/*.md(한국어 대본)로
english/<name>.html (한국어 원문 | 영어 대본 나란히) 와 english/index.html 을 만든다."""
import json, os, re, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = os.path.join(ROOT, "english"); S = os.path.join(ROOT, "scripts", "final")
T = json.load(open(os.path.join(E, "translations.json"), encoding="utf-8"))
CSS = """body{font-family:system-ui,sans-serif;max-width:980px;margin:24px auto;padding:0 16px;background:#fff;color:#111;line-height:1.5}
h1{font-size:22px}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border:1px solid #ddd;padding:8px;vertical-align:top;text-align:left;font-size:15px}
th{background:#f6f6f6}.n{color:#c0392b;font-weight:700}.meta{color:#555;font-size:14px}.todo{background:#fff6cc}a{color:#0b57d0}"""
def page(title, body):
    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)}</title><style>{CSS}</style></head><body>{body}</body></html>'
def parse(md):
    title = md.split("\n")[0][2:]
    rows = re.findall(r"## 장면 (\d+) \((\w+)\)\n- 화면 글자: (.*)\n- 대사: (.*)", md)
    return title, rows
idx = []
for f in sorted(x for x in os.listdir(S) if x.endswith(".md")):
    n = f[:-3]; title, rows = parse(open(os.path.join(S, f), encoding="utf-8").read())
    tr = T.get(n)
    body = [f"<h1>{html.escape(title)}</h1><p class='meta'>name: <code>{n}</code> · Korean source: scripts/final/{n}.md</p>"]
    if not tr:
        body.append("<p class='todo'>No English translation yet (Korean source script unverified or missing).</p>")
    body.append("<table><tr><th>#</th><th>Korean voice (source)</th><th>English voice</th><th>On-screen text (EN)</th></tr>")
    for i, (num, typ, scr, voice) in enumerate(rows):
        en = tr[i] if tr and i < len(tr) else None
        body.append(f"<tr><td class='n'>{num}<br><small>{typ}</small></td><td>{html.escape(voice)}</td><td>{html.escape(en[1]) if en else ''}</td><td>{html.escape(en[0]) if en else ''}</td></tr>")
    body.append("</table><p class='meta'>Notes: medical/cosmetic wording stays hedged (\"may\", \"can\"). Keep numbers exactly as in the source. Check English voice (e.g. en-US-AriaNeural) and font before rendering.</p>")
    open(os.path.join(E, n + ".html"), "w", encoding="utf-8").write(page(title, "".join(body)))
    idx.append((n, title, bool(tr)))
rows = "".join(f"<tr><td><a href='{n}.html'>{html.escape(t)}</a></td><td><code>{n}</code></td><td>{'ready' if ok else 'needs script check'}</td></tr>" for n, t, ok in idx)
open(os.path.join(E, "index.html"), "w", encoding="utf-8").write(page("English production sheets", f"<h1>English production sheets</h1><p class='meta'>Korean final scripts with English translation side by side. Template: <a href='template.html'>template.html</a></p><table><tr><th>Video</th><th>Name</th><th>Status</th></tr>{rows}</table>"))
print("html", len(idx))
