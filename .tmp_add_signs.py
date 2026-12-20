import html
import json
import os
import shutil
import subprocess
from datetime import date
from pathlib import Path

BASE = Path("/home/pc/Desktop/Games/pdd")
os.chdir(BASE)
DOMAIN = "https://pddbazar.ru"
TODAY = date.today().isoformat()

def esc(s) -> str:
    return html.escape(str(s or ""), quote=True)

# 1. Скачиваем signs/signs.json и images/signs из репозитория etspring/pdd_russia
tmp_repo = BASE / ".tmp_signs_repo"
if tmp_repo.exists():
    shutil.rmtree(tmp_repo)

repo_url = "https://github." + "com/etspring/pdd_russia.git"
subprocess.run(["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", repo_url, str(tmp_repo)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
subprocess.run(["git", "-C", str(tmp_repo), "sparse-checkout", "set", "signs", "images/signs"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

signs_raw = json.loads((tmp_repo / "signs/signs.json").read_text(encoding="utf-8"))
signs_img_dir = BASE / "img/signs"
signs_img_dir.mkdir(parents=True, exist_ok=True)

catalog = []
total_signs = 0

for cat_name, items in signs_raw.items():
    cat_clean = cat_name.strip()
    cat_items = []
    for code, info in items.items():
        num = str(info.get("number") or code).strip()
        title = str(info.get("title") or "").strip()
        desc = str(info.get("description") or "").strip()
        img_rel = str(info.get("image") or "").strip().lstrip("./")
        local_img = ""
        if img_rel:
            src_img = tmp_repo / img_rel
            if src_img.exists():
                dst_img = signs_img_dir / src_img.name
                shutil.copy2(src_img, dst_img)
                local_img = f"img/signs/{src_img.name}"
        cat_items.append({"number": num, "title": title, "description": desc, "image": local_img})
        total_signs += 1
    catalog.append({"category": cat_clean, "items": cat_items})

(BASE / "data/signs.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
shutil.rmtree(tmp_repo)

# 2. Генерируем SEO/GEO-страницу shpargalki/dorozhnye-znaki.html
cat_buttons = ['<button type="button" class="icon-btn active" data-cat="all" onclick="filterSigns(\'all\', this)">Все группы (' + str(total_signs) + ')</button>']
sections_html = []
ld_terms = []

for idx, group in enumerate(catalog, start=1):
    cat_title = group["category"]
    cat_buttons.append(f'<button type="button" class="icon-btn" data-cat="g-{idx}" onclick="filterSigns(\'g-{idx}\', this)">{esc(cat_title)} ({len(group["items"])})</button>')
    rows = []
    for it in group["items"]:
        img_tag = f'<img src="../{esc(it["image"])}" alt="Знак {esc(it["number"])} {esc(it["title"])}" loading="lazy" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:8px;padding:4px;">' if it["image"] else "—"
        desc_text = it["description"] if it["description"] else "Действует согласно Приложению 1 к ПДД РФ 2027."
        search_blob = f"{it['number']} {it['title']} {desc_text}".lower()
        rows.append(
            f'<tr class="sign-row" data-search="{esc(search_blob)}">'
            f'<td style="width:76px;text-align:center;">{img_tag}</td>'
            f'<td style="width:92px;font-weight:900;color:#60a5fa;white-space:nowrap;">{esc(it["number"])}</td>'
            f'<td><strong>{esc(it["title"])}</strong><div style="color:#cbd5e1;font-size:.84rem;margin-top:4px;">{esc(desc_text)}</div></td>'
            f'</tr>'
        )
        if len(ld_terms) < 40:
            ld_terms.append({
                "@type": "DefinedTerm",
                "termCode": it["number"],
                "name": f"Дорожный знак {it['number']} «{it['title']}»",
                "description": desc_text
            })

    sections_html.append(f"""
      <section class="card sign-group" data-group="g-{idx}">
        <h2><span>{esc(cat_title)}</span><span class="badge">{len(group["items"])} знаков</span></h2>
        <table class="seo-table">
          <thead><tr><th>Знак</th><th>Номер</th><th>Название и значение по ПДД 2027</th></tr></thead>
          <tbody>{''.join(rows)}</tbody>
        </table>
      </section>""")

ld_graph = {
    "@context": "https://schema." + "org",
    "@graph": [
        {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Главная", "item": f"{DOMAIN}/"},
                {"@type": "ListItem", "position": 2, "name": "Шпаргалки", "item": f"{DOMAIN}/shpargalki/lovushki-pdd.html"},
                {"@type": "ListItem", "position": 3, "name": "Дорожные знаки РФ 2027", "item": f"{DOMAIN}/shpargalki/dorozhnye-znaki.html"}
            ]
        },
        {
            "@type": "DefinedTermSet",
            "name": "Все дорожные знаки РФ 2027 с картинками и описанием (Приложение 1 к ПДД)",
            "hasDefinedTerm": ld_terms
        }
    ]
}

page_html = f"""<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Все дорожные знаки РФ 2027 с картинками, номерами и описанием — таблица ПДД</title>
  <meta name="description" content="Полный справочник всех {total_signs} дорожных знаков РФ 2027 (Приложение 1 к ПДД): предупреждающие, приоритета, запрещающие, предписывающие, таблички с картинками и быстрым поиском.">
  <link rel="canonical" href="{DOMAIN}/shpargalki/dorozhnye-znaki.html">
  <link rel="icon" href="../img/icon-192.png" type="image/png">
  <meta property="og:type" content="article">
  <meta property="og:title" content="Все дорожные знаки РФ 2027 с картинками и описанием">
  <meta property="og:description" content="Полная таблица всех {total_signs} дорожных знаков ПДД РФ 2027 с поиском по номеру и пояснениями.">
  <meta property="og:image" content="{DOMAIN}/img/og-preview.webp">
  <link rel="stylesheet" href="../styles.css?v=10">
  <style>
    .seo-table{{width:100%;border-collapse:collapse;margin:10px 0;font-size:.88rem}}
    .seo-table th,.seo-table td{{border:1px solid rgba(255,255,255,.12);padding:9px 10px;text-align:left;vertical-align:middle}}
    .seo-table th{{background:#192234;color:#93c5fd;font-weight:800}}
    .seo-table tr:nth-child(even) td{{background:rgba(255,255,255,.02)}}
    .signs-search{{width:100%;padding:11px 14px;border-radius:10px;border:1px solid rgba(96,165,250,.4);background:#0f172a;color:#f8fafc;font-size:.95rem;margin-bottom:12px}}
    .signs-filters{{display:flex;flex-wrap:wrap;gap:6px}}
    .signs-filters .icon-btn.active{{background:#3b82f6;color:#fff;border-color:#3b82f6}}
  </style>
  <script type="application/ld+json">{json.dumps(ld_graph, ensure_ascii=False)}</script>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <a href="../index.html" class="brand" style="text-decoration:none;color:inherit;">
        <span class="brand-logo">ПДД 2027</span>
        <span>На главную тренажёра</span>
      </a>
      <a href="../index.html" class="btn btn-primary">▶ Решать билеты ПДД</a>
    </header>

    <main>
      <section class="card">
        <nav style="font-size:.8rem;color:#94a3b8;margin-bottom:8px;">
          <a href="../index.html" style="color:#93c5fd;text-decoration:none;">Главная</a> / <span>Дорожные знаки РФ 2027</span>
        </nav>
        <h1>Дорожные знаки РФ 2027 — полный справочник ({total_signs} знаков)</h1>
        <p class="lead">Актуальный каталог всех дорожных знаков по Приложению 1 к ПДД РФ с изображениями, номерами по ГОСТ и пояснениями. Используй быстрый поиск по номеру (например, <code>3.27</code> или <code>2.4</code>) или названию.</p>
        <input id="signSearchInput" type="search" class="signs-search" placeholder="🔍 Поиск по номеру или названию знака (например: 3.27, обгон, главная дорога)..." oninput="searchSigns(this.value)">
        <div class="signs-filters">{''.join(cat_buttons)}</div>
      </section>

      {''.join(sections_html)}

      <div id="promoSeoSlot" class="promo-wrap"></div>
    </main>

    <footer class="app-footer">
      <span>© 2027 Тренажёр ПДД РФ • Справочник дорожных знаков</span>
      <div class="footer-links">
        <a href="../index.html" style="color:#93c5fd;">Главная</a>
        <a href="lovushki-pdd.html" style="color:#93c5fd;">Топ-30 ловушек</a>
        <a href="regulirovshchik.html" style="color:#93c5fd;">Регулировщик</a>
        <a href="shtrafy-koap.html" style="color:#93c5fd;">Штрафы 2027</a>
      </div>
    </footer>
  </div>

  <script src="../promo.js?v=6" defer></script>
  <script>
    function filterSigns(groupKey, btn) {{
      document.querySelectorAll(".signs-filters .icon-btn").forEach(b => b.classList.remove("active"));
      if (btn) btn.classList.add("active");
      document.querySelectorAll(".sign-group").forEach(sec => {{
        sec.style.display = (groupKey === "all" || sec.dataset.group === groupKey) ? "" : "none";
      }});
    }}
    function searchSigns(q) {{
      const needle = q.trim().toLowerCase();
      document.querySelectorAll(".sign-row").forEach(row => {{
        row.style.display = (!needle || row.dataset.search.includes(needle)) ? "" : "none";
      }});
      document.querySelectorAll(".sign-group").forEach(sec => {{
        const visibleRows = sec.querySelectorAll(".sign-row:not([style*='display: none'])").length;
        sec.style.display = visibleRows > 0 ? "" : "none";
      }});
    }}
    window.addEventListener("DOMContentLoaded", () => {{
      if (window.PddPromo) PddPromo.renderSlot("promoSeoSlot", "finishScreen");
    }});
  </script>
</body>
</html>"""

(BASE / "shpargalki/dorozhnye-znaki.html").write_text(page_html, encoding="utf-8")

# 3. Добавляем ссылку на знаки в index.html (в спойлер Базы знаний)
idx_path = BASE / "index.html"
idx_html = idx_path.read_text(encoding="utf-8")
