const API_URL = (window.STATS_CONFIG && window.STATS_CONFIG.apiUrl) || '/api';
let selectedProject = null;
let selectedProjectName = '';
let selectedProjectType = 'landing';
let selectedChartMetric = 'events';
let loadedEvents = [];
let eventsTable = null;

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
  document.querySelectorAll('#dateRangeSeg button[value]').forEach(b => {
    b.setAttribute('aria-pressed', String(Number(b.value) === days));
  });
}

function initAuthHandlers() {
  document.getElementById('auth-mode-tabs')?.addEventListener('seg', (e) => {
    if (e.detail) setAuthMode(e.detail);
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
  if (eventsTable) eventsTable.setData([]);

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
    if (eventsTable) eventsTable.setData([]);
  }
}

function updateRecentEventsCount() {
  const countBadge = document.getElementById('recentEventsCount');
  if (countBadge && eventsTable) {
    countBadge.textContent = String(eventsTable.view().length);
  }
}

function renderEventsTable(events) {
  if (!eventsTable) return;
  eventsTable.setData(events);
  updateRecentEventsCount();
}

document.addEventListener('DOMContentLoaded', () => {
  setDateRangeDays(7);
  initAuthHandlers();

  eventsTable = new DS.DataTable('#eventsTableShell', {
    key: 'sk',
    data: [],
    pageSize: 25,
    sort: { key: 'sk', dir: 'descending' },
    search: (r) => [r.event_type, r.path, r.utm_source, r.utm_campaign, r.screen, r.country].join(' '),
    cols: [
      {
        key: 'sk',
        label: 'Time',
        head: true,
        mono: true,
        type: 'num',
        sv: (r) => parseInt(r.sk, 10) || 0,
        render: (r) => `<span class="t-mid">${DS.esc(new Date(parseInt(r.sk, 10)).toLocaleString())}</span>`,
      },
      {
        key: 'event_type',
        label: 'Event',
        render: (r) => `<span class="badge b-ac">${DS.esc(r.event_type)}</span>`,
      },
      {
        key: 'path',
        label: 'Path',
        mono: true,
        render: (r) => DS.esc(r.path),
      },
      {
        key: 'source',
        label: 'Source',
        mono: true,
        sv: (r) => (r.utm_source ? `${r.utm_source}/${r.utm_medium}` : '-'),
        render: (r) => `<span class="t-mid">${DS.esc(r.utm_source ? `${r.utm_source}/${r.utm_medium}` : '-')}</span>`,
      },
      {
        key: 'country',
        label: 'Country',
        mono: true,
        sv: (r) => r.country || 'XX',
        render: (r) => DS.esc(r.country || 'XX'),
      },
      {
        key: 'screen',
        label: 'Screen',
        mono: true,
        sv: (r) => r.screen || '-',
        render: (r) => `<span class="t-mid">${DS.esc(r.screen || '-')}</span>`,
      },
    ],
  });

  DS.columnMenu(DS.$('#events-cols-menu'), eventsTable);

  document.getElementById('btn-logout')?.addEventListener('click', () => logout(true));
  document.getElementById('btn-refresh')?.addEventListener('click', () => loadData());
  document.getElementById('btn-retry')?.addEventListener('click', () => loadData());

  document.getElementById('dateRangeSeg')?.addEventListener('seg', (e) => {
    setDateRangeDays(Number(e.detail));
    loadData();
  });

  document.getElementById('chartMetricSelect')?.addEventListener('change', (e) => {
    selectedChartMetric = e.target.value;
    renderChart();
  });

  document.getElementById('recentEventsFilter')?.addEventListener('input', DS.debounce((e) => {
    if (!eventsTable) return;
    eventsTable.search(e.target.value.trim().toLowerCase());
    updateRecentEventsCount();
  }, 120));

  document.getElementById('btn-export-events')?.addEventListener('click', () => {
    if (!eventsTable) return;
    const rows = eventsTable.view();
    const csv = DS.toCSV(rows, eventsTable.cols);
    const slug = (selectedProject || 'events').replace(/[^a-zA-Z0-9_-]/g, '_');
    DS.download(`${slug}-events.csv`, csv, 'text/csv;charset=utf-8');
    DS.toast(`Exported ${rows.length} events`, 'ok');
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (loadedEvents.length) {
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
