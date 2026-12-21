"""app-src.html(클로드 아티팩트와 같은 본체) → docs/index.html(독립 앱).
본체 앞에 문서 머리말·PWA 설정·Supabase 연결부를 붙인다.  사용: python build.py"""
import pathlib

ROOT = pathlib.Path(__file__).parent
SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js"

src = (ROOT / "app-src.html").read_text(encoding="utf-8")

head = """<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#3D7412">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="HIS 출석부">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192-v2.png">
<link rel="apple-touch-icon" href="apple-touch-icon-v2.png">
<style>*,*::before,*::after{box-sizing:border-box}html,body{margin:0}</style>
</head>
<body>
"""

boot = f"""<script src="{SUPABASE_JS}"></script>
<script src="config.js"></script>
<script src="supa.js"></script>
<script>
"""

assert src.count("<script>") == 1
out = head + src.replace("<script>", boot, 1) + """
<script>
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
</script>
</body>
</html>
"""
(ROOT / "docs" / "index.html").write_text(out, encoding="utf-8")
print("docs/index.html", len(out.encode("utf-8")), "bytes")
