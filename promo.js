// Нативные партнёрские и рекламные блоки (имя файла promo.js не блокируется фильтрами браузера).
const PddPromo = (() => {
  const CONFIG = {
    enabled: true,
    slots: {
      homeBanner: {
        icon: "🚗",
        accent: "#3b82f6",
        badge: "Реклама • Автошколы РФ",
        title: "Онлайн-автошкола 2027: теория в смартфоне + вождение рядом с домом",
        text: "Подготовка к экзамену ГИБДД с гарантией сдачи. Первый урок бесплатно, рассрочка 0%.",
        cta: "Выбрать город →",
        url: "#promo-autoschool",
        rsyaBlockId: ""
      },
      homeBottom: {
        icon: "🩺",
        accent: "#06b6d4",
        badge: "Реклама • Медсправка ГИБДД",
        title: "Водительская медкомиссия (форма 003-В/у) за 20 минут без очередей",
        text: "Официальная справка для экзамена в ГИБДД и замены прав с лицензией Минздрава.",
        cta: "Записаться →",
        url: "#promo-medspravka",
        rsyaBlockId: ""
      },
      afterAnswer: {
        icon: "🔍",
        accent: "#10b981",
        badge: "Реклама • Проверка авто",
        title: "Отчёт об истории авто по госномеру или VIN за 1 минуту",
        text: "Реальный пробег, участие в ДТП, работа в такси и запреты на регистрацию в ГИБДД.",
        cta: "Проверить авто →",
        url: "#promo-vin",
        rsyaBlockId: ""
      },
      finishScreen: {
        icon: "🛡",
        accent: "#f59e0b",
        badge: "Реклама • Страхование",
        title: "Калькулятор ОСАГО онлайн — сравнение цен по 18 страховым",
        text: "Оформление электронного полиса за 5 минут на почту без комиссий и навязанных допов.",
        cta: "Рассчитать ОСАГО →",
        url: "#promo-osago",
        rsyaBlockId: ""
      },
      cheatSheet: {
        icon: "🧾",
        accent: "#8b5cf6",
        badge: "Реклама • Сервис для водителей",
        title: "Проверка и оплата штрафов ГИБДД по фото СТС или номеру ВУ",
        text: "Мгновенные уведомления о новых постановлениях и официальная квитанция в архив.",
        cta: "Проверить штрафы →",
        url: "#promo-fines",
        rsyaBlockId: ""
      }
    }
  };

  function renderSlot(containerId, slotKey) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const slot = CONFIG.slots[slotKey];
    if (!CONFIG.enabled || !slot) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    if (slot.rsyaBlockId && window.yaContextCb) {
      el.classList.remove("hidden");
      const targetId = `yandex_rtb_${slot.rsyaBlockId}`;
      el.innerHTML = `<div id="${targetId}"></div>`;
      window.yaContextCb.push(() => {
        if (window.Ya && window.Ya.Context && window.Ya.Context.AdvManager) {
          window.Ya.Context.AdvManager.render({ blockId: slot.rsyaBlockId, renderTo: targetId });
        }
      });
      return;
    }

    el.classList.remove("hidden");
    el.innerHTML = `
      <a href="${slot.url}" class="promo-card" style="--promo-accent:${slot.accent}" rel="nofollow sponsored"
         onclick="event.preventDefault(); alert('Нативный рекламный слот: ${slotKey}. Подставьте сюда партнёрскую ссылку CPA или rsyaBlockId в файле promo.js.');">
        <div class="promo-top">
          <span class="promo-badge">${slot.badge}</span>
          <span class="promo-erid">erid: demo-2027</span>
        </div>
        <div class="promo-row">
          <div class="promo-icon" aria-hidden="true">${slot.icon}</div>
          <div class="promo-copy">
            <strong class="promo-title">${slot.title}</strong>
            <p class="promo-desc">${slot.text}</p>
          </div>
          <span class="promo-btn">${slot.cta}</span>
        </div>
      </a>
    `;
  }

  return { renderSlot };
})();
