function setNavPanelVisible(id, visible) {
  const el = document.getElementById(id);
  if (el) el.style.display = visible ? '' : 'none';
}

function renderNavigationAnalysis(events) {
  const section = document.getElementById('navigationSection');
  if (selectedProjectType === 'landing') {
    if (section) section.style.display = 'none';
    return;
  }
  if (section) section.style.display = '';

  if (selectedProjectType === 'webapp') {
    setNavPanelVisible('panel-navigationPaths', true);
    setNavPanelVisible('panel-pathFlow', true);
    setNavPanelVisible('panel-dropOffPoints', true);
    setNavPanelVisible('panel-backButton', false);
    renderNavigationPaths(events);
    renderPathFlow(events);
    renderDropOffPoints(events);
    return;
  }

  setNavPanelVisible('panel-navigationPaths', true);
  setNavPanelVisible('panel-pathFlow', true);
  setNavPanelVisible('panel-dropOffPoints', true);
  setNavPanelVisible('panel-backButton', true);
  renderNavigationPaths(events);
  renderPathFlow(events);
  renderDropOffPoints(events);
  renderBackButtonUsage(events);
}

function renderNavigationPaths(events) {
  const container = document.getElementById('navigationPathsTable');
  if (!container) return;

  const sessions = {};
  events.filter(e => e.event_type === 'pageview').forEach(e => {
    if (!e.session_id) return;
    if (!sessions[e.session_id]) sessions[e.session_id] = [];
    sessions[e.session_id].push({ path: e.path, timestamp: parseInt(e.sk, 10) });
  });

  const pathSequences = {};
  Object.values(sessions).forEach(session => {
    session.sort((a, b) => a.timestamp - b.timestamp);
    if (session.length < 2) return;
    const seq = session.slice(0, 5).map(p => p.path).join(' → ');
    pathSequences[seq] = (pathSequences[seq] || 0) + 1;
  });

  const sorted = Object.entries(pathSequences).sort((a, b) => b[1] - a[1]).slice(0, 20);
  if (!sorted.length) {
    container.innerHTML = '<div class="empty-state">No navigation paths found.</div>';
    return;
  }

  const totalSessions = Object.keys(sessions).length || 1;
  container.innerHTML = `
    <table class="dt" data-density="compact">
      <thead><tr><th>Navigation Path</th><th class="r" style="width:68px">Sessions</th><th class="r" style="width:60px">Share</th><th class="r" style="width:52px">Steps</th></tr></thead>
      <tbody>
        ${sorted.map(([path, count]) => `
          <tr>
            <td class="m" title="${DS.esc(path)}">${DS.esc(path)}</td>
            <td class="r m">${count}</td>
            <td class="r m">${((count / totalSessions) * 100).toFixed(1)}%</td>
            <td class="r m">${path.split(' → ').length}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function renderPathFlow(events) {
  const container = document.getElementById('pathFlowChart');
  if (!container) return;

  const transitions = {};
  events.filter(e => e.event_type === 'pageview' && e.prev_path).forEach(e => {
    const k = `${e.prev_path}|||${e.path}`;
    transitions[k] = (transitions[k] || 0) + 1;
  });

  const sorted = Object.entries(transitions).sort((a, b) => b[1] - a[1]).slice(0, 15);
  if (!sorted.length) {
    container.innerHTML = '<div class="empty-state">No path flow data available.</div>';
    return;
  }

  const maxFlow = sorted[0][1] || 1;
  container.innerHTML = `
    <div class="flow-list">
      ${sorted.map(([key, count]) => {
        const [from, to] = key.split('|||');
        const pct = Math.max(8, (count / maxFlow) * 100).toFixed(1);
        return `
          <div class="flow-row">
            <span class="flow-path" title="${DS.esc(from)}">${DS.esc(from)}</span>
            <div class="meter"><span style="--v:${pct}%"></span></div>
            <span class="flow-path" title="${DS.esc(to)}">${DS.esc(to)}</span>
            <span class="flow-cnt">${count}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderDropOffPoints(events) {
  const container = document.getElementById('dropOffPointsTable');
  if (!container) return;

  const sessions = {};
  events.filter(e => e.event_type === 'pageview').forEach(e => {
    if (!e.session_id) return;
    if (!sessions[e.session_id]) sessions[e.session_id] = [];
    sessions[e.session_id].push({ path: e.path, timestamp: parseInt(e.sk, 10) });
  });

  const exitPages = {};
  const pageDepths = {};
  Object.values(sessions).forEach(session => {
    if (!session.length) return;
    session.sort((a, b) => a.timestamp - b.timestamp);
    const exitPage = session[session.length - 1].path;
    exitPages[exitPage] = (exitPages[exitPage] || 0) + 1;
    if (!pageDepths[exitPage]) pageDepths[exitPage] = [];
    pageDepths[exitPage].push(session.length);
  });

  const pageViews = {};
  events.filter(e => e.event_type === 'pageview').forEach(e => {
    pageViews[e.path] = (pageViews[e.path] || 0) + 1;
  });

  const sorted = Object.entries(exitPages).map(([path, exits]) => {
    const views = pageViews[path] || exits;
    const exitRate = (exits / views) * 100;
    const avgDepth = pageDepths[path].reduce((a, b) => a + b, 0) / pageDepths[path].length;
    return { path, exits, views, exitRate, avgDepth };
  }).sort((a, b) => b.exitRate - a.exitRate).slice(0, 15);

  if (!sorted.length) {
    container.innerHTML = '<div class="empty-state">No drop-off data available.</div>';
    return;
  }

  container.innerHTML = `
    <table class="dt" data-density="compact">
      <thead><tr><th>Page</th><th class="r" style="width:50px">Exits</th><th class="r" style="width:50px">Views</th><th class="r" style="width:68px">Exit Rate</th><th class="r" style="width:50px">Depth</th><th class="r" style="width:54px">Risk</th></tr></thead>
      <tbody>
        ${sorted.map(item => {
          const badge = item.exitRate > 70 ? ['b-er', 'High'] : item.exitRate > 40 ? ['b-wn', 'Med'] : ['b-ok', 'Low'];
          return `
            <tr>
              <td class="m" title="${DS.esc(item.path)}">${DS.esc(item.path)}</td>
              <td class="r m">${item.exits}</td>
              <td class="r m">${item.views}</td>
              <td class="r m">${item.exitRate.toFixed(1)}%</td>
              <td class="r m">${item.avgDepth.toFixed(1)}</td>
              <td class="r"><span class="badge ${badge[0]}">${badge[1]}</span></td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
}

function renderBackButtonUsage(events) {
  const container = document.getElementById('backButtonChart');
  if (!container) return;

  const sessions = {};
  events.filter(e => e.event_type === 'pageview').forEach(e => {
    if (!e.session_id) return;
    if (!sessions[e.session_id]) sessions[e.session_id] = [];
    sessions[e.session_id].push({ path: e.path, timestamp: parseInt(e.sk, 10) });
  });

  let totalNavs = 0;
  let backCount = 0;
  const backPages = {};
  Object.values(sessions).forEach(session => {
    session.sort((a, b) => a.timestamp - b.timestamp);
    const history = [];
    session.forEach((p, idx) => {
      if (idx === 0) { history.push(p.path); return; }
      totalNavs++;
      const prevIdx = history.lastIndexOf(p.path);
      if (prevIdx !== -1 && prevIdx < history.length - 1) {
        backCount++;
        backPages[p.path] = (backPages[p.path] || 0) + 1;
      }
      history.push(p.path);
    });
  });

  const backRate = totalNavs > 0 ? ((backCount / totalNavs) * 100).toFixed(1) : '0.0';
  const sorted = Object.entries(backPages).sort((a, b) => b[1] - a[1]).slice(0, 10);

  container.innerHTML = `
    <div class="panel-b" style="border-bottom:1px solid var(--ln);display:flex;justify-content:space-between;align-items:center;">
      <span class="t-label">Back Button Rate</span>
      <span class="mono" style="font-weight:600;">${backRate}% (${backCount}/${totalNavs})</span>
    </div>
    ${sorted.length ? `
      <table class="dt" data-density="compact">
        <thead><tr><th>Page</th><th class="r" style="width:68px">Returns</th><th class="r" style="width:60px">Share</th></tr></thead>
        <tbody>
          ${sorted.map(([path, count]) => `
            <tr>
              <td class="m" title="${DS.esc(path)}">${DS.esc(path)}</td>
              <td class="r m">${count}</td>
              <td class="r m">${((count / (backCount || 1)) * 100).toFixed(1)}%</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : '<div class="empty-state">No back button usage detected.</div>'}
  `;
}
