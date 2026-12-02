function setPanelVisible(id, visible) {
  const el = document.getElementById(id);
  if (el) el.style.display = visible ? '' : 'none';
}

function setPanelTitle(id, title) {
  const el = document.getElementById(id);
  if (el) el.textContent = title;
}

function renderDistBars(container, entries, colorVar = 'var(--ac)') {
  if (!container) return;
  if (!entries.length) {
    container.innerHTML = '<div class="empty-state">No data available.</div>';
    return;
  }
  const max = Math.max(1, ...entries.map(([, v]) => v));
  const total = entries.reduce((s, [, v]) => s + v, 0);
  container.innerHTML = `
    <div class="dist-list">
      ${entries.map(([label, val]) => {
        const barPct = val > 0 ? Math.max(4, (val / max) * 100).toFixed(1) : '0';
        const sharePct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
        return `
          <div class="dist-row">
            <span class="mono dist-lbl">${DS.esc(label)}</span>
            <div class="meter-l">
              <div class="meter" style="--c:${colorVar}"><span style="--v:${barPct}%"></span></div>
              <span class="mono dist-cnt">${val} (${sharePct}%)</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderChart() {
  const metric = selectedChartMetric;
  const data = window.chartData || [];
  const container = document.getElementById('eventsChart');
  if (!container) return;

  if (!data.length) {
    container.innerHTML = '<div class="empty-state">No data available for this range.</div>';
    return;
  }

  const startEl = document.getElementById('startDate');
  const endEl = document.getElementById('endDate');
  const startDate = new Date(startEl.value);
  const endDate = new Date(endEl.value);
  const byDate = {};

  for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().split('T')[0];
    byDate[k] = { events: 0, users: new Set(), pageviews: 0, sessions: new Set(), engagements: [], durations: [] };
  }

  data.forEach(e => {
    const date = new Date(parseInt(e.sk, 10)).toISOString().split('T')[0];
    if (!byDate[date]) return;
    byDate[date].events++;
    if (e.visitor_id) byDate[date].users.add(e.visitor_id);
    if (e.event_type === 'pageview') byDate[date].pageviews++;
    if (e.session_id) byDate[date].sessions.add(e.session_id);
    if (e.event_type === 'engagement' && parseInt(e.engagement_rate, 10) > 0) {
      byDate[date].engagements.push(parseInt(e.engagement_rate, 10));
    }
    if (e.event_type === 'session_end' && parseInt(e.session_duration, 10) > 0) {
      byDate[date].durations.push(parseInt(e.session_duration, 10));
    }
  });

  const dates = Object.keys(byDate).sort();
  if (!dates.length) {
    container.innerHTML = '<div class="empty-state">No data available for this range.</div>';
    return;
  }

  const userCounts = dates.map(d => byDate[d].users.size);
  let title, fmt, series;
  switch (metric) {
    case 'users':
      title = 'Active Users Over Time';
      fmt = DS.fmt.int;
      series = [{ name: 'Active Users', color: 'var(--ac)', values: userCounts }];
      break;
    case 'pageviews':
      title = 'Pageviews Over Time';
      fmt = DS.fmt.int;
      series = [
        { name: 'Pageviews', color: 'var(--ac)', values: dates.map(d => byDate[d].pageviews) },
        { name: 'Active Users', color: 'var(--ok)', values: userCounts },
      ];
      break;
    case 'sessions':
      title = 'Sessions Over Time';
      fmt = DS.fmt.int;
      series = [{ name: 'Sessions', color: 'var(--ac)', values: dates.map(d => byDate[d].sessions.size) }];
      break;
    case 'engagement':
      title = 'Engagement Rate Over Time';
      fmt = (v) => `${Math.round(v)}%`;
      series = [{
        name: 'Engagement %',
        color: 'var(--ok)',
        values: dates.map(d => {
          const a = byDate[d].engagements;
          return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
        }),
      }];
      break;
    case 'duration':
      title = 'Avg Session Duration Over Time';
      fmt = (v) => { const s = Math.round(v); return `${Math.floor(s / 60)}m ${s % 60}s`; };
      series = [{
        name: 'Duration',
        color: 'var(--ok)',
        values: dates.map(d => {
          const a = byDate[d].durations;
          return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
        }),
      }];
      break;
    default:
      title = 'Events Over Time';
      fmt = DS.fmt.int;
      series = [
        { name: 'Events', color: 'var(--ac)', values: dates.map(d => byDate[d].events) },
        { name: 'Active Users', color: 'var(--ok)', values: userCounts },
      ];
  }

  document.getElementById('chartTitle').textContent = title;
  const legendEl = document.getElementById('chartLegend');
  if (legendEl) {
    legendEl.innerHTML = series.map(s => `<span style="--c:${s.color}">${DS.esc(s.name)}</span>`).join('');
  }

  new DS.Chart(container, {
    series,
    ticks: 4,
    fmt,
    area: true,
    label: (i) => dates[i] || '',
  });
}

