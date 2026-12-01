function makeTiles(container, items) {
  if (!container) return;
  container.innerHTML = items.map(({ label, value, sub }) => `
    <div class="tile">
      <div class="tile-k">${escapeHtml(label)}</div>
      <div class="tile-v">${escapeHtml(value)}</div>
      ${sub ? `<div class="tile-f"><span class="t-meta mono">${escapeHtml(sub)}</span></div>` : ''}
    </div>
  `).join('');
}

function renderMetrics(events) {
  const row1 = document.getElementById('statsRow1');
  if (!row1) return;

  if (selectedProjectType === 'landing') {
    renderLandingMetrics(events, row1);
  } else if (selectedProjectType === 'webapp') {
    renderWebappMetrics(events, row1);
  } else {
    renderMultipageMetrics(events, row1);
  }
}

function renderLandingMetrics(events, row1) {
  const pageviews = events.filter(e => e.event_type === 'pageview').length;
  const perf = events.filter(e => e.event_type === 'page_load_performance' && parseInt(e.total_load_time, 10) > 0);
  const avgLoad = perf.length
    ? Math.floor(perf.reduce((s, e) => s + parseInt(e.total_load_time, 10), 0) / perf.length)
    : null;
  const loadTxt = avgLoad == null ? 'N/A' : avgLoad < 1000 ? `${avgLoad}ms` : `${(avgLoad / 1000).toFixed(2)}s`;

  const ctaClicks = events.filter(e => e.event_type === 'cta_click');
  const convRate = pageviews > 0 ? ((ctaClicks.length / pageviews) * 100).toFixed(1) : '0.0';

  const engagements = events.filter(e => e.event_type === 'engagement' && parseInt(e.total_time, 10) > 0);
  const avgTime = engagements.length
    ? Math.floor(engagements.reduce((s, e) => s + parseInt(e.total_time, 10), 0) / engagements.length)
    : null;
  const timeTxt = avgTime == null ? 'N/A' : `${Math.floor(avgTime / 60)}m ${avgTime % 60}s`;
  const scrollTxt = engagements.length
    ? `${Math.floor(engagements.reduce((s, e) => s + (parseInt(e.max_scroll, 10) || 0), 0) / engagements.length)}%`
    : 'N/A';

  const sessionPages = {};
  events.forEach(e => {
    if (e.event_type === 'pageview' && e.session_id) {
      sessionPages[e.session_id] = (sessionPages[e.session_id] || 0) + 1;
    }
  });
  const totalSessions = Object.keys(sessionPages).length;
  const bounced = Object.values(sessionPages).filter(c => c === 1).length;
  const bounceRate = totalSessions > 0 ? ((bounced / totalSessions) * 100).toFixed(1) : '0.0';

  const ctaTexts = {};
  ctaClicks.forEach(e => { if (e.cta_text) ctaTexts[e.cta_text] = (ctaTexts[e.cta_text] || 0) + 1; });
  const topCTA = Object.entries(ctaTexts).sort((a, b) => b[1] - a[1])[0];

  const sources = {};
  events.forEach(e => {
    if (e.utm_source) {
      const k = `${e.utm_source}/${e.utm_medium}`;
      sources[k] = (sources[k] || 0) + 1;
    }
  });
  const topSource = Object.entries(sources).sort((a, b) => b[1] - a[1])[0];

  makeTiles(row1, [
    { label: 'Total Pageviews', value: pageviews },
    { label: 'Avg Page Load', value: loadTxt },
    { label: 'CTA Clicks', value: ctaClicks.length },
    { label: 'Conversion Rate', value: `${convRate}%` },
    { label: 'Avg Time on Page', value: timeTxt },
    { label: 'Bounce Rate', value: `${bounceRate}%` },
    { label: 'Avg Scroll Depth', value: scrollTxt },
    { label: 'Top CTA', value: topCTA ? topCTA[0].slice(0, 20) : 'N/A' },
    { label: 'Top Source', value: topSource ? topSource[0] : 'N/A' },
  ]);
}

