let projectsList = [];
let projectSelectCtl = null;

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

function renderProjectSelect(options, value) {
  const wrap = document.getElementById('projectSelectWrap');
  if (!wrap) return;
  wrap.innerHTML = '<div id="projectSelect" aria-label="Select project"></div>';
  projectSelectCtl = new DS.CustomSelect(wrap.firstElementChild, {
    options,
    value,
    size: 'sm',
    onChange: (val) => {
      const found = projectsList.find(p => p.projectId === val);
      if (found) applyProjectSelection(found);
    },
  });
}

async function loadProjects() {
  const wrap = document.getElementById('projectSelectWrap');
  if (!wrap) return;
  renderProjectSelect([{ value: '', label: 'Loading…', disabled: true }], '');

  try {
    const res = await authFetch(`${API_URL}/projects`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    projectsList = data.projects || [];

    if (projectsList.length === 0) {
      selectedProject = null;
      renderProjectSelect([{ value: '', label: 'No Projects', disabled: true }], '');
      document.getElementById('projectTypeIndicator').hidden = true;
      if (typeof renderEventsTable === 'function') renderEventsTable([]);
      DS.toast('No projects yet. Click "+ Project" to create one.');
      return;
    }

    const current = projectsList.find(p => p.projectId === selectedProject) || projectsList[0];
    const options = projectsList.map(p => ({
      value: p.projectId,
      label: `${p.name} (${p.type})`,
    }));
    renderProjectSelect(options, current.projectId);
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
  if (ta) ta.value = code;
  openDlg('tracking-code-dialog');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-add-project')?.addEventListener('click', () => {
    document.getElementById('add-project-form')?.reset();
    const typeEl = document.getElementById('newProjectType');
    if (typeEl) typeEl.value = 'landing';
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
      const msg = err.error || 'Failed to create project';
      showDashError(msg);
      DS.toast(msg, 'er');
      return;
    }

    closeDlg('add-project-dialog');
    selectedProject = projectId;
    DS.toast(`Project "${name}" created`, 'ok');
    await loadProjects();
    showTrackingCode(projectId, type);
  });

  document.getElementById('btn-tracking-code')?.addEventListener('click', () => {
    if (!selectedProject) return;
    showTrackingCode(selectedProject, selectedProjectType);
  });

  document.getElementById('copy-tracking-btn')?.addEventListener('click', () => {
    const ta = document.getElementById('trackingCode');
    if (ta) DS.copy(ta.value);
  });

  document.getElementById('btn-delete-project')?.addEventListener('click', () => {
    if (!selectedProject) return;
    document.getElementById('del-project-label').textContent = `${selectedProjectName} (${selectedProject})`;
    openDlg('delete-project-dialog');
  });

  document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
    if (!selectedProject) return;
    const res = await authFetch(`${API_URL}/projects/${encodeURIComponent(selectedProject)}`, {
      method: 'DELETE',
    });
    closeDlg('delete-project-dialog');
    if (!res.ok) {
      DS.toast('Failed to delete project', 'er');
      return;
    }
    DS.toast(`Deleted "${selectedProjectName}"`, 'ok');
    selectedProject = null;
    await loadProjects();
  });
});
