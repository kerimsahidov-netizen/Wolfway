const cloud = 'https://wolfway-sync.willedyarrow.chatgpt.site';
const enc = new TextEncoder();
const hex = (bytes) => Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const unique = (items) => [...new Set(items)];
const list = (v) => (Array.isArray(v) ? v : []);
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const keys = (...objects) =>
  unique(objects.flatMap((x) => Object.keys(object(x)))).filter(
    (k) => !['__proto__', 'constructor', 'prototype'].includes(k),
  );

// Three-way merge against the last cloud revision acknowledged by this tab.
export function mergeProgress(base, local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const pick = (b, l, r) => (same(l, b) ? r : l);
  const combine = (b, l, r) =>
    Object.fromEntries(
      keys(b, l, r)
        .map((k) => [k, pick(b?.[k], l?.[k], r?.[k])])
        .filter(([, v]) => v !== undefined),
    );
  const mergeList = (l, r) => unique([...list(r), ...list(l)]);
  const result = combine(base, local, remote);
  result.completed = {};
  for (const k of keys(local.completed, remote.completed))
    result.completed[k] = mergeList(local.completed?.[k], remote.completed?.[k]);
  const p = local.practice || {},
    q = remote.practice || {},
    bp = base?.practice;
  result.practice = combine(bp, p, q);
  for (const k of ['days', 'dictation', 'badges']) result.practice[k] = mergeList(p[k], q[k]);
  result.practice.saved = mergeList(p.saved, q.saved).filter(
    (id) => !list(bp?.saved).includes(id) || (list(p.saved).includes(id) && list(q.saved).includes(id)),
  );
  const l = local.study || {},
    r = remote.study || {},
    b = base?.study;
  const s = (result.study = combine(b, l, r));
  for (const k of ['words', 'errors']) s[k] = combine(b?.[k], l[k], r[k]);
  s.scores = {};
  for (const id of keys(l.scores, r.scores)) {
    const score = {};
    for (const field of ['total', 'right']) {
      const count = (x) => Number(x?.scores?.[id]?.[field]) || 0;
      score[field] = Math.max(count(l), count(r), count(l) + count(r) - count(b));
    }
    s.scores[id] = score;
  }
  if (l.exam && r.exam && same(l.exam.ids, r.exam.ids) && l.exam.answers.length < r.exam.answers.length)
    s.exam = r.exam;
  if (s.exam && same(s.exam.ids, s.last?.ids)) s.exam = null;
  result.missed = combine(base?.missed, local.missed, remote.missed);
  result.positions = combine(base?.positions, local.positions, remote.positions);
  if (result.resume && result.completed.A1?.includes(result.resume.index)) delete result.resume;
  for (const id of Object.keys(result.positions)) {
    if (result.completed[id]?.includes(result.positions[id]?.index)) delete result.positions[id];
  }
  return result;
}

export async function credentials(email, password) {
  const address = email.toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) || address.length > 254)
    throw Error('Проверь адрес почты.');
  if (password.length < 12 || password.length > 128)
    throw Error('Пароль должен содержать от 12 до 128 символов.');
  const login = hex(await crypto.subtle.digest('SHA-256', enc.encode('wolfway:1:' + address)));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const proof = hex(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('wolfway-password:' + login), iterations: 600000 },
      key,
      256,
    ),
  );
  return { login, proof };
}

