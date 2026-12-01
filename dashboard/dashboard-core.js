const API_URL = (window.STATS_CONFIG && window.STATS_CONFIG.apiUrl) || '/api';
let selectedProject = null;
let selectedProjectName = '';
let selectedProjectType = 'landing';
let selectedChartMetric = 'events';
let loadedEvents = [];

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function setAuthMessage(msg, isOk = false) {
  const el = document.getElementById('auth-msg');
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.textContent = '';
    el.classList.remove('is-ok');
    return;
  }
  el.textContent = msg;
  el.classList.toggle('is-ok', isOk);
  el.hidden = false;
}

function setAuthMode(mode) {
  setAuthMessage('');
  document.querySelectorAll('#auth-mode-tabs button').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
  });
  ['login', 'register', 'confirm', 'forgot'].forEach(m => {
    const form = document.getElementById(`form-${m}`);
    if (form) form.hidden = m !== mode;
  });
  const titles = {
    login: 'SIGN IN // COGNITO',
    register: 'REGISTER // COGNITO',
    confirm: 'CONFIRM EMAIL // COGNITO',
    forgot: 'RESET PASSWORD // COGNITO',
  };
  const titleEl = document.getElementById('auth-panel-title');
  if (titleEl) titleEl.textContent = titles[mode] || 'AUTH';
}

window.showAuthView = function showAuthView() {
  document.getElementById('auth-view').hidden = false;
  document.getElementById('dashboard-view').hidden = true;
  document.getElementById('header-auth-actions').hidden = true;
  const badge = document.getElementById('projectTypeIndicator');
  if (badge) badge.hidden = true;
  setAuthMode('login');
};

window.showDashboardView = function showDashboardView() {
  document.getElementById('auth-view').hidden = true;
  document.getElementById('dashboard-view').hidden = false;
  document.getElementById('header-auth-actions').hidden = false;
  loadProjects();
};

function setDateRangeDays(days) {
  const end = new Date();
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const startEl = document.getElementById('startDate');
  const endEl = document.getElementById('endDate');
  if (startEl) startEl.value = start.toISOString().split('T')[0];
  if (endEl) endEl.value = end.toISOString().split('T')[0];
  document.querySelectorAll('[data-range]').forEach(b => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.range) === days));
  });
}

function initAuthHandlers() {
  document.getElementById('auth-mode-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (btn) setAuthMode(btn.dataset.mode);
  });

  document.getElementById('form-login')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthMessage('');
    try {
      await login(
        document.getElementById('login-email').value.trim(),
        document.getElementById('login-pass').value
      );
      window.showDashboardView();
    } catch (err) {
      setAuthMessage(err.message);
    }
  });

  document.getElementById('form-register')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthMessage('');
    const email = document.getElementById('reg-email').value.trim();
    const pass = document.getElementById('reg-pass').value;
    try {
      await register(email, pass);
      document.getElementById('conf-email').value = email;
      setAuthMode('confirm');
      setAuthMessage('Verification code sent to your email.', true);
    } catch (err) {
      setAuthMessage(err.message);
    }
  });

  document.getElementById('form-confirm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthMessage('');
    try {
      await confirmSignUp(
        document.getElementById('conf-email').value.trim(),
        document.getElementById('conf-code').value.trim()
      );
      setAuthMode('login');
      setAuthMessage('Email confirmed. You can now sign in.', true);
    } catch (err) {
      setAuthMessage(err.message);
    }
  });

  let forgotStep = 1;
  document.getElementById('form-forgot')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthMessage('');
    const email = document.getElementById('forg-email').value.trim();
    try {
      if (forgotStep === 1) {
        await forgotPassword(email);
        document.getElementById('forg-code-wrap').hidden = false;
        document.getElementById('forg-pass-wrap').hidden = false;
        document.getElementById('forg-submit').textContent = 'Confirm New Password';
        forgotStep = 2;
        setAuthMessage('Reset code sent to your email.', true);
      } else {
        await confirmPassword(
          email,
          document.getElementById('forg-code').value.trim(),
          document.getElementById('forg-pass').value
        );
        forgotStep = 1;
        document.getElementById('forg-code-wrap').hidden = true;
        document.getElementById('forg-pass-wrap').hidden = true;
        document.getElementById('forg-submit').textContent = 'Send Reset Code';
        setAuthMode('login');
        setAuthMessage('Password updated. Sign in with your new password.', true);
      }
    } catch (err) {
      setAuthMessage(err.message);
    }
  });
}

function showDashError(msg) {
  const box = document.getElementById('dash-error');
  const txt = document.getElementById('dash-error-msg');
  if (!box || !txt) return;
  if (!msg) {
    box.hidden = true;
    txt.textContent = '';
    return;
  }
  txt.textContent = msg;
  box.hidden = false;
}

