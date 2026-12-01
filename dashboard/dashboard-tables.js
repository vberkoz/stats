function renderAllTables(events) {
    if (selectedProjectType === 'landing') {
        renderCTAClicksTable(events);
        renderPageLoadPerformanceTable(events);
        renderCountriesTable(events);
        renderEngagingPagesTable(events);
        // Hide multipage-specific tables
        document.getElementById('entryPagesTable').parentElement.style.display = 'none';
        document.getElementById('exitPagesTable').parentElement.style.display = 'none';
        document.getElementById('searchQueriesTable').parentElement.style.display = 'none';
        document.getElementById('navigationPathsTable').parentElement.style.display = 'none';
        document.getElementById('pathFlowChart').parentElement.style.display = 'none';
        document.getElementById('dropOffPointsTable').parentElement.parentElement.style.display = 'none';
        document.getElementById('languagesTable').parentElement.style.display = 'none';
    } else if (selectedProjectType === 'webapp') {
        // Render webapp-specific tables
        renderTimezonesTable(events);
        renderLanguagesTable(events);
        
        // Show these tables
        document.getElementById('timezonesTable').parentElement.style.display = 'block';
        document.getElementById('languagesTable').parentElement.style.display = 'block';
        
        // Hide all other tables
        document.getElementById('entryPagesTable').parentElement.style.display = 'none';
        document.getElementById('exitPagesTable').parentElement.style.display = 'none';
        document.getElementById('countriesTable').parentElement.style.display = 'none';
        document.getElementById('searchQueriesTable').parentElement.style.display = 'none';
        document.getElementById('engagingPagesTable').parentElement.style.display = 'none';
    } else {
        // Restore search queries table title if it was changed
        const searchQueriesTitle = document.getElementById('searchQueriesTable').parentElement.querySelector('h2');
        if (searchQueriesTitle && searchQueriesTitle.textContent === 'CTA Clicks') {
            searchQueriesTitle.textContent = 'Top Search Queries';
        }
        
        // Show all multipage tables
        document.getElementById('entryPagesTable').parentElement.style.display = 'block';
        document.getElementById('exitPagesTable').parentElement.style.display = 'block';
        document.getElementById('searchQueriesTable').parentElement.style.display = 'block';
        document.getElementById('navigationPathsTable').parentElement.style.display = 'block';
        document.getElementById('pathFlowChart').parentElement.style.display = 'block';
        document.getElementById('dropOffPointsTable').parentElement.parentElement.style.display = 'block';
        document.getElementById('timezonesTable').parentElement.style.display = 'block';
        document.getElementById('languagesTable').parentElement.style.display = 'block';
        
        renderEntryPagesTable(events);
        renderExitPagesTable(events);
        renderCountriesTable(events);
        renderSearchQueriesTable(events);
        renderEngagingPagesTable(events);
        renderTimezonesTable(events);
        renderLanguagesTable(events);
        
        // Show all table containers
        document.querySelectorAll('.events').forEach(el => el.style.display = 'block');
        document.querySelectorAll('.widgets-row').forEach(el => el.style.display = 'grid');
    }
}