function renderAllCharts(events, startDate, endDate) {
  if (selectedProjectType === 'landing') {
    setPanelVisible('panel-newVsReturning', false);
    setPanelVisible('panel-userGrowth', false);
    setPanelVisible('panel-trafficSources', true);
    setPanelVisible('panel-sessionDuration', true);
    setPanelVisible('panel-timeOnPage', true);
    setPanelVisible('panel-scrollDepth', true);
    setPanelTitle('title-trafficSources', 'Traffic Sources');
    setPanelTitle('title-sessionDuration', 'Session Duration');
    setPanelTitle('title-timeOnPage', 'Time on Page');
    renderTrafficSourcesChart(events);
    renderSessionDurationChart(events);
    renderTimeOnPageChart(events);
    renderScrollDepthChart(events);
  } else if (selectedProjectType === 'webapp') {
    setPanelVisible('panel-newVsReturning', true);
    setPanelVisible('panel-userGrowth', true);
    setPanelVisible('panel-trafficSources', false);
    setPanelVisible('panel-sessionDuration', false);
    setPanelVisible('panel-timeOnPage', false);
    setPanelVisible('panel-scrollDepth', false);
    renderNewVsReturningChart(events);
    renderUserGrowthChart(events, startDate, endDate);
  } else {
    setPanelVisible('panel-newVsReturning', true);
    setPanelVisible('panel-userGrowth', true);
    setPanelVisible('panel-trafficSources', true);
    setPanelVisible('panel-sessionDuration', true);
    setPanelVisible('panel-timeOnPage', false);
    setPanelVisible('panel-scrollDepth', false);
    setPanelTitle('title-trafficSources', 'Traffic Sources');
    setPanelTitle('title-sessionDuration', 'Session Duration');
    renderNewVsReturningChart(events);
    renderUserGrowthChart(events, startDate, endDate);
    renderTrafficSourcesChart(events);
    renderSessionDurationChart(events);
  }
}

function renderNewVsReturningChart(events) {
  const container = document.getElementById('newVsReturningChart');
  const newUsers = new Set();
  const retUsers = new Set();
  events.forEach(e => {
    if (e.event_type === 'pageview' && e.visitor_id) {
      if (e.is_returning) retUsers.add(e.visitor_id);
      else newUsers.add(e.visitor_id);
    }
  });
  const total = newUsers.size + retUsers.size;
  if (!total) {
    container.innerHTML = '<div class="empty-state">No user data available.</div>';
    return;
  }
  const newPct = ((newUsers.size / total) * 100).toFixed(1);
  const retPct = ((retUsers.size / total) * 100).toFixed(1);
  container.innerHTML = `
    <div class="dist-split">
      <div class="dist-split-head"><span>New Visitors</span><span class="mono">${newUsers.size} (${newPct}%)</span></div>
      <div class="meter ok"><span style="--v:${newPct}%"></span></div>
      <div class="dist-split-head"><span>Returning Visitors</span><span class="mono">${retUsers.size} (${retPct}%)</span></div>
      <div class="meter"><span style="--v:${retPct}%"></span></div>
    </div>
  `;
}

function renderUserGrowthChart(events, startDate, endDate) {
  const container = document.getElementById('userGrowthChart');
  if (!container) return;
  const byDate = {};
  for (let d = new Date(startDate); d <= new Date(endDate); d.setUTCDate(d.getUTCDate() + 1)) {
    byDate[d.toISOString().split('T')[0]] = { new: new Set(), ret: new Set() };
  }
  events.forEach(e => {
    if (e.event_type === 'pageview' && e.visitor_id) {
      const k = new Date(parseInt(e.sk, 10)).toISOString().split('T')[0];
      if (byDate[k]) {
        if (e.is_returning) byDate[k].ret.add(e.visitor_id);
        else byDate[k].new.add(e.visitor_id);
      }
    }
  });
  const dates = Object.keys(byDate).sort();
  if (!dates.length) {
    container.innerHTML = '<div class="empty-state">No growth data available.</div>';
    return;
  }
  new DS.Chart(container, {
    series: [
      { name: 'New', color: 'var(--ok)', values: dates.map(d => byDate[d].new.size) },
      { name: 'Returning', color: 'var(--ac)', values: dates.map(d => byDate[d].ret.size) },
    ],
    ticks: 4,
    fmt: DS.fmt.int,
    area: true,
    label: (i) => dates[i] || '',
  });
}