async function loadData() {
  if (!selectedProject) return;
  const startDate = document.getElementById('startDate').value;
  const endDate = document.getElementById('endDate').value;
  showDashError('');

  document.querySelectorAll('.dashboard-section').forEach(s => { s.style.display = ''; });
  document.getElementById('eventsTable').innerHTML = '<div class="empty-state">Loading events…</div>';

  try {
    const res = await authFetch(`${API_URL}/query?project_id=${encodeURIComponent(selectedProject)}&start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    loadedEvents = data.events || [];
    window.chartData = loadedEvents;

    try { renderMetrics(loadedEvents, startDate, endDate); } catch (e) { console.error(e); }
    try { renderChart(); } catch (e) { console.error(e); }
    try { renderAllCharts(loadedEvents, startDate, endDate); } catch (e) { console.error(e); }
    try { renderAllTables(loadedEvents); } catch (e) { console.error(e); }
    try { renderNavigationAnalysis(loadedEvents); } catch (e) { console.error(e); }
    try { renderEventsTable(loadedEvents); } catch (e) { console.error(e); }
  } catch (err) {
    showDashError(`Failed to load analytics: ${err.message}`);
    document.getElementById('eventsTable').innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

function renderEventsTable(events) {
  const container = document.getElementById('eventsTable');
  const countBadge = document.getElementById('recentEventsCount');
  const filterVal = (document.getElementById('recentEventsFilter')?.value || '').trim().toLowerCase();

  const filtered = filterVal
    ? events.filter(e => [e.event_type, e.path, e.utm_source, e.utm_campaign, e.screen, e.country].some(v => String(v || '').toLowerCase().includes(filterVal)))
    : events;

  if (countBadge) countBadge.textContent = String(filtered.length);

  if (filtered.length === 0) {
    container.innerHTML = '<div class="empty-state">No events found for this date range.</div>';
    return;
  }

  const sorted = [...filtered].sort((a, b) => parseInt(b.sk, 10) - parseInt(a.sk, 10));
  const perPage = 25;
  let currentPage = 1;

  function draw() {
    const start = (currentPage - 1) * perPage;
    const page = sorted.slice(start, start + perPage);
    const totalPages = Math.max(1, Math.ceil(sorted.length / perPage));
    container.innerHTML = `
      <div class="tbl-wrap" data-density="compact">
        <table class="dt">
          <thead>
            <tr>
              <th>Time</th>
              <th>Event</th>
              <th>Path</th>
              <th>Source</th>
              <th>Country</th>
              <th>Screen</th>
            </tr>
          </thead>
          <tbody>
            ${page.map(e => `
              <tr>
                <td class="m t-mid">${escapeHtml(new Date(parseInt(e.sk, 10)).toLocaleString())}</td>
                <td><span class="badge b-ac">${escapeHtml(e.event_type)}</span></td>
                <td class="m">${escapeHtml(e.path)}</td>
                <td class="m t-mid">${escapeHtml(e.utm_source ? `${e.utm_source}/${e.utm_medium}` : '-')}</td>
                <td class="m">${escapeHtml(e.country || 'XX')}</td>
                <td class="m t-mid">${escapeHtml(e.screen || '-')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="pagination">
        <button type="button" class="btn btn-xs" id="ev-prev" ${currentPage === 1 ? 'disabled' : ''}>Prev</button>
        <span>Page ${currentPage} / ${totalPages}</span>
        <button type="button" class="btn btn-xs" id="ev-next" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>
      </div>
    `;
    container.querySelector('#ev-prev')?.addEventListener('click', () => { currentPage--; draw(); });
    container.querySelector('#ev-next')?.addEventListener('click', () => { currentPage++; draw(); });
  }
  draw();
}

document.addEventListener('DOMContentLoaded', () => {
  setDateRangeDays(7);
  initAuthHandlers();

  document.getElementById('btn-logout')?.addEventListener('click', () => logout(true));
  document.getElementById('btn-refresh')?.addEventListener('click', () => loadData());
  document.getElementById('btn-retry')?.addEventListener('click', () => loadData());

  document.querySelectorAll('[data-range]').forEach(btn => {
    btn.addEventListener('click', () => {
      setDateRangeDays(Number(btn.dataset.range));
      loadData();
    });
  });

  document.getElementById('chartMetricSelect')?.addEventListener('change', (e) => {
    selectedChartMetric = e.target.value;
    renderChart();
  });

  document.getElementById('recentEventsFilter')?.addEventListener('input', () => {
    renderEventsTable(loadedEvents);
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (loadedEvents.length) {
        renderChart();
        renderAllCharts(loadedEvents, document.getElementById('startDate').value, document.getElementById('endDate').value);
      }
    }, 150);
  });

  if (isAuthenticated()) {
    window.showDashboardView();
  } else {
    window.showAuthView();
  }
});
