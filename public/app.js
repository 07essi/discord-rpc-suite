// Frontend Application Logic for Discord RPC Suite

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const statusPill = document.getElementById('status-pill');
  const statusDot = statusPill.querySelector('.status-dot');
  const statusText = document.getElementById('status-text');

  // Navigation Tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Form Elements
  const form = document.getElementById('presence-form');
  const clientIdInput = document.getElementById('clientId');
  const detailsInput = document.getElementById('details');
  const stateInput = document.getElementById('state');
  const largeImageInput = document.getElementById('largeImage');
  const largeTextInput = document.getElementById('largeText');
  const smallImageInput = document.getElementById('smallImage');
  const smallTextInput = document.getElementById('smallText');
  const btn1LabelInput = document.getElementById('btn1-label');
  const btn1UrlInput = document.getElementById('btn1-url');
  const btn2LabelInput = document.getElementById('btn2-label');
  const btn2UrlInput = document.getElementById('btn2-url');
  const countdownMinutesInput = document.getElementById('countdown-minutes');
  const countdownRow = document.getElementById('countdown-input-row');

  // Action Buttons
  const btnQuickConnect = document.getElementById('btn-quick-connect');
  const btnSaveAsPreset = document.getElementById('btn-save-as-preset');
  const btnClearPresence = document.getElementById('btn-clear-presence');
  const btnRefreshPresets = document.getElementById('btn-refresh-presets');
  const btnStartCycler = document.getElementById('btn-start-cycler');
  const btnStopCycler = document.getElementById('btn-stop-cycler');
  const btnClearLogs = document.getElementById('btn-clear-logs');

  // Cycler Elements
  const cyclerIntervalInput = document.getElementById('cycler-interval');
  const cyclerIntervalVal = document.getElementById('cycler-interval-val');
  const cyclerPresetSelection = document.getElementById('cycler-preset-selection');

  // Preview Elements
  const pvUsername = document.getElementById('pv-username');
  const pvTag = document.getElementById('pv-tag');
  const pvAvatar = document.getElementById('pv-avatar');
  const pvLargeImage = document.getElementById('pv-large-image');
  const pvSmallImage = document.getElementById('pv-small-image');
  const pvGameTitle = document.getElementById('pv-game-title');
  const pvDetails = document.getElementById('pv-details');
  const pvState = document.getElementById('pv-state');
  const pvTimer = document.getElementById('pv-timer');
  const pvButtonsContainer = document.getElementById('pv-buttons-container');
  const pvBtn1 = document.getElementById('pv-btn-1');
  const pvBtn2 = document.getElementById('pv-btn-2');

  // Containers
  const presetsGrid = document.getElementById('presets-grid');
  const presetsCountSpan = document.getElementById('presets-count');
  const logStream = document.getElementById('log-stream');

  // State Variables
  let startTime = Date.now();
  let endTime = null;
  let timerInterval = null;
  let currentPresets = [];

  // --- Tab Switching ---
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.getAttribute('data-tab');
      document.getElementById(targetId).classList.add('active');
    });
  });

  // --- Timestamp Mode Radios ---
  document.querySelectorAll('input[name="timestampMode"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.value === 'remaining') {
        countdownRow.classList.remove('hidden');
        const mins = parseInt(countdownMinutesInput.value, 10) || 25;
        startTime = null;
        endTime = Date.now() + mins * 60 * 1000;
      } else if (e.target.value === 'elapsed') {
        countdownRow.classList.add('hidden');
        startTime = Date.now();
        endTime = null;
      } else {
        countdownRow.classList.add('hidden');
        startTime = null;
        endTime = null;
      }
      updatePreview();
    });
  });

  countdownMinutesInput.addEventListener('input', () => {
    const mins = parseInt(countdownMinutesInput.value, 10) || 25;
    endTime = Date.now() + mins * 60 * 1000;
    updatePreview();
  });

  cyclerIntervalInput.addEventListener('input', (e) => {
    cyclerIntervalVal.textContent = `${e.target.value}s`;
  });

  // --- Live Preview Updating ---
  function updatePreview() {
    const details = detailsInput.value.trim() || 'Playing a Game';
    const state = stateInput.value.trim() || '';
    const largeImg = largeImageInput.value.trim() || 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=512&auto=format&fit=crop&q=80';
    const smallImg = smallImageInput.value.trim();
    const btn1Label = btn1LabelInput.value.trim();
    const btn2Label = btn2LabelInput.value.trim();

    pvDetails.textContent = details;
    pvState.textContent = state;
    pvState.style.display = state ? 'block' : 'none';

    pvLargeImage.src = largeImg;
    pvLargeImage.title = largeTextInput.value.trim() || '';

    if (smallImg) {
      pvSmallImage.src = smallImg;
      pvSmallImage.title = smallTextInput.value.trim() || '';
      pvSmallImage.style.display = 'block';
    } else {
      pvSmallImage.style.display = 'none';
    }

    // Buttons
    if (btn1Label || btn2Label) {
      pvButtonsContainer.style.display = 'flex';
      if (btn1Label) {
        pvBtn1.textContent = btn1Label;
        pvBtn1.style.display = 'block';
      } else {
        pvBtn1.style.display = 'none';
      }

      if (btn2Label) {
        pvBtn2.textContent = btn2Label;
        pvBtn2.style.display = 'block';
      } else {
        pvBtn2.style.display = 'none';
      }
    } else {
      pvButtonsContainer.style.display = 'none';
    }
  }

  // Live Timer Ticking
  function tickTimer() {
    if (startTime) {
      pvTimer.style.display = 'block';
      const elapsed = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
      const hours = Math.floor(elapsed / 3600);
      const mins = Math.floor((elapsed % 3600) / 60);
      const secs = elapsed % 60;
      const formatted = hours > 0 
        ? `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      pvTimer.textContent = `${formatted} elapsed`;
    } else if (endTime) {
      pvTimer.style.display = 'block';
      const rem = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      const hours = Math.floor(rem / 3600);
      const mins = Math.floor((rem % 3600) / 60);
      const secs = rem % 60;
      const formatted = hours > 0 
        ? `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      pvTimer.textContent = `${formatted} left`;
    } else {
      pvTimer.style.display = 'none';
    }
  }

  timerInterval = setInterval(tickTimer, 1000);

  // Attach live listeners to form fields
  [detailsInput, stateInput, largeImageInput, largeTextInput, smallImageInput, smallTextInput, btn1LabelInput, btn2LabelInput].forEach(inp => {
    inp.addEventListener('input', updatePreview);
  });

  // --- Logs Stream ---
  function appendLog(text, type = 'info', timeStr) {
    const time = timeStr || new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span class="log-time">[${time}]</span> ${escapeHtml(text)}`;
    logStream.appendChild(entry);
    logStream.scrollTop = logStream.scrollHeight;
  }

  btnClearLogs.addEventListener('click', () => {
    logStream.innerHTML = '';
  });

  function escapeHtml(str) {
    return String(str).replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  // --- API & SSE Integration ---
  function handleStatusUpdate(status) {
    if (status.connected) {
      statusDot.className = 'status-dot connected';
      statusText.textContent = `Discord Live (${status.user ? status.user.username : 'Connected'})`;
    } else if (status.mockMode) {
      statusDot.className = 'status-dot mock';
      statusText.textContent = 'Preview Mode (Discord Offline)';
    } else {
      statusDot.className = 'status-dot disconnected';
      statusText.textContent = 'Disconnected';
    }

    if (status.user) {
      pvUsername.textContent = status.user.username;
      pvTag.textContent = `@${status.user.username}`;
      if (status.user.avatar) {
        pvAvatar.src = `https://cdn.discordapp.com/avatars/${status.user.id}/${status.user.avatar}.png`;
      }
    }

    // Cycler state
    if (status.cycler && status.cycler.active) {
      btnStartCycler.disabled = true;
      btnStopCycler.disabled = false;
    } else {
      btnStartCycler.disabled = false;
      btnStopCycler.disabled = true;
    }
  }

  // Connect SSE
  const eventSource = new EventSource('/api/events');
  eventSource.addEventListener('status', (e) => {
    try {
      const status = JSON.parse(e.data);
      handleStatusUpdate(status);
    } catch (err) {}
  });

  eventSource.addEventListener('log', (e) => {
    try {
      const log = JSON.parse(e.data);
      appendLog(log.text, log.type, log.timestamp);
    } catch (err) {}
  });

  eventSource.addEventListener('cycle', (e) => {
    try {
      const cycle = JSON.parse(e.data);
      // Synchronize form with the active cycle preset
      loadPresetToForm(cycle.activity);
      updatePreview();
    } catch (err) {}
  });

  // --- Presets Manager ---
  async function loadPresets() {
    try {
      const res = await fetch('/api/presets');
      const data = await res.json();
      currentPresets = data.presets || [];
      renderPresets();
      renderCyclerList();
    } catch (err) {
      appendLog('Failed to fetch presets: ' + err.message, 'error');
    }
  }

  function renderPresets() {
    presetsCountSpan.textContent = currentPresets.length;
    presetsGrid.innerHTML = '';

    currentPresets.forEach(preset => {
      const card = document.createElement('div');
      card.className = 'preset-card';

      const thumbUrl = preset.largeImage || 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=128&auto=format&fit=crop&q=80';

      card.innerHTML = `
        <div class="preset-header">
          <img src="${thumbUrl}" alt="Thumbnail" class="preset-thumb">
          <div class="preset-title-wrap">
            <div class="preset-title">${escapeHtml(preset.name)}</div>
            <div class="preset-meta">${escapeHtml(preset.details || 'No details')}</div>
          </div>
        </div>
        <div class="preset-actions">
          <button class="btn btn-primary btn-sm btn-apply-p" data-id="${preset.id}">Apply</button>
          <button class="btn btn-secondary btn-sm btn-edit-p" data-id="${preset.id}">Edit</button>
          <button class="btn btn-danger btn-sm btn-del-p" data-id="${preset.id}">Delete</button>
        </div>
      `;

      card.querySelector('.btn-apply-p').addEventListener('click', () => applyPresetById(preset.id));
      card.querySelector('.btn-edit-p').addEventListener('click', () => {
        loadPresetToForm(preset);
        // Switch to editor tab
        tabBtns[0].click();
      });
      card.querySelector('.btn-del-p').addEventListener('click', () => deletePresetById(preset.id));

      presetsGrid.appendChild(card);
    });
  }

  function renderCyclerList() {
    cyclerPresetSelection.innerHTML = '';
    currentPresets.forEach(p => {
      const label = document.createElement('label');
      label.className = 'checkbox-label';
      label.innerHTML = `
        <input type="checkbox" value="${p.id}" checked>
        <span>${escapeHtml(p.name)}</span>
      `;
      cyclerPresetSelection.appendChild(label);
    });
  }

  function loadPresetToForm(p) {
    if (p.clientId) clientIdInput.value = p.clientId;
    detailsInput.value = p.details || '';
    stateInput.value = p.state || '';
    largeImageInput.value = p.largeImage || '';
    largeTextInput.value = p.largeText || '';
    smallImageInput.value = p.smallImage || '';
    smallTextInput.value = p.smallText || '';

    if (Array.isArray(p.buttons) && p.buttons.length > 0) {
      btn1LabelInput.value = p.buttons[0]?.label || '';
      btn1UrlInput.value = p.buttons[0]?.url || '';
      btn2LabelInput.value = p.buttons[1]?.label || '';
      btn2UrlInput.value = p.buttons[1]?.url || '';
    } else {
      btn1LabelInput.value = '';
      btn1UrlInput.value = '';
      btn2LabelInput.value = '';
      btn2UrlInput.value = '';
    }

    startTime = Date.now();
    endTime = null;
    updatePreview();
  }

  async function applyPresetById(id) {
    try {
      const res = await fetch(`/api/presets/${id}/apply`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        appendLog(`Preset "${data.preset?.name || id}" applied successfully!`, 'success');
      } else {
        appendLog(`Failed to apply preset: ${data.error}`, 'error');
      }
    } catch (err) {
      appendLog(`Error applying preset: ${err.message}`, 'error');
    }
  }

  async function deletePresetById(id) {
    if (!confirm('Are you sure you want to delete this preset?')) return;
    try {
      const res = await fetch(`/api/presets/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        appendLog(`Preset deleted.`, 'info');
        loadPresets();
      }
    } catch (err) {
      appendLog(`Error deleting preset: ${err.message}`, 'error');
    }
  }

  // --- Connect Quick Button ---
  btnQuickConnect.addEventListener('click', async () => {
    const clientId = clientIdInput.value.trim();
    if (!clientId) {
      alert('Please enter a Client ID');
      return;
    }
    appendLog(`Connecting to Discord IPC with Client ID: ${clientId}...`, 'info');
    try {
      const res = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId })
      });
      const data = await res.json();
      if (data.success) {
        appendLog(data.message, data.mock ? 'warning' : 'success');
        handleStatusUpdate(data.status);
      } else {
        appendLog(`Connect failed: ${data.error}`, 'error');
      }
    } catch (err) {
      appendLog(`Connect error: ${err.message}`, 'error');
    }
  });

  // --- Submit Presence Form ---
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const clientId = clientIdInput.value.trim();
    if (!clientId) {
      alert('Application Client ID is required');
      return;
    }

    const payload = {
      clientId,
      details: detailsInput.value.trim(),
      state: stateInput.value.trim(),
      largeImage: largeImageInput.value.trim(),
      largeText: largeTextInput.value.trim(),
      smallImage: smallImageInput.value.trim(),
      smallText: smallTextInput.value.trim(),
      startTimestamp: startTime ? startTime : undefined,
      endTimestamp: endTime ? endTime : undefined,
      buttons: []
    };

    if (btn1LabelInput.value.trim() && btn1UrlInput.value.trim()) {
      payload.buttons.push({ label: btn1LabelInput.value.trim(), url: btn1UrlInput.value.trim() });
    }
    if (btn2LabelInput.value.trim() && btn2UrlInput.value.trim()) {
      payload.buttons.push({ label: btn2LabelInput.value.trim(), url: btn2UrlInput.value.trim() });
    }

    try {
      const res = await fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        appendLog('Rich Presence successfully pushed!', data.mock ? 'warning' : 'success');
      } else {
        appendLog(`Failed to set presence: ${data.error}`, 'error');
      }
    } catch (err) {
      appendLog(`Error setting presence: ${err.message}`, 'error');
    }
  });

  // --- Save as Preset Button ---
  btnSaveAsPreset.addEventListener('click', async () => {
    const name = prompt('Enter a name for this preset:');
    if (!name) return;

    const payload = {
      name,
      clientId: clientIdInput.value.trim(),
      details: detailsInput.value.trim(),
      state: stateInput.value.trim(),
      largeImage: largeImageInput.value.trim(),
      largeText: largeTextInput.value.trim(),
      smallImage: smallImageInput.value.trim(),
      smallText: smallTextInput.value.trim(),
      startTimestamp: !!startTime,
      buttons: []
    };

    if (btn1LabelInput.value.trim() && btn1UrlInput.value.trim()) {
      payload.buttons.push({ label: btn1LabelInput.value.trim(), url: btn1UrlInput.value.trim() });
    }
    if (btn2LabelInput.value.trim() && btn2UrlInput.value.trim()) {
      payload.buttons.push({ label: btn2LabelInput.value.trim(), url: btn2UrlInput.value.trim() });
    }

    try {
      const res = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        appendLog(`Preset "${name}" saved!`, 'success');
        loadPresets();
      }
    } catch (err) {
      appendLog(`Failed to save preset: ${err.message}`, 'error');
    }
  });

  // --- Clear Presence Button ---
  btnClearPresence.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/presence', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        appendLog('Presence cleared.', 'info');
      }
    } catch (err) {
      appendLog(`Error clearing presence: ${err.message}`, 'error');
    }
  });

  btnRefreshPresets.addEventListener('click', loadPresets);

  // --- Cycler Buttons ---
  btnStartCycler.addEventListener('click', async () => {
    const checked = Array.from(cyclerPresetSelection.querySelectorAll('input:checked')).map(i => i.value);
    if (checked.length === 0) {
      alert('Select at least one preset to cycle through.');
      return;
    }
    const intervalSeconds = parseInt(cyclerIntervalInput.value, 10) || 30;

    try {
      const res = await fetch('/api/cycler/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presetIds: checked, intervalSeconds })
      });
      const data = await res.json();
      if (data.success) {
        appendLog(`Cycler started: ${checked.length} presets rotating every ${intervalSeconds}s.`, 'success');
        btnStartCycler.disabled = true;
        btnStopCycler.disabled = false;
      }
    } catch (err) {
      appendLog(`Error starting cycler: ${err.message}`, 'error');
    }
  });

  btnStopCycler.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/cycler/stop', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        appendLog('Status cycler stopped.', 'info');
        btnStartCycler.disabled = false;
        btnStopCycler.disabled = true;
      }
    } catch (err) {
      appendLog(`Error stopping cycler: ${err.message}`, 'error');
    }
  });

  // Initialize
  loadPresets();
  // Load first preset into form as initial preview
  setTimeout(() => {
    if (currentPresets.length > 0) {
      loadPresetToForm(currentPresets[0]);
    } else {
      updatePreview();
    }
  }, 100);
});
