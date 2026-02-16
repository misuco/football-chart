// Frontend logic
(() => {
  // State
  let teams = { A: "Heim", B: "Gast" };
  let events = []; // array of event objects
  // event: { id, type, team?, timestamp } - timestamp is ISO string from client
  let history = [];
  let historyIndex = -1;

  const elements = {
    teamAInput: document.getElementById("teamA"),
    teamBInput: document.getElementById("teamB"),
    saveTeamsBtn: document.getElementById("saveTeams"),
    teamAName: document.getElementById("teamA-name"),
    teamBName: document.getElementById("teamB-name"),
    startBtn: document.getElementById("startBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    endBtn: document.getElementById("endBtn"),
    undoBtn: document.getElementById("undoBtn"),
    redoBtn: document.getElementById("redoBtn"),
    evtBtns: document.querySelectorAll(".evt-btn"),
    eventsBody: document.getElementById("eventsBody"),
    scoreEl: document.getElementById("score"),
    playtimeEl: document.getElementById("playtime"),
    saveStatus: document.getElementById("saveStatus")
  };

  // Util
  const nowISO = () => new Date().toISOString();
  const id = () => Math.random().toString(36).slice(2, 9);

  function pushHistory() {
    // cut future
    if (historyIndex < history.length - 1) {
      history = history.slice(0, historyIndex + 1);
    }
    history.push(JSON.parse(JSON.stringify({ teams, events })));
    historyIndex = history.length - 1;
    updateUndoRedoButtons();
  }

  function restoreHistory(idx) {
    if (idx < 0 || idx >= history.length) return;
    const snap = history[idx];
    teams = JSON.parse(JSON.stringify(snap.teams));
    events = JSON.parse(JSON.stringify(snap.events));
    historyIndex = idx;
    renderAll();
    sendSave(); // save after undo/redo as well
  }

  function updateUndoRedoButtons() {
    elements.undoBtn.disabled = historyIndex <= 0;
    elements.redoBtn.disabled = historyIndex >= history.length - 1;
  }

  // Add event
  function addEvent(type, team = null) {
    const event = { id: id(), type, team, timestamp: nowISO() };
    events.push(event);
    pushHistory();
    renderAll();
    sendSave();
  }

  // Compute playtime for an event (in seconds)
  function computePlaySecondsForEvent(eventIndex) {
    // Find start time
    const startEvent = events.find(e => e.type === "Spielstart");
    if (!startEvent) return 0;
    const startTime = new Date(startEvent.timestamp).getTime();
    const eventTime = new Date(events[eventIndex].timestamp).getTime();

    // If event before start, 0
    if (eventTime < startTime) return 0;

    // accumulate paused durations between start and eventTime
    let pausedMs = 0;
    let pauseStart = null;
    for (let i = 0; i <= eventIndex; i++) {
      const e = events[i];
      if (e.timestamp === undefined) continue;
      const t = new Date(e.timestamp).getTime();
      if (e.type === "Unterbruch") {
        // if pause begins after event, ignore
        if (t >= eventTime) break;
        pauseStart = t;
      } else if (e.type === "Fortsetzung") {
        if (pauseStart !== null) {
          // resume; if resume after event, then paused until eventTime
          const resumeTime = t > eventTime ? eventTime : t;
          pausedMs += resumeTime - pauseStart;
          pauseStart = null;
        }
      }
    }
    // if paused and no resume before event, count until eventTime
    if (pauseStart !== null) {
      pausedMs += eventTime - pauseStart;
    }

    const playMs = eventTime - startTime - pausedMs;
    return Math.max(0, Math.floor(playMs / 1000));
  }

  function secondsToMMSS(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function secondsToHHMMSS(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  // Compute current play seconds for header (depends on now, unless paused or ended)
  function computeCurrentPlaySeconds() {
    const startEvent = events.find(e => e.type === "Spielstart");
    if (!startEvent) return 0;
    const startTime = new Date(startEvent.timestamp).getTime();

    // find if an "Ende" exists
    const endEvent = events.find(e => e.type === "Ende");
    const endTimestamp = endEvent ? new Date(endEvent.timestamp).getTime() : null;

    // find last Unterbruch without Fortsetzung after it
    // We'll iterate through events in order and accumulate paused time up to "nowOrEnd"
    const now = endTimestamp ? endTimestamp : Date.now();
    let pausedMs = 0;
    let pauseStart = null;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const t = new Date(e.timestamp).getTime();
      if (t > now) break;
      if (e.type === "Unterbruch") {
        if (t >= now) break;
        pauseStart = t;
      } else if (e.type === "Fortsetzung") {
        if (pauseStart !== null) {
          const resumeTime = t > now ? now : t;
          pausedMs += Math.max(0, resumeTime - pauseStart);
          pauseStart = null;
        }
      }
    }
    if (pauseStart !== null) {
      pausedMs += Math.max(0, now - pauseStart);
    }

    const playMs = now - startTime - pausedMs;
    return Math.max(0, Math.floor(playMs / 1000));
  }

  function computeScore() {
    // Count goals after Spielstart and before Ende (if present)
    let scoreA = 0;
    let scoreB = 0;
    const startEvent = events.find(e => e.type === "Spielstart");
    if (!startEvent) return { A: 0, B: 0 };
    const startTime = new Date(startEvent.timestamp).getTime();
    const endEvent = events.find(e => e.type === "Ende");
    const endTime = endEvent ? new Date(endEvent.timestamp).getTime() : Infinity;

    for (const e of events) {
      const t = new Date(e.timestamp).getTime();
      if (t < startTime || t > endTime) continue;
      if (e.type === "Tor") {
        if (e.team === "A") scoreA++;
        if (e.team === "B") scoreB++;
      } else if (e.type === "Eigentor") {
        // own goal adds to opponent
        if (e.team === "A") scoreB++;
        if (e.team === "B") scoreA++;
      }
    }
    return { A: scoreA, B: scoreB };
  }

  // Rendering
  function renderAll() {
    elements.teamAName.textContent = teams.A;
    elements.teamBName.textContent = teams.B;
    elements.teamAInput.value = teams.A;
    elements.teamBInput.value = teams.B;

    // score
    const score = computeScore();
    elements.scoreEl.textContent = `${score.A} : ${score.B}`;

    // playtime header
    const startEvent = events.find(e => e.type === "Spielstart");
    if (!startEvent) {
      elements.playtimeEl.textContent = "00:00";
    } else {
      const playSec = computeCurrentPlaySeconds();
      elements.playtimeEl.textContent = secondsToMMSS(playSec);
    }

    // events table
    elements.eventsBody.innerHTML = "";
    events.forEach((e, idx) => {
      const tr = document.createElement("tr");
      const tdIdx = document.createElement("td");
      tdIdx.textContent = String(idx + 1);
      const tdType = document.createElement("td");
      tdType.textContent = e.type;
      const tdTeam = document.createElement("td");
      tdTeam.textContent = e.team ? (e.team === "A" ? teams.A : teams.B) : "-";
      const tdEff = document.createElement("td");
      // effective time: client's local hh:mm:ss
      tdEff.textContent = new Date(e.timestamp).toLocaleTimeString();
      const tdPlay = document.createElement("td");
      const playSec = computePlaySecondsForEvent(idx);
      tdPlay.textContent = secondsToMMSS(playSec);

      tr.appendChild(tdIdx);
      tr.appendChild(tdType);
      tr.appendChild(tdTeam);
      tr.appendChild(tdEff);
      tr.appendChild(tdPlay);
      elements.eventsBody.appendChild(tr);
    });
  }

  // Save teams button
  elements.saveTeamsBtn.addEventListener("click", () => {
    teams.A = elements.teamAInput.value || "Heim";
    teams.B = elements.teamBInput.value || "Gast";
    pushHistory();
    renderAll();
    sendSave();
  });

  // event btns
  elements.evtBtns.forEach(btn => {
    btn.addEventListener("click", (ev) => {
      const type = btn.dataset.type;
      const team = btn.dataset.team;
      addEvent(type, team);
    });
  });

  // global controls
  elements.startBtn.addEventListener("click", () => addEvent("Spielstart", null));
  elements.pauseBtn.addEventListener("click", () => addEvent("Unterbruch", null));
  elements.resumeBtn.addEventListener("click", () => addEvent("Fortsetzung", null));
  elements.endBtn.addEventListener("click", () => addEvent("Ende", null));
  elements.undoBtn.addEventListener("click", () => {
    if (historyIndex > 0) restoreHistory(historyIndex - 1);
  });
  elements.redoBtn.addEventListener("click", () => {
    if (historyIndex < history.length - 1) restoreHistory(historyIndex + 1);
  });

  // send dataset to server for saving (after each update)
  let saveTimeout = null;
  function sendSave() {
    // debounce small rapid updates
    if (saveTimeout) clearTimeout(saveTimeout);
    elements.saveStatus.textContent = "Speichern...";
    saveTimeout = setTimeout(async () => {
      try {
        const payload = { teams, events, savedAt: new Date().toISOString() };
        const res = await fetch("/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data && data.ok) {
          elements.saveStatus.textContent = `Gespeichert: ${data.file}`;
        } else {
          elements.saveStatus.textContent = `Fehler beim Speichern`;
        }
      } catch (err) {
        elements.saveStatus.textContent = "Speichern fehlgeschlagen";
        console.error("Save error:", err);
      } finally {
        setTimeout(() => {
          // clear status after a bit
          // keep file name for a short time
        }, 2500);
      }
    }, 100);
  }

  // initialize empty snapshot
  pushHistory();
  renderAll();

  // Periodic refresh for header time if game is running
  setInterval(() => {
    const startEvent = events.find(e => e.type === "Spielstart");
    if (!startEvent) return;
    // refresh every second
    renderAll();
  }, 1000);
})();