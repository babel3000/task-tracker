(function() {
  const STORAGE_KEY = 'tasks-v1';
  let state = { work: [], personal: [] };
  let activeBoard = 'work';
  let loaded = false;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

  function dueInfo(dateStr) {
    if (!dateStr) return null;
    const today = new Date(); today.setHours(0,0,0,0);
    const d = new Date(dateStr + 'T00:00:00');
    const diffDays = Math.round((d - today) / 86400000);
    let cls = '';
    let label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    if (diffDays < 0) { cls = 'overdue'; label = 'Overdue · ' + label; }
    else if (diffDays === 0) { cls = 'soon'; label = 'Today'; }
    else if (diffDays <= 2) { cls = 'soon'; label = 'Soon · ' + label; }
    return { cls, label };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { console.error('save failed', e); }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.work = parsed.work || [];
        state.personal = parsed.personal || [];
      }
    } catch (e) {
      // no existing data, fine
    }
    loaded = true;
    render();
  }

  let pendingImage = null;

  function addTask(board) {
    const titleInput = document.getElementById('new-title');
    const prioritySel = document.getElementById('new-priority');
    const dueInput = document.getElementById('new-due');
    const notesInput = document.getElementById('new-notes');
    const linkInput = document.getElementById('new-link');
    const title = titleInput.value.trim();
    if (!title) { titleInput.focus(); return; }
    let link = linkInput.value.trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    state[board].unshift({
      id: uid(),
      title,
      priority: prioritySel.value,
      due: dueInput.value || null,
      notes: notesInput.value.trim(),
      link: link || null,
      image: pendingImage || null,
      done: false
    });
    titleInput.value = '';
    dueInput.value = '';
    notesInput.value = '';
    linkInput.value = '';
    pendingImage = null;
    notesInput.style.display = 'none';
    document.getElementById('extra-row').style.display = 'none';
    save();
    render();
  }

  function toggleDone(board, id) {
    const t = state[board].find(x => x.id === id);
    if (t) { t.done = !t.done; save(); render(); }
  }

  function deleteTask(board, id) {
    state[board] = state[board].filter(x => x.id !== id);
    save();
    render();
  }

  function switchBoard(board) {
    activeBoard = board;
    render();
  }

  function priorityOrder(p) { return { high: 0, medium: 1, low: 2 }[p] ?? 3; }

  function render() {
    const app = document.getElementById('app');
    if (!loaded) {
      app.innerHTML = '<div class="status">loading your tasks…</div>';
      return;
    }
    const tasks = state[activeBoard].slice().sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return priorityOrder(a.priority) - priorityOrder(b.priority);
    });
    const open = tasks.filter(t => !t.done);
    const done = tasks.filter(t => t.done);

    function taskHtml(t) {
      const di = dueInfo(t.due);
      return `
        <div class="task ${t.done ? 'done' : ''}">
          <div class="checkbox ${t.done ? 'checked' : ''}" data-action="toggle" data-id="${t.id}"></div>
          <div class="task-main">
            <div class="task-title">${escapeHtml(t.title)}</div>
            ${t.image ? `<img class="task-image" src="${t.image}" data-action="zoom" data-id="${t.id}" alt="attached image" />` : ''}
            ${t.link ? `<a class="task-link" href="${escapeHtml(t.link)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(t.link.replace(/^https?:\/\//, ''))}</a><br/>` : ''}
            ${t.notes ? `<div class="task-notes">${escapeHtml(t.notes)}</div>` : ''}
            <div class="task-meta">
              <span class="pill ${t.priority}">${t.priority}</span>
              ${di ? `<span class="due ${di.cls}">${di.label}</span>` : ''}
            </div>
          </div>
          <button class="del-btn" data-action="delete" data-id="${t.id}" title="Delete">✕</button>
        </div>`;
    }

    app.innerHTML = `
      <div class="header">
        <div class="brand">Tasks<span>personal &amp; professional, side by side</span></div>
      </div>
      <div class="tabs">
        <div class="tab ${activeBoard === 'work' ? 'active' : ''}" data-board="work">Work</div>
        <div class="tab ${activeBoard === 'personal' ? 'active' : ''}" data-board="personal">Personal</div>
      </div>
      <div class="body">
        <div class="add-row">
          <input type="text" id="new-title" placeholder="Add a ${activeBoard} task…" />
          <select id="new-priority">
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="low">Low</option>
          </select>
          <input type="date" id="new-due" />
          <button class="add-btn" id="add-btn">Add</button>
        </div>
        <textarea class="notes-input" id="new-notes" placeholder="Optional notes…" rows="2"></textarea>
        <div class="extra-row" id="extra-row">
          <input type="url" id="new-link" placeholder="Add a link (optional)…" />
          <button type="button" class="img-btn" id="img-btn">+ Image</button>
          <input type="file" id="img-file" accept="image/*" style="display:none" />
          <span id="img-preview-slot"></span>
        </div>
        ${open.length === 0 && done.length === 0 ? `<div class="empty">No ${activeBoard} tasks yet. Add your first one above.</div>` : ''}
        ${open.length > 0 ? open.map(taskHtml).join('') : ''}
        ${done.length > 0 ? `<div class="section-label">Done</div>` + done.map(taskHtml).join('') : ''}
      </div>
    `;

    document.querySelectorAll('.tab').forEach(el => {
      el.addEventListener('click', () => switchBoard(el.dataset.board));
    });
    document.getElementById('add-btn').addEventListener('click', () => addTask(activeBoard));
    const titleInput = document.getElementById('new-title');
    titleInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(activeBoard); });
    titleInput.addEventListener('focus', () => {
      document.getElementById('new-notes').style.display = 'block';
      document.getElementById('extra-row').style.display = 'flex';
    });
    document.getElementById('img-btn').addEventListener('click', () => {
      document.getElementById('img-file').click();
    });
    document.getElementById('img-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 3 * 1024 * 1024) {
        alert('Please choose an image under 3MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        pendingImage = reader.result;
        renderImagePreview();
      };
      reader.readAsDataURL(file);
    });
    renderImagePreview();
    document.querySelectorAll('[data-action="toggle"]').forEach(el => {
      el.addEventListener('click', () => toggleDone(activeBoard, el.dataset.id));
    });
    document.querySelectorAll('[data-action="delete"]').forEach(el => {
      el.addEventListener('click', () => deleteTask(activeBoard, el.dataset.id));
    });
    document.querySelectorAll('[data-action="zoom"]').forEach(el => {
      el.addEventListener('click', () => showLightbox(el.src));
    });
  }

  function renderImagePreview() {
    const slot = document.getElementById('img-preview-slot');
    if (!slot) return;
    if (pendingImage) {
      slot.innerHTML = `<span class="img-preview-wrap"><img class="img-preview" src="${pendingImage}" /><button class="img-preview-remove" id="remove-img">✕</button></span>`;
      document.getElementById('remove-img').addEventListener('click', () => {
        pendingImage = null;
        document.getElementById('img-file').value = '';
        renderImagePreview();
      });
    } else {
      slot.innerHTML = '';
    }
  }

  function showLightbox(src) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;z-index:9999;cursor:zoom-out;';
    overlay.innerHTML = `<img src="${src}" style="max-width:90%;max-height:90%;border-radius:8px;" />`;
    overlay.addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function escapeHtml(s) {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  load();
})();
