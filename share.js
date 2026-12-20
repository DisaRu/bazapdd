const PddShare = (() => {
  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
    const words = String(text).split(" ");
    let line = "";
    let lines = 0;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + " ";
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, y);
        line = words[n] + " ";
        y += lineHeight;
        lines += 1;
        if (lines >= maxLines - 1) break;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, y);
    return y + lineHeight;
  }

  function renderResultCard(info) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");

    // Вертикальный градиент фона
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, "#070b14");
    grad.addColorStop(0.5, "#0f172a");
    grad.addColorStop(1, "#091122");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Декоративное свечение сверху
    const glow = ctx.createRadialGradient(540, 320, 40, 540, 320, 520);
    glow.addColorStop(0, info.passed ? "rgba(16, 185, 129, 0.25)" : "rgba(59, 130, 246, 0.25)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 900);

    // Основная вертикальная карточка
    drawRoundRect(ctx, 64, 90, 952, 1740, 44);
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = info.passed ? "#10b981" : "#3b82f6";
    ctx.stroke();

    // Верхний логотип-бейдж
    drawRoundRect(ctx, 120, 160, 430, 64, 32);
    ctx.fillStyle = "rgba(59, 130, 246, 0.22)";
    ctx.fill();
    ctx.fillStyle = "#93c5fd";
    ctx.font = "800 28px sans-serif";
    ctx.fillText("ТРЕНАЖЁР ПДД РФ 2027", 156, 202);

    // Круглый значок статуса
    ctx.beginPath();
    ctx.arc(540, 390, 105, 0, Math.PI * 2);
    ctx.fillStyle = info.passed ? "rgba(16, 185, 129, 0.18)" : "rgba(239, 68, 68, 0.18)";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = info.passed ? "#10b981" : "#ef4444";
    ctx.stroke();

    ctx.fillStyle = info.passed ? "#10b981" : "#ef4444";
    ctx.font = "900 92px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(info.passed ? "✓" : "!", 540, 422);

    // Заголовок результата
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 62px sans-serif";
    const nextY = wrapText(ctx, info.headline, 540, 580, 840, 76, 2);

    // Подзаголовок
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 34px sans-serif";
    wrapText(ctx, info.subline, 540, nextY + 24, 820, 46, 2);

    // 3 крупные вертикальные плитки статистики
    const tiles = [
      { label: "ВЕРНЫХ ОТВЕТОВ", val: info.scoreText, color: info.passed ? "#10b981" : "#60a5fa" },
      { label: "ВРЕМЯ ПРОХОЖДЕНИЯ", val: info.timeText, color: "#f8fafc" },
      { label: "КАТЕГОРИЯ ПРАВ", val: info.category === "CD" ? "C / D (Грузовые)" : "A / B (Легковые)", color: "#fcd34d" }
    ];

    tiles.forEach((t, i) => {
      const y = 850 + i * 215;
      drawRoundRect(ctx, 120, y, 840, 185, 28);
      ctx.fillStyle = "#192234";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 24px sans-serif";
      ctx.fillText(t.label, 165, y + 58);

      ctx.fillStyle = t.color;
      ctx.font = "900 58px sans-serif";
      ctx.fillText(t.val, 165, y + 135);
    });

    // Нижняя плашка с адресом сайта
    const siteHost = (window.location.hostname && !["localhost", "127.0.0.1"].includes(window.location.hostname))
      ? window.location.hostname
      : "pddbazar.ru";

    drawRoundRect(ctx, 120, 1540, 840, 210, 30);
    ctx.fillStyle = "rgba(59, 130, 246, 0.14)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(96, 165, 250, 0.45)";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 30px sans-serif";
    ctx.fillText("Сможешь сдать без единой ошибки?", 540, 1612);

    ctx.fillStyle = "#60a5fa";
    ctx.font = "900 52px sans-serif";
    ctx.fillText(siteHost, 540, 1692);

    ctx.textAlign = "left";
    return canvas;
  }

  async function shareResult(info) {
    const canvas = renderResultCard(info);
    const shareText = `${info.headline} (${info.scoreText}, время ${info.timeText}) в тренажёре ПДД 2027! Попробуй побить мой результат:`;
    const shareUrl = info.challengeUrl || window.location.href.split("?")[0];

    return new Promise((resolve) => {
      canvas.toBlob(async (blob) => {
        if (blob && navigator.share && navigator.canShare) {
          const file = new File([blob], "pdd-result-2027.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({ title: "Мой результат ПДД 2027", text: shareText, url: shareUrl, files: [file] });
              resolve("shared");
              return;
            } catch {}
          }
        }
        const link = document.createElement("a");
        link.download = "pdd-result-2027.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
        if (navigator.clipboard) {
          try { await navigator.clipboard.writeText(`${shareText} ${shareUrl}`); } catch {}
        }
        resolve("downloaded");
      }, "image/png");
    });
  }

  function buildChallengeUrl(cat, questionIndices, score, sec) {
    const base = window.location.href.split("?")[0];
    const params = new URLSearchParams();
    params.set("c", cat);
    params.set("q", questionIndices.join(","));
    params.set("s", String(score));
    params.set("t", String(sec));
    return `${base}?${params.toString()}`;
  }

  function parseChallengeFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const qRaw = params.get("q");
    if (!qRaw) return null;
    const indices = qRaw.split(",").map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n) && n >= 0);
    if (!indices.length) return null;
    return {
      category: params.get("c") === "CD" ? "CD" : "AB",
      indices,
      friendScore: parseInt(params.get("s") || "0", 10),
      friendSec: parseInt(params.get("t") || "0", 10)
    };
  }

  return { shareResult, buildChallengeUrl, parseChallengeFromUrl };
})();
