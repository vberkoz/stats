let projectsList = [];

function openDlg(id) {
  if (window.DS && typeof DS.openDialog === 'function') {
    DS.openDialog(id);
  } else {
    document.getElementById(id)?.showModal();
  }
}

function closeDlg(id) {
  if (window.DS && typeof DS.closeDialog === 'function') {
    DS.closeDialog(id);
  } else {
    document.getElementById(id)?.close();
  }
}

async function loadProjects() {
  const select = document.getElementById('projectSelect');
  if (!select) return;
  select.innerHTML = '<option>Loading…</option>';

  try {
    const res = await authFetch(`${API_URL}/projects`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    projectsList = data.projects || [];

    if (projectsList.length === 0) {
      selectedProject = null;
      select.innerHTML = '<option value="">No Projects</option>';
      document.getElementById('projectTypeIndicator').hidden = true;
      document.getElementById('eventsTable').innerHTML = '<div class="empty-state">No projects yet. Click "+ Project" to create one.</div>';
      return;
    }

    select.innerHTML = '';
    for (const p of projectsList) {
      const opt = document.createElement('option');
      opt.value = p.projectId;
      opt.textContent = `${p.name} (${p.type})`;
      select.appendChild(opt);
    }

    const current = projectsList.find(p => p.projectId === selectedProject) || projectsList[0];
    select.value = current.projectId;
    applyProjectSelection(current);
  } catch (err) {
    showDashError(`Failed to load projects: ${err.message}`);
  }
}

function applyProjectSelection(project) {
  selectedProject = project.projectId;
  selectedProjectName = project.name;
  selectedProjectType = project.type || 'landing';

  const badge = document.getElementById('projectTypeIndicator');
  if (badge) {
    const labels = { landing: 'LANDING', multipage: 'MULTIPAGE', webapp: 'WEBAPP' };
    badge.textContent = labels[selectedProjectType] || selectedProjectType.toUpperCase();
    badge.className = `badge ${selectedProjectType === 'webapp' ? 'b-vi' : selectedProjectType === 'multipage' ? 'b-ac' : 'b-ok'}`;
    badge.hidden = false;
  }

  loadData();
}

function showTrackingCode(projectId, type) {
  const code = `<script src="https://stats.vberkoz.com/track.js" data-project="${projectId}" data-source="${type}" defer><` + `/script>`;
  const ta = document.getElementById('trackingCode');
  const status = document.getElementById('trackingCopyStatus');
  if (ta) ta.value = code;
  if (status) status.textContent = '';
  openDlg('tracking-code-dialog');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('projectSelect')?.addEventListener('change', (e) => {
    const found = projectsList.find(p => p.projectId === e.target.value);
    if (found) applyProjectSelection(found);
  });

  document.getElementById('btn-add-project')?.addEventListener('click', () => {
    document.getElementById('add-project-form')?.reset();
    openDlg('add-project-dialog');
  });

  document.getElementById('add-project-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const projectId = document.getElementById('newProjectId').value.trim();
    const name = document.getElementById('newProjectName').value.trim();
    const type = document.getElementById('newProjectType').value;
    if (!projectId || !name || !type) return;

    const res = await authFetch(`${API_URL}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, name, type }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showDashError(err.error || 'Failed to create project');
      return;
    }

    closeDlg('add-project-dialog');
    selectedProject = projectId;
    await loadProjects();
    showTrackingCode(projectId, type);
  });

  document.getElementById('btn-tracking-code')?.addEventListener('click', () => {
    if (!selectedProject) return;
    showTrackingCode(selectedProject, selectedProjectType);
  });

  document.getElementById('copy-tracking-btn')?.addEventListener('click', async () => {
    const ta = document.getElementById('trackingCode');
    const status = document.getElementById('trackingCopyStatus');
    try {
      await navigator.clipboard.writeText(ta.value);
      if (status) status.textContent = 'Copied to clipboard';
    } catch {
      ta.select();
      document.execCommand('copy');
      if (status) status.textContent = 'Copied';
    }
  });

  document.getElementById('btn-delete-project')?.addEventListener('click', () => {
    if (!selectedProject) return;
    document.getElementById('del-project-label').textContent = `${selectedProjectName} (${selectedProject})`;
    openDlg('delete-project-dialog');
  });

  document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
    if (!selectedProject) return;
    await authFetch(`${API_URL}/projects/${encodeURIComponent(selectedProject)}`, {
      method: 'DELETE',
    });
    closeDlg('delete-project-dialog');
    selectedProject = null;
    await loadProjects();
  });
});
