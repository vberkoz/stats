function renderAllTables(events) {
  if (selectedProjectType === 'landing') {
    setPanelVisible('panel-entryPages', false);
    setPanelVisible('panel-exitPages', false);
    setPanelVisible('panel-countries', true);
    setPanelVisible('panel-searchQueries', true);
    setPanelVisible('panel-engagingPages', true);
    setPanelVisible('panel-timezones', true);
    setPanelVisible('panel-languages', false);
    setPanelTitle('title-countries', 'Countries');
    setPanelTitle('title-searchQueries', 'CTA Clicks');
    setPanelTitle('title-timezones', 'Page Load Performance');
    renderCTAClicksTable(events);
    renderPageLoadPerformanceTable(events);
    renderCountriesTable(events);
    renderEngagingPagesTable(events);
  } else if (selectedProjectType === 'webapp') {
    setPanelVisible('panel-entryPages', false);
    setPanelVisible('panel-exitPages', false);
    setPanelVisible('panel-countries', false);
    setPanelVisible('panel-searchQueries', false);
    setPanelVisible('panel-engagingPages', false);
    setPanelVisible('panel-timezones', true);
    setPanelVisible('panel-languages', true);
    setPanelTitle('title-timezones', 'Timezones');
    renderTimezonesTable(events);
    renderLanguagesTable(events);
  } else {
    setPanelVisible('panel-entryPages', true);
    setPanelVisible('panel-exitPages', true);
    setPanelVisible('panel-countries', true);
    setPanelVisible('panel-searchQueries', true);
    setPanelVisible('panel-engagingPages', true);
    setPanelVisible('panel-timezones', true);
    setPanelVisible('panel-languages', true);
    setPanelTitle('title-countries', 'Countries');
    setPanelTitle('title-searchQueries', 'Top Search Queries');
    setPanelTitle('title-timezones', 'Timezones');
    renderEntryPagesTable(events);
    renderExitPagesTable(events);
    renderCountriesTable(events);
    renderSearchQueriesTable(events);
    renderEngagingPagesTable(events);
    renderTimezonesTable(events);
    renderLanguagesTable(events);
  }
}

function renderShareTable(containerId, headers, rows) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (!rows.length) {
    container.innerHTML = '<div class="empty-state">No data available.</div>';
    return;
  }
  const max = Math.max(1, ...rows.map(r => r[1]));
  container.innerHTML = `
    <table class="dt" data-density="compact">
      <thead><tr><th>${DS.esc(headers[0])}</th><th class="r" style="width:72px">${DS.esc(headers[1])}</th><th class="r" style="width:110px">Share</th></tr></thead>
      <tbody>
        ${rows.map(([label, val, pct]) => `
          <tr>
            <td class="m" title="${DS.esc(label)}">${DS.esc(label)}</td>
            <td class="r m">${val}</td>
            <td class="r"><div class="meter-l"><div class="meter"><span style="--v:${Math.max(4, (val / max) * 100).toFixed(1)}%"></span></div><span class="mono">${pct}%</span></div></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function renderCTAClicksTable(events) {
  const clicks = {};
  events.forEach(e => {
    if (e.event_type === 'cta_click' && e.cta_text) {
      clicks[e.cta_text] = (clicks[e.cta_text] || 0) + 1;
    }
  });
  const total = Object.values(clicks).reduce((a, b) => a + b, 0) || 1;
  const rows = Object.entries(clicks).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('searchQueriesTable', ['CTA Text', 'Clicks'], rows);
}

function renderPageLoadPerformanceTable(events) {
  const container = document.getElementById('timezonesTable');
  const perf = events.filter(e => e.event_type === 'page_load_performance' && parseInt(e.total_load_time, 10) > 0);
  if (!perf.length) {
    container.innerHTML = '<div class="empty-state">No performance data yet.</div>';
    return;
  }
  const avg = (field) => Math.round(perf.reduce((s, e) => s + (parseInt(e[field], 10) || 0), 0) / perf.length);
  const rows = [
    ['DNS Lookup', `${avg('dns_time')}ms`],
    ['TCP Connect', `${avg('tcp_time')}ms`],
    ['TTFB', `${avg('ttfb')}ms`],
    ['DOM Interactive', `${avg('dom_interactive')}ms`],
    ['DOM Content Loaded', `${avg('dom_content_loaded')}ms`],
    ['Total Load Time', `${avg('total_load_time')}ms`],
  ];
  container.innerHTML = `
    <table class="dt" data-density="compact">
      <thead><tr><th>Metric</th><th class="r" style="width:120px">Average (${perf.length} loads)</th></tr></thead>
      <tbody>${rows.map(([k, v]) => `<tr><td>${DS.esc(k)}</td><td class="r m">${DS.esc(v)}</td></tr>`).join('')}</tbody>
    </table>
  `;
}

