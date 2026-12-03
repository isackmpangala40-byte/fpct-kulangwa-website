document.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  }

  const year = document.getElementById("currentYear");
  if (year) year.textContent = new Date().getFullYear();

  const copyright = document.querySelector(".site-footer .copyright");
  if (copyright) {
    const copyrightText = document.createElement("span");
    copyrightText.className = "copyright-text";
    while (copyright.firstChild) copyrightText.appendChild(copyright.firstChild);

    const focusModeControls = document.createElement("span");
    focusModeControls.className = "focus-mode-controls";
    const focusModeToggle = document.createElement("button");
    focusModeToggle.className = "focus-mode-toggle";
    focusModeToggle.type = "button";
    focusModeToggle.setAttribute("aria-controls", "focusModePalette");
    focusModeToggle.setAttribute("aria-expanded", "false");
    focusModeToggle.setAttribute("aria-label", "Chagua rangi ya Focus Mode");
    focusModeToggle.innerHTML = '<i class="bi bi-eye" aria-hidden="true"></i> Focus Mode';

    const focusModePalette = document.createElement("span");
    focusModePalette.className = "focus-mode-palette";
    focusModePalette.id = "focusModePalette";
    focusModePalette.setAttribute("role", "group");
    focusModePalette.setAttribute("aria-label", "Chagua rangi ya Focus Mode");
    focusModePalette.hidden = true;
    focusModePalette.innerHTML = `
      <span class="focus-mode-palette-title">Chagua mandhari</span>
      <button class="focus-mode-option" type="button" data-focus-theme="blue" aria-pressed="false"><span class="focus-mode-swatch focus-mode-swatch-blue" aria-hidden="true"></span>Bluu iliyokolea</button>
      <button class="focus-mode-option" type="button" data-focus-theme="black" aria-pressed="false"><span class="focus-mode-swatch focus-mode-swatch-black" aria-hidden="true"></span>Nyeusi</button>
      <button class="focus-mode-option" type="button" data-focus-theme="yellow-white" aria-pressed="false"><span class="focus-mode-swatch focus-mode-swatch-yellow-white" aria-hidden="true"></span>Njano na nyeupe</button>
      <button class="focus-mode-option focus-mode-option-off" type="button" data-focus-theme="off">Zima Focus Mode</button>`;
    focusModeControls.append(focusModeToggle, focusModePalette);
    copyright.append(focusModeControls, copyrightText);

    const setPaletteOpen = (open) => {
      focusModePalette.hidden = !open;
      focusModeToggle.setAttribute("aria-expanded", String(open));
    };

    const setFocusTheme = (theme, persist = false) => {
      const themes = ["blue", "black", "yellow-white"];
      document.body.classList.remove("focus-mode", ...themes.map((name) => `focus-mode-${name}`));
      if (themes.includes(theme)) document.body.classList.add("focus-mode", `focus-mode-${theme}`);
      focusModePalette.querySelectorAll("[data-focus-theme]").forEach((option) => {
        option.setAttribute("aria-pressed", String(option.dataset.focusTheme === theme));
      });
      if (persist) {
        try {
          window.localStorage.setItem("fpct-focus-mode", theme);
        } catch (error) {
          console.error("Focus Mode preference could not be saved:", error);
        }
      }
    };

    let focusTheme = "off";
    try {
      const savedTheme = window.localStorage.getItem("fpct-focus-mode");
      if (["blue", "black", "yellow-white", "off"].includes(savedTheme)) focusTheme = savedTheme;
      else if (savedTheme === "enabled") focusTheme = "blue";
      else if (savedTheme !== null && savedTheme !== "disabled") console.error("Invalid Focus Mode preference:", savedTheme);
    } catch (error) {
      console.error("Focus Mode preference could not be loaded:", error);
    }
    setFocusTheme(focusTheme);
    focusModeToggle.addEventListener("click", () => setPaletteOpen(focusModePalette.hidden));
    focusModePalette.addEventListener("click", (event) => {
      const option = event.target.closest("[data-focus-theme]");
      if (!option) return;
      setFocusTheme(option.dataset.focusTheme, true);
      setPaletteOpen(false);
      focusModeToggle.focus();
    });
    document.addEventListener("click", (event) => {
      if (!focusModeControls.contains(event.target)) setPaletteOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !focusModePalette.hidden) {
        setPaletteOpen(false);
        focusModeToggle.focus();
      }
    });
  }

  const pageName = location.pathname.split("/").pop();
  const mainContent = document.querySelector("main");
  const hasVisibleHistoryButton = [...document.querySelectorAll("[data-history-back]")]
    .some((button) => !button.closest("[hidden]"));
  if (mainContent && pageName && !["index.html", "inde.html"].includes(pageName) && !hasVisibleHistoryButton) {
    const navigation = document.createElement("nav");
    navigation.className = "page-previous-navigation";
    navigation.setAttribute("aria-label", "Ukurasa uliotangulia");
    const button = document.createElement("button");
    button.className = "about-home-link page-previous-button";
    button.type = "button";
    button.dataset.historyBack = "";
    button.innerHTML = '<i class="bi bi-arrow-left" aria-hidden="true"></i> Rudi ukurasa uliotangulia';
    navigation.appendChild(button);
    mainContent.appendChild(navigation);
  }

  document.querySelectorAll("[data-history-back]").forEach((button) => {
    button.addEventListener("click", () => {
      const cameFromThisSite = document.referrer && new URL(document.referrer).origin === location.origin;
      if (cameFromThisSite) window.history.back();
      else window.location.href = button.dataset.historyBackFallback || "index.html";
    });
  });

  const startBackgroundCarousel = (background) => {
    if (background.dataset.carouselInitialized) return;
    background.dataset.carouselInitialized = "true";
    const slides = [...background.querySelectorAll(".hero-background-slide")];
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let activeIndex = slides.findIndex((slide) => slide.classList.contains("is-active"));
    if (activeIndex < 0) activeIndex = 0;
    window.setInterval(() => {
      slides[activeIndex].classList.remove("is-active");
      activeIndex = (activeIndex + 1) % slides.length;
      slides[activeIndex].classList.add("is-active");
    }, 6600);
  };
  document.querySelectorAll(".hero-backgrounds, .contact-hero-backgrounds, .chatbot-backgrounds").forEach(startBackgroundCarousel);

  const missionSection = document.getElementById("mission-goals");
  const missionToggle = document.querySelector("[data-mission-toggle]");
  if (missionSection && missionToggle) {
    const setMissionOpen = (open, scroll = false) => {
      missionSection.hidden = !open;
      missionToggle.setAttribute("aria-expanded", String(open));
      if (open && scroll) missionSection.scrollIntoView({ block: "start", behavior: "smooth" });
    };

    missionToggle.addEventListener("click", () => setMissionOpen(missionSection.hidden, true));
    const openMissionFromHash = () => {
      if (location.hash === "#mission-goals") setMissionOpen(true, true);
    };
    openMissionFromHash();
    window.addEventListener("hashchange", openMissionFromHash);
  }

  const panels = [...document.querySelectorAll("[data-panel]")];
  const panelLinks = [...document.querySelectorAll("[data-about-panel]")];
  if (panels.length) {
    const showPanel = (name, moveFocus = false) => {
      const selected = panels.find((panel) => panel.dataset.panel === name) || panels[0];
      panels.forEach((panel) => { panel.hidden = panel !== selected; });
      panelLinks.forEach((link) => {
        const active = link.dataset.aboutPanel === selected.dataset.panel;
        link.classList.toggle("selected", active);
        if (link.matches(".dropdown-item")) link.setAttribute("aria-current", active ? "page" : "false");
      });
      if (moveFocus) selected.focus({ preventScroll: true });
    };

    showPanel(location.hash.slice(1) || "history");
    window.addEventListener("hashchange", () => showPanel(location.hash.slice(1)));
    panelLinks.forEach((link) => link.addEventListener("click", () => showPanel(link.dataset.aboutPanel, true)));
  }

  const leadershipSections = [...document.querySelectorAll(".leadership-section[id]")];
  if (leadershipSections.length) {
    const leadershipLinks = [...document.querySelectorAll(".dropdown-menu a[href*='#']")]
      .filter((link) => leadershipSections.some((section) => link.hash === `#${section.id}`));
    const showLeadershipSection = (id) => {
      const selected = leadershipSections.find((section) => section.id === id) || leadershipSections[0];
      leadershipSections.forEach((section) => { section.hidden = section !== selected; });
      leadershipLinks.forEach((link) => {
        if (link.hash === `#${selected.id}`) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
      return selected;
    };

    const initialSectionId = location.hash.slice(1);
    const initialSection = showLeadershipSection(initialSectionId);
    if (initialSectionId) initialSection.scrollIntoView({ block: "start" });
    window.addEventListener("hashchange", () => showLeadershipSection(location.hash.slice(1)));
  }

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const values = new FormData(contactForm);
      const recipient = values.get("recipient");
      const allowedRecipients = ["255788027279", "255619019694", "255753696419"];
      if (typeof recipient !== "string" || !allowedRecipients.includes(recipient)) {
        document.getElementById("formStatus").textContent = "Tafadhali chagua namba ya WhatsApp ya kupokea ujumbe.";
        return;
      }
      const body = encodeURIComponent(
        `Habari, nina maelekezo kwa FPCT.\nJina: ${values.get("name")}\nNamba ya simu: ${values.get("phone")}\nMada: ${values.get("subject")}\nUjumbe: ${values.get("message")}`
      );
      document.getElementById("formStatus").textContent = "WhatsApp inafunguka; hakiki ujumbe kisha bonyeza Tuma.";
      window.location.href = `https://wa.me/${recipient}?text=${body}`;
    });
  }

  let chatbot = document.getElementById("chatbot");
  if (!chatbot) {
    chatbot = document.createElement("div");
    chatbot.className = "chatbot";
    chatbot.id = "chatbot";
    chatbot.innerHTML = `
      <button class="chatbot-toggle" id="chatbotToggle" type="button" aria-controls="chatbotWindow" aria-expanded="false" aria-label="Fungua chatbot">
        <span class="chatbot-toggle-label">Sema nasi zaidi kupitia AI assistant wetu</span>
        <i class="bi bi-chat-dots-fill" aria-hidden="true"></i>
      </button>
      <section class="chatbot-window" id="chatbotWindow" aria-label="Chatbot ya FPCT" hidden>
        <header class="chatbot-header"><div class="chatbot-identity"><span class="chatbot-avatar" aria-hidden="true"><i class="bi bi-chat-heart-fill"></i></span><div><strong>FPCT Kulangwa Hill AI Assistant</strong><span><i class="bi bi-circle-fill" aria-hidden="true"></i> Mtandaoni</span></div></div>
          <button class="chatbot-close" id="chatbotClose" type="button" aria-label="Funga chatbot"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </header>
        <div class="chatbot-messages" id="chatbotMessages" aria-live="polite">
          <div class="chatbot-backgrounds" aria-hidden="true">
            <img class="hero-background-slide is-active" src="assets/images/hero-church-dawn.svg" alt="">
            <img class="hero-background-slide" src="assets/images/hero-sanctuary.svg" alt="">
            <img class="hero-background-slide" src="assets/images/hero-worship.svg" alt="">
          </div>
          <div class="chatbot-welcome">
            <span class="chatbot-welcome-avatar" aria-hidden="true">🤖</span>
            <div class="chatbot-message bot chatbot-welcome-message"><strong>Karibu FPCT Kulangwa Hill! 🙏</strong><span>Mimi ni AI Assistant wa FPCT Kulangwa Hill.</span><span>Kwa sasa najibu kwa taarifa zilizowekwa kwenye tovuti. Unaweza kuuliza kuhusu ibada, uongozi, huduma, semina au mawasiliano; jaribu kuandika kwa namna tofauti nikikosa kuelewa.</span><span>Ujumbe wako hautumiwi kufundisha au kuboresha chatbot.</span><div class="chatbot-welcome-examples"><div class="chatbot-welcome-example"><i class="bi bi-calculator-fill" aria-hidden="true"></i><div><strong>Mfano wa hesabu</strong><span>Asilimia 25 ya 80, 12000 + 5000, au piga picha ya hesabu kwa alama ya kamera.</span></div></div><div class="chatbot-welcome-example"><i class="bi bi-question-circle-fill" aria-hidden="true"></i><div><strong>Maswali kuhusu kanisa</strong><span>Uliza kuhusu ibada, uongozi, huduma au mawasiliano.</span></div></div></div></div>
          </div>
        </div>
        <form class="chatbot-form" id="chatbotForm">
          <label class="visually-hidden" for="chatbotInput">Andika ujumbe</label>
          <input id="chatbotInput" type="text" autocomplete="off" placeholder="Andika ujumbe wako..." maxlength="300">
          <input class="chatbot-photo-input" id="chatbotPhotoInput" type="file" accept="image/*" capture="environment" hidden>
          <button class="chatbot-camera" id="chatbotCamera" type="button" aria-label="Piga au chagua picha ya hesabu" title="Piga au chagua picha ya hesabu; picha inachakatwa kwenye kifaa hiki"><i class="bi bi-camera-fill" aria-hidden="true"></i></button>
          <button type="submit" aria-label="Tuma ujumbe"><i class="bi bi-send-fill" aria-hidden="true"></i></button>
        </form>
      </section>`;
    document.body.appendChild(chatbot);
  }
  const heroSection = document.querySelector(".hero-section");
  if (heroSection) heroSection.appendChild(chatbot);
  const chatbotBackground = chatbot.querySelector(".chatbot-backgrounds");
  if (chatbotBackground) startBackgroundCarousel(chatbotBackground);

  const chatbotToggle = document.getElementById("chatbotToggle");
  const chatbotWindow = document.getElementById("chatbotWindow");
  const chatbotClose = document.getElementById("chatbotClose");
  const chatbotForm = document.getElementById("chatbotForm");
  const chatbotInput = document.getElementById("chatbotInput");
  const chatbotMessages = document.getElementById("chatbotMessages");
  const chatbotCamera = document.getElementById("chatbotCamera");
  const chatbotPhotoInput = document.getElementById("chatbotPhotoInput");

  if (chatbot && chatbotToggle && chatbotWindow && chatbotForm && chatbotInput && chatbotMessages && chatbotCamera && chatbotPhotoInput) {
    document.body.appendChild(chatbotWindow);

    const setChatbotOpen = (open) => {
      chatbotWindow.hidden = !open;
      chatbotToggle.setAttribute("aria-expanded", String(open));
      chatbotToggle.setAttribute("aria-label", open ? "Funga chatbot" : "Fungua chatbot");
      chatbot.classList.toggle("is-open", open);
      if (open) chatbotInput.focus();
      else chatbotToggle.focus();
    };

    chatbotToggle.addEventListener("click", () => setChatbotOpen(chatbotWindow.hidden));
    chatbotClose.addEventListener("click", () => setChatbotOpen(false));
    chatbotWindow.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !chatbotWindow.hidden) setChatbotOpen(false);
    });

    const calculate = (message) => {
      const hasCurrency = /\b(?:tshs?|shilingi)\b/i.test(message);
      let expression = message.toLowerCase()
        .replace(/,/g, "")
        .replace(/\b(?:tshs?|shilingi)\b/g, " ")
        .replace(/×/g, "*")
        .replace(/(\d)\s*[xX]\s*(\d)/g, "$1*$2")
        .replace(/[÷]/g, "/");
      const hasCalculationIntent = /[+\-*/^%×÷]/.test(message)
        || /\d\s*[xX]\s*\d/.test(message)
        || /\b(?:hesabu|calculate|jumlisha|ongeza|toa|punguza|zidisha|gawanya|asilimia)\b/i.test(message);
      if (!hasCalculationIntent) return null;

      expression = expression
        .replace(/\b(?:toa|punguza)\s+(\d+(?:\.\d+)?)\s+kutoka\s+(\d+(?:\.\d+)?)/g, "$2 - $1")
        .replace(/\b(?:zidisha)\s+(\d+(?:\.\d+)?)\s+kwa\s+(\d+(?:\.\d+)?)/g, "$1 * $2")
        .replace(/\b(?:gawanya)\s+(\d+(?:\.\d+)?)\s+kwa\s+(\d+(?:\.\d+)?)/g, "$1 / $2")
        .replace(/\basilimia\s+(\d+(?:\.\d+)?)\s+(?:ya|of)\s+(\d+(?:\.\d+)?)/g, "($1 / 100) * $2")
        .replace(/(\d+(?:\.\d+)?)\s*%\s*(?:ya|of)\s*(\d+(?:\.\d+)?)/g, "($1 / 100) * $2")
        .replace(/^\s*(?:tafadhali\s+)?(?:hesabu|calculate|calc|jibu|jumla ya)\s*/i, "")
        .replace(/\b(?:jumlisha|ongeza|plus)\b/g, "+")
        .replace(/\b(?:toa|punguza|minus)\b/g, "-")
        .replace(/\b(?:zidisha|multiply|times|mara)\b/g, "*")
        .replace(/\b(?:gawanya|divide)\b/g, "/")
        .replace(/(\d+(?:\.\d+)?)\s+na\s+(\d+(?:\.\d+)?)/g, "$1 + $2")
        .replace(/\s+/g, "");

      const tokens = expression.match(/\d+(?:\.\d+)?|[()+\-*/^%]/g);
      if (!tokens || tokens.length > 120 || tokens.join("") !== expression) {
        return "Sijaweza kusoma hesabu hiyo. Tumia namba na alama kama +, -, ×, ÷, %, ^ na mabano. Mfano: 25% ya 800 au 1200 + 350.";
      }

      let position = 0;
      const current = () => tokens[position];
      const parsePrimary = () => {
        if (current() === "(") {
          position += 1;
          const value = parseExpression();
          if (current() !== ")") throw new Error("parenthesis");
          position += 1;
          return value;
        }
        const token = current();
        if (!token || !/^\d+(?:\.\d+)?$/.test(token)) throw new Error("number");
        position += 1;
        return Number(token);
      };
      const parsePower = () => {
        let value = parsePrimary();
        while (current() === "%") {
          position += 1;
          value /= 100;
        }
        if (current() === "^") {
          position += 1;
          value = Math.pow(value, parseUnary());
        }
        return value;
      };
      const parseUnary = () => {
        if (current() === "+") {
          position += 1;
          return parseUnary();
        }
        if (current() === "-") {
          position += 1;
          return -parseUnary();
        }
        return parsePower();
      };
      const parseTerm = () => {
        let value = parseUnary();
        while (current() === "*" || current() === "/") {
          const operator = current();
          position += 1;
          const right = parseUnary();
          if (operator === "/" && right === 0) throw new Error("division");
          value = operator === "*" ? value * right : value / right;
        }
        return value;
      };
      const parseExpression = () => {
        let value = parseTerm();
        while (current() === "+" || current() === "-") {
          const operator = current();
          position += 1;
          const right = parseTerm();
          value = operator === "+" ? value + right : value - right;
        }
        return value;
      };

      try {
        const result = parseExpression();
        if (position !== tokens.length || !Number.isFinite(result)) throw new Error("invalid");
        const roundedResult = Number(result.toPrecision(12));
        const formattedResult = roundedResult.toLocaleString("sw-TZ", { maximumFractionDigits: 8 });
        return `Jibu: ${formattedResult}${hasCurrency ? " TSh" : ""}. Unaweza kutuma hesabu nyingine.`;
      } catch (error) {
        if (error.message === "division") return "Hesabu haiwezi kugawanywa kwa sifuri. Tafadhali kagua namba ulizoweka.";
        return "Hesabu hiyo haijakamilika au si sahihi. Kagua alama na mabano kisha ujaribu tena.";
      }
    };

    const normalizeBotText = (value) => value.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const typoMatches = (left, right) => {
      const limit = Math.max(left.length, right.length) >= 7 ? 2 : 1;
      if (Math.abs(left.length - right.length) > limit) return false;
      let previousRow = Array.from({ length: right.length + 1 }, (_, index) => index);
      for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
        const currentRow = [leftIndex];
        let rowMinimum = leftIndex;
        for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
          const cost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
          const distance = Math.min(
            previousRow[rightIndex] + 1,
            currentRow[rightIndex - 1] + 1,
            previousRow[rightIndex - 1] + cost
          );
          currentRow.push(distance);
          rowMinimum = Math.min(rowMinimum, distance);
        }
        if (rowMinimum > limit) return false;
        previousRow = currentRow;
      }
      return previousRow[right.length] <= limit;
    };

    const getBotReply = (message) => {
      const calculationReply = calculate(message);
      if (calculationReply) return calculationReply;
      const text = normalizeBotText(message);
      const faqs = [
        ["habari, shikamoo, hujambo, jambo, hello, hi", "Shikamoo! Karibu FPCT Tanzania. Uliza ratiba, huduma, uongozi, mawasiliano au programu nyinginezo."],
        ["ratiba ya ibada, ratiba ibada, wakati wa ibada", `Ratiba ya ibada ya wiki (kulingana na tovuti):
• Jumatatu — Siku ya Wamama (UWW): 10:00 AM–12:00 PM.
• Jumanne — Mazoezi ya Praise Team: 10:00 PM–12:00 PM. Muda umeandikwa hivi kwenye tovuti; tafadhali thibitisha na kanisa.
• Jumatano — Kujifunza Neno la Mungu (Bible Study): 10:00 AM–12:00 PM.
• Alhamisi — Mazoezi ya Praise Team: 10:00 AM–12:00 PM.
• Ijumaa — Maombi na Maombezi: 10:00 AM–12:00 PM.
• Jumamosi — Mazoezi ya Praise Team: 10:00 AM–12:00 PM.
• Jumapili — Ibada Kuu: 4:00 AM–7:00 PM.

Kwa maelezo zaidi, fungua Ratiba ya Ibada kwenye menyu ya Idara.`],
        ["ratiba ya idara, ratiba za idara, muda wa idara, saa za idara", `Ratiba tofauti za mikutano ya kila idara hazijaorodheshwa kwenye tovuti.
• Ratiba ya ibada na huduma za wiki ipo kwenye ukurasa wa Ratiba ya Ibada.

Taja idara unayoihitaji (UWIMA, UWW, Wababa, au Uinjilisti na Misheni), nami nitakuonyesha taarifa zilizopo.`],
        ["jumapili, ibada ya jumapili, ibada siku ya jumapili, ratiba ya jumapili, ratiba ya ibada jumapili, ratiba ya ibada ya jumapili", `Ibada Kuu ya Jumapili:
• Muda ulioorodheshwa: 4:00 AM–7:00 PM.

Kwa ratiba ya siku nyingine, fungua Ratiba ya Ibada kwenye menyu ya Idara.`],
        ["jumatatu, monday, siku ya wamama, ratiba ya jumatatu, ratiba ya ibada jumatatu, ratiba ya ibada ya jumatatu, ibada ya jumatatu", `Jumatatu:
• Siku ya Wamama (UWW).
• Muda: 10:00 AM–12:00 PM.`],
        ["jumanne, tuesday, ratiba ya jumanne, ratiba ya ibada jumanne, ratiba ya ibada ya jumanne, ibada ya jumanne", `Jumanne:
• Mazoezi ya Praise Team.
• Muda ulioorodheshwa: 10:00 PM–12:00 PM. Tafadhali thibitisha muda huu na kanisa.`],
        ["jumatano, wednesday, ibada ya jumatano, ratiba ya jumatano, ratiba ya ibada jumatano, ratiba ya ibada ya jumatano", `Jumatano:
• Kujifunza Neno la Mungu (Bible Study).
• Muda: 10:00 AM–12:00 PM.`],
        ["alhamisi, thursday, ratiba ya alhamisi, ratiba ya ibada alhamisi, ratiba ya ibada ya alhamisi, ibada ya alhamisi", `Alhamisi:
• Mazoezi ya Praise Team.
• Muda: 10:00 AM–12:00 PM.`],
        ["ijumaa, friday, wakati wa maombi, sala, ratiba ya ijumaa, ratiba ya ibada ijumaa, ratiba ya ibada ya ijumaa", `Ijumaa:
• Maombi na Maombezi.
• Muda: 10:00 AM–12:00 PM.`],
        ["jumamosi, saturday, ratiba ya jumamosi, ratiba ya ibada jumamosi, ratiba ya ibada ya jumamosi, ibada ya jumamosi", `Jumamosi:
• Mazoezi ya Praise Team.
• Muda: 10:00 AM–12:00 PM.`],
        ["maombi, maombi ya kanisa", "Maombi na Maombezi hufanyika Ijumaa, saa 10:00 AM–12:00 PM. Kwa ratiba ya siku nyingine, fungua Ratiba ya Ibada kwenye menyu ya Idara."],
        ["mawasiliano, kuwasiliana, contact, namba, simu", `Mawasiliano ya FPCT:
• Simu: +255 788 027 279.
• Barua pepe: info@fpct.or.tz.
• Fomu ya Contact Us inaweza kutuma ujumbe kupitia WhatsApp.`],
        ["whatsapp, wa me, message", "Fomu ya Contact Us ina chaguo za WhatsApp +255 788 027 279, +255 619 019 694 na +255 753 696 419. Andika jina, namba yako na ujumbe; kisha hakiki ujumbe kwenye WhatsApp kabla ya kutuma. Fomu ipo kwenye Contact Us kwenye navigation bar."],
        ["anwani, mahali, location, kulangwa hill, kanisa lipo wapi, kanisa lenu liko wapi, wapi", "Kanisa letu lipo maeneo ya Kulangwa, mkabala na fremu kumi za maduka zilizo pembezoni mwa barabara. Kwa maelekezo zaidi, fungua ukurasa wa Contact Us."],
        ["kuhama, address, eneo", "Kanisa la FPCT Kulangwa Hill lipo maeneo ya Kulangwa, mkabala na fremu kumi za maduka zilizo pembezoni mwa barabara. Kwa maelekezo zaidi, wasiliana nasi kupitia Contact Us kwenye navigation bar."],
        ["homepage, mwanzo, ukurasa mkuu", "Bofya Home au FPCT logo ili kurudi kwenye ukurasa mkuu."],
        ["fpct, free pentecostal church of tanzania", "FPCT ni Free Pentecostal Church of Tanzania, kanisa linalomtumikia Mungu na kueneza Injili."],
        ["fpc, jina la kanisa", "Jina kamili ni Free Pentecostal Church of Tanzania, linalojulikana kama FPCT."],
        ["kulangwa, kilangwa", "Kanisa letu lipo maeneo ya Kulangwa, mkabala na fremu kumi za maduka zilizo pembezoni mwa barabara."],
        ["historia, historia ya kanisa, kuhusu kanisa", "FPCT Kulangwa Hill lilianza rasmi tarehe 21 Julai likiwa na washirika 10+; tovuti inaeleza kuwa idadi ilifikia 50+ ndani ya miezi michache. Kwa historia kamili, fungua About FPCT kupitia kiungo cha ukurasa wa mwanzo."],
        ["dhamira, mission, madhumuni", "Dhamira ya FPCT ni kumtafuta Mungu, kuandaa wanafunzi, kueneza Injili na kujenga jamii."],
        ["maono, vision", "Maono ya FPCT yanaelekea kanisa la waumini waliimarishwa kiroho na linalowaathiri watu."],
        ["thamani, values, maadili", "Thamani zilizo kwenye tovuti ni Uadilifu (Transparency), Utaalamu (Excellence), Ubunifu (Innovation) na Uwazi (Accountability). Maelezo yake yapo kwenye Explore Our Values kwenye ukurasa wa mwanzo."],
        ["uadilifu, transparency", "Tovuti inaeleza Uadilifu/Transparency kama kuzingatia maadili ya juu, kujenga uaminifu na uwazi katika huduma. Kwa maelezo zaidi, fungua Explore Our Values."],
        ["utaalamu, excellence", "FPCT Kulangwa Hill inalenga kutambua na kukuza utaalamu na vipaji vya vijana kupitia mafunzo. Kwa maelezo zaidi, fungua Explore Our Values."],
        ["ubunifu, innovation", "Ubunifu ni kutumia mbinu za kisasa na utatuzi wa matatizo ili kupata suluhisho bora. Kwa maelezo zaidi, fungua Explore Our Values."],
        ["uwazi, accountability", "Tovuti inaeleza Uwazi/Accountability kuwa ni kufuatilia uwajibikaji na kuhakikisha mambo yanashughulikiwa kwa uwazi. Kwa maelezo zaidi, fungua Explore Our Values."],
        ["imani, statement of faith", "FPCT ni kanisa la Kikristo la Kipentekoste linaloamini Mungu mmoja, Biblia kama Neno la Mungu, na wokovu kupitia Yesu Kristo. Maelezo zaidi yapo About FPCT chini ya Statement of Faith."],
        ["uongozi, leadership, viongozi", "Uongozi wa kitaifa una Askofu Mkuu, Makamu Askofu Mkuu, Katibu Mkuu na Afisa Utumishi; ukurasa wa Leadership unaonyesha majina na muundo wao."],
        ["askofu, bishop, bishop mkuu", "Askofu Mkuu wa FPCT aliyeorodheshwa kwenye tovuti ni Mch. Stivier R. Mulenga. Kwa uongozi mzima, fungua Leadership > National Leadership."],
        ["stivier, mulenga", "Mch. Stivier R. Mulenga ndiye Askofu Mkuu wa FPCT kwa mujibu wa ukurasa wa uongozi. Tazama Leadership > National Leadership."],
        ["elias, ndaji", "Mch. Elias S. Ndaji ameorodheshwa kama Makamu Askofu Mkuu wa FPCT. Tazama Leadership > National Leadership."],
        ["oscar, kindole", "Mch. Oscar Kindole ameorodheshwa kama Katibu Mkuu wa FPCT. Tazama Leadership > National Leadership."],
        ["ambros, apudo", "Mch. Ambros O. Apudo ameorodheshwa kama Afisa Utumishi wa FPCT. Tazama Leadership > National Leadership."],
        ["utawala, church administration", "Tovuti inaorodhesha Mch. Yohana Thomas Mpangala katika Church Administration; inasema majina na nafasi nyingine zitaongezwa zikithibitishwa. Tazama Leadership > Church Administration."],
        ["structure, muundo, chart ya uongozi", "Muundo wa uongozi wa FPCT Kulangwa Hill unaanzia uongozi mkuu hadi idara za huduma. Chart ipo Leadership > Leadership Structure."],
        ["idara zilizopo, idara zote, idara mbalimbali, huduma zilizopo, ministries, huduma, idara", `Idara za kanisa:
• Vijana na Watoto (UWIMA).
• Wanawake (UWW).
• Wababa.
• Uinjilisti na Misheni.
• Sifa na Muziki.

Ungependa maelezo ya idara gani?`],
        ["uinjilisti, mission, misheni, evangelism, idara ya uinjilisti, idara ya misheni", "Pongezi kwa Idara ya Uinjilisti na Misheni! Idara hii inahamasisha kueneza Injili, mipango ya outreach na kufikisha ujumbe wa Yesu Kristo katika maeneo ya mbali."],
        ["vijana, youth", "Idara ya UWIMA huwasaidia vijana kukua katika imani, kujifunza na kushiriki huduma. Mwenyekiti kiongozi aliyeorodheshwa ni Mt. Justin Kibiki. Kwa viongozi zaidi, tembelea Ministries > Youth & Children."],
        ["watoto, children", "Watoto wanapata nafasi ya kukua katika imani, kujifunza na kushiriki huduma; walimu walioorodheshwa ni Mt. Esther Eliudy na Mt. Isack Thomas Mpangala. Maelezo zaidi yapo Ministries > Youth & Children."],
        ["uwima", "UWIMA ni Idara ya Vijana na Watoto; kaulimbiu yake ni “Vijana wa Mungu tumeitwa kuvuna.” Viongozi na maelezo zaidi yapo Ministries > Youth & Children."],
        ["wanawake, women ministry", "Idara ya Wanawake (UWW) inaunganisha wamama kwa huduma, ushirikiano na kujengana. Kwa viongozi na maelezo zaidi, tembelea Ministries > Women Ministry."],
        ["akina mama, mama", "UWW inaunganisha wamama kwa huduma, ushirikiano na kujengana; kaulimbiu yake ni “Wamama ni jeshi kubwa.” Taarifa zaidi zipo Ministries > Women Ministry."],
        ["wababa, fathers, men ministry", "Idara ya Wababa inaunganisha wanaume kwa huduma na uongozi katika familia na kanisa. Viongozi na maelezo zaidi yapo Ministries > Fathers Ministry."],
        ["wanaume, men", "Wanaume wanaweza kushiriki katika Idara ya Wababa na huduma za kanisa."],
        ["seminar, semina", `Mada za semina zilizoorodheshwa:
• Vijana.
• Wanawake na akina mama.
• Wanaume na akina baba.
• Viongozi.
• Matumizi ya fedha.
• Uchumi na TEHAMA.

Chagua mada moja ili nipate kukupa maelezo yake. Orodha ipo kwenye ukurasa wa Semina.`],
        ["semina ya vijana", "Mada za semina ya vijana ni imani, uongozi, maamuzi bora, vipaji na maandalizi ya maisha yenye kusudi. Maelezo zaidi yapo Semina kwenye navigation bar."],
        ["semina ya wanawake", "Semina ya wanawake na akina mama inahusu kujengana kiroho, malezi, ustawi wa familia, uongozi na ushiriki wa jamii. Maelezo zaidi yapo Semina."],
        ["semina ya wanaume", "Semina ya wanaume na akina baba inahusu uwajibikaji, malezi, mahusiano bora na huduma kwa familia. Maelezo zaidi yapo Semina."],
        ["semina ya viongozi", "Semina ya viongozi inahusu uongozi wa kitumishi, utawala bora, uwajibikaji na usimamizi wa huduma. Maelezo zaidi yapo Semina."],
        ["semina ya fedha, fedha", "Semina ya matumizi ya fedha inahusu kupanga bajeti, matumizi yenye busara, kuweka akiba na kusimamia rasilimali. Tazama Semina kwenye navigation bar."],
        ["uchumi, economia", "FPCT ina mwelekeo wa uchumi na maendeleo ya kiuchumi kupitia mafunzo na mipango."],
        ["tehama, teknolojia, technology", "FPCT inalenga kukuza TEHAMA ili kuboresha huduma, mafunzo na mawasiliano."],
        ["muhtasari, curriculum, mtaala", "Tovuti inaonyesha mtaala wa elimu ya Kikristo kwa watoto na vijana wa HUIMA wa mwaka 2024. Picha na maelezo yake yapo kwenye Media & Events."],
        ["media, events, matukio", "Media & Events ina picha na kumbukumbu za uongozi, ushirika, familia, elimu na ujumbe wa kutia moyo. Fungua Media & Events kwenye navigation bar kuona maudhui hayo."],
        ["matangazo, news", "Sehemu ya Media & Events kwenye tovuti ina kumbukumbu za picha, uongozi na ujumbe wa kanisa; haijaorodhesha ratiba ya matangazo ya habari. Kwa taarifa zaidi, tembelea Media & Events."],
        ["picha, gallery, photos", "Picha zilizopo zinaonyesha ushirika wa waumini na familia, mikutano, elimu ya watoto na vijana, na mabango ya uongozi. Zote zipo Media & Events kwenye navigation bar."],
        ["viongozi 2025, 2025 2029", "Bango la viongozi wa FPCT la kipindi cha 2025–2029 linaonyesha Askofu Mkuu, Makamu Askofu Mkuu, Katibu Mkuu na Afisa Utumishi. Picha ipo Media & Events; majina pia yapo Leadership > National Leadership."],
        ["bango, poster", "Media & Events ina mabango ya uongozi wa kitaifa, yakiwemo ya kipindi cha 2025–2029. Orodha ya viongozi imo Leadership > National Leadership."],
        ["ushirika, fellowship", "Media & Events ina picha za ushirika wa waumini, familia na washiriki kanisani. Tazama Media & Events kwenye navigation bar."],
        ["mikutano, meeting", "Tovuti ina picha ya mkutano wa ushirika inayoonyesha washiriki wakikutana na kushirikiana; iko Media & Events."],
        ["kuungana, kuchangia, msaada", "Karibu kushiriki katika huduma za FPCT. Kwa maelekezo rasmi ya kujitolea au kuchangia, wasiliana na ofisi kupitia Contact Us kwenye navigation bar."],
        ["sadaka, mchango, offering", "Tovuti haijaweka namba au utaratibu rasmi wa sadaka na michango. Tafadhali pata maelekezo kutoka ofisi kupitia Contact Us kabla ya kutuma fedha."],
        ["kipindi cha sadaka", "Ratiba ya tovuti haijaainisha muda wa sadaka. Ibada Kuu imeorodheshwa Jumapili 4:00 AM–7:00 PM; thibitisha muda wa sadaka na ofisi kupitia Contact Us."],
        ["ubatizo, baptism", "Tovuti haijaweka ratiba au taratibu za ubatizo. Wasiliana na ofisi ya kanisa kupitia Contact Us ili upate maelekezo rasmi."],
        ["wokovu, sala ya wokovu", "Imani ya FPCT inaeleza wokovu kupitia Yesu Kristo. Kwa maombi au mazungumzo na mchungaji, wasiliana na kanisa kupitia Contact Us."],
        ["ndoa, harusi, wedding", "Tovuti haijaweka taratibu za ndoa au harusi. Kwa maelekezo rasmi, wasiliana na ofisi kupitia Contact Us."],
        ["mazishi, msiba, funeral", "Tovuti haijaweka maelezo ya huduma za mazishi. Kwa msaada wa kanisa, wasiliana na ofisi kupitia Contact Us."],
        ["wagonjwa, maradhi, uponyaji", "Ratiba ya tovuti ina Maombi na Maombezi Ijumaa 10:00 AM–12:00 PM. Kwa maombi ya mtu binafsi, wasiliana na kanisa kupitia Contact Us."],
        ["familia, familia huduma", "FPCT ina huduma za jamii na familia zinazolenga kuimarisha ndoa, wazazi na watoto."],
        ["wanandoa, ndoa", "Waumini wanaweza kupata mafunzo na ushauri wa ndoa kupitia semina na huduma za kanisa."],
        ["wazazi, parenting", "Media & Events ina ujumbe wa kuwakumbuka na kuwathamini wazazi, pamoja na mada za malezi. Tazama Media & Events na Semina kwenye navigation bar."],
        ["watoto huduma, sunday school", "Watoto wanahudumiwa kupitia UWIMA, Idara ya Vijana na Watoto. Kwa maelezo na viongozi, fungua Ministries > Youth & Children."],
        ["kujiunga, membership, kuwa mwanachama", "Karibu kuwa sehemu ya FPCT Kulangwa Hill. Tovuti haijaweka hatua rasmi za usajili; uliza ofisi kupitia Contact Us kwenye navigation bar."],
        ["mgeni, mvisitor, mtu mpya", "Karibu! Kama wewe ni mgeni, utapokelewa kwa upendo. Ibada Kuu imeorodheshwa Jumapili 4:00 AM–7:00 PM; ratiba ipo kwenye menyu ya Idara > Ratiba ya Ibada."],
        ["membship, sajili", "Karibu kuwa sehemu ya FPCT Kulangwa Hill. Tovuti haijaweka hatua rasmi za usajili; uliza ofisi kupitia Contact Us kwenye navigation bar."],
        ["naitwa, kujitolea, volunteer", "Huduma za kanisa zinahitaji watu wenye vipawa na moyo wa kujitolea. Ili kujiunga na timu inayofaa, wasiliana na ofisi kupitia Contact Us."],
        ["kwaya, muziki, worship team", "Ratiba inaonyesha mazoezi ya Praise Team Jumanne, Alhamisi na Jumamosi; muda wa Jumanne umeandikwa 10:00 PM–12:00 PM hivyo thibitisha kwanza. Kwa kujiunga, wasiliana na kanisa kupitia Contact Us."],
        ["live, streaming, moja kwa moja", "Tovuti hii haijaweka ratiba au kiungo cha matangazo ya ibada moja kwa moja. Kwa taarifa zikianza kupatikana, angalia Media & Events au uliza ofisi kupitia Contact Us."],
        ["youtube, video", "Tovuti ina kiungo cha kutafuta video za FPCT Kulangwa Hill kwenye YouTube. Kwa picha na kumbukumbu zilizopo, fungua Media & Events."],
        ["facebook, instagram, social", "Tovuti hii haijaorodhesha viungo vya Facebook au Instagram. Tafadhali tumia Contact Us kuomba akaunti rasmi za kanisa."],
        ["newsletter, taarifa", "Tovuti hii haijaweka sehemu ya kujiandikisha newsletter; matangazo na kumbukumbu zilizopo ziko Media & Events."],
        ["maombi mtandaoni, prayer request", "Fomu ya Contact Us inaweza kutuma ujumbe kwa WhatsApp. Andika ombi lako kwenye sehemu ya ujumbe, chagua namba ya kupokea, kisha thibitisha kutuma WhatsApp."],
        ["ushauri, counseling", "Ushauri wa kiroho au familia unaweza kujadiliwa na uongozi wa kanisa. Tovuti haijaweka ratiba ya ushauri; wasiliana na Contact Us ili kuomba maelekezo."],
        ["nimehangaika, matatizo", "Pole kwa changamoto unayopitia. Unaweza kuomba maombi na kuzungumza na uongozi wa kanisa; wasiliana nasi kupitia Contact Us kwenye navigation bar. Ikiwa uko hatarini sasa, tafuta huduma za dharura au mtu unayemwamini."],
        ["mitala, depression, furaha", "Kwa msaada wa kihisia, ongea na mtu wa kuaminika au uongozi wa kanisa; dharura pata msaada wa kitaalamu."],
        ["afya, chakula, hospitali", "Ratiba ya kanisa ina huduma ya Maombi na Maombezi Ijumaa 10:00 AM–12:00 PM; tovuti haijaorodhesha kliniki au huduma za hospitali. Kwa maelekezo, wasiliana na Contact Us."],
        ["darasa, bible study, somo la biblia", "Kujifunza Neno la Mungu (Bible Study) hufanyika Jumatano saa 10:00 AM–12:00 PM kulingana na ratiba ya tovuti. Kwa programu nyingine, fungua Ratiba ya Ibada kwenye menyu ya Idara."],
        ["biblia, bible", "FPCT inaamini Biblia ni Neno la Mungu. Ratiba pia ina Bible Study Jumatano 10:00 AM–12:00 PM; tazama Ratiba ya Ibada kwenye menyu ya Idara."],
        ["injili, gospel", "Lengo kuu la FPCT ni kueneza Injili kamili ya Yesu Kristo na kuwafikia watu."],
        ["wokovu wa mtoto, mtoto", "Watoto hupokea mafundisho ya Kikristo kupitia Idara ya Watoto na Vijana."],
        ["vifaa, nyaraka, files", "Tovuti hii ina picha ya mtaala wa elimu ya Kikristo kwa watoto na vijana wa HUIMA wa 2024, lakini haijaweka nyaraka za kupakua. Picha hiyo ipo Media & Events."],
        ["mawasiliano rasmi, official website", "Tovuti kuu ya FPCT ni fpct.or.tz. Kiungo chake kipo kwenye Contact Us na Media & Events."],
        ["kiungo kilichovunjika, link", "Samahani kwa kiungo kutofanya kazi. Jaribu kufungua ukurasa tena; kama bado, tutaarifu kupitia Contact Us kwenye navigation bar."],
        ["muda, saa, darasa", "Ratiba nyingi za wiki zimeorodheshwa saa 10:00 AM–12:00 PM; Jumapili Ibada Kuu imeorodheshwa 4:00 AM–7:00 PM. Tazama Ratiba ya Ibada; thibitisha muda wowote unaoonekana kutokuwa sahihi na ofisi."],
        ["mwezi huu, karibuni, forthcoming", "Media & Events ina kumbukumbu za uongozi, ushirika na ujumbe, lakini haitaji tarehe za matukio yajayo. Kwa ratiba mpya, uliza ofisi kupitia Contact Us."],
        ["track, change password", "Habari hii haina chaguo kwenye tovuti hii; itisha msaada kutoka ofisi ya kanisa."],
        ["malipo, payment, kulipa", "Tovuti haijaweka njia rasmi za malipo. Tafadhali pata maelekezo kutoka ofisi kupitia Contact Us kabla ya kulipa."],
        ["kuomba msaada, support", "Tafadhali eleza unachohitaji; kanisa linaweza kukuongoza kulingana na aina ya msaada unaotafuta. Wasiliana nasi kupitia Contact Us kwenye navigation bar."],
        ["kikundi, cell, fellowships", "Tovuti inaonyesha vikundi vya idara za Vijana na Watoto, Wanawake na Wababa, pamoja na picha za ushirika wa waumini. Maelezo yapo Ministries na Media & Events."],
        ["jamii, community", "FPCT inajihusisha na jamii kwa huduma, elimu, maombi na mipango ya kuendeleza watu."],
        ["membas, membership training", "Mafunzo ya uanachama yanaweza kutolewa katika vikundi na madarasa ya kanisa."],
        ["watawala, elders", "Ukurasa wa Leadership unaonyesha uongozi wa kitaifa na Church Administration; majina mengine yataongezwa yakithibitishwa. Tazama Leadership kwenye navigation bar."],
        ["mchungaji, pastor", "Mch. Yohana Thomas Mpangala ameorodheshwa kwenye Church Administration; Mch. Stivier R. Mulenga ni Askofu Mkuu. Orodha kamili ipo Leadership."],
        ["shepherd, mtunza", "Kanisa linaweza kukuunganisha na mchungaji kwa mazungumzo ya kiroho. Mch. Yohana Thomas Mpangala ameorodheshwa kwenye Church Administration; mawasiliano yapo Contact Us."],
        ["ofisi, office", "Tovuti inatoa simu +255 788 027 279, barua pepe info@fpct.or.tz na anwani ya posta P.O. Box 12251, Dar es Salaam. Kwa fomu ya ujumbe, fungua Contact Us."],
        ["saa za ofisi", "Saa za kazi za ofisi hazijaorodheshwa kwenye tovuti. Uliza ofisi kupitia simu +255 788 027 279 au info@fpct.or.tz; taarifa zipo Contact Us."],
        ["barua pepe, email", "Barua pepe rasmi iliyoonyeshwa kwenye ukurasa wa mawasiliano ni info@fpct.or.tz. Ipo Contact Us kwenye navigation bar."],
        ["namba ya mtu, phone number", "Namba ya simu iliyoonyeshwa ni +255 788 027 279. Fomu ya WhatsApp pia inatoa +255 619 019 694 na +255 753 696 419; fungua Contact Us."],
        ["mipango, plans", "Tovuti ina ratiba ya huduma za kila wiki, mada za semina kwa makundi mbalimbali na picha za matukio. Maelezo yapo kwenye Ratiba ya Ibada, Semina na Media & Events."],
        ["mpya, new", "Karibu FPCT Kulangwa Hill! Unaweza kushiriki ibada, kujifunza Neno au kujiunga na idara. Ratiba ipo kwenye Ratiba ya Ibada, na taarifa za idara zipo Ministries kwenye navigation bar."],
        ["greetings, thanks, thank you", "Karibu sana. Mungu akubariki na usisite kuuliza swali lingine."],
        ["asante, shukran, karibu", "Karibu sana! Mimi ni tayari kukusaidia kuhusu maelezo ya FPCT."],
        ["kwaheri, tutaonana, bye", "Kwaheri, Mungu akubariki. Uwe na siku njema."],
        ["who are you, wewe ni nani", "Mimi ni AI Assistant wa FPCT Kulangwa Hill; ninajibu maswali kwa kutumia taarifa zilizowekwa kwenye tovuti."],
        ["mtu, bot, chatbot", "Mimi ni AI Assistant wa FPCT Kulangwa Hill. Nitajibu kwa taarifa zilizopo kwenye tovuti, na nikipungukiwa na taarifa rasmi nitakuambia wazi kisha nikuelekeze sehemu ya kupata maelezo zaidi."],
        ["maswali 100, 100 maswali, orodha maswali", "Maswali yanayotumika ni zaidi ya 100: ibada, uongozi, huduma, semina, mawasiliano, uanachama na matukio."],
        ["uliza swali, support ticket", "Andika swali lako kwa Kiswahili au Kiingereza; nitajitahidi kukupa jibu na kiungo."],
        ["hapana, siwezi, unknown", "Usihangaike. Andika maneno muhimu kama ratiba, huduma, uongozi, mawasiliano au mahali."],
        ["jibu jibu, answer", "Tafadhali andika swali kwa sentensi fupi ili nijifunze na kutumia maneno muhimu."],
        ["huruma, love, upendo", "FPCT huhimiza upendo, heshima na huduma kwa watu wote katika kanisa na jamii."],
        ["safari, visiting, kutembelea", "Karibu kutembelea FPCT Kulangwa Hill, lililopo Kulangwa mkabala na fremu kumi za maduka zilizo pembezoni mwa barabara. Ratiba ya ibada ipo kwenye Ratiba ya Ibada; wasiliana na Contact Us kwa maelekezo zaidi."]
      ];

      let bestAnswer = "";
      let bestMatchLength = 0;
      for (const [keywords, answer] of faqs) {
        const keywordList = keywords.split(",").map((keyword) => keyword.trim());
        for (const keyword of keywordList) {
          const normalizedKeyword = normalizeBotText(keyword);
          if (normalizedKeyword.length > bestMatchLength && text.includes(normalizedKeyword)) {
            bestMatchLength = normalizedKeyword.length;
            bestAnswer = answer;
          }
        }
      }
      if (!bestAnswer) {
        const queryTokens = text.split(" ").filter((token) => token.length >= 4);
        let bestTypoScore = 0;
        for (const [keywords, answer] of faqs) {
          for (const keyword of keywords.split(",").map((item) => normalizeBotText(item.trim()))) {
            const keywordTokens = keyword.split(" ").filter((token) => token.length >= 4);
            if (!keywordTokens.length) continue;
            const matchedTokens = keywordTokens.filter((keywordToken) =>
              queryTokens.some((queryToken) => typoMatches(queryToken, keywordToken))
            ).length;
            const score = matchedTokens / keywordTokens.length;
            const requiredMatches = Math.min(2, keywordTokens.length);
            if (matchedTokens >= requiredMatches && score >= 0.6 && score > bestTypoScore) {
              bestTypoScore = score;
              bestAnswer = answer;
            }
          }
        }
      }
      if (bestAnswer) {
        const answerText = bestAnswer.charAt(0).toLowerCase() + bestAnswer.slice(1);
        const isYesNoQuestion = /^(?:je|is|are|can|do|does|has|have)\b/.test(text);
        if (isYesNoQuestion && /\b(?:haija\w*|hazi\w*|hakuna|haina|haipo|hazipo|hayapo|sina)\b/i.test(bestAnswer)) {
          return `Hapana, ${answerText}`;
        }
        return bestAnswer;
      }
      return "Samahani, sijalielewa swali hilo. Jaribu maneno kama ratiba, ibada, uongozi, huduma, semina au mawasiliano. Ukiwa na swali maalumu, wasiliana nasi kupitia Contact Us.";
    };

    const addMessage = (text, sender) => {
      const message = document.createElement("div");
      message.className = `chatbot-message ${sender}`;
      message.textContent = text;
      chatbotMessages.appendChild(message);
      chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    };

    const addTyping = (text) => {
      const typing = document.createElement("div");
      typing.className = "chatbot-message bot chatbot-typing";
      typing.textContent = text;
      chatbotMessages.appendChild(typing);
      chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
      return typing;
    };

    let tesseractScriptPromise = null;
    let tesseractWorkerPromise = null;
    let activePhotoTyping = null;

    const loadTesseract = () => {
      if (window.Tesseract) return Promise.resolve(window.Tesseract);
      if (!tesseractScriptPromise) {
        tesseractScriptPromise = new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = new URL("assets/vendor/tesseract/tesseract.min.js", document.baseURI).href;
          script.async = true;
          script.onload = () => {
            if (window.Tesseract) resolve(window.Tesseract);
            else reject(new Error("Tesseract.js haijapakiwa."));
          };
          script.onerror = () => {
            script.remove();
            reject(new Error("Tesseract.js haikupatikana."));
          };
          document.head.appendChild(script);
        }).catch((error) => {
          tesseractScriptPromise = null;
          throw error;
        });
      }
      return tesseractScriptPromise;
    };

    const getOcrWorker = () => {
      if (!tesseractWorkerPromise) {
        tesseractWorkerPromise = loadTesseract()
          .then((Tesseract) => Tesseract.createWorker("eng", 1, {
            workerPath: new URL("assets/vendor/tesseract/worker.min.js", document.baseURI).href,
            langPath: new URL("assets/vendor/tesseract-lang", document.baseURI).href,
            corePath: new URL("assets/vendor/tesseract-core/", document.baseURI).href,
            gzip: true,
            logger: (progress) => {
              if (!activePhotoTyping || !progress || !progress.status) return;
              const labels = {
                "loading tesseract core": "Inapakia injini ya kusoma",
                "loading language traineddata": "Inapakia lugha ya kusoma",
                "initializing api": "Inaandaa utambuzi",
                "recognizing text": "Inasoma picha"
              };
              const label = labels[progress.status] || "Inachakata picha";
              const percent = typeof progress.progress === "number" ? ` ${Math.round(progress.progress * 100)}%` : "";
              activePhotoTyping.textContent = `${label}${percent} kwenye kifaa hiki...`;
            }
          }))
          .catch((error) => {
            tesseractWorkerPromise = null;
            throw error;
          });
      }
      return tesseractWorkerPromise;
    };

    const preparePhotoForOcr = async (file) => {
      if (typeof window.createImageBitmap !== "function") return file;
      const bitmap = await window.createImageBitmap(file);
      const longestSide = Math.max(bitmap.width, bitmap.height);
      const scale = Math.min(1, 2200 / longestSide);
      if (scale === 1) {
        bitmap.close();
        return file;
      }
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d");
      if (!context) {
        bitmap.close();
        throw new Error("Haikuwezekana kuandaa picha kwa OCR.");
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return canvas;
    };

    const extractMathExpression = (text) => {
      const lines = text.split(/\r?\n/).map((line) => line
        .replace(/[−–—]/g, "-")
        .replace(/[×·]/g, "*")
        .replace(/÷/g, "/")
        .replace(/(\d)\s*[xX]\s*(?=\d)/g, "$1*"));
      for (const line of lines) {
        const candidate = line.split("=")[0].trim();
        if (!candidate) continue;
        if (/asilimia\s+\d+.*\d+|\d+\s*%\s*(?:ya|of)\s*\d+/i.test(candidate)) return candidate;
        const expressions = candidate.match(/\d[\d\s().,+\-*/^%]*\d/g) || [];
        const expression = expressions.find((item) => /\d\s*[+\-*/^%]\s*\d/.test(item));
        if (expression) return expression.replace(/,/g, "");
      }
      return null;
    };

    const recognizeMathPhoto = async (file) => {
      if (!file || (file.type && !file.type.startsWith("image/"))) {
        addMessage("Tafadhali chagua picha ya hesabu.", "bot");
        return;
      }
      addMessage("Picha ya hesabu (inachakatwa kwenye kifaa hiki tu).", "user");
      const typing = addTyping("Inaandaa picha kwa ajili ya kusoma kwenye kifaa hiki...");
      activePhotoTyping = typing;
      try {
        const worker = await getOcrWorker();
        const image = await preparePhotoForOcr(file);
        const result = await worker.recognize(image);
        const expression = extractMathExpression(result.data.text);
        if (!expression) {
          addMessage("Sijaweza kutambua hesabu kwenye picha. Hakikisha maandishi yako wazi au andika hesabu kwenye kisanduku cha ujumbe.", "bot");
          return;
        }
        addMessage(`Nimeisoma kama: ${expression}\n${calculate(expression)}`, "bot");
      } catch (error) {
        console.error("OCR ya picha ya hesabu imeshindikana:", error);
        addMessage("Picha haikuweza kusomwa. Jaribu picha iliyo wazi zaidi au andika hesabu. Picha zako hazitumwi kwenye mtandao.", "bot");
      } finally {
        if (activePhotoTyping === typing) activePhotoTyping = null;
        typing.remove();
        chatbotPhotoInput.value = "";
      }
    };

    const sendMessage = (text) => {
      const message = text.trim();
      if (!message) return;
      addMessage(message, "user");
      chatbotInput.value = "";

      const typing = addTyping("Anaandika...");

      window.setTimeout(() => {
        typing.remove();
        addMessage(`FPCT Kulangwa Hill: ${getBotReply(message)}`, "bot");
      }, 120);
    };

    chatbotForm.addEventListener("submit", (event) => {
      event.preventDefault();
      sendMessage(chatbotInput.value);
    });
    chatbotCamera.addEventListener("click", () => chatbotPhotoInput.click());
    chatbotPhotoInput.addEventListener("change", () => recognizeMathPhoto(chatbotPhotoInput.files[0]));
  }
});