function renderCTAClicksTable(events) {
    const ctaClicks = {};
    events.forEach(e => {
        if (e.event_type === 'cta_click' && e.cta_text) {
            const key = e.cta_text;
            if (!ctaClicks[key]) {
                ctaClicks[key] = { count: 0, type: e.cta_type, href: e.cta_href };
            }
            ctaClicks[key].count++;
        }
    });
    
    const ctaData = Object.entries(ctaClicks)
        .map(([text, data]) => ({ text, ...data }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);
    
    if (ctaData.length > 0) {
        const ctaTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>CTA Text</th>
                            <th>Type</th>
                            <th>Clicks</th>
                            <th>Destination</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${ctaData.map(c => `
                            <tr>
                                <td>${c.text}</td>
                                <td>${c.type}</td>
                                <td>${c.count}</td>
                                <td>${c.href ? (c.href.length > 40 ? c.href.substring(0, 37) + '...' : c.href) : '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('searchQueriesTable').innerHTML = ctaTable;
        document.getElementById('searchQueriesTable').parentElement.querySelector('h2').textContent = 'CTA Clicks';
        document.getElementById('searchQueriesTable').parentElement.style.display = 'block';
    } else {
        document.getElementById('searchQueriesTable').innerHTML = '<div class="empty-state">No CTA clicks yet.</div>';
        document.getElementById('searchQueriesTable').parentElement.querySelector('h2').textContent = 'CTA Clicks';
        document.getElementById('searchQueriesTable').parentElement.style.display = 'block';
    }
}

function renderPageLoadPerformanceTable(events) {
    const perfEvents = events.filter(e => e.event_type === 'page_load_performance' && parseInt(e.total_load_time) > 0);
    
    if (perfEvents.length > 0) {
        // Calculate averages
        const avg = {
            dns: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.dns_time) || 0), 0) / perfEvents.length),
            tcp: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.tcp_time) || 0), 0) / perfEvents.length),
            ttfb: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.ttfb) || 0), 0) / perfEvents.length),
            download: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.download_time) || 0), 0) / perfEvents.length),
            domProcessing: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.dom_processing) || 0), 0) / perfEvents.length),
            domInteractive: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.dom_interactive) || 0), 0) / perfEvents.length),
            domContentLoaded: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.dom_content_loaded) || 0), 0) / perfEvents.length),
            loadComplete: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.load_complete) || 0), 0) / perfEvents.length),
            totalLoad: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.total_load_time) || 0), 0) / perfEvents.length),
            resourceCount: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.resource_count) || 0), 0) / perfEvents.length),
            resourceSize: Math.round(perfEvents.reduce((sum, e) => sum + (parseInt(e.total_resource_size) || 0), 0) / perfEvents.length)
        };
        
        // Navigation type breakdown
        const navTypes = {};
        perfEvents.forEach(e => {
            const type = e.navigation_type || 'unknown';
            navTypes[type] = (navTypes[type] || 0) + 1;
        });
        
        // Connection type breakdown
        const connTypes = {};
        perfEvents.forEach(e => {
            const type = e.connection_type || 'unknown';
            connTypes[type] = (connTypes[type] || 0) + 1;
        });
        
        const formatBytes = (bytes) => {
            if (bytes < 1024) return `${bytes}B`;
            if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
            return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
        };
        
        const perfTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Metric</th>
                            <th>Average</th>
                            <th>Description</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>DNS Lookup</td>
                            <td>${avg.dns}ms</td>
                            <td>Time to resolve domain name</td>
                        </tr>
                        <tr>
                            <td>TCP Connection</td>
                            <td>${avg.tcp}ms</td>
                            <td>Time to establish connection</td>
                        </tr>
                        <tr>
                            <td>TTFB</td>
                            <td>${avg.ttfb}ms</td>
                            <td>Time to first byte from server</td>
                        </tr>
                        <tr>
                            <td>Download</td>
                            <td>${avg.download}ms</td>
                            <td>Time to download HTML</td>
                        </tr>
                        <tr>
                            <td>DOM Processing</td>
                            <td>${avg.domProcessing}ms</td>
                            <td>Time to parse and process DOM</td>
                        </tr>
                        <tr>
                            <td>DOM Interactive</td>
                            <td>${avg.domInteractive}ms</td>
                            <td>Time until DOM is interactive</td>
                        </tr>
                        <tr>
                            <td>DOM Content Loaded</td>
                            <td>${avg.domContentLoaded}ms</td>
                            <td>Time until DOMContentLoaded event</td>
                        </tr>
                        <tr>
                            <td>Load Complete</td>
                            <td>${avg.loadComplete}ms</td>
                            <td>Time until page fully loaded</td>
                        </tr>
                        <tr style="font-weight: bold; background: #f9fafb;">
                            <td>Total Load Time</td>
                            <td>${avg.totalLoad}ms</td>
                            <td>Complete page load time</td>
                        </tr>
                        <tr>
                            <td>Resource Count</td>
                            <td>${avg.resourceCount}</td>
                            <td>Average number of resources</td>
                        </tr>
                        <tr>
                            <td>Resource Size</td>
                            <td>${formatBytes(avg.resourceSize)}</td>
                            <td>Total size of resources loaded</td>
                        </tr>
                    </tbody>
                </table>
                <div style="margin-top: 20px;">
                    <strong>Navigation Types:</strong> ${Object.entries(navTypes).map(([type, count]) => `${type}: ${count}`).join(', ')}
                </div>
                <div style="margin-top: 10px;">
                    <strong>Connection Types:</strong> ${Object.entries(connTypes).map(([type, count]) => `${type}: ${count}`).join(', ')}
                </div>
                <div style="margin-top: 10px; color: #666; font-size: 14px;">
                    Based on ${perfEvents.length} page load${perfEvents.length !== 1 ? 's' : ''}
                </div>
            </div>
        `;
        document.getElementById('timezonesTable').innerHTML = perfTable;
        document.getElementById('timezonesTable').parentElement.querySelector('h2').textContent = 'Page Load Performance';
        document.getElementById('timezonesTable').parentElement.style.display = 'block';
    } else {
        document.getElementById('timezonesTable').innerHTML = '<div class="empty-state">No performance data yet.</div>';
        document.getElementById('timezonesTable').parentElement.querySelector('h2').textContent = 'Page Load Performance';
        document.getElementById('timezonesTable').parentElement.style.display = 'block';
    }
}

function renderEntryPagesTable(events) {
    const entryPages = {};
    events.forEach(e => {
        if (e.event_type === 'pageview' && e.is_entry) {
            entryPages[e.path] = (entryPages[e.path] || 0) + 1;
        }
    });
    
    const entryData = Object.entries(entryPages)
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    
    if (entryData.length > 0) {
        const maxCount = Math.max(...entryData.map(e => e.count));
        const barHeight = 30;
        const gap = 10;
        const labelWidth = 200;
        const chartWidth = 400;
        const height = entryData.length * (barHeight + gap) + 20;
        
        const bars = entryData.map((e, i) => {
            const barWidth = (e.count / maxCount) * chartWidth;
            const y = i * (barHeight + gap) + 10;
            const displayPath = e.path.length > 30 ? e.path.substring(0, 27) + '...' : e.path;
            return `
                <text x="0" y="${y + barHeight / 2 + 5}" font-size="14" fill="#333">${displayPath}</text>
                <rect x="${labelWidth}" y="${y}" width="${barWidth}" height="${barHeight}" fill="#4f46e5" rx="4"/>
                <text x="${labelWidth + barWidth + 8}" y="${y + barHeight / 2 + 5}" font-size="14" fill="#333">${e.count}</text>
            `;
        }).join('');
        
        const chart = `
            <svg width="100%" height="${height}" viewBox="0 0 ${labelWidth + chartWidth + 60} ${height}" style="max-width:100%;">
                ${bars}
            </svg>
        `;
        document.getElementById('entryPagesTable').innerHTML = chart;
    } else {
        document.getElementById('entryPagesTable').innerHTML = '<div class="empty-state">No entry page data available.</div>';
    }
}

function renderExitPagesTable(events) {
    const exitPages = {};
    events.forEach(e => {
        if (e.event_type === 'session_end') {
            exitPages[e.path] = (exitPages[e.path] || 0) + 1;
        }
    });
    
    const exitData = Object.entries(exitPages)
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    
    if (exitData.length > 0) {
        const maxCount = Math.max(...exitData.map(e => e.count));
        const barHeight = 30;
        const gap = 10;
        const labelWidth = 200;
        const chartWidth = 400;
        const height = exitData.length * (barHeight + gap) + 20;
        
        const bars = exitData.map((e, i) => {
            const barWidth = (e.count / maxCount) * chartWidth;
            const y = i * (barHeight + gap) + 10;
            const displayPath = e.path.length > 30 ? e.path.substring(0, 27) + '...' : e.path;
            return `
                <text x="0" y="${y + barHeight / 2 + 5}" font-size="14" fill="#333">${displayPath}</text>
                <rect x="${labelWidth}" y="${y}" width="${barWidth}" height="${barHeight}" fill="#ef4444" rx="4"/>
                <text x="${labelWidth + barWidth + 8}" y="${y + barHeight / 2 + 5}" font-size="14" fill="#333">${e.count}</text>
            `;
        }).join('');
        
        const chart = `
            <svg width="100%" height="${height}" viewBox="0 0 ${labelWidth + chartWidth + 60} ${height}" style="max-width:100%;">
                ${bars}
            </svg>
        `;
        document.getElementById('exitPagesTable').innerHTML = chart;
    } else {
        document.getElementById('exitPagesTable').innerHTML = '<div class="empty-state">No exit data available.</div>';
    }
}

function renderCountriesTable(events) {
    const countries = {};
    events.forEach(e => {
        const country = e.country || 'XX';
        countries[country] = (countries[country] || 0) + 1;
    });
    
    const countryData = Object.entries(countries)
        .map(([code, count]) => ({
            code,
            count,
            percentage: ((count / events.length) * 100).toFixed(1)
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    
    const countryNames = {
        'US': '🇺🇸 United States', 'GB': '🇬🇧 United Kingdom', 'DE': '🇩🇪 Germany',
        'FR': '🇫🇷 France', 'CA': '🇨🇦 Canada', 'AU': '🇦🇺 Australia',
        'JP': '🇯🇵 Japan', 'CN': '🇨🇳 China', 'IN': '🇮🇳 India',
        'BR': '🇧🇷 Brazil', 'MX': '🇲🇽 Mexico', 'ES': '🇪🇸 Spain',
        'IT': '🇮🇹 Italy', 'NL': '🇳🇱 Netherlands', 'SE': '🇸🇪 Sweden',
        'PL': '🇵🇱 Poland', 'BE': '🇧🇪 Belgium', 'CH': '🇨🇭 Switzerland',
        'AT': '🇦🇹 Austria', 'NO': '🇳🇴 Norway', 'DK': '🇩🇰 Denmark',
        'FI': '🇫🇮 Finland', 'IE': '🇮🇪 Ireland', 'PT': '🇵🇹 Portugal',
        'XX': '🌍 Unknown'
    };
    
    if (countryData.length > 0) {
        const countryTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Country</th>
                            <th>Events</th>
                            <th>Percentage</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${countryData.map(c => `
                            <tr>
                                <td>${countryNames[c.code] || `🌍 ${c.code}`}</td>
                                <td>${c.count}</td>
                                <td>${c.percentage}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('countriesTable').innerHTML = countryTable;
    } else {
        document.getElementById('countriesTable').innerHTML = '<div class="empty-state">No country data available.</div>';
    }
}

function renderSearchQueriesTable(events) {
    const searches = {};
    events.forEach(e => {
        if (e.event_type === 'search' && e.search_query) {
            searches[e.search_query] = (searches[e.search_query] || 0) + 1;
        }
    });
    
    const searchData = Object.entries(searches)
        .map(([query, count]) => ({ query, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);
    
    if (searchData.length > 0) {
        const searchTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Search Query</th>
                            <th>Count</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${searchData.map(s => `
                            <tr>
                                <td>"${s.query}"</td>
                                <td>${s.count}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('searchQueriesTable').innerHTML = searchTable;
    } else {
        document.getElementById('searchQueriesTable').innerHTML = '<div class="empty-state">No search queries yet.</div>';
    }
}

function renderEngagingPagesTable(events) {
    const pageEngagement = {};
    events.forEach(e => {
        if (e.event_type === 'engagement' && e.path && parseInt(e.total_time) > 0) {
            if (!pageEngagement[e.path]) {
                pageEngagement[e.path] = { total: 0, active: 0, scroll: 0, count: 0 };
            }
            pageEngagement[e.path].total += parseInt(e.total_time) || 0;
            pageEngagement[e.path].active += parseInt(e.active_time) || 0;
            pageEngagement[e.path].scroll += parseInt(e.max_scroll) || 0;
            pageEngagement[e.path].count++;
        }
    });
    
    const engagingPages = Object.entries(pageEngagement)
        .map(([path, data]) => ({
            path,
            engRate: Math.round((data.active / data.total) * 100),
            avgActive: Math.floor(data.active / data.count),
            avgScroll: Math.floor(data.scroll / data.count),
            views: data.count
        }))
        .sort((a, b) => b.engRate - a.engRate)
        .slice(0, 10);
    
    if (engagingPages.length > 0) {
        const engagingTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Page</th>
                            <th>Engagement Rate</th>
                            <th>Avg Active Time</th>
                            <th>Avg Scroll</th>
                            <th>Views</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${engagingPages.map(p => {
                            const mins = Math.floor(p.avgActive / 60);
                            const secs = p.avgActive % 60;
                            return `
                                <tr>
                                    <td>${p.path}</td>
                                    <td>${p.engRate}%</td>
                                    <td>${mins}m ${secs}s</td>
                                    <td>${p.avgScroll}%</td>
                                    <td>${p.views}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('engagingPagesTable').innerHTML = engagingTable;
    } else {
        document.getElementById('engagingPagesTable').innerHTML = '<div class="empty-state">No engagement data yet.</div>';
    }
}

function renderTimezonesTable(events) {
    const timezones = {};
    events.forEach(e => {
        if (e.timezone) {
            timezones[e.timezone] = (timezones[e.timezone] || 0) + 1;
        }
    });
    
    const timezoneData = Object.entries(timezones)
        .map(([tz, count]) => ({
            timezone: tz,
            count,
            percentage: ((count / events.length) * 100).toFixed(1)
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    
    if (timezoneData.length > 0) {
        const timezoneTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Timezone</th>
                            <th>Events</th>
                            <th>Percentage</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${timezoneData.map(t => `
                            <tr>
                                <td>${t.timezone}</td>
                                <td>${t.count}</td>
                                <td>${t.percentage}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('timezonesTable').innerHTML = timezoneTable;
    } else {
        document.getElementById('timezonesTable').innerHTML = '<div class="empty-state">No timezone data available.</div>';
    }
}

function renderLanguagesTable(events) {
    const languages = {};
    events.forEach(e => {
        if (e.language) {
            languages[e.language] = (languages[e.language] || 0) + 1;
        }
    });
    
    const languageData = Object.entries(languages)
        .map(([lang, count]) => ({
            language: lang,
            count,
            percentage: ((count / events.length) * 100).toFixed(1)
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    
    const languageNames = {
        'en': 'English', 'en-US': 'English (US)', 'en-GB': 'English (UK)',
        'es': 'Spanish', 'es-ES': 'Spanish (Spain)', 'es-MX': 'Spanish (Mexico)',
        'fr': 'French', 'fr-FR': 'French (France)', 'fr-CA': 'French (Canada)',
        'de': 'German', 'de-DE': 'German (Germany)',
        'it': 'Italian', 'it-IT': 'Italian (Italy)',
        'pt': 'Portuguese', 'pt-BR': 'Portuguese (Brazil)', 'pt-PT': 'Portuguese (Portugal)',
        'ja': 'Japanese', 'ja-JP': 'Japanese (Japan)',
        'zh': 'Chinese', 'zh-CN': 'Chinese (Simplified)', 'zh-TW': 'Chinese (Traditional)',
        'ko': 'Korean', 'ko-KR': 'Korean (Korea)',
        'ru': 'Russian', 'ru-RU': 'Russian (Russia)',
        'ar': 'Arabic', 'ar-SA': 'Arabic (Saudi Arabia)',
        'hi': 'Hindi', 'hi-IN': 'Hindi (India)',
        'nl': 'Dutch', 'nl-NL': 'Dutch (Netherlands)',
        'pl': 'Polish', 'pl-PL': 'Polish (Poland)',
        'sv': 'Swedish', 'sv-SE': 'Swedish (Sweden)',
        'da': 'Danish', 'da-DK': 'Danish (Denmark)',
        'fi': 'Finnish', 'fi-FI': 'Finnish (Finland)',
        'no': 'Norwegian', 'no-NO': 'Norwegian (Norway)'
    };
    
    if (languageData.length > 0) {
        const languageTable = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Language</th>
                            <th>Events</th>
                            <th>Percentage</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${languageData.map(l => `
                            <tr>
                                <td>${languageNames[l.language] || l.language}</td>
                                <td>${l.count}</td>
                                <td>${l.percentage}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('languagesTable').innerHTML = languageTable;
    } else {
        document.getElementById('languagesTable').innerHTML = '<div class="empty-state">No language data available.</div>';
    }
}

function renderUserActionsTable(events) {
    const actions = {};
    events.forEach(e => {
        if (e.event_type === 'click' || e.event_type === 'feature_use' || e.event_type === 'button_click') {
            const key = e.action_name || e.feature_name || e.element_id || 'Unknown Action';
            if (!actions[key]) {
                actions[key] = { count: 0, users: new Set() };
            }
            actions[key].count++;
            if (e.visitor_id) {
                actions[key].users.add(e.visitor_id);
            }
        }
    });
    
    const actionData = Object.entries(actions)
        .map(([action, data]) => ({
            action,
            count: data.count,
            uniqueUsers: data.users.size
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 15);
    
    if (actionData.length > 0) {
        const table = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>User Action</th>
                            <th>Total Count</th>
                            <th>Unique Users</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${actionData.map(a => `
                            <tr>
                                <td>${a.action}</td>
                                <td>${a.count}</td>
                                <td>${a.uniqueUsers}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('countriesTable').innerHTML = table;
        document.getElementById('countriesTable').parentElement.querySelector('h2').textContent = 'Top User Actions';
        document.getElementById('countriesTable').parentElement.style.display = 'block';
    } else {
        document.getElementById('countriesTable').innerHTML = '<div class="empty-state">No user action data available.</div>';
        document.getElementById('countriesTable').parentElement.querySelector('h2').textContent = 'Top User Actions';
        document.getElementById('countriesTable').parentElement.style.display = 'block';
    }
}

function renderErrorsTable(events) {
    const errors = {};
    events.forEach(e => {
        if (e.event_type === 'error' || e.event_type === 'js_error') {
            const key = e.error_message || e.error_type || 'Unknown Error';
            if (!errors[key]) {
                errors[key] = { count: 0, feature: e.feature_name || 'N/A', lastSeen: parseInt(e.sk) };
            }
            errors[key].count++;
            errors[key].lastSeen = Math.max(errors[key].lastSeen, parseInt(e.sk));
        }
    });
    
    const errorData = Object.entries(errors)
        .map(([error, data]) => ({
            error,
            count: data.count,
            feature: data.feature,
            lastSeen: new Date(data.lastSeen).toLocaleString()
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 15);
    
    if (errorData.length > 0) {
        const table = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Error Message</th>
                            <th>Count</th>
                            <th>Feature</th>
                            <th>Last Seen</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${errorData.map(e => {
                            const displayError = e.error.length > 60 ? e.error.substring(0, 57) + '...' : e.error;
                            return `
                                <tr>
                                    <td>${displayError}</td>
                                    <td>${e.count}</td>
                                    <td>${e.feature}</td>
                                    <td>${e.lastSeen}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('engagingPagesTable').innerHTML = table;
        document.getElementById('engagingPagesTable').parentElement.querySelector('h2').textContent = 'Error Log';
        document.getElementById('engagingPagesTable').parentElement.style.display = 'block';
    } else {
        document.getElementById('engagingPagesTable').innerHTML = '<div class="empty-state">No errors logged.</div>';
        document.getElementById('engagingPagesTable').parentElement.querySelector('h2').textContent = 'Error Log';
        document.getElementById('engagingPagesTable').parentElement.style.display = 'block';
    }
}

function renderFeatureCompletionTable(events) {
    const features = {};
    events.forEach(e => {
        if (e.feature_name) {
            if (!features[e.feature_name]) {
                features[e.feature_name] = { starts: 0, completes: 0, abandons: 0 };
            }
            if (e.event_type === 'feature_start') features[e.feature_name].starts++;
            if (e.event_type === 'feature_complete') features[e.feature_name].completes++;
            if (e.event_type === 'feature_abandon') features[e.feature_name].abandons++;
        }
    });
    
    const featureData = Object.entries(features)
        .map(([feature, data]) => ({
            feature,
            starts: data.starts,
            completes: data.completes,
            abandons: data.abandons,
            completionRate: data.starts > 0 ? ((data.completes / data.starts) * 100).toFixed(1) : '0.0',
            abandonRate: data.starts > 0 ? ((data.abandons / data.starts) * 100).toFixed(1) : '0.0'
        }))
        .sort((a, b) => b.starts - a.starts)
        .slice(0, 10);
    
    if (featureData.length > 0) {
        const table = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>Feature</th>
                            <th>Starts</th>
                            <th>Completes</th>
                            <th>Abandons</th>
                            <th>Completion Rate</th>
                            <th>Abandon Rate</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${featureData.map(f => `
                            <tr>
                                <td>${f.feature}</td>
                                <td>${f.starts}</td>
                                <td>${f.completes}</td>
                                <td>${f.abandons}</td>
                                <td>${f.completionRate}%</td>
                                <td>${f.abandonRate}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        document.getElementById('navigationPathsTable').innerHTML = table;
        document.getElementById('navigationPathsTable').parentElement.querySelector('h2').textContent = 'Feature Completion Rates';
        document.getElementById('navigationPathsTable').parentElement.style.display = 'block';
    } else {
        document.getElementById('navigationPathsTable').innerHTML = '<div class="empty-state">No feature completion data available.</div>';
        document.getElementById('navigationPathsTable').parentElement.querySelector('h2').textContent = 'Feature Completion Rates';
        document.getElementById('navigationPathsTable').parentElement.style.display = 'block';
    }
}

function renderUserWorkflowTable(events) {
    // Track sequences of actions per session
    const sessionWorkflows = {};
    events.forEach(e => {
        if (e.session_id && (e.event_type === 'feature_use' || e.event_type === 'click' || e.event_type === 'pageview')) {
            if (!sessionWorkflows[e.session_id]) {
                sessionWorkflows[e.session_id] = [];
            }
            sessionWorkflows[e.session_id].push({
                time: parseInt(e.sk),
                action: e.feature_name || e.path || e.action_name || 'Unknown'
            });
        }
    });
    
    // Find common workflows (sequences of 3 actions)
    const workflows = {};
    Object.values(sessionWorkflows).forEach(session => {
        const sorted = session.sort((a, b) => a.time - b.time);
        for (let i = 0; i < sorted.length - 2; i++) {
            const workflow = `${sorted[i].action} → ${sorted[i+1].action} → ${sorted[i+2].action}`;
            workflows[workflow] = (workflows[workflow] || 0) + 1;
        }
    });
    
    const workflowData = Object.entries(workflows)
        .map(([workflow, count]) => ({ workflow, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    
    if (workflowData.length > 0) {
        const table = `
            <div class="table-wrapper">
                <table class="fit-content">
                    <thead>
                        <tr>
                            <th>User Workflow Pattern</th>
                            <th>Occurrences</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${workflowData.map(w => {
                            const displayWorkflow = w.workflow.length > 80 ? w.workflow.substring(0, 77) + '...' : w.workflow;
                            return `
                                <tr>
                                    <td>${displayWorkflow}</td>
                                    <td>${w.count}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
            <div style="margin-top: 10px; color: #666; font-size: 14px;">
                Common sequences of 3 consecutive actions
            </div>
        `;
        document.getElementById('pathFlowChart').innerHTML = table;
        document.getElementById('pathFlowChart').parentElement.querySelector('h2').textContent = 'User Workflow Patterns';
        document.getElementById('pathFlowChart').parentElement.style.display = 'block';
    } else {
        document.getElementById('pathFlowChart').innerHTML = '<div class="empty-state">Not enough data for workflow analysis.</div>';
        document.getElementById('pathFlowChart').parentElement.querySelector('h2').textContent = 'User Workflow Patterns';
        document.getElementById('pathFlowChart').parentElement.style.display = 'block';
    }
}