function renderEntryPagesTable(events) {
  const counts = {};
  events.forEach(e => { if (e.event_type === 'pageview' && e.is_entry) counts[e.path] = (counts[e.path] || 0) + 1; });
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('entryPagesTable', ['Entry Path', 'Entries'], rows);
}

function renderExitPagesTable(events) {
  const counts = {};
  events.forEach(e => { if (e.event_type === 'session_end') counts[e.path] = (counts[e.path] || 0) + 1; });
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('exitPagesTable', ['Exit Path', 'Exits'], rows);
}

function renderCountriesTable(events) {
  const counts = {};
  events.forEach(e => { const c = e.country || 'XX'; counts[c] = (counts[c] || 0) + 1; });
  const total = events.length || 1;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('countriesTable', ['Country', 'Events'], rows);
}

function renderSearchQueriesTable(events) {
  const counts = {};
  events.forEach(e => { if (e.event_type === 'search' && e.search_query) counts[e.search_query] = (counts[e.search_query] || 0) + 1; });
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('searchQueriesTable', ['Query', 'Searches'], rows);
}

function renderEngagingPagesTable(events) {
  const container = document.getElementById('engagingPagesTable');
  const pages = {};
  events.forEach(e => {
    if (e.event_type === 'engagement' && e.path && parseInt(e.total_time, 10) > 0) {
      if (!pages[e.path]) pages[e.path] = { total: 0, active: 0, scroll: 0, count: 0 };
      pages[e.path].total += parseInt(e.total_time, 10) || 0;
      pages[e.path].active += parseInt(e.active_time, 10) || 0;
      pages[e.path].scroll += parseInt(e.max_scroll, 10) || 0;
      pages[e.path].count++;
    }
  });
  const sorted = Object.entries(pages).map(([path, d]) => ({
    path,
    engRate: Math.round((d.active / d.total) * 100),
    avgActive: Math.floor(d.active / d.count),
    avgScroll: Math.floor(d.scroll / d.count),
    views: d.count,
  })).sort((a, b) => b.engRate - a.engRate).slice(0, 10);

  if (!sorted.length) {
    container.innerHTML = '<div class="empty-state">No engagement data yet.</div>';
    return;
  }
  container.innerHTML = `
    <table class="dt" data-density="compact">
      <thead><tr><th>Page</th><th class="r" style="width:52px">Eng.</th><th class="r" style="width:64px">Active</th><th class="r" style="width:52px">Scroll</th><th class="r" style="width:64px">Samples</th></tr></thead>
      <tbody>
        ${sorted.map(p => `
          <tr>
            <td class="m" title="${DS.esc(p.path)}">${DS.esc(p.path)}</td>
            <td class="r m">${p.engRate}%</td>
            <td class="r m">${Math.floor(p.avgActive / 60)}m ${p.avgActive % 60}s</td>
            <td class="r m">${p.avgScroll}%</td>
            <td class="r m">${p.views}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function renderTimezonesTable(events) {
  const counts = {};
  events.forEach(e => { if (e.timezone) counts[e.timezone] = (counts[e.timezone] || 0) + 1; });
  const total = events.length || 1;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('timezonesTable', ['Timezone', 'Events'], rows);
}

function renderLanguagesTable(events) {
  const counts = {};
  events.forEach(e => { if (e.language) counts[e.language] = (counts[e.language] || 0) + 1; });
  const total = events.length || 1;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, v, ((v / total) * 100).toFixed(1)]);
  renderShareTable('languagesTable', ['Language', 'Events'], rows);
}
