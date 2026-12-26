let STATE = {
  category: "AB",
  sound: true,
  shuffleAnswers: false,
  daily: { date: "", count: 0, streak: 0 },
  progress: {
    AB: { solved: {}, mistakes: {}, favorites: {}, passedTickets: {}, drillBestSeq: 0, drillBestRnd: 0 },
    CD: { solved: {}, mistakes: {}, favorites: {}, passedTickets: {}, drillBestSeq: 0, drillBestRnd: 0 }
  }
};

const CACHE = { AB: null, CD: null, cheats: null };
let ALL_QUESTIONS = [];
let session = null;
let timerInterval = null;
let lastResultInfo = null;
let activeChallenge = null;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function catProg() {
  if (!STATE.progress[STATE.category]) {
    STATE.progress[STATE.category] = { solved: {}, mistakes: {}, favorites: {}, passedTickets: {}, drillBestSeq: 0, drillBestRnd: 0 };
  }
  if (!STATE.progress[STATE.category].favorites) {
    STATE.progress[STATE.category].favorites = {};
  }
  return STATE.progress[STATE.category];
}

function recordDailyAnswer() {
  const today = todayKey();
  if (!STATE.daily) STATE.daily = { date: today, count: 0, streak: 0 };
  if (STATE.daily.date !== today) {
    const yesterday = new Date(Date.now() - 86400000);
    const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    STATE.daily.streak = STATE.daily.date === yKey && STATE.daily.count >= 10 ? (STATE.daily.streak || 1) + 1 : 1;
    STATE.daily.date = today;
    STATE.daily.count = 0;
  }
  STATE.daily.count += 1;
  if (STATE.daily.count === 1 && STATE.daily.streak === 0) STATE.daily.streak = 1;
}

async function saveState() {
  await PddDB.set("pdd_app_state_v3", STATE);
  updateDashboard();
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function prepareQuestions(list) {
  return list.map((q) => {
    if (!STATE.shuffleAnswers) {
      return { ...q, _answers: [...q.answers], _correct: q.correct };
    }
    const indexed = q.answers.map((text, idx) => ({ text, isRight: idx === q.correct }));
    const mixed = shuffle(indexed);
    return {
      ...q,
      _answers: mixed.map((x) => x.text),
      _correct: mixed.findIndex((x) => x.isRight)
    };
  });
}

async function loadCategoryData(cat) {
  if (CACHE[cat]) return CACHE[cat];
  const file = cat === "CD" ? "data/questions_cd.json" : "data/questions_ab.json";
  const res = await fetch(file);
  if (!res.ok) throw new Error("Не удалось загрузить базу вопросов " + cat);
  const data = await res.json();
  CACHE[cat] = data;
  return data;
}

window.switchCategory = async (cat) => {
  if (STATE.category === cat && ALL_QUESTIONS.length) return;
  PddSound.click();
  STATE.category = cat;
  document.getElementById("btnCatAB").classList.toggle("active", cat === "AB");
  document.getElementById("btnCatCD").classList.toggle("active", cat === "CD");
  ALL_QUESTIONS = await loadCategoryData(cat);
  await saveState();
  renderHome();
};

window.toggleSound = async () => {
  STATE.sound = !STATE.sound;
  PddSound.setEnabled(STATE.sound);
  syncAutoNextBtn();
  if (STATE.sound) PddSound.click();
  updateHeaderToggles();
  await saveState();
};

window.toggleShuffleAnswers = async () => {
  STATE.shuffleAnswers = !STATE.shuffleAnswers;
  PddSound.click();
  updateHeaderToggles();
  await saveState();
};

function updateHeaderToggles() {
  const sBtn = document.getElementById("btnSound");
  sBtn.textContent = STATE.sound ? "🔊" : "🔇";
  sBtn.classList.toggle("muted", !STATE.sound);

  const shBtn = document.getElementById("btnShuffle");
  if (shBtn) {
    shBtn.textContent = STATE.shuffleAnswers ? "🔀 Вперемешку" : "🔀 По порядку";
    shBtn.classList.toggle("on", STATE.shuffleAnswers);
  }
}

function updateDashboard() {
  const p = catProg();
  const total = ALL_QUESTIONS.length || 800;
  const solvedCnt = Object.keys(p.solved).length;
  const mistakesCnt = Object.keys(p.mistakes).length;
  const favCnt = Object.keys(p.favorites || {}).length;
  const ticketsCnt = Object.keys(p.passedTickets).length;
  const pct = Math.min(100, Math.round((solvedCnt / total) * 100));

  const today = todayKey();
  const dailyDone = STATE.daily && STATE.daily.date === today ? STATE.daily.count : 0;
  const streak = STATE.daily ? STATE.daily.streak || 0 : 0;

  document.getElementById("statSolved").textContent = `${solvedCnt} / ${total}`;
  document.getElementById("statProgressFill").style.width = `${pct}%`;
  document.getElementById("statTickets").textContent = `${ticketsCnt} / 40`;
  document.getElementById("statMistakes").textContent = `${mistakesCnt}`;
  document.getElementById("statDaily").textContent = `${dailyDone} / 20 (🔥 ${streak} дн.)`;

  const cdCard = document.getElementById("cardUniqueCD");
  if (cdCard) cdCard.classList.toggle("hidden", STATE.category !== "CD");
  const tFill = document.getElementById("ticketsSpoilerFill");
  const tBadge = document.getElementById("ticketsSpoilerBadge");
  if (tFill) tFill.style.width = `${Math.min(100, Math.round((ticketsCnt / 40) * 100))}%`;
  if (tBadge) tBadge.textContent = `${ticketsCnt} / 40`;

  const topFill = document.getElementById("topicsSpoilerFill");
  const topBadge = document.getElementById("topicsSpoilerBadge");
  if (topFill) topFill.style.width = `${pct}%`;
  if (topBadge) topBadge.textContent = `${solvedCnt} / ${total}`;
  const mBadge = document.getElementById("mistakesBadge");
  if (mBadge) mBadge.textContent = `${mistakesCnt} шт.`;
  const fBadge = document.getElementById("favBadge");
  if (fBadge) fBadge.textContent = `${favCnt} шт.`;
  const seqBadge = document.getElementById("drillSeqBadge");
  if (seqBadge) seqBadge.textContent = `Рекорд: ${p.drillBestSeq || 0}`;
  const rndBadge = document.getElementById("drillRndBadge");
  if (rndBadge) rndBadge.textContent = `Рекорд: ${p.drillBestRnd || 0}`;
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

window.renderHome = () => {
  if (window.location.search && !activeChallenge) {
    window.history.replaceState(null, "", window.location.pathname);
  }
  clearAutoNextTimer();
  stopTimer();
  session = null;
  document.getElementById("viewHome").classList.remove("hidden");
  document.body.classList.remove("in-quiz");
  document.getElementById("viewQuiz").classList.add("hidden");
  document.getElementById("viewResult").classList.add("hidden");
  updateDashboard();

  const chBox = document.getElementById("challengeBanner");
  if (activeChallenge) {
    chBox.classList.remove("hidden");
    const m = Math.floor(activeChallenge.friendSec / 60);
    const s = activeChallenge.friendSec % 60;
    document.getElementById("challengeInfo").textContent =
      `Тебе бросили вызов (${activeChallenge.indices.length} вопросов, категория ${activeChallenge.category})! Результат друга: ${activeChallenge.friendScore}/${activeChallenge.indices.length} за ${m}м ${s}с.`;
  } else {
    chBox.classList.add("hidden");
  }

  const p = catProg();
  const tickets = [...new Set(ALL_QUESTIONS.map((q) => q.ticket))].sort((a, b) => a - b);
  document.getElementById("ticketsGrid").innerHTML = tickets
    .map((t) => {
      const qs = ALL_QUESTIONS.filter((q) => q.ticket === t);
      const done = qs.filter((q) => p.solved[q.id]).length;
      const cls = p.passedTickets[t] ? "ticket-btn done" : done > 0 ? "ticket-btn partial" : "ticket-btn";
      const catSlug = STATE.category === "CD" ? "cd" : "ab";
      return `<a href="${catSlug}/bilet-${t}.html" class="${cls}" style="text-decoration:none;color:inherit;" onclick="event.preventDefault(); startTicket(${t});">
        <span class="ticket-num">Билет ${t}</span>
        <span class="ticket-sub">${done}/${qs.length}</span>
      </a>`;
    })
    .join("");

  const topics = [...new Set(ALL_QUESTIONS.map((q) => q.topic))];
  document.getElementById("topicsGrid").innerHTML = topics
    .map((topic) => {
      const qs = ALL_QUESTIONS.filter((q) => q.topic === topic);
      const done = qs.filter((q) => p.solved[q.id]).length;
      const safeTopic = topic.replace(/'/g, "\\'");
      const tIdx = topics.indexOf(topic) + 1;
      const tPct = qs.length ? Math.round((done / qs.length) * 100) : 0;
      return `<a href="temy/tema-${tIdx}.html" class="topic-btn" style="text-decoration:none;color:inherit;" onclick="event.preventDefault(); startTopic('${safeTopic}');">
        <div class="topic-main">
          <div class="topic-row-top"><span>${topic}</span><span class="topic-count">${done} / ${qs.length}</span></div>
          <div class="topic-bar"><div class="topic-bar-fill" style="width:${tPct}%"></div></div>
        </div>
      </a>`;
    })
    .join("");

  if (window.PddPromo) {
    PddPromo.renderSlot("promoHomeSlot", "homeBanner");
    PddPromo.renderSlot("promoHomeBottomSlot", "homeBottom");
  }
};

function startTimer(seconds) {
  stopTimer();
  const pill = document.getElementById("timerPill");
  pill.classList.remove("hidden", "danger");
  let left = seconds;

  const renderTick = () => {
    const m = String(Math.floor(left / 60)).padStart(2, "0");
    const s = String(left % 60).padStart(2, "0");
    pill.textContent = `⏱ ${m}:${s}`;
    pill.classList.toggle("danger", left <= 60);
  };
  renderTick();

  timerInterval = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      stopTimer();
      pill.textContent = "⏱ 00:00";
      finishSession(true);
    } else {
      renderTick();
    }
  }, 1000);
}