function renderTrafficSourcesChart(events) {
  const container = document.getElementById('trafficSourcesChart');
  const counts = {};
  events.forEach(e => { if (e.utm_source) counts[e.utm_source] = (counts[e.utm_source] || 0) + 1; });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (!sorted.length) {
    container.innerHTML = '<div class="empty-state">No traffic source data available.</div>';
    return;
  }
  const total = sorted.reduce((s, [, c]) => s + c, 0);
  container.innerHTML = `
    <div class="dist-list">
      ${sorted.map(([src, cnt]) => {
        const pct = ((cnt / total) * 100).toFixed(1);
        return `
          <div class="dist-row dist-row-wide">
            <span class="mono dist-lbl">${DS.esc(src)}</span>
            <div class="meter-l">
              <div class="meter"><span style="--v:${pct}%"></span></div>
              <span class="mono dist-cnt">${cnt} (${pct}%)</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderSessionDurationChart(events) {
  const buckets = { '0-30s': 0, '30-60s': 0, '1-2m': 0, '2-5m': 0, '5-10m': 0, '10m+': 0 };
  const durs = events.filter(e => e.event_type === 'session_end' && parseInt(e.session_duration, 10) > 0).map(e => parseInt(e.session_duration, 10));
  if (!durs.length) {
    document.getElementById('sessionDurationChart').innerHTML = '<div class="empty-state">No session duration data available.</div>';
    return;
  }
  durs.forEach(d => {
    if (d < 30) buckets['0-30s']++;
    else if (d < 60) buckets['30-60s']++;
    else if (d < 120) buckets['1-2m']++;
    else if (d < 300) buckets['2-5m']++;
    else if (d < 600) buckets['5-10m']++;
    else buckets['10m+']++;
  });
  renderDistBars(document.getElementById('sessionDurationChart'), Object.entries(buckets), 'var(--ac)');
}

function renderTimeOnPageChart(events) {
  const buckets = { '0-10s': 0, '10-30s': 0, '30-60s': 0, '1-2m': 0, '2-5m': 0, '5m+': 0 };
  const engs = events.filter(e => e.event_type === 'engagement' && parseInt(e.total_time, 10) > 0);
  if (!engs.length) {
    document.getElementById('timeOnPageChart').innerHTML = '<div class="empty-state">No time on page data available.</div>';
    return;
  }
  engs.forEach(e => {
    const t = parseInt(e.total_time, 10);
    if (t < 10) buckets['0-10s']++;
    else if (t < 30) buckets['10-30s']++;
    else if (t < 60) buckets['30-60s']++;
    else if (t < 120) buckets['1-2m']++;
    else if (t < 300) buckets['2-5m']++;
    else buckets['5m+']++;
  });
  renderDistBars(document.getElementById('timeOnPageChart'), Object.entries(buckets), 'var(--ok)');
}

function renderScrollDepthChart(events) {
  const scrollEvents = events.filter(e => e.event_type === 'scroll_depth');
  if (!scrollEvents.length) {
    document.getElementById('scrollDepthChart').innerHTML = '<div class="empty-state">No scroll depth data available.</div>';
    return;
  }
  const milestones = { '25%': 0, '50%': 0, '75%': 0, '100%': 0 };
  const seen = {};
  scrollEvents.forEach(e => {
    const depth = parseInt(e.depth, 10);
    const uid = e.visitor_id || e.session_id || 'anon';
    if (!seen[uid]) seen[uid] = new Set();
    if (!seen[uid].has(depth) && milestones[`${depth}%`] !== undefined) {
      seen[uid].add(depth);
      milestones[`${depth}%`]++;
    }
  });
  renderDistBars(document.getElementById('scrollDepthChart'), Object.entries(milestones), 'var(--vi)');
}
