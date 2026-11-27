(function () {
  const I = (window.Imza = window.Imza || {});

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  const icon = (name, size = 16, cls = '') => {
    const span = document.createElement('span');
    span.className = 'ico-wrap';
    span.innerHTML = I.gfx.ui(name, size, cls);
    return span;
  };

  function button(label, { icon: ic, cls = '', onClick, title, disabled } = {}) {
    return h('button', { class: `btn ${cls}`, type: 'button', title, disabled, onClick }, ic ? icon(ic, 16) : null, label ? h('span', { text: label }) : null);
  }

  function iconButton(ic, { title, onClick, cls = '', disabled } = {}) {
    return h('button', { class: `icon-btn ${cls}`, type: 'button', title, 'aria-label': title, disabled, onClick }, icon(ic, 16));
  }

  function toast(message, { type = 'success', action, timeout = 3800 } = {}) {
    const root = document.getElementById('toasts');
    const ic = type === 'error' ? 'circle-alert' : type === 'info' ? 'info' : 'check';
    const el = h(
      'div',
      { class: `toast toast-${type}`, role: 'status' },
      icon(ic, 16),
      h('span', { class: 'toast-msg', text: message }),
      action ? h('button', { class: 'toast-action', type: 'button', text: action.label, onClick: () => { action.fn(); close(); } }) : null
    );
    root.append(el);
    requestAnimationFrame(() => el.classList.add('show'));
    let timer = setTimeout(close, type === 'error' ? timeout + 2500 : timeout);
    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', () => (timer = setTimeout(close, 1500)));
    function close() {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 250);
    }
  }

  const stack = [];

  function modal({ title, subtitle, body, actions = [], size = 'md', onClose } = {}) {
    const root = document.getElementById('modalRoot');
    const footer = actions.length
      ? h(
          'div',
          { class: 'modal-foot' },
          actions.map((a) =>
            h('button', {
              class: `btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`,
              type: 'button',
              text: a.label,
              onClick: async () => {
                if (a.onClick) {
                  const keep = await a.onClick(api);
                  if (keep === false) return;
                }
                api.close();
              },
            })
          )
        )
      : null;
    const dialog = h(
      'div',
      { class: `modal modal-${size}`, role: 'dialog', 'aria-modal': 'true' },
      h(
        'div',
        { class: 'modal-head' },
        h('div', null, h('h2', { text: title }), subtitle ? h('p', { class: 'modal-sub', text: subtitle }) : null),
        iconButton('x', { title: 'Kapat', onClick: () => api.close() })
      ),
      h('div', { class: 'modal-body' }, body),
      footer
    );
    const backdrop = h('div', { class: 'modal-backdrop' }, dialog);
    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) api.close();
    });
    const api = {
      el: dialog,
      body: dialog.querySelector('.modal-body'),
      close() {
        if (api.closed) return;
        api.closed = true;
        const i = stack.indexOf(api);
        if (i >= 0) stack.splice(i, 1);
        backdrop.classList.remove('show');
        setTimeout(() => backdrop.remove(), 180);
        if (onClose) onClose();
      },
    };
    stack.push(api);
    root.append(backdrop);
    requestAnimationFrame(() => backdrop.classList.add('show'));
    setTimeout(() => {
      const f = dialog.querySelector('input:not([type=hidden]):not([type=checkbox]), textarea');
      if (f) f.focus();
    }, 60);
    return api;
  }

  function confirm(message, { title = 'Emin misiniz?', okLabel = 'Tamam', danger = false } = {}) {
    return new Promise((resolve) => {
      let answered = false;
      modal({
        title,
        size: 'sm',
        body: h('p', { class: 'confirm-text', text: message }),
        actions: [
          { label: 'Vazgeç' },
          { label: okLabel, primary: !danger, danger, onClick: () => ((answered = true), resolve(true)) },
        ],
        onClose: () => !answered && resolve(false),
      });
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) {
      e.preventDefault();
      stack[stack.length - 1].close();
    }
  });

  I.ui = { h, icon, button, iconButton, toast, modal, confirm, hasModal: () => stack.length > 0 };
})();