function renderMultipageMetrics(events, row1) {
  const pageviews = events.filter(e => e.event_type === 'pageview').length;
  const uniqueScreens = new Set(events.map(e => e.screen).filter(Boolean)).size;

  const sessionEnds = events.filter(e => e.event_type === 'session_end' && parseInt(e.session_duration, 10) > 0);
  const avgDuration = sessionEnds.length
    ? Math.floor(sessionEnds.reduce((s, e) => s + parseInt(e.session_duration, 10), 0) / sessionEnds.length)
    : 0;

  const sources = {};
  events.forEach(e => {
    if (e.utm_source) {
      const k = `${e.utm_source}/${e.utm_medium}`;
      sources[k] = (sources[k] || 0) + 1;
    }
  });
  const topSource = Object.entries(sources).sort((a, b) => b[1] - a[1])[0];

  const sessionPages = {};
  events.forEach(e => {
    if (e.event_type === 'pageview' && e.session_id) {
      sessionPages[e.session_id] = (sessionPages[e.session_id] || 0) + 1;
    }
  });
  const spVals = Object.values(sessionPages);
  const avgPages = spVals.length ? (spVals.reduce((a, b) => a + b, 0) / spVals.length).toFixed(1) : '0.0';

  const visitors = {};
  events.forEach(e => {
    if (e.event_type === 'pageview' && e.visitor_id) {
      if (!visitors[e.visitor_id]) visitors[e.visitor_id] = { sessions: new Set(), isReturning: e.is_returning };
      if (e.session_id) visitors[e.visitor_id].sessions.add(e.session_id);
    }
  });
  const vList = Object.values(visitors);
  const retCount = vList.filter(v => v.sessions.size > 1 || v.isReturning).length;
  const returnRate = vList.length ? ((retCount / vList.length) * 100).toFixed(1) : '0.0';

  const engagements = events.filter(e => e.event_type === 'engagement' && parseInt(e.total_time, 10) > 0);
  const engRate = engagements.length
    ? `${(engagements.reduce((s, e) => s + (parseInt(e.engagement_rate, 10) || 0), 0) / engagements.length).toFixed(0)}%`
    : 'N/A';
  const avgActive = engagements.length
    ? Math.floor(engagements.reduce((s, e) => s + (parseInt(e.active_time, 10) || 0), 0) / engagements.length)
    : null;
  const activeTxt = avgActive == null ? 'N/A' : `${Math.floor(avgActive / 60)}m ${avgActive % 60}s`;
  const scrollTxt = engagements.length
    ? `${Math.floor(engagements.reduce((s, e) => s + (parseInt(e.max_scroll, 10) || 0), 0) / engagements.length)}%`
    : 'N/A';

  const countries = {};
  events.forEach(e => { if (e.country && e.country !== 'XX') countries[e.country] = (countries[e.country] || 0) + 1; });
  const topCountry = Object.entries(countries).sort((a, b) => b[1] - a[1])[0];

  const languages = {};
  events.forEach(e => {
    if (e.language) {
      const l = e.language.split('-')[0];
      languages[l] = (languages[l] || 0) + 1;
    }
  });
  const topLang = Object.entries(languages).sort((a, b) => b[1] - a[1])[0];

  makeTiles(row1, [
    { label: 'Total Events', value: events.length },
    { label: 'Pageviews', value: pageviews },
    { label: 'Unique Visitors', value: vList.length },
    { label: 'Avg Session', value: `${Math.floor(avgDuration / 60)}m ${avgDuration % 60}s` },
    { label: 'Pages / Session', value: avgPages },
    { label: 'Return Rate', value: `${returnRate}%` },
    { label: 'Engagement Rate', value: engRate },
    { label: 'Avg Active Time', value: activeTxt },
    { label: 'Avg Scroll Depth', value: scrollTxt },
    { label: 'Unique Screens', value: uniqueScreens },
    { label: 'Top Source', value: topSource ? topSource[0] : 'N/A' },
    { label: 'Top Country', value: topCountry ? topCountry[0] : 'N/A' },
    { label: 'Top Language', value: topLang ? topLang[0].toUpperCase() : 'N/A' },
  ]);
}

function renderWebappMetrics(events, row1) {
  const activeUsers = new Set(events.filter(e => e.visitor_id).map(e => e.visitor_id)).size;
  const sessionEnds = events.filter(e => e.event_type === 'session_end' && parseInt(e.session_duration, 10) > 0);
  const avgDur = sessionEnds.length
    ? Math.floor(sessionEnds.reduce((s, e) => s + parseInt(e.session_duration, 10), 0) / sessionEnds.length)
    : null;
  const durTxt = avgDur == null ? 'N/A' : `${Math.floor(avgDur / 60)}m ${avgDur % 60}s`;

  const errorEvents = events.filter(e => e.event_type === 'error' || e.event_type === 'js_error');
  const errorRate = events.length ? ((errorEvents.length / events.length) * 100).toFixed(2) : '0.00';

  const actionEvents = events.filter(e => ['click', 'feature_use', 'form_submit', 'button_click'].includes(e.event_type));
  const sessions = new Set(events.filter(e => e.session_id).map(e => e.session_id)).size;
  const actionsPerSession = sessions > 0 ? (actionEvents.length / sessions).toFixed(1) : '0.0';

  const visitors = {};
  events.forEach(e => {
    if (e.visitor_id) {
      if (!visitors[e.visitor_id]) visitors[e.visitor_id] = { sessions: new Set(), isReturning: e.is_returning };
      if (e.session_id) visitors[e.visitor_id].sessions.add(e.session_id);
    }
  });
  const vList = Object.values(visitors);
  const retCount = vList.filter(v => v.sessions.size > 1 || v.isReturning).length;
  const retentionRate = vList.length ? ((retCount / vList.length) * 100).toFixed(1) : '0.0';

  const searchEvents = events.filter(e => e.event_type === 'search' || e.event_type === 'filter').length;
  const pageviews = events.filter(e => e.event_type === 'pageview').length;

  makeTiles(row1, [
    { label: 'Active Users', value: activeUsers },
    { label: 'Total Events', value: events.length },
    { label: 'Pageviews', value: pageviews },
    { label: 'Sessions', value: sessions },
    { label: 'Avg Session', value: durTxt },
    { label: 'Actions / Session', value: actionsPerSession },
    { label: 'Retention Rate', value: `${retentionRate}%` },
    { label: 'Search Usage', value: searchEvents },
    { label: 'Error Rate', value: `${errorRate}%` },
    { label: 'Errors', value: errorEvents.length },
  ]);
}
