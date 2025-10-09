(() => {
  // ==== CONFIG ====
  const STORAGE_KEY = "chatgptSchedulerConfig";

  // Selectors
  const SELECTOR_NEW_CHAT = '[data-testid="create-new-chat-button"]';
  const SELECTOR_PROMPT_BOX = '#prompt-textarea';
  const SELECTOR_SEND_BTN = '[data-testid="send-button"]';
  const SELECTOR_AGENT_BTN1 = '[data-testid="composer-plus-btn"]'; // first agent button

  // ==== LOAD CONFIG ====
  let config = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  if (!config.times) config.times = ["", "", ""];
  if (!config.days) config.days = [true, true, true, true, true, true, true];
  if (!config.prompt) config.prompt = "";
  if (config.running == null) config.running = false;
  if (config.agentMode == null) config.agentMode = false;

  const saveConfig = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(config));

  // ==== UI CREATION ====
  const panel = document.createElement("div");
  panel.style.position = "fixed";
  panel.style.bottom = "20px";
  panel.style.right = "20px";
  panel.style.zIndex = "9999";
  panel.style.background = "#111";
  panel.style.color = "#fff";
  panel.style.padding = "16px";
  panel.style.borderRadius = "12px";
  panel.style.boxShadow = "0 0 10px rgba(0,0,0,0.4)";
  panel.style.fontFamily = "sans-serif";
  panel.style.width = "260px";
  panel.style.maxHeight = "90vh";
  panel.style.overflowY = "auto";

  panel.innerHTML = `
    <h3 style="margin-top:0;font-size:16px;">ChatGPT Scheduler</h3>
    <div>
      <label>Time Slots:</label><br>
      ${[0, 1, 2]
        .map(
          i =>
            `<input type="time" id="time${i}" value="${config.times[i] || ""}" style="width:100%;margin:2px 0;background:#222;color:#fff;border:none;padding:4px;border-radius:4px;">`
        )
        .join("")}
    </div>
    <div style="margin-top:8px;">
      <label>Days:</label><br>
      ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
        .map(
          (d, i) =>
            `<label style="display:inline-block;margin-right:6px;">
              <input type="checkbox" id="day${i}" ${config.days[i] ? "checked" : ""}>${d}
            </label>`
        )
        .join("")}
    </div>
    <div style="margin-top:8px;">
      <label>Prompt:</label><br>
      <textarea id="promptBox" rows="5" style="width:100%;background:#222;color:#fff;border:none;padding:6px;border-radius:4px;">${config.prompt}</textarea>
    </div>
    <div style="margin-top:8px;">
      <label><input type="checkbox" id="agentMode" ${config.agentMode ? "checked" : ""}> Agent Mode</label>
    </div>
    <div style="margin-top:10px;">
      <button id="toggleScheduler" style="width:100%;background:#0a84ff;color:#fff;border:none;padding:6px;border-radius:6px;">
        ${config.running ? "Stop Scheduler" : "Start Scheduler"}
      </button>
    </div>
    <div style="margin-top:6px;">
      <button id="testScheduler" style="width:100%;background:#555;color:#fff;border:none;padding:6px;border-radius:6px;">
        Test Scheduler
      </button>
    </div>
  `;
  document.body.appendChild(panel);

  // ==== EVENT HANDLERS ====
  for (let i = 0; i < 3; i++) {
    document.getElementById(`time${i}`).addEventListener("change", e => {
      config.times[i] = e.target.value;
      saveConfig();
    });
  }
  for (let i = 0; i < 7; i++) {
    document.getElementById(`day${i}`).addEventListener("change", e => {
      config.days[i] = e.target.checked;
      saveConfig();
    });
  }
  document.getElementById("promptBox").addEventListener("input", e => {
    config.prompt = e.target.value;
    saveConfig();
  });
  document.getElementById("agentMode").addEventListener("change", e => {
    config.agentMode = e.target.checked;
    saveConfig();
  });

  const toggleBtn = document.getElementById("toggleScheduler");
  const testBtn = document.getElementById("testScheduler");

  toggleBtn.addEventListener("click", () => {
    config.running = !config.running;
    saveConfig();
    toggleBtn.textContent = config.running ? "Stop Scheduler" : "Start Scheduler";
    if (config.running) startScheduler();
  });

  testBtn.addEventListener("click", async () => {
    console.log("Running Test Scheduler...");
    for (let i = 0; i < 3; i++) {
      await sendPrompt();
      await wait(5000);
    }
    console.log("Test Scheduler completed.");
  });

  // ==== UTILS ====
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const click = async sel => {
    const el = document.querySelector(sel);
    if (!el) {
      console.warn(`Element not found: ${sel}`);
      return false;
    }
    el.click();
    await wait(5000);
    return true;
  };

  const findVisible = (sel) => {
    const all = Array.from(document.querySelectorAll(sel));
    return all.find(el => {
      const r = el.getClientRects();
      return r && r.length && window.getComputedStyle(el).display !== "none" && !el.closest('[aria-hidden="true"]');
    }) || null;
  };

  const setReactTextareaValue = (el, text) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const valueSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    valueSetter?.call(el, text);
    el.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      composed: true,
      cancelable: true,
      data: text,
      inputType: "insertText"
    }));
  };

  const ensureValueInPrompt = async (el, text) => {
    el.focus();
    await wait(100);
    try { setReactTextareaValue(el, text); } catch (_) {}
    await wait(5000);
    if ((el.value ?? el.textContent ?? "").trim() === text.trim()) return true;

    if (el.isContentEditable || el.getAttribute("contenteditable") === "true") {
      el.focus();
      document.execCommand("selectAll", false, null);
      document.execCommand("insertText", false, text);
      el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
      await wait(5000);
      const t = (el.innerText || el.textContent || "").trim();
      if (t === text.trim() || t.endsWith(text.slice(-Math.min(20, text.length)))) return true;
    }

    if (typeof el.setRangeText === "function") {
      el.focus();
      el.setRangeText(text, 0, (el.value || "").length, "end");
      el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
      await wait(5000);
      if ((el.value || "").trim() === text.trim()) return true;
    }

    el.focus();
    try { setReactTextareaValue(el, ""); } catch (_) { el.value = ""; }
    for (const ch of text) {
      try { setReactTextareaValue(el, (el.value || "") + ch); } catch (_) { el.value = (el.value || "") + ch; }
      el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data: ch, inputType: "insertText" }));
      await wait(5);
    }
    await wait(5000);
    return ((el.value ?? el.textContent ?? "") || "").trim().endsWith(text.slice(-Math.min(20, text.length)));
  };

  // ==== AGENT MODE HANDLER ====
  const enableAgentMode = async () => {
    console.log("Activating Agent Mode...");

    // Step 1: trigger first button via pointer events
    const trigger = document.querySelector(SELECTOR_AGENT_BTN1);
    if (!trigger) {
      console.warn("Agent menu trigger not found");
      return false;
    }
    ["pointerdown", "pointerup"].forEach(type => trigger.dispatchEvent(new PointerEvent(type, { bubbles: true })) );
    await wait(5000);

    // Step 2: find menu item containing "Agent mode"
    let menuItem;
    for (let tries = 0; tries < 10; tries++) {
      const menus = Array.from(document.querySelectorAll('div[role="menu"]'));
      for (const menu of menus) {
        const candidate = Array.from(menu.querySelectorAll("div"))
          .find(el => el.textContent?.trim() === "Agent mode");
        if (candidate) {
          menuItem = candidate;
          break;
        }
      }
      if (menuItem) break;
      await wait(1000);
    }

    if (!menuItem) {
      console.warn("Agent Mode menu item not found");
      return false;
    }

    menuItem.click();
    await wait(5000);
    console.log("Agent Mode activated.");
    return true;
  };

  // ==== MAIN SEND FUNCTION ====
  const sendPrompt = async () => {
    console.log("Attempting to send prompt...");

    if (!(await click(SELECTOR_NEW_CHAT))) return;

    if (config.agentMode) await enableAgentMode();

    let promptBox;
    for (let tries = 0; tries < 10; tries++) {
      promptBox = findVisible(SELECTOR_PROMPT_BOX) || document.querySelector(SELECTOR_PROMPT_BOX);
      if (promptBox) break;
      await wait(1000);
    }
    if (!promptBox) {
      console.warn("Prompt box not found!");
      return;
    }

    let ok = false;
    for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
      ok = await ensureValueInPrompt(promptBox, config.prompt);
      if (!ok) {
        console.warn(`Prompt fill attempt ${attempt} failed; retrying...`);
        await wait(1000);
      }
    }
    if (!ok) {
      console.warn("Unable to populate the prompt textbox after multiple attempts.");
      return;
    }

    const sendBtn = document.querySelector(SELECTOR_SEND_BTN);
    if (!sendBtn) {
      console.warn("Send button not found!");
      return;
    }
    sendBtn.click();
    await wait(5000);

    console.log("Prompt sent successfully.");
  };

  // ==== SCHEDULER ====
  const startScheduler = () => {
    const check = async () => {
      if (!config.running) return;
      const now = new Date();
      const dayIndex = now.getDay();
      if (!config.days[dayIndex]) return;

      const current = now.toTimeString().slice(0, 5);
      for (const t of config.times) {
        if (t && current === t) {
          console.log(`⏰ Running scheduled prompt at ${t}`);
          await sendPrompt();
        }
      }
    };
    if (window._chatgptSchedulerInterval) clearInterval(window._chatgptSchedulerInterval);
    window._chatgptSchedulerInterval = setInterval(check, 60 * 1000);
  };

  if (config.running) startScheduler();
})();
