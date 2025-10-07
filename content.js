(() => {
  // ==== CONFIG ====
  const STORAGE_KEY = "chatgptSchedulerConfig";

  // Selectors (stable attributes)
  const SELECTOR_NEW_CHAT = '[data-testid="create-new-chat-button"]';
  const SELECTOR_AGENT_BTN1 = '[data-testid="composer-plus-btn"]';
  const SELECTOR_PROMPT_BOX = '#prompt-textarea';
  const SELECTOR_SEND_BTN = '[data-testid="send-button"]';

  // ==== LOAD CONFIG ====
  let config = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  if (!config.times) config.times = ["", "", ""];
  if (config.agentMode == null) config.agentMode = false;
  if (!config.prompt) config.prompt = "";
  if (config.running == null) config.running = true;

  // ==== UI CREATION ====
  const panel = document.createElement("div");
  panel.style.position = "fixed";
  panel.style.top = "20px";
  panel.style.right = "20px";
  panel.style.zIndex = "99999";
  panel.style.background = "#1e1e1e";
  panel.style.color = "#eee";
  panel.style.padding = "12px";
  panel.style.border = "1px solid #444";
  panel.style.borderRadius = "8px";
  panel.style.fontFamily = "sans-serif";
  panel.style.width = "280px";
  panel.style.fontSize = "14px";

  panel.innerHTML = `
    <div style="font-weight:bold; margin-bottom:8px;">Prompt Scheduler</div>
    <label>Time 1: <input id="time1" type="time" value="${config.times[0] || ""}" style="background:#333;color:#eee;border:1px solid #555;"></label><br>
    <label>Time 2: <input id="time2" type="time" value="${config.times[1] || ""}" style="background:#333;color:#eee;border:1px solid #555;"></label><br>
    <label>Time 3: <input id="time3" type="time" value="${config.times[2] || ""}" style="background:#333;color:#eee;border:1px solid #555;"></label><br>
    <label>Prompt:<br>
      <textarea id="promptInput" rows="3" style="width:100%;background:#333;color:#eee;border:1px solid #555;">${config.prompt || ""}</textarea>
    </label><br>
    <label><input type="checkbox" id="agentMode"${config.agentMode ? " checked" : ""}> Agent Mode</label><br>
    <button id="toggleRunBtn" style="margin-top:6px;width:100%;background:#444;color:#eee;border:none;padding:6px;border-radius:4px;cursor:pointer;">
      ${config.running ? "Stop Scheduler" : "Start Scheduler"}
    </button>
    <button id="testRunBtn" style="margin-top:6px;width:100%;background:#555;color:#eee;border:none;padding:6px;border-radius:4px;cursor:pointer;">
      Test Scheduler
    </button>
    <div id="nextRun" style="margin-top:6px;font-size:12px;color:#aaa;">Next: (calculating…)</div>
  `;
  document.body.appendChild(panel);

  // ==== UPDATE CONFIG HELPERS ====
  function saveConfig() {
    config.prompt = document.getElementById("promptInput").value;
    config.times = [
      document.getElementById("time1").value,
      document.getElementById("time2").value,
      document.getElementById("time3").value,
    ];
    config.agentMode = document.getElementById("agentMode").checked;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    updateNextRun();
  }
  panel.addEventListener("input", saveConfig);
  panel.addEventListener("change", saveConfig);

  document.getElementById("toggleRunBtn").addEventListener("click", () => {
    config.running = !config.running;
    document.getElementById("toggleRunBtn").textContent = config.running
      ? "Stop Scheduler"
      : "Start Scheduler";
    saveConfig();
  });

  document.getElementById("testRunBtn").addEventListener("click", () => {
    runTestMode();
  });

  // ==== CLICK HELPERS ====
  function pointerClick(el) {
    ["pointerdown", "pointerup", "click"].forEach(type => {
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1 }));
    });
  }

  // ==== CORE ACTION ====
  async function runPromptSend() {
    try {
      // Reload the config just before sending, in case the prompt / other settings were changed
      Object.assign(config, JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"));
      console.log("Config prompt: ", config.prompt)
      console.log("ALGAN WAS HERE 3!")
      // Click "New Chat"
      const newChat = document.querySelector(SELECTOR_NEW_CHAT);
      if (newChat) {
        newChat.click();
        console.log("New chat button clicked");
      } else {
        console.warn("New chat button not found");
      }
 
      // If Agent Mode enabled
      if (config.agentMode) {
        await new Promise(r => setTimeout(r, 1000));

        const btn1 = document.querySelector(SELECTOR_AGENT_BTN1);
        if (btn1) {
          pointerClick(btn1);
          console.log("Agent button 1 clicked (pointer event)");
          await new Promise(r => setTimeout(r, 500));

          const btn2 = Array.from(document.querySelectorAll('[role="menuitemradio"]'))
            .find(el => el.textContent.includes("Agent mode"));
          if (btn2) {
            btn2.click();
            console.log("Agent button 2 clicked");
          } else {
            console.warn("Agent button 2 not found");
          }
        } else {
          console.warn("Agent button 1 not found");
        }
      }

      // Wait a bit for UI to settle
      await new Promise(r => setTimeout(r, 1500));

      // Input + send the prompt
      const box = document.querySelector(SELECTOR_PROMPT_BOX);
      if (box) {
        box.focus();

        const promptText = config.prompt || "";

        if (box.isContentEditable) {
          // ProseMirror expects editable text nodes, not innerHTML directly
          box.innerHTML = ""; // clear old content
          const p = document.createElement("p");
          p.textContent = promptText;
          box.appendChild(p);

          // Trigger input so React/ProseMirror updates its state
          box.dispatchEvent(new InputEvent("input", { bubbles: true }));
        } else {
            // Fallback for old UI (textarea)
            const nativeSetter = Object.getOwnPropertyDescriptor(
              window.HTMLTextAreaElement.prototype,
              "value"
            ).set;
            nativeSetter.call(box, promptText);
            box.dispatchEvent(new InputEvent("input", { bubbles: true }));
        }

        const sendBtn = document.querySelector(SELECTOR_SEND_BTN);
        if (sendBtn) {
          sendBtn.click();
          console.log("Prompt sent via send button:", config.prompt);
        } else {
          console.warn("Send button not found");
        }
      } else {
        console.warn("Prompt box not found");
      }
    } catch (err) {
      console.error("Error in runPromptSend:", err);
    }
  }

  // ==== TEST MODE (always 3 sends, 10s apart) ====
  async function runTestMode() {
    console.log("Running test scheduler (3 sends)...");
    for (let i = 0; i < 3; i++) {
      console.log(`Starting test run ${i + 1}`);
      await runPromptSend();
      if (i < 2) {
        console.log("Waiting 10s before next run...");
        await new Promise(r => setTimeout(r, 10000));
      }
    }
    console.log("Test scheduler finished");
  }

  // ==== NEXT RUN CALCULATION ====
  function updateNextRun() {
    const now = new Date();
    const minsNow = now.getHours() * 60 + now.getMinutes();
    let next = null;
    for (const t of config.times) {
      if (!t) continue;
      const [h, m] = t.split(":").map(Number);
      const mins = h * 60 + m;
      if (mins > minsNow) {
        if (next == null || mins < next) next = mins;
      }
    }
    const indicator = document.getElementById("nextRun");
    if (!config.running) {
      indicator.textContent = "Next: (scheduler stopped)";
    } else if (next != null) {
      const hh = String(Math.floor(next / 60)).padStart(2, "0");
      const mm = String(next % 60).padStart(2, "0");
      indicator.textContent = "Next: " + hh + ":" + mm;
    } else {
      indicator.textContent = "Next: (none today)";
    }
  }
  updateNextRun();

  // ==== SCHEDULER ====
  let lastRun = {};
  setInterval(() => {
    saveConfig();
    if (!config.running) return;
    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    config.times.forEach((t, idx) => {
      if (t && t === hhmm && lastRun[idx] !== hhmm) {
        lastRun[idx] = hhmm;
        console.log("Triggering scheduled run at", hhmm);
        runPromptSend();
        updateNextRun();
      }
    });
  }, 20000);
})();