function beginSession(cfg) {
  PddSound.click();
  const prepared = prepareQuestions(cfg.questions);
  session = {
    mode: cfg.mode,
    title: cfg.title,
    ticketNum: cfg.ticketNum || null,
    questions: prepared,
    index: 0,
    results: new Array(prepared.length).fill(null),
    selected: new Array(prepared.length).fill(null),
    penaltyFlags: new Array(prepared.length).fill(false),
    examErrors: 0,
    examPenaltyErrors: 0,
    examBlocksUsed: new Set(),
    drillResetPending: false,
    friendMeta: cfg.friendMeta || null,
    startTime: Date.now()
  };

  document.getElementById("viewHome").classList.add("hidden");
  document.getElementById("viewResult").classList.add("hidden");
  document.body.classList.add("in-quiz");
  document.getElementById("viewQuiz").classList.remove("hidden");
  window.scrollTo(0, 0);

  const timerPill = document.getElementById("timerPill");
  if (cfg.timerSec) {
    startTimer(cfg.timerSec);
  } else {
    stopTimer();
    timerPill.classList.add("hidden");
  }

  renderQuestion();
}

window.startExam = () => {
  const blocks = [
    ALL_QUESTIONS.filter((q) => q.ticket >= 1 && q.ticket <= 10),
    ALL_QUESTIONS.filter((q) => q.ticket >= 11 && q.ticket <= 20),
    ALL_QUESTIONS.filter((q) => q.ticket >= 21 && q.ticket <= 30),
    ALL_QUESTIONS.filter((q) => q.ticket >= 31 && q.ticket <= 40)
  ];
  let pool = [];
  blocks.forEach((b) => { pool = pool.concat(shuffle(b).slice(0, 5)); });
  beginSession({
    mode: "exam",
    title: `Экзамен ГИБДД (${STATE.category})`,
    questions: pool,
    timerSec: 20 * 60
  });
};

window.startDrillSequential = () => {
  const ordered = [...ALL_QUESTIONS].sort((a, b) => a.ticket - b.ticket || a.num - b.num);
  beginSession({
    mode: "drill_seq",
    title: `Зубрёжка: Билеты подряд (${STATE.category})`,
    questions: ordered
  });
};

window.startDrillRandom = () => {
  beginSession({
    mode: "drill_rnd",
    title: `Зубрёжка: Рандом (${STATE.category})`,
    questions: shuffle(ALL_QUESTIONS)
  });
};

window.startTicket = (num) => {
  const list = ALL_QUESTIONS.filter((q) => q.ticket === num).sort((a, b) => a.num - b.num);
  beginSession({
    mode: "ticket",
    title: `Билет №${num} (${STATE.category})`,
    ticketNum: num,
    questions: list
  });
};