export function createAccounts(snapshot) {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const api = local ? '/api/account' : cloud;
  const sessionKey = 'wolfway-session-v1';
  const $ = (s) => document.querySelector(s);
  const dialog = $('#auth');
  let user = null,
    dirty = false,
    timer,
    active = null,
    refresh,
    status = '';
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    if (saved && saved.until > Date.now() && /^[a-f0-9]{64}$/.test(saved.token)) user = saved;
  } catch {}
  const current = () => (user ? sessionStorage : localStorage);
  const key = () => (user ? 'wolfway-cloud-' + user.id : 'wolfway-v1');
  const message = (text) => {
    status = text;
    document.querySelectorAll('[data-sync-status]').forEach((n) => (n.textContent = text));
  };
  function persist() {
    sessionStorage.setItem(sessionKey, JSON.stringify(user));
  }
  async function request(route, data = {}, token = user?.token) {
    let res, body;
    try {
      res = await fetch(api + '/' + route, {
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(16000),
        headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Wolfway-Session': token } : {}) },
        body: JSON.stringify(data),
      });
      body = await res.json();
    } catch {
      throw Error('Сервер аккаунтов недоступен. Проверь соединение и попробуй снова.');
    }
    if (!res.ok)
      throw Object.assign(Error(body.error || 'Не удалось выполнить запрос.'), { status: res.status });
    return body;
  }
  function stored() {
    return JSON.parse(current().getItem(key()) || 'null');
  }
  async function reconcile() {
    if (!user) return;
    message('Синхронизация…');
    for (let i = 0; i < 5; i++) {
      const remote = await request('read');
      if (remote.id !== user.id) throw Error('Войди снова.');
      const before = stored();
      const merged =
        remote.revision === user.revision ? before : mergeProgress(user.base, before, remote.progress);
      let revision = remote.revision;
      if (!same(merged, remote.progress)) {
        try {
          revision = (await request('save', { progress: merged, revision })).revision;
        } catch (e) {
          if (e.status === 409) continue;
          throw e;
        }
      }
      const latest = stored();
      const final = same(latest, before) ? merged : mergeProgress(before, latest, merged);
      user.base = merged;
      user.revision = revision;
      current().setItem(key(), JSON.stringify(final));
      persist();
      if (!same(final, latest)) refresh?.(final);
      dirty = !same(final, merged);
      if (!dirty) {
        message(
          'Синхронизировано · ' + new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }),
        );
        return;
      }
    }
    throw Error('Есть несохранённые изменения. Повторим синхронизацию.');
  }
  function sync() {
    if (!user) return;
    return (active ??= reconcile()
      .then(() => true)
      .catch((e) => {
        message(
          e.status === 401
            ? 'Сеанс истёк. Войди снова для синхронизации.'
            : 'Нет синхронизации. Изменения пока только в этой вкладке.',
        );
        return false;
      })
      .finally(() => {
        active = null;
      }));
  }
  function changed() {
    if (!user) return;
    dirty = true;
    message('Сохраняем изменения…');
    clearTimeout(timer);
    timer = setTimeout(sync, 450);
  }
  function start(onRefresh) {
    refresh = onRefresh;
    if (!user) return;
    globalThis.addEventListener('beforeunload', (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    });
    globalThis.addEventListener('online', sync);
    globalThis.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || dirty) sync();
    });
    setInterval(() => {
      if (!document.hidden) sync();
    }, 25000);
    sync();
  }
  function panel() {
    return `<section class="account-panel"><div><h2>${user ? 'Аккаунт Wolfway' : 'Сохраняй прогресс на всех устройствах'}</h2><p data-sync-status>${user ? status || 'Проверяем обновления…' : 'Войди с почтой и паролем. В гостевом режиме прогресс остаётся в этом браузере.'}</p></div>
   <div>${user ? '<button class="primary" data-auth="sync">Синхронизировать</button><button class="study-button" data-auth="manage">Мой аккаунт</button>' : '<button class="primary" data-auth="register">Регистрация</button><button class="study-button" data-auth="login">Войти</button>'}</div></section>`;
  }
  async function leave(remove, pass) {
    clearTimeout(timer);
    if (remove) {
      await active;
      await request('delete', await credentials(user.email, pass));
    } else {
      try {
        if (!(await sync())) throw Error();
        await request('logout');
      } catch {
        if (
          !confirm(
            'Нет связи с аккаунтом. Выйти только на этом устройстве? Несохранённые изменения пропадут.',
          )
        )
          throw Error('Выход отменён.');
      }
    }
    dirty = false;
    current().removeItem(key());
    sessionStorage.removeItem(sessionKey);
    user = null;
    location.reload();
  }
  let available = local;
  async function checkServer(mode) {
    dialog.innerHTML =
      '<p role="status">Проверяем связь с Wolfway…</p><button class="study-button" data-close>Закрыть</button>';
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
    const marker = dialog.firstElementChild;
    try {
      await request('read', {}, null);
    } catch (e) {
      available = e.status === 401 && e.message === 'Сеанс завершён. Войди снова.';
    }
    if (!dialog.open || marker !== dialog.firstElementChild) return;
    if (available) {
      open(mode);
      return;
    }
    marker.textContent =
      'Сервер аккаунтов пока недоступен. Ты можешь проходить уроки как гость и переносить прогресс через файл в профиле.';
    const retry = document.createElement('button');
    retry.className = 'primary';
    retry.textContent = 'Повторить';
    retry.onclick = () => open(mode);
    dialog.append(retry);
  }
  function open(mode) {
    if (mode === 'sync') {
      sync();
      return;
    }
    const join = mode === 'register',
      manage = mode === 'manage',
      remove = mode === 'delete';
    if (!user && !available) return checkServer(mode);
    let guest = false;
    try {
      guest = !user && Boolean(stored()?.onboarded);
    } catch {}
    dialog.oncancel = null;
    dialog.innerHTML = `<div class="modal-top"><span>WOLFWAY</span><button aria-label="Закрыть" class="icon-button" data-close>×</button></div>
   <h2>${manage ? 'Аккаунт Wolfway' : remove ? 'Удалить аккаунт?' : join ? 'Создать аккаунт' : 'Войти в Wolfway'}</h2>
   ${local ? '<p>Этот аккаунт работает только на локальном сервере.</p>' : ''}
   <p data-email></p>
   <form>
    ${
      manage
        ? ''
        : `${remove ? '<p>Все данные этого аккаунта будут удалены со всех устройств. Это действие нельзя отменить.</p>' : '<label>Электронная почта<input type="email" name="email" autocomplete="username" maxlength="254" required></label>'}
    <label>Пароль<input type="password" name="password" autocomplete="${join ? 'new-password' : 'current-password'}" minlength="12" maxlength="128" required></label>
    ${join ? '<label>Повтори пароль<input type="password" name="confirm" autocomplete="new-password" minlength="12" required></label><p>Минимум 12 символов. Сохрани пароль. Подтверждение почты и восстановление по письму пока недоступны.</p>' : ''}
    ${guest ? '<label class="transfer"><input name="transfer" type="checkbox" ' + (join ? 'checked' : '') + '> Перенести мой гостевой прогресс с этого устройства</label>' : ''}`
    }
    <p role="alert"></p>
    <button class="primary wide" type="submit">${manage ? 'Выйти' : remove ? 'Удалить навсегда' : join ? 'Зарегистрироваться' : 'Войти'}</button>
    <button type="button" class="study-button" data-switch>${manage ? 'Удалить аккаунт' : remove ? 'Отмена' : join ? 'Уже есть аккаунт · Войти' : 'Создать аккаунт'}</button>
   </form><p>${manage ? 'Вход действует в этой вкладке до 24 часов. Для доступа с другого устройства используй ту же почту.' : remove ? '' : 'Прогресс, профиль и избранное синхронизируются. Аудиозаписи и переписка не загружаются в аккаунт.'}</p>`;
    const form = dialog.querySelector('form');
    dialog.querySelector('[data-email]').textContent = user?.email || '';
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.querySelector('[data-switch]').onclick = () =>
      open(manage ? 'delete' : remove ? 'manage' : join ? 'login' : 'register');
    if (!dialog.open) dialog.showModal();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const feedback = form.querySelector('[role=alert]');
      const fields = new FormData(form);
      const email = fields.get('email')?.trim().toLowerCase(),
        pass = fields.get('password');
      if (join && pass !== fields.get('confirm')) {
        feedback.textContent = 'Пароли не совпадают.';
        return;
      }
      dialog.querySelectorAll('button').forEach((b) => (b.disabled = true));
      dialog.oncancel = (e) => e.preventDefault();
      feedback.textContent = 'Подожди немного…';
      try {
        if (user) return await leave(remove, pass);
        try {
          sessionStorage.setItem(sessionKey, 'null');
          sessionStorage.removeItem(sessionKey);
        } catch {
          throw Error('Разреши хранение данных сайта для входа.');
        }
        const input = await credentials(email, pass);
        const guestProgress = fields.has('transfer') ? snapshot() : null;
        const result = await request(mode, input);
        const initial = guestProgress || {
          name: 'Путешественник',
          level: 'A0',
          onboarded: false,
          routeVersion: 2,
          completed: {},
        };
        const progress =
          result.progress && guestProgress
            ? mergeProgress(null, guestProgress, result.progress)
            : result.progress || initial;
        user = {
          id: result.id,
          token: result.token,
          email,
          revision: result.revision,
          base: result.progress,
          until: Date.now() + 86400000,
        };
        current().setItem(key(), JSON.stringify(progress));
        persist();
        if (!(await sync())) throw Error('Не удалось сохранить данные. Войди ещё раз.');
        location.reload();
      } catch (error) {
        if (!manage && !remove && user) {
          sessionStorage.removeItem(sessionKey);
          sessionStorage.removeItem(key());
          user = null;
        }
        feedback.textContent = error.message;
        dialog.querySelectorAll('button').forEach((b) => (b.disabled = false));
        dialog.oncancel = null;
      }
    };
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-auth]');
    if (b) open(b.dataset.auth);
  });
  return {
    panel,
    start,
    changed,
    status: () => status || 'Облако',
    read: stored,
    write: (value) => current().setItem(key(), JSON.stringify(value)),
    signedIn: () => Boolean(user),
  };
}
