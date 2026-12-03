'use strict';

function createWishGuide(getState, getOpenTask) {
  const storageKey = 'wish-todo-v3-tour';
  const app = document.querySelector('.app');
  const dialog = document.querySelector('dialog');
  const spotlight = document.createElement('div');
  const tip = document.createElement('section');
  spotlight.className = 'spotlight';
  spotlight.setAttribute('aria-hidden', 'true');
  tip.className = 'tour-tip';
  tip.id = 'wish-tour-tip';
  tip.setAttribute('aria-label', '操作指引');
  tip.innerHTML = '<div><strong></strong><button type="button" data-tour-skip>跳过指引</button></div><p></p>';
  spotlight.hidden = tip.hidden = true;
  document.body.append(spotlight, tip);

  let complete = false;
  try { complete = localStorage.getItem(storageKey) === 'done'; } catch {}
  let reachedProject = false;
  let target = null;
  let described = null;
  let stepId = '';
  let frame = 0;

  function active() {
    return !complete && !getState().archive;
  }

  function finish() {
    complete = true;
    try { localStorage.setItem(storageKey, 'done'); } catch {}
    clear();
  }

  function restart() {
    complete = false;
    reachedProject = false;
    try { localStorage.removeItem(storageKey); } catch {}
    clear();
  }

  function clear() {
    target = null;
    stepId = '';
    spotlight.hidden = tip.hidden = true;
    described?.removeAttribute('aria-describedby');
    described = null;
    dialog.querySelector('.tour-dialog')?.remove();
    dialog.querySelector('.tour-action')?.classList.remove('tour-action');
  }

  function step() {
    const { page, saved, done, archive } = getState();
    if (!active()) return null;
    if (dialog.open) {
      const action = dialog.querySelector('[data-act="wishGo:tasks"], [data-act="wishGo:bloom"], [data-act="wishGo:feedback"]');
      if (!action || page !== 'garden') return null;
      if (action.dataset.act === 'wishGo:feedback') {
        return ['wish-feedback', action, '查看机构反馈', '打开机构反馈，就可以把这次心愿归档。'];
      }
      if (action.dataset.act === 'wishGo:bloom') {
        return ['wish-bloom', action, '让心愿开花', '已集满 5 滴水，点这里查看模拟结算。'];
      }
      return ['water', action, '去浇水', '打开「日行一善」，选一项任务开始为这个心愿浇水。'];
    }
    if (page === 'project' && !saved) {
      const summary = app.querySelector('.project-summary')?.getBoundingClientRect();
      const footerTop = app.querySelector('footer').getBoundingClientRect().top;
      if (summary && summary.top + 40 <= footerTop && summary.bottom > 60) reachedProject = true;
      if (reachedProject) return ['save', '[data-act="save"]', '把心愿存进花园', '点「存进花园」，把这个助学项目保存为一颗心愿种子。'];
    }
    if (page === 'garden' && saved) {
      return ['wish', '[data-act="wish"]', '找回同一个心愿', '点花园里的「心愿待办」信箱，打开刚刚保存的助学心愿。'];
    }
    if (page === 'tasks') {
      const drops = Object.keys(done).length;
      if (drops === 5) return ['bloom', '#ready button', '集满 5 滴水', '点「让心愿开花」，查看模拟公益金结算。'];
      return ['tasks', '.task-list', '选择一项任务', '五项任务自由选择，每完成一项浇 1 滴水。还差 '+(5 - drops)+' 滴。'];
    }
    if (page === 'bloom') {
      return ['feedback', '[data-act="go:feedback"]', '查看机构反馈', '查看这笔模拟助学金的用途和项目反馈。'];
    }
    if (page === 'feedback' && !archive) {
      return ['archive', '[data-act="archive"]', '归档到好事记录', '点「归档到好事记录」完成指引，之后可以自由浏览。'];
    }
    return null;
  }

  function renderDialog(button, title, copy) {
    spotlight.hidden = tip.hidden = true;
    if (dialog.querySelector('.tour-dialog')) return;
    const note = document.createElement('section');
    note.id = 'wish-dialog-tip';
    note.className = 'tour-dialog';
    note.innerHTML = '<div><strong></strong><button type="button" data-tour-skip>跳过指引</button></div><p></p>';
    note.querySelector('strong').textContent = title;
    note.querySelector('p').textContent = copy;
    button.before(note);
    button.classList.add('tour-action');
    button.setAttribute('aria-describedby', note.id);
    described = button;
    button.focus({ preventScroll: true });
  }

  function placeSpotlight(node, group, compact) {
    const rect = node.getBoundingClientRect();
    const appRect = app.getBoundingClientRect();
    const header = app.querySelector('header').getBoundingClientRect();
    const footer = app.querySelector('footer').getBoundingClientRect();
    const edge = 5;
    const top = Math.max(group ? header.bottom + 1 : 1, rect.top - edge);
    const bottom = Math.min(group ? footer.top : innerHeight - 1, rect.bottom + edge);
    const left = Math.max(1, rect.left - edge);
    const right = Math.min(innerWidth - 1, rect.right + edge);

    if (bottom - top < 14) {
      spotlight.hidden = tip.hidden = true;
      return;
    }

    spotlight.hidden = tip.hidden = false;
    Object.assign(spotlight.style, {
      top: top+'px', left: left+'px', width: (right - left)+'px', height: (bottom - top)+'px'
    });
    tip.classList.toggle('compact', compact);
    const tipRect = tip.getBoundingClientRect();
    const minimumLeft = appRect.left + 12;
    const maximumLeft = appRect.right - tipRect.width - 12;
    const center = left + (right - left - tipRect.width) / 2;
    const tipLeft = compact ? maximumLeft : Math.min(Math.max(center, minimumLeft), maximumLeft);
    const gap = 10;
    const above = top - tipRect.height - gap;
    const below = bottom + gap;
    const fitsBelow = below + tipRect.height < footer.top;
    const tipTop = compact
      ? Math.max(8, (header.bottom - tipRect.height) / 2)
      : above >= 8 ? above : fitsBelow ? below : Math.max(8, header.bottom - tipRect.height - 4);
    Object.assign(tip.style, { top: tipTop+'px', left: tipLeft+'px' });
  }

  function update() {
    frame = 0;
    const current = step();
    if (!current) {
      clear();
      return;
    }
    const [id, selector, title, copy] = current;
    const node = typeof selector === 'string' ? app.querySelector(selector) : selector;
    if (!node) return;
    const changed = stepId !== id || target !== node;
    if (changed) clear();
    stepId = id;
    target = node;
    if (dialog.open) {
      renderDialog(node, title, copy);
      return;
    }
    const group = id === 'tasks';
    const compact = group && Boolean(getOpenTask());
    if (tip.querySelector('strong').textContent !== title) tip.querySelector('strong').textContent = title;
    if (tip.querySelector('p').textContent !== copy) tip.querySelector('p').textContent = copy;
    if (changed) {
      const rect = node.getBoundingClientRect();
      if (id !== 'save' && (rect.top > innerHeight * .78 || rect.bottom < 60)) {
        node.scrollIntoView({ block: group ? 'start' : 'center', behavior: 'instant' });
      }
      if (!group) {
        node.setAttribute('aria-describedby', tip.id);
        described = node;
        node.focus({ preventScroll: true });
      }
    }
    placeSpotlight(node, group, compact);
  }

  function refresh() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  document.addEventListener('click', event => {
    if (event.target.closest('[data-tour-skip]')) {
      finish();
      return;
    }
    if (target && !dialog.open && !tip.hidden && !target.contains(event.target) && !tip.contains(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener('keydown', event => {
    if (!target || dialog.open || tip.hidden) return;
    if (event.key === 'Escape') {
      finish();
      return;
    }
    if (event.key !== 'Tab') return;
    const buttons = target.matches('button') ? [target] :
      [...target.querySelectorAll('button:not(:disabled)')].filter(button => !button.closest('[inert]'));
    buttons.push(tip.querySelector('button'));
    const index = buttons.indexOf(document.activeElement);
    if (index === -1 || (event.shiftKey ? index === 0 : index === buttons.length - 1)) {
      event.preventDefault();
      buttons[event.shiftKey ? buttons.length - 1 : 0].focus();
    }
  });

  dialog.addEventListener('close', refresh);
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  document.querySelector('main').addEventListener('transitionend', refresh);
  return { active, finish, refresh, restart };
}