window.startTopic = (topic) => {
  const list = shuffle(ALL_QUESTIONS.filter((q) => q.topic === topic));
  beginSession({
    mode: "topic",
    title: `Тема: ${topic}`,
    questions: list
  });
};

window.startMistakes = () => {
  const p = catProg();
  const ids = Object.keys(p.mistakes);
  const list = ALL_QUESTIONS.filter((q) => ids.includes(q.id));
  if (!list.length) {
    alert("В этой категории ошибок нет! Реши любой билет или запусти экзамен.");
    return;
  }
  beginSession({
    mode: "mistakes",
    title: `Работа над ошибками (${STATE.category})`,
    questions: shuffle(list)
  });
};


window.getUniqueCDQuestions = async () => {
  const ab = await loadCategoryData("AB");
  const cd = await loadCategoryData("CD");
  const abTexts = new Set(ab.map((q) => q.question.trim().toLowerCase()));
  return cd.filter((q) => !abTexts.has(q.question.trim().toLowerCase()));
};

window.startUniqueCD = async () => {
  if (STATE.category !== "CD") {
    await switchCategory("CD");
  }
  const uniq = await window.getUniqueCDQuestions();
  beginSession({
    mode: "topic",
    title: `Уникальные вопросы C/D (${uniq.length} шт.)`,
    questions: shuffle(uniq)
  });
};

window.startFavorites = () => {
  const p = catProg();
  const ids = Object.keys(p.favorites || {});
  const list = ALL_QUESTIONS.filter((q) => ids.includes(q.id));
  if (!list.length) {
    alert("В избранном пока пусто. Нажимай «☆ В избранное» на сложных вопросах!");
    return;
  }
  beginSession({
    mode: "favorites",
    title: `Избранные вопросы (${STATE.category})`,
    questions: list
  });
};

