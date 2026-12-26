#!/usr/bin/env python3
import sys
from pathlib import Path

if len(sys.argv) < 2:
    print("Пример: python3 set_domain.py https://moi-domen.ru")
    sys.exit(1)

new_domain = sys.argv[1].rstrip("/")
if not new_domain.startswith("http"):
    new_domain = "https://" + new_domain

old_domain = "https://" + "pddbazar.ru"
base = Path(__file__).resolve().parent
count = 0

for ext in ("*.html", "*.xml", "*.txt"):
    for f in base.rglob(ext):
        txt = f.read_text(encoding="utf-8")
        if old_domain in txt:
            f.write_text(txt.replace(old_domain, new_domain), encoding="utf-8")
            count += 1

print(f"Готово! Домен {new_domain} прописан в {count} файлах.")