function clearChallengeState() {
  activeChallenge = null;
  const box = document.getElementById("challengeBanner");
  if (box) box.classList.add("hidden");
  if (window.history && window.history.replaceState) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

window.dismissChallenge = () => {
  PddSound.click();
  clearChallengeState();
};

window.acceptChallenge = () => {
  if (!activeChallenge) return;
  const challengeData = activeChallenge;
  const list = challengeData.indices
    .map((idx) => ALL_QUESTIONS[idx])
    .filter(Boolean);
  clearChallengeState();
  if (!list.length) return;
  beginSession({
    mode: "challenge",
    title: `Вызов друга (${STATE.category})`,
    questions: list,
    friendMeta: challengeData
  });
};

window.toggleFavoriteCurrent = async () => {
  if (!session) return;
  const q = session.questions[session.index];
  const p = catProg();
  if (p.favorites[q.id]) {
    delete p.favorites[q.id];
  } else {
    p.favorites[q.id] = true;
  }
  PddSound.click();
  await saveState();
  renderQuestion();
};

window.resetCategoryProgress = async () => {
  if (!confirm(`Сбросить весь сохранённый прогресс в IndexedDB для категории ${STATE.category}?`)) return;
  PddSound.reset();
  STATE.progress[STATE.category] = { solved: {}, mistakes: {}, favorites: {}, passedTickets: {}, drillBestSeq: 0, drillBestRnd: 0 };
  await saveState();
  renderHome();
};

window.openCheatsheet = async (tab = "regulator") => {
  PddSound.click();
  if (!CACHE.cheats) {
    const res = await fetch("cheatsheets.json");
    CACHE.cheats = await res.json();
  }
  const modal = document.getElementById("cheatModal");
  modal.classList.remove("hidden");
  renderCheatTab(tab);
  if (window.PddPromo) PddPromo.renderSlot("promoCheatSlot", "cheatSheet");
};

window.closeCheatsheet = () => {
  PddSound.click();
  document.getElementById("cheatModal").classList.add("hidden");
};

window.renderCheatTab = (tab) => {
  const section = CACHE.cheats[tab] || CACHE.cheats.regulator;
  document.querySelectorAll(".cheat-tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  document.getElementById("cheatTitle").textContent = section.title;
  document.getElementById("cheatBody").innerHTML = section.items
    .map((it) => `<div class="cheat-row"><strong>${it.gesture}</strong><p>${it.rule}</p></div>`)
    .join("");
};

function renderQuestion() {
  const q = session.questions[session.index];
  const isDrill = session.mode === "drill_seq" || session.mode === "drill_rnd";
  const p = catProg();

  document.getElementById("quizTitle").textContent = session.title;
  document.getElementById("quizCounter").textContent = `Вопрос ${session.index + 1} из ${session.questions.length}`;

  const nextQ = session.questions[session.index + 1];
  if (nextQ && nextQ.img) {
    const pre = new Image();
    pre.src = nextQ.img;
  }

  const drillBanner = document.getElementById("drillBanner");
  if (isDrill) {
    drillBanner.classList.remove("hidden");
    const best = session.mode === "drill_seq" ? p.drillBestSeq : p.drillBestRnd;
    if (session.drillResetPending) {
      drillBanner.classList.add("reset-flash");
      drillBanner.innerHTML = `<span>❌ Серия сброшена</span><span>Рекорд: ${best}</span>`;
    } else {
      drillBanner.classList.remove("reset-flash");
      drillBanner.innerHTML = `<span>🔥 Серия: <strong>${session.index}</strong></span><span>Рекорд: ${best}</span>`;
    }
  } else {
    drillBanner.classList.add("hidden");
  }

  const dotsEl = document.getElementById("qDots");
  const totalQ = session.questions.length;
  let startIdx = 0;
  let endIdx = totalQ;
  if (totalQ > 40) {
    startIdx = Math.max(0, session.index - 14);
    endIdx = Math.min(totalQ, startIdx + 30);
  }
  let dotsHtml = "";
  for (let i = startIdx; i < endIdx; i++) {
    const st = session.results[i];
    const cls = [
      "q-dot",
      i === session.index ? "active" : "",
      st === true ? "ok" : st === false ? "err" : "",
      session.penaltyFlags[i] ? "penalty" : ""
    ].filter(Boolean).join(" ");
    const clickable = isDrill ? "" : `onclick="jumpTo(${i})"`;
    dotsHtml += `<button class="${cls}" ${clickable}>${i + 1}</button>`;
  }
  dotsEl.innerHTML = dotsHtml;
  const activeDot = dotsEl.querySelector(".q-dot.active");
  if (activeDot) {
    dotsEl.scrollTo({ left: Math.max(0, activeDot.offsetLeft - dotsEl.clientWidth / 2 + activeDot.offsetWidth / 2), behavior: "smooth" });
  }

  const imgBox = document.getElementById("qImageBox");
  const imgEl = document.getElementById("qImage");
  const noImgEl = document.getElementById("qNoImage");
  if (q.img) {
    imgEl.src = q.img;
    imgEl.classList.remove("hidden");
    if (noImgEl) noImgEl.classList.add("hidden");
    imgBox.classList.remove("no-img");
  } else {
    imgEl.removeAttribute("src");
    imgEl.classList.add("hidden");
    if (noImgEl) noImgEl.classList.remove("hidden");
    imgBox.classList.add("no-img");
  }

  const catSlug = STATE.category === "CD" ? "cd" : "ab";
  document.getElementById("qTopicTag").innerHTML = `<a href="${catSlug}/bilet-${q.ticket}.html#q-${q.num}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline dotted;" title="Открыть разбор билета в новой вкладке">Билет ${q.ticket}, вопрос ${q.num} 📖</a> • ${q.topic}`;

  const favBtn = document.getElementById("btnFavQuestion");
  const isFav = Boolean(p.favorites && p.favorites[q.id]);
  favBtn.classList.toggle("active", isFav);
  favBtn.textContent = isFav ? "⭐" : "☆";

  document.getElementById("qText").textContent = q.question;

  const answered = session.selected[session.index] !== null;
  const chosen = session.selected[session.index];

  document.getElementById("qAnswers").innerHTML = q._answers
    .map((ansText, idx) => {
      let cls = "ans-btn";
      if (answered) {
        if (idx === q._correct) cls += " correct";
        else if (idx === chosen) cls += " wrong";
      }
      return `<button class="${cls}" ${answered ? "disabled" : ""} onclick="chooseAnswer(${idx})">
        <span class="ans-num">${idx + 1}</span>
        <span>${ansText}</span>
      </button>`;
    })
    .join("");

  const tipEl = document.getElementById("qTip");
  const adQuizSlot = document.getElementById("promoQuizSlot");
  if (answered) {
    const isOk = chosen === q._correct;
    tipEl.className = isOk ? "tip-box" : "tip-box err-tip";
    tipEl.innerHTML = `<strong>${isOk ? "✅ Верно!" : "❌ Ошибка — разбор по ПДД:"}</strong>${linkifySigns(q.tip)}`;
    tipEl.classList.remove("hidden");
    if (window.PddPromo) PddPromo.renderSlot("promoQuizSlot", "afterAnswer");
  } else {
    tipEl.classList.add("hidden");
    if (adQuizSlot) adQuizSlot.classList.add("hidden");
  }

  const nextBtn = document.getElementById("btnNext");
  if (session.drillResetPending) {
    nextBtn.disabled = false;
    nextBtn.className = "btn btn-danger";
    nextBtn.textContent = "↺ Сначала";
  } else {
    nextBtn.disabled = !answered;
    nextBtn.className = "btn btn-primary";
    nextBtn.textContent = session.index === session.questions.length - 1 ? "Завершить" : "Дальше →";
  }
}

window.jumpTo = (idx) => {
  if (!session || session.mode === "drill_seq" || session.mode === "drill_rnd") return;
  PddSound.click();
  session.index = idx;
  renderQuestion();
};

const KNOWN_RULES = new Set(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "10.1", "10.2", "10.3", "10.4", "10.5", "11.1", "11.2", "11.3", "11.4", "11.5", "11.6", "11.7", "12.1", "12.2", "12.3", "12.4", "12.5", "12.6", "12.7", "12.8", "13.1", "13.10", "13.11", "13.11.1", "13.12", "13.13", "13.2", "13.3", "13.4", "13.5", "13.6", "13.7", "13.8", "13.9", "14.1", "14.2", "14.3", "14.4", "14.5", "14.6", "14.7", "15.1", "15.2", "15.3", "15.4", "15.5", "16.1", "16.2", "16.3", "17.1", "17.2", "17.3", "17.4", "18.1", "18.2", "18.3", "19.1", "19.10", "19.11", "19.2", "19.3", "19.4", "19.5", "19.6", "19.7", "19.8", "19.9", "2.1", "2.1.1", "2.1.2", "2.2", "2.3", "2.3.1", "2.3.2", "2.3.3", "2.3.4", "2.4", "2.5", "2.6", "2.6.1", "2.7", "20.1", "20.2", "20.2.1", "20.3", "20.4", "21.1", "21.2", "21.3", "21.4", "21.5", "21.6", "22.1", "22.2", "22.3", "22.4", "22.5", "22.6", "22.7", "22.8", "22.9", "23.1", "23.2", "23.3", "23.4", "23.5", "24.1", "24.10", "24.2", "24.3", "24.4", "24.5", "24.6", "24.7", "24.8", "24.9", "25.1", "25.2", "25.3", "25.4", "25.5", "25.6", "26.1", "26.2", "26.3", "26.4", "3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8", "5.1", "5.2", "5.3", "6.1", "6.10", "6.11", "6.12", "6.13", "6.14", "6.15", "6.16", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "6.8", "6.9", "7.1", "7.2", "7.3", "8.1", "8.10", "8.11", "8.12", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.8", "8.9", "9.1", "9.10", "9.11", "9.12", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7", "9.8", "9.9"]);
const KNOWN_SIGNS = new Set(["1.1", "1.10", "1.11.1", "1.11.2", "1.12.1", "1.12.2", "1.13", "1.14", "1.15", "1.16", "1.17", "1.18", "1.19", "1.2", "1.20.1", "1.20.2", "1.20.3", "1.21", "1.22", "1.23", "1.24", "1.25", "1.26", "1.27", "1.28", "1.29", "1.3.1", "1.3.2", "1.30", "1.31", "1.32", "1.33", "1.34.1", "1.34.2", "1.34.3", "1.35", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9", "2.1", "2.2", "2.3.1", "2.3.2", "2.3.3", "2.3.4", "2.3.5", "2.3.6", "2.3.7", "2.4", "2.5", "2.6", "2.7", "3.1", "3.10", "3.11", "3.12", "3.13", "3.14", "3.15", "3.16", "3.17.1", "3.17.2", "3.17.3", "3.18.1", "3.18.2", "3.19", "3.2", "3.20", "3.21", "3.22", "3.23", "3.24", "3.25", "3.26", "3.27", "3.28", "3.29", "3.3", "3.30", "3.31", "3.32", "3.33", "3.34", "3.35", "3.4", "3.5", "3.6", "3.7", "3.8", "3.9", "4.1.1", "4.1.2", "4.1.3", "4.1.4", "4.1.5", "4.1.6", "4.2.1", "4.2.2", "4.2.3", "4.3", "4.4.1", "4.4.2", "4.5.1", "4.5.2", "4.5.3", "4.5.4", "4.5.5", "4.5.6", "4.5.7", "4.6", "4.7", "4.8.1", "4.8.2", "4.8.3", "5.1", "5.10", "5.11.1", "5.11.2", "5.12.1", "5.12.2", "5.13.1", "5.13.2", "5.13.3", "5.13.4", "5.14", "5.15", "5.15.1", "5.15.2", "5.15.3", "5.15.4", "5.15.5", "5.15.7", "5.15.8", "5.15.9", "5.16", "5.17", "5.18", "5.19.1", "5.19.2", "5.2", "5.20", "5.21", "5.22", "5.23.1", "5.23.2", "5.24.1", "5.24.2", "5.25", "5.26", "5.27", "5.28", "5.29", "5.3", "5.30", "5.31", "5.32", "5.33", "5.34", "5.35", "5.36", "5.37", "5.38", "5.39", "5.4", "5.40", "5.41", "5.42", "5.5", "5.6", "5.7.1", "5.7.2", "5.8", "5.9", "6.1", "6.10.1", "6.10.2", "6.11", "6.12", "6.13", "6.14.1", "6.14.2", "6.15.1", "6.15.2", "6.15.3", "6.16", "6.16.1", "6.17", "6.18.1", "6.18.2", "6.18.3", "6.19.1", "6.19.2", "6.2", "6.2.1", "6.20.1", "6.20.2", "6.21", "6.22", "6.3.1", "6.3.2", "6.4", "6.5", "6.6", "6.7", "6.8.1", "6.8.2", "6.8.3", "6.9.1", "6.9.2", "6.9.3", "7.1", "7.10", "7.11", "7.12", "7.13", "7.14", "7.15", "7.16", "7.17", "7.18", "7.19", "7.2", "7.20", "7.21", "7.3", "7.4", "7.5", "7.6", "7.7", "7.8", "7.9", "8.1.1", "8.1.2", "8.1.3", "8.1.4", "8.10", "8.11", "8.12", "8.13", "8.14", "8.15", "8.16", "8.17", "8.18", "8.19", "8.2.1", "8.2.2", "8.2.3", "8.2.4", "8.2.5", "8.2.6", "8.20.1", "8.20.2", "8.21.1", "8.21.2", "8.21.3", "8.22.1", "8.22.2", "8.22.3", "8.24", "8.25", "8.26", "8.27", "8.3.1", "8.3.2", "8.3.3", "8.3.4", "8.3.5", "8.4.1", "8.4.10", "8.4.11", "8.4.12", "8.4.13", "8.4.14", "8.4.15", "8.4.16", "8.4.2", "8.4.3.1", "8.4.3.2", "8.4.3.3", "8.4.4", "8.4.5", "8.4.6", "8.4.7.1", "8.4.7.2", "8.4.8", "8.4.9", "8.5.1", "8.5.2", "8.5.3", "8.5.4", "8.5.5", "8.5.6", "8.5.7", "8.5.8", "8.6.1", "8.6.2", "8.6.3", "8.6.4", "8.6.5", "8.6.6", "8.6.7", "8.6.8", "8.6.9", "8.7", "8.8", "8.9"]);
const KNOWN_MARKS = new Set(["1.1", "1.10", "1.11", "1.12", "1.13", "1.14.1", "1.14.2", "1.15", "1.16.1", "1.16.2", "1.16.3", "1.17.1", "1.17.2", "1.18", "1.19", "1.2", "1.20", "1.21", "1.22", "1.23.1", "1.23.2", "1.23.3", "1.24.1", "1.24.2", "1.24.3", "1.24.4", "1.24.5", "1.25", "1.26", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9", "2.1.1", "2.1.2", "2.1.3", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"]);

function linkifySigns(raw) {
  const safe = String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const makeLink = (kind, num, label) => {
    const slug = num.toLowerCase().replace(/\./g, "-");
    const anchor = (kind === "mark" ? "mark-" : kind === "rule" ? "p-" : "sign-") + slug;
    const page = kind === "mark" ? "shpargalki/dorozhnaya-razmetka.html" : kind === "rule" ? "shpargalki/pravila-pdd.html" : "shpargalki/dorozhnye-znaki.html";
    const title = (kind === "mark" ? "Открыть разметку " : kind === "rule" ? "Открыть п. " + num + " ПДД" : "Открыть знак " + num);
    return `<a href="${page}#${anchor}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline dotted;font-weight:600;" title="${title}">${label}</a>`;
  };

  // Явные упоминания пунктов ПДД (п. 24.7, Пункт 1.2, пунктов 24.2, 24.3)
  let pre = safe.replace(
    /(^|[^\w\u0400-\u04FF-])((?:пункт[а-я]*|пп?\.)\s+)(\d+\.\d+(?:\.\d+)?)(?![\d.])/gi,
    (m, lead, prefix, num) => KNOWN_RULES.has(num) ? lead + makeLink("rule", num, prefix + num) : m
  );
  // Продолжения перечислений пунктов после уже созданной ссылки #p-...
  for (let pass = 0; pass < 4; pass++) {
    pre = pre.replace(
      /(#p-[\d-]+["'][^>]*>[^<]+<\/a>(?:\s*,\s*|\s+и\s+|\s+или\s+))(\d+\.\d+(?:\.\d+)?)(?![\d.])/gi,
      (m, head, num) => KNOWN_RULES.has(num) ? head + makeLink("rule", num, num) : m
    );
  }

  // Сначала ловим явные упоминания разметки/линий
  let out = pre.replace(
    /(^|[^\w\u0400-\u04FF-])((?:разметк[а-я]*|лини[а-я]*(?:\s+разметки)?)\s+)([12]\.\d+(?:\.\d+)?)(?![\d.])/gi,
    (m, lead, prefix, num) => KNOWN_MARKS.has(num.toLowerCase()) ? lead + makeLink("mark", num, prefix + num) : m
  );

  // Затем ловим явные упоминания знаков/табличек с первым номером
  out = out.replace(
    /(^|[^\w\u0400-\u04FF-])((?:знак[а-я]*|таб(?:лиц[а-я]*|личк[а-я]*)?\.?)\s+)(\d+\.\d+(?:\.\d+)?(?:[а-яА-Яa-zA-Z])?)(?![\d.])/gi,
    (m, lead, prefix, num) => KNOWN_SIGNS.has(num.toLowerCase()) ? lead + makeLink("sign", num, prefix + num) : m
  );

  // Долинковываем перечисления и варианты (А – 4.4.1, «Б» - 5.5, , 8.6.3, или 1.3.2, («Дорожные знаки» 8.2.1, 1.12.2)) вне тегов <a>
  return out.replace(/(<a\b[\s\S]*?<\/a>)|([^<]+)/gi, (full, aTag, txt) => {
    if (aTag) return aTag;
    return txt.replace(
      /(^|[^\w\u0400-\u04FF.,-])(\d+\.\d+(?:\.\d+)?(?:[а-яА-Яa-zA-Z])?)(?![\d.,])/g,
      (m2, lead, num, offset, str) => {
        const before = str.slice(Math.max(0, offset - 22), offset).toLowerCase();
        if (/(?:пункт|п\.|гл\.|ст\.|№|от\s+\d)/.test(before)) return m2;
        const low = num.toLowerCase();
        const isMarkCtx = /(?:разметк|лини)/.test(before);
        if (isMarkCtx && KNOWN_MARKS.has(low)) return lead + makeLink("mark", num, num);
        if (KNOWN_SIGNS.has(low)) return lead + makeLink("sign", num, num);
        if (KNOWN_MARKS.has(low)) return lead + makeLink("mark", num, num);
        return m2;
      }
    );
  });
}

window.chooseAnswer = async (idx) => {
  if (!session || session.selected[session.index] !== null) return;
  const q = session.questions[session.index];
  const isOk = idx === q._correct;
  const p = catProg();

  session.selected[session.index] = idx;
  session.results[session.index] = isOk;
  recordDailyAnswer();

  if (isOk) {
    PddSound.correct();
    p.solved[q.id] = true;
    if (p.mistakes[q.id]) {
      p.mistakes[q.id] -= 1;
      if (p.mistakes[q.id] <= 0) delete p.mistakes[q.id];
    }
    if (session.mode === "drill_seq") {
      const streak = session.index + 1;
      if (streak > (p.drillBestSeq || 0)) p.drillBestSeq = streak;
    } else if (session.mode === "drill_rnd") {
      const streak = session.index + 1;
      if (streak > (p.drillBestRnd || 0)) p.drillBestRnd = streak;
    }
  } else {
    PddSound.wrong();
    p.mistakes[q.id] = 2;

    if (session.mode === "drill_seq" || session.mode === "drill_rnd") {
      session.drillResetPending = true;
    } else if (session.mode === "exam") {
      const isPenalty = session.penaltyFlags[session.index];
      if (isPenalty) {
        session.examPenaltyErrors += 1;
      } else {
        session.examErrors += 1;
        const blockIdx = Math.floor(session.index / 5);
        if (session.examErrors <= 2 && !session.examBlocksUsed.has(blockIdx)) {
          session.examBlocksUsed.add(blockIdx);
          const usedIds = new Set(session.questions.map((item) => item.id));
          const sameTopic = ALL_QUESTIONS.filter((item) => item.topic === q.topic && !usedIds.has(item.id));
          const fallbackPool = ALL_QUESTIONS.filter((item) => !usedIds.has(item.id));
          const extra = shuffle(sameTopic.length >= 5 ? sameTopic : sameTopic.concat(fallbackPool)).slice(0, 5);
          extra.forEach((eq) => {
            const preparedEq = prepareQuestions([eq])[0];
            session.questions.push(preparedEq);
            session.results.push(null);
            session.selected.push(null);
            session.penaltyFlags.push(true);
          });
        }
      }
    }
  }

  await saveState();
  renderQuestion();

  clearAutoNextTimer();
  if (isOk && autoNextEnabled) {
    const expectedSession = session;
    const expectedIndex = session.index;
    autoNextTimer = setTimeout(() => {
      autoNextTimer = null;
      if (
        session &&
        session === expectedSession &&
        session.index === expectedIndex &&
        !document.getElementById("viewQuiz").classList.contains("hidden")
      ) {
        nextQuestion();
      }
    }, 650);
  }
};

let autoNextEnabled = false;
let autoNextTimer = null;
try { autoNextEnabled = localStorage.getItem("pdd_auto_next_v1") === "1"; } catch {}

function clearAutoNextTimer() {
  if (autoNextTimer) {
    clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
}

function syncAutoNextBtn() {
  const btn = document.getElementById("btnAutoNext");
  if (!btn) return;
  btn.classList.toggle("locked", autoNextEnabled);
  btn.setAttribute("aria-pressed", autoNextEnabled ? "true" : "false");
  btn.textContent = autoNextEnabled ? "🔒" : "🔓";
  btn.title = autoNextEnabled
    ? "Автопереход при правильном ответе: ВКЛ"
    : "Автопереход при правильном ответе: ВЫКЛ";
}

window.toggleAutoNext = () => {
  autoNextEnabled = !autoNextEnabled;
  clearAutoNextTimer();
  try { localStorage.setItem("pdd_auto_next_v1", autoNextEnabled ? "1" : "0"); } catch {}
  if (window.PddSound) PddSound.click();
  syncAutoNextBtn();
};

window.nextQuestion = () => {
  clearAutoNextTimer();
  if (!session) return;
  if (!session.drillResetPending && session.selected[session.index] === null) return;

  if (session.drillResetPending) {
    PddSound.reset();
    session.drillResetPending = false;
    const baseList = session.mode === "drill_rnd"
      ? shuffle(ALL_QUESTIONS)
      : [...ALL_QUESTIONS].sort((a, b) => a.ticket - b.ticket || a.num - b.num);
    session.questions = prepareQuestions(baseList);
    session.index = 0;
    session.results = new Array(session.questions.length).fill(null);
    session.selected = new Array(session.questions.length).fill(null);
    renderQuestion();
    return;
  }

  if (session.mode === "exam") {
    const failedEarly =
      session.examErrors > 2 ||
      session.examPenaltyErrors > 0 ||
      (session.examErrors === 2 && session.examBlocksUsed.size < 2);
    if (failedEarly && session.selected[session.index] !== null) {
      finishSession(false);
      return;
    }
  }

  if (session.index < session.questions.length - 1) {
    PddSound.click();
    session.index += 1;
    renderQuestion();
  } else {
    finishSession(false);
  }
};

async function finishSession(timeOut = false) {
  stopTimer();
  const total = session.questions.length;
  const okCount = session.results.filter((r) => r === true).length;
  const errCount = session.results.filter((r) => r === false).length;
  const sec = Math.max(1, Math.round((Date.now() - session.startTime) / 1000));
  const p = catProg();

  let passed = errCount === 0 && okCount === total;
  let headline = passed ? "Отлично! Пройдено без ошибок" : `Завершено: ошибок — ${errCount}`;
  let desc = `Верных ответов: ${okCount} из ${total}. Все вопросы с ошибками сохранены в «Работу над ошибками».`;

  if (session.mode === "exam") {
    passed =
      !timeOut &&
      session.examErrors <= 2 &&
      session.examPenaltyErrors === 0 &&
      session.examBlocksUsed.size === session.examErrors &&
      okCount + errCount === total;
    if (timeOut) {
      headline = "Экзамен не сдан: время вышло";
      desc = "На экзамене в ГИБДД отводится 20 минут. Попробуй пройти быстрее!";
    } else if (passed) {
      headline = "Экзамен ГИБДД СДАН!";
      desc = session.examErrors === 0
        ? "Безупречный результат: 20 из 20 без единой ошибки!"
        : `Допущено ошибок: ${session.examErrors}, все дополнительные вопросы решены верно.`;
    } else {
      headline = "Экзамен ГИБДД НЕ СДАН";
      desc = "По регламенту допускается не более 2 ошибок в разных тематических блоках и 0 ошибок в дополнительных вопросах.";
    }
  } else if (session.mode === "challenge" && session.friendMeta) {
    const fm = session.friendMeta;
    const winFriend = okCount > fm.friendScore || (okCount === fm.friendScore && sec < fm.friendSec);
    headline = winFriend ? "Победа в вызове друга!" : "Друг пока впереди — попробуй ещё!";
    desc = `Твой счёт: ${okCount}/${total} (${sec}с) против результата друга: ${fm.friendScore}/${total} (${fm.friendSec}с).`;
    activeChallenge = null;
  } else if (session.mode === "ticket" && passed && session.ticketNum) {
    p.passedTickets[session.ticketNum] = true;
    await saveState();
  }

  if (passed) PddSound.win();
  else PddSound.wrong();

  const qIndices = session.questions
    .slice(0, 20)
    .map((item) => ALL_QUESTIONS.findIndex((orig) => orig.id === item.id))
    .filter((i) => i >= 0);

  const challengeUrl = PddShare.buildChallengeUrl(STATE.category, qIndices, okCount, sec);
  const timeText = `${Math.floor(sec / 60)}м ${sec % 60}с`;

  lastResultInfo = {
    passed,
    category: STATE.category,
    headline,
    subline: desc.slice(0, 82),
    scoreText: `${okCount} / ${total}`,
    timeText,
    challengeUrl
  };

  document.body.classList.remove("in-quiz");
  document.getElementById("viewQuiz").classList.add("hidden");
  document.getElementById("viewResult").classList.remove("hidden");
  document.getElementById("shareToast").classList.add("hidden");

  const badge = document.getElementById("resStatusBadge");
  badge.className = passed ? "result-status pass" : "result-status fail";
  badge.textContent = passed ? "✅ ЗАЧЁТ" : "❌ НЕ СДАНО";

  document.getElementById("resTitle").textContent = headline;
  document.getElementById("resDesc").textContent = desc;
  document.getElementById("resOk").textContent = `${okCount} / ${total}`;
  document.getElementById("resErr").textContent = String(errCount);
  document.getElementById("resTime").textContent = timeText;

  if (window.PddPromo) PddPromo.renderSlot("promoFinishSlot", "finishScreen");
}

window.shareCurrentResult = async () => {
  if (!lastResultInfo) return;
  PddSound.click();
  const mode = await PddShare.shareResult(lastResultInfo);
  const toast = document.getElementById("shareToast");
  toast.textContent = mode === "shared"
    ? "✅ Карточка результата отправлена!"
    : "✅ PNG-карточка результата скачана, а ссылка-вызов для друга скопирована в буфер обмена!";
  toast.classList.remove("hidden");
};

window.copyChallengeLink = async () => {
  if (!lastResultInfo || !lastResultInfo.challengeUrl) return;
  PddSound.click();
  const toast = document.getElementById("shareToast");
  if (navigator.share) {
    try {
      await navigator.share({
        title: "Вызов по ПДД 2027",
        text: `Мой результат: ${lastResultInfo.scoreText} (${lastResultInfo.timeText}). Попробуй побить!`,
        url: lastResultInfo.challengeUrl
      });
      toast.textContent = "✅ Приглашение отправлено!";
      toast.classList.remove("hidden");
      return;
    } catch {}
  }
  await copyTextSilent(lastResultInfo.challengeUrl);
  toast.textContent = "✅ Ссылка с вызовом скопирована! Вставь её в чат с другом.";
  toast.classList.remove("hidden");
};

document.addEventListener("keydown", (e) => {
  if (!session || document.getElementById("viewQuiz").classList.contains("hidden")) return;
  if (["1", "2", "3", "4"].includes(e.key)) {
    const idx = Number(e.key) - 1;
    const q = session.questions[session.index];
    if (idx < q._answers.length) chooseAnswer(idx);
  } else if (e.key === "Enter" || e.key === " ") {
    if (session.selected[session.index] !== null) {
      e.preventDefault();
      nextQuestion();
    }
  }
});

async function initApp() {
  const saved = await PddDB.get("pdd_app_state_v3", null);
  if (saved && saved.progress) {
    STATE = Object.assign(STATE, saved);
  }
  activeChallenge = PddShare.parseChallengeFromUrl();
  if (activeChallenge) {
    STATE.category = activeChallenge.category;
  }

  PddSound.setEnabled(STATE.sound);
  updateHeaderToggles();

  document.getElementById("btnCatAB").classList.toggle("active", STATE.category === "AB");
  document.getElementById("btnCatCD").classList.toggle("active", STATE.category === "CD");

  ALL_QUESTIONS = await loadCategoryData(STATE.category);
  const urlParams = new URLSearchParams(window.location.search);
  const paramCat = urlParams.get("cat");
  if (paramCat === "AB" || paramCat === "CD") {
    STATE.category = paramCat;
    document.getElementById("btnCatAB").classList.toggle("active", STATE.category === "AB");
    document.getElementById("btnCatCD").classList.toggle("active", STATE.category === "CD");
    ALL_QUESTIONS = await loadCategoryData(STATE.category);
  }
  const paramTicket = parseInt(urlParams.get("ticket") || "0", 10);
  const paramTopic = urlParams.get("topic");
  if (paramTicket >= 1 && paramTicket <= 40) {
    startTicket(paramTicket);
    return;
  }
  const paramMode = urlParams.get("mode");
  if (paramMode === "unique_cd") {
    await window.startUniqueCD();
    return;
  }
  if (paramMode === "hardcore" || paramMode === "drill_seq") {
    window.startDrillSequential();
    return;
  }
  if (paramMode === "random" || paramMode === "drill_rand") {
    window.startDrillRandom();
    return;
  }
  if (paramMode === "exam") {
    window.startExam();
    return;
  }
  if (paramMode === "traps") {
    const trapPairs = [[1, 9], [1, 9], [2, 2], [2, 2], [3, 9], [3, 9], [4, 10], [5, 3], [5, 3], [6, 12], [6, 12], [7, 3], [7, 3], [8, 8], [8, 8], [9, 8], [9, 8], [10, 16], [10, 16], [11, 10], [12, 12], [12, 12], [13, 3], [13, 3], [14, 5], [14, 5], [15, 3], [15, 3], [16, 5], [16, 5], [17, 9], [17, 9], [18, 9], [18, 9], [19, 12], [19, 12], [20, 12], [20, 12], [22, 9], [22, 9], [23, 9], [23, 9], [25, 11], [25, 11], [26, 2], [26, 2], [28, 12], [28, 12], [30, 3], [30, 3], [35, 17], [36, 12], [36, 12], [37, 7], [37, 7], [38, 5], [38, 5]];
    const trapPool = trapPairs
      .map(([b, q]) => ALL_QUESTIONS.find((item) => item.ticket === b && item.number === q))
      .filter(Boolean);
    if (trapPool.length) {
      startSession({
        mode: "topic",
        title: "Топ-30 вопросов-ловушек ПДД",
        questions: trapPool,
        timeSec: 0,
        isExam: false
      });
      return;
    }
  }
  if (paramTopic) {
    startTopic(paramTopic);
    return;
  }
  renderHome();
}

document.addEventListener("DOMContentLoaded", initApp);

let currentInstantChallengeUrl = "";

async function copyTextSilent(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  document.body.removeChild(ta);
  return ok;
}

window.copyInstantChallenge = async () => {
  if (!currentInstantChallengeUrl) return;
  PddSound.click();
  await copyTextSilent(currentInstantChallengeUrl);
  const st = document.getElementById("challengeActionStatus");
  if (st) st.textContent = "✅ Ссылка скопирована в буфер обмена!";
};

window.sendInstantChallenge = async () => {
  if (!currentInstantChallengeUrl) return;
  PddSound.click();
  const shareData = {
    title: "Вызов по билетам ПДД 2027",
    text: `Сможешь решить эти 20 вопросов ПДД (${STATE.category}) быстрее и без ошибок? Принимай вызов:`,
    url: currentInstantChallengeUrl
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch {}
  }
  await window.copyInstantChallenge();
};

window.createInstantChallenge = async () => {
  PddSound.click();
  const pool = shuffle(ALL_QUESTIONS).slice(0, 20);
  const indices = pool
    .map((item) => ALL_QUESTIONS.findIndex((orig) => orig.id === item.id))
    .filter((i) => i >= 0);
  currentInstantChallengeUrl = PddShare.buildChallengeUrl(STATE.category, indices, 20, 180);
  await copyTextSilent(currentInstantChallengeUrl);
  const box = document.getElementById("homeChallengeToast");
  if (box) {
    box.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:rgba(59,130,246,0.12);border:1px solid rgba(96,165,250,0.35);border-radius:12px;padding:12px 14px;">
        <span id="challengeActionStatus" style="color:#6ee7b7;font-size:0.88rem;">✅ Ссылка-вызов (20 вопросов) скопирована!</span>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn btn-ghost" style="padding:7px 12px;font-size:0.82rem;" onclick="copyInstantChallenge()">📋 Скопировать</button>
          <button type="button" class="btn btn-primary" style="padding:7px 12px;font-size:0.82rem;" onclick="sendInstantChallenge()">📤 Отправить другу</button>
        </div>
      </div>
    `;
    box.classList.remove("hidden");
  }
};

let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

window.installToHomeScreen = async () => {
  PddSound.click();
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch {}
    deferredInstallPrompt = null;
    return;
  }
  const modal = document.getElementById("infoModal");
  document.getElementById("infoModalTitle").textContent = "📲 Установка на главный экран";
  document.getElementById("infoModalBody").innerHTML = `
    <div class="cheat-row"><strong>Android (Chrome / Яндекс Браузер)</strong><p>Нажми на три точки (⋮) в правом верхнем углу браузера и выбери «Добавить на главный экран» или «Установить приложение».</p></div>
    <div class="cheat-row"><strong>iPhone / iPad (Safari)</strong><p>Нажми кнопку «Поделиться» (квадрат со стрелкой вверх внизу экрана) → выбери «На экран „Домой“».</p></div>
    <div class="cheat-row"><strong>Компьютер (Chrome / Edge)</strong><p>Нажми значок установки в правой части адресной строки браузера. После установки тренажёр работает даже без интернета!</p></div>
  `;
  modal.classList.remove("hidden");
};

window.openLegalInfo = () => {
  PddSound.click();
  const modal = document.getElementById("infoModal");
  document.getElementById("infoModalTitle").textContent = "О проекте и правовая информация";
  document.getElementById("infoModalBody").innerHTML = `
    <div class="cheat-row"><strong>Актуальность базы ПДД РФ</strong><p>Экзаменационные билеты категорий A/B и C/D соответствуют актуальной редакции Правил дорожного движения РФ 2027 года.</p></div>
    <div class="cheat-row"><strong>Конфиденциальность и хранение данных</strong><p>Весь прогресс обучения, история ошибок и избранное хранятся исключительно локально в вашем браузере (IndexedDB) и не передаются третьим лицам.</p></div>
    <div class="cheat-row"><strong>Реклама и партнёрские материалы</strong><p>Проект развивается бесплатно за счёт нативных партнёрских рекомендаций и блоков Рекламной сети Яндекса (РСЯ).</p></div>
  `;
  modal.classList.remove("hidden");
};

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  window.addEventListener("load", () => {
    if (isLocal) {
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
      if (window.caches) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
    } else {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  });
}
