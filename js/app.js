/* TaskPath Academy — concept demo app */
(function () {
  'use strict';
  const { TASKS, FIELDS, MODULES, EPISODES, MILESTONES } = window.TPA_DATA;
  const engine = new window.TPAEngine(TASKS);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const ico = (id) => `<svg><use href="#i-${id}"/></svg>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (t) => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const hasGsap = typeof window.gsap !== 'undefined';
  if (!hasGsap) document.documentElement.classList.add('no-gsap');

  const ACCOUNTS = {
    free: { id: 'u_free_1001', name: 'test_free_01', tier: 'free', initials: 'TF' },
    paid: { id: 'u_paid_2001', name: 'test_paid_01', tier: 'paid', initials: 'TP' },
  };
  const EP = Object.fromEntries(EPISODES.map((e) => [e.id, e]));
  const MOD = Object.fromEntries(MODULES.map((m) => [m.id, m]));

  /* ------------------------------------------------------------ progress state */
  const PKEY = 'tpa-progress-v2';
  const freshP = () => ({ tier: 'free', qa: false, current: 'm5e1', acc: { u_free_1001: {}, u_paid_2001: {} }, seeded: false });
  let P;
  try { P = JSON.parse(localStorage.getItem(PKEY)) || freshP(); } catch { P = freshP(); }
  const saveP = () => { try { localStorage.setItem(PKEY, JSON.stringify(P)); } catch {} };
  const acc = () => ACCOUNTS[P.tier];
  const prog = (epId, a = acc()) => (P.acc[a.id][epId] = P.acc[a.id][epId] || { w: 0, v: false, t: false, max: 0 });

  function seed() {
    Object.values(ACCOUNTS).forEach((a) => {
      const rows = [];
      EPISODES.filter((e) => ['m1', 'm2', 'm3', 'm4'].includes(e.module)).forEach((e) => {
        const p = prog(e.id, a);
        p.v = true; p.w = 1;
        if (e.task) { p.t = true; rows.push([e.task, e.id]); }
      });
      engine.seed(a.id, rows);
    });
    P.seeded = true; saveP();
  }
  if (!P.seeded || !engine.s.ledger.length) { P = freshP(); engine.reset(); seed(); }

  /* ------------------------------------------------------------ unlock rules */
  const path = (tier = P.tier) => EPISODES.filter((e) => tier === 'paid' || !e.paid);
  const complete = (e, a = acc()) => { const p = prog(e.id, a); return p.v && (e.req !== 'required' || p.t); };
  function access(e) {
    if (e.paid && P.tier !== 'paid') return 'preview';
    if (P.qa) return 'open';
    const list = path(); const i = list.indexOf(e);
    if (i <= 0) return 'open';
    return complete(list[i - 1]) ? 'open' : 'locked';
  }
  function firstOpen() { const list = path(); return list.find((e) => !complete(e) && access(e) !== 'locked') || list[list.length - 1]; }
  function nextInPath(e) { const list = path(); const i = list.indexOf(e); return i >= 0 ? list[i + 1] : null; }

  /* ------------------------------------------------------------ toasts */
  function toast(msg, kind = '', icon = 'check') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = ico(icon) + `<div>${msg}</div>`;
    $('#toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); }, 3600);
  }

  /* ------------------------------------------------------------ tier switch */
  function setTier(t, quiet) {
    P.tier = t; saveP();
    const box = $('.tier');
    box.classList.toggle('paid', t === 'paid');
    $$('.tier__btn').forEach((b) => b.classList.toggle('on', b.dataset.tier === t));
    const on = $(`.tier__btn[data-tier="${t}"]`);
    const pill = $('.tier__pill');
    pill.style.left = on.offsetLeft + 'px'; pill.style.width = on.offsetWidth + 'px';
    if (!EP[P.current] || access(EP[P.current]) === 'locked') P.current = firstOpen().id;
    renderMember(); renderCurriculum();
    loadEpisode(EP[P.current], false);
    $('#dbUser').textContent = 'fresh QA users per run';
    if (!quiet) toast(`Switched to <b>${acc().name}</b> (${t === 'paid' ? 'paid' : 'free'} member)`, t === 'paid' ? 'gold' : '', t === 'paid' ? 'crown' : 'eye');
  }
  $$('.tier__btn').forEach((b) => b.addEventListener('click', () => setTier(b.dataset.tier)));
  document.addEventListener('click', (ev) => {
    const sw = ev.target.closest('[data-tier-switch]');
    if (sw) setTier(sw.dataset.tierSwitch);
    const op = ev.target.closest('[data-open]');
    if (op) {
      if (op.dataset.as && op.dataset.as !== P.tier) setTier(op.dataset.as, true);
      openEpisode(op.dataset.open, true);
    }
  });

  /* ------------------------------------------------------------ member card */
  function renderMember() {
    const a = acc();
    $('#memAvatar').textContent = a.initials;
    $('#memAvatar').classList.toggle('paid', a.tier === 'paid');
    $('#memName').textContent = a.name;
    $('#memId').textContent = 'user_id ' + a.id + ' · ' + a.tier;
    const list = path(); const done = list.filter((e) => complete(e)).length;
    const pct = Math.round((done / list.length) * 100);
    $('#memPct').textContent = pct + '%';
    $('#memRing .ring-prog__v').style.strokeDashoffset = 113.1 * (1 - pct / 100);
    $('#memDone').textContent = `${done}/${list.length}`;
    const b = engine.s.balances[a.id] || { EW: 0, ART: 0 };
    $('#balEW').textContent = b.EW; $('#balART').textContent = b.ART;
  }

  /* ------------------------------------------------------------ curriculum */
  function renderCurriculum() {
    const cur = EP[P.current];
    $('#curriculum').innerHTML = MODULES.map((m) => {
      const done = m.episodes.filter((e) => complete(e)).length;
      const open = cur && cur.module === m.id;
      return `<div class="cmod ${m.paid ? 'cmod--paid' : ''} ${open ? 'open' : ''}" data-mod="${m.id}">
        <button class="cmod__head"><img src="${m.cover}" alt="" loading="lazy"><div><small>${m.code}${m.paid ? ' · paid' : ''}</small><b>${esc(m.title)}</b></div><span class="cmod__count">${done}/${m.episodes.length}</span></button>
        <div class="cmod__eps">${m.episodes.map((e) => {
          const a = access(e); const p = prog(e.id);
          let st = 'play', cls = '';
          if (complete(e)) { st = 'check'; cls = 'done'; } else if (a === 'locked') { st = 'lock'; cls = 'locked'; } else if (a === 'preview') { st = 'eye'; cls = 'preview'; } else if (p.v) { cls = 'half'; }
          return `<button class="ep ${cls} ${e.id === P.current ? 'active' : ''}" data-ep="${e.id}"><span class="ep__st">${ico(st)}</span>
            <span class="ep__t">EP${e.n} · ${esc(e.title)}<em>${e.task ? e.task : 'no task'}${e.req === 'optional' ? ' · optional' : ''}</em></span>
            ${e.produced ? '<span class="ep__tag ep__tag--hd">1080p</span>' : ''}${e.paid ? '<span class="ep__tag">PAID</span>' : ''}</button>`;
        }).join('')}</div></div>`;
    }).join('');
    const act = $('#curriculum .ep.active');
    if (act) { const c = $('#curriculum'); const top = act.offsetTop - c.offsetTop - 120; if (top > c.scrollTop + c.clientHeight - 60 || top < c.scrollTop) c.scrollTop = top; }
  }
  $('#curriculum').addEventListener('click', (ev) => {
    const ep = ev.target.closest('.ep');
    if (ep) return openEpisode(ep.dataset.ep);
    const h = ev.target.closest('.cmod__head');
    if (h) h.parentElement.classList.toggle('open');
  });

  /* ------------------------------------------------------------ player */
  const video = $('#video'), player = $('#player');
  let watched = new Set(), previewLimit = 0, current = null, warnT = 0;

  function openEpisode(id, scroll) {
    const e = EP[id]; if (!e) return;
    if (access(e) === 'locked') {
      toast('Locked: finish the previous lesson first (video + task). Use <b>QA mode</b> to test any lesson.', 'bad', 'lock');
      return;
    }
    P.current = id; saveP();
    renderCurriculum();
    loadEpisode(e, true);
    if (scroll) $('#course').scrollIntoView({ behavior: 'smooth' });
  }

  function genVTT(e, dur) {
    const lines = [
      `${e.title}.`,
      'Follow along on a test account. No real data is shown.',
      e.task ? `When the video ends, tap “Go Complete Task” (${e.task}).` : 'This lesson has no required task. It completes after the video.',
    ];
    const seg = dur / lines.length; const ts = (t) => { const ms = Math.round(t * 1000); return `00:${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
    return 'WEBVTT\n\n' + lines.map((l, i) => `${ts(i * seg + 0.2)} --> ${ts((i + 1) * seg - 0.2)}\n${l}\n`).join('\n');
  }

  function setTrack(src, showing) {
    $$('track', video).forEach((t) => t.remove());
    if (!src) return;
    const tr = document.createElement('track');
    tr.kind = 'subtitles'; tr.label = 'English'; tr.srclang = 'en'; tr.src = src;
    if (showing) tr.default = true;
    video.appendChild(tr);
    setTimeout(() => { if (video.textTracks[0]) video.textTracks[0].mode = showing ? 'showing' : 'hidden'; $('#ctlCC').classList.toggle('on', !!showing); }, 50);
  }

  function loadEpisode(e, autoplay) {
    const changed = !current || current.id !== e.id || video.getAttribute('src') !== e.src;
    current = e;
    const m = MOD[e.module];
    $('#piModule').textContent = `${m.code} · Episode ${e.n}`;
    $('#piTitle').textContent = e.title;
    $('#playerIntro').style.display = e.produced ? 'none' : '';
    $('#lessonCrumb').textContent = `${m.code} · ${m.title}`;
    $('#lessonTitle').textContent = e.title;
    const p = prog(e.id);
    if (changed) {
      video.pause();
      player.classList.remove('playing');
      video.src = e.src; video.poster = e.poster;
      watched = new Set();
      if (e.subs) setTrack(e.subs + '.vtt', false);
      else setTrack(null);
      video.load();
    }
    previewLimit = 0;
    $('#paywallOverlay').classList.remove('on');
    if (!changed && video.duration) computePreview();
    renderLesson();
    if (autoplay && access(e) !== 'locked') video.play().catch(() => {});
  }

  video.addEventListener('loadedmetadata', () => {
    if (!current) return;
    if (!current.subs) setTrack(URL.createObjectURL(new Blob([genVTT(current, video.duration)], { type: 'text/vtt' })), true);
    computePreview();
    updateTime();
  });

  function computePreview() {
    previewLimit = 0;
    if (current && current.paid && P.tier !== 'paid') {
      previewLimit = current.produced ? 30 : Math.max(4, Math.min(30, Math.round((video.duration || 10) * 0.4)));
      $('#pwSecs').textContent = previewLimit;
    }
    const pv = $('#seekPreview');
    if (previewLimit && video.duration) { pv.style.display = 'block'; pv.style.width = (100 - (previewLimit / video.duration) * 100) + '%'; }
    else pv.style.display = 'none';
  }

  function ratio() { const total = Math.max(1, Math.ceil((video.duration || 1) - 0.05)); return Math.min(1, watched.size / total); }

  function updateTime() {
    const d = video.duration || 0, t = video.currentTime || 0;
    $('#ctlTime').textContent = `${fmt(t)} / ${fmt(d)}`;
    if (!d) return;
    const p = prog(current.id);
    const maxPct = Math.min(100, (Math.max(p.max || 0, ...[...watched].map((s) => s + 1), 0) / d) * 100);
    $('#seekCur').style.width = (t / d) * 100 + '%';
    $('#seekWatched').style.width = (p.v ? 100 : maxPct) + '%';
    $('#seekKnob').style.left = (t / d) * 100 + '%';
  }

  video.addEventListener('timeupdate', () => {
    if (!current) return;
    const t = video.currentTime, p = prog(current.id);
    if (previewLimit && t >= previewLimit) {
      video.pause(); if (t > previewLimit + 0.4) video.currentTime = previewLimit;
      $('#paywallOverlay').classList.add('on');
    }
    if (!video.seeking) watched.add(Math.floor(t));
    p.max = Math.max(p.max || 0, t);
    if (!p.v) {
      p.w = Math.max(p.w || 0, ratio());
      if (p.w >= 0.9 && !previewLimit) markVideoDone();
    }
    updateTime(); renderChecks();
  });
  video.addEventListener('seeking', () => {
    if (!current) return;
    const p = prog(current.id);
    if (!p.v && video.currentTime > (p.max || 0) + 1.2) {
      video.currentTime = p.max || 0;
      const now = Date.now();
      if (now - warnT > 1500) { warnT = now; flash('Skipping ahead isn’t counted. Watch to unlock.'); }
    }
  });
  video.addEventListener('play', () => player.classList.add('playing'));
  video.addEventListener('pause', () => player.classList.remove('playing'));
  video.addEventListener('play', () => { $('#ctlPlay').innerHTML = ico('pause'); });
  video.addEventListener('pause', () => { $('#ctlPlay').innerHTML = ico('play'); });
  video.addEventListener('ended', () => {
    const p = prog(current.id);
    if (!p.v && ratio() >= 0.85) markVideoDone();
    if (p.v && current.task && !p.t && !(current.paid && P.tier !== 'paid')) $('#goTask').classList.add('pulse');
  });

  function flash(msg) { const t = $('#playerToast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); }

  function markVideoDone() {
    const p = prog(current.id);
    if (p.v) return;
    p.v = true; p.w = 1; saveP();
    if (current.req !== 'required') {
      const nx = nextInPath(current);
      toast(`Lesson complete${current.req === 'optional' ? ' (task is optional)' : ''}${nx ? ` · <b>${MOD[nx.module].code} EP${nx.n}</b> unlocked` : ''}`, '', 'bolt');
    } else {
      toast('Video complete. Now tap <b>Go Complete Task</b>.', '', 'play');
      $('#goTask').classList.add('pulse');
    }
    renderAll();
  }

  /* controls */
  const togglePlay = () => {
    if (previewLimit && video.currentTime >= previewLimit - 0.2) { $('#paywallOverlay').classList.add('on'); return; }
    video.paused ? video.play().catch(() => {}) : video.pause();
  };
  $('#bigPlay').addEventListener('click', togglePlay);
  $('#ctlPlay').addEventListener('click', togglePlay);
  video.addEventListener('click', togglePlay);
  $('#seek').addEventListener('click', (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    let target = ((ev.clientX - r.left) / r.width) * (video.duration || 0);
    const p = prog(current.id);
    if (!p.v && target > (p.max || 0)) { target = p.max || 0; flash('You can only seek within what you’ve watched.'); }
    if (previewLimit) target = Math.min(target, previewLimit - 0.3);
    video.currentTime = target;
  });
  $('#ctlCC').addEventListener('click', () => {
    const tr = video.textTracks[0]; if (!tr) return flash('No soft subtitles for this clip');
    tr.mode = tr.mode === 'showing' ? 'hidden' : 'showing';
    $('#ctlCC').classList.toggle('on', tr.mode === 'showing');
  });
  $('#ctlFull').addEventListener('click', () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (player.requestFullscreen) player.requestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  });

  /* ------------------------------------------------------------ lesson panel */
  function renderChecks() {
    const e = current; if (!e) return;
    const p = prog(e.id);
    const isPreview = e.paid && P.tier !== 'paid';
    const pct = Math.round((p.v ? 1 : p.w || 0) * 100);
    $('#chkVideoTxt').textContent = isPreview ? `Preview only · first ${previewLimit || 30}s` : p.v ? 'Watched ✓' : `${pct}% watched · needs 90%`;
    $('#chkVideoBar').style.width = (isPreview ? Math.min(100, pct) : pct) + '%';
    $('#chkVideo').className = 'check ' + (p.v ? 'ok' : isPreview ? 'warn' : '');
    let tTxt, tCls = '';
    if (!e.task) { tTxt = 'No task for this lesson'; tCls = 'ok'; }
    else if (isPreview) { tTxt = `${e.task} · paid members only`; tCls = 'warn'; }
    else if (p.t) { tTxt = `${e.task} ✓ recorded`; tCls = 'ok'; }
    else if (!p.v) tTxt = `${e.task} · available after the video`;
    else tTxt = `${e.task} · ready`;
    if (e.req === 'optional' && e.task && !p.t && !isPreview) tTxt += ' (optional)';
    $('#chkTaskTxt').textContent = tTxt;
    $('#chkTask').className = 'check ' + tCls;
    const nx = nextInPath(e);
    const done = complete(e);
    $('#chkNextTxt').textContent = isPreview ? 'Free path skips Module 6' : !nx ? 'Course complete' : done ? `${MOD[nx.module].code} EP${nx.n} unlocked` : 'Locked until video + task are done';
    $('#chkNext').className = 'check ' + (done && !isPreview ? 'ok' : isPreview ? 'warn' : '');
    $('#chkNext .check__ico').innerHTML = ico(done ? 'bolt' : 'lock');

    const go = $('#goTask');
    if (!e.task) { go.disabled = true; go.querySelector('span').textContent = 'No task in this lesson'; go.classList.remove('pulse'); }
    else if (isPreview) { go.disabled = false; go.querySelector('span').textContent = 'Try task (free account)'; }
    else if (p.t) { go.disabled = true; go.querySelector('span').textContent = 'Task completed'; go.classList.remove('pulse'); }
    else { go.disabled = !p.v; go.querySelector('span').textContent = 'Go Complete Task'; }
    $('#nextLesson').disabled = !(nx && (access(nx) === 'open' || access(nx) === 'preview') && (done || P.qa || isPreview));
  }

  function renderLesson() {
    const e = current, m = MOD[e.module];
    const T = e.task && TASKS[e.task];
    const chips = [];
    chips.push(e.task ? `<span class="chip chip--em">${ico('db')}${e.task}</span>` : '<span class="chip">no task · orientation</span>');
    if (e.task) chips.push(`<span class="chip">${e.req === 'required' ? 'required' : 'optional / on demand'}</span>`);
    if (T) chips.push(`<span class="chip">limit ${T.limit}/day</span>`);
    if (e.paid) chips.push(`<span class="chip chip--gold">${ico('crown')}paid exclusive</span>`);
    if (e.produced) chips.push(`<span class="chip chip--cy">${ico('film')}produced sample · 1080p30 · hard subs</span>`);
    else chips.push('<span class="chip">stock placeholder clip</span>');
    chips.push(`<span class="chip">delivered in ${m.milestone}</span>`);
    $('#lessonChips').innerHTML = chips.join('');
    $('#lessonDl').innerHTML = e.subs
      ? `<a href="${e.subs}.srt" download>${ico('download')}SRT subtitles</a><a href="${e.src}" target="_blank" rel="noopener">${ico('film')}Full episode file</a>`
      : '';
    renderChecks();
  }

  $('#nextLesson').addEventListener('click', () => { const nx = nextInPath(current); if (nx) openEpisode(nx.id); });
  $('#qaWatched').addEventListener('click', () => {
    if (current.paid && P.tier !== 'paid') return toast('Paywall stays on in QA mode. Switch to the paid test account.', 'gold', 'crown');
    markVideoDone(); renderChecks(); flash('QA shortcut: video marked as watched');
  });
  $('#qaUnlock').checked = !!P.qa;
  $('#qaUnlock').addEventListener('change', (ev) => { P.qa = ev.target.checked; saveP(); renderAll(); toast(P.qa ? 'QA mode on: all lessons open for testing (paywall still enforced)' : 'QA mode off: normal unlock rules', 'gold', 'bolt'); });
  $('#resetDemo').addEventListener('click', () => {
    localStorage.removeItem(PKEY); engine.reset(); P = freshP(); seed();
    $('#qaUnlock').checked = false; setTier('free', true); openEpisode('m5e1'); video.pause();
    toast('Demo data reset. Starting at Module 5.', '', 'reset');
  });

  /* ------------------------------------------------------------ task modal */
  const modal = $('#taskModal');
  let pending = null;
  function openTask() {
    const e = current, a = acc(), T = TASKS[e.task];
    const fields = FIELDS[e.task] || [];
    $('#tmType').innerHTML = ico('db') + e.task;
    $('#tmTitle').textContent = T.label + ' · ' + e.title;
    $('#tmNote').textContent = (T.note || 'Recorded in the Central DB with an idempotency key.') + (T.amount ? ` · Illustrative reward: ${T.amount} ${T.unit}` : '');
    $('#tmForm').innerHTML = fields.map(([l, v, type], i) => `<label>${esc(l)}</label>${type === 'textarea' ? `<textarea name="f${i}">${esc(v)}</textarea>` : `<input name="f${i}" value="${esc(v)}">`}`).join('');
    const topic = (T.needsTopic || e.topicLinked) ? engine.latestTopic(a.id) : null;
    pending = { e, key: engine.newKey(), topic, req: null };
    renderMeta();
    $('#tmRes').className = 'modal__res'; $('#tmRes').innerHTML = '';
    $('#tmRetry').disabled = true; $('#tmSubmit').disabled = false;
    $('#tmSubmit').innerHTML = ico('bolt') + 'Submit task';
    modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false');
  }
  function renderMeta() {
    const a = acc();
    $('#tmMeta').innerHTML = `user_id: <b>${a.id}</b> (${a.tier})<br>task_type: <b>${pending.e.task}</b><br>biz_date: <b>${engine.bizDate()}</b> <span style="color:var(--dim)">(${engine.tz})</span><br>idempotency_key: <b>${pending.key}</b>` +
      (TASKS[pending.e.task].needsTopic || pending.e.topicLinked ? `<br>topic_id: <b>${pending.topic || 'none, pick a topic in M6 EP2 first'}</b>` : '');
  }
  const closeModal = () => { modal.classList.remove('on'); modal.setAttribute('aria-hidden', 'true'); };
  modal.addEventListener('click', (ev) => { if (ev.target === modal || ev.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeModal(); });

  $('#goTask').addEventListener('click', () => {
    $('#goTask').classList.remove('pulse');
    const e = current;
    if (e.paid && P.tier !== 'paid') return sendTask(buildReq(e, {}), null);
    openTask();
  });

  function buildReq(e, fields) {
    const a = acc(), T = TASKS[e.task];
    return {
      user_id: a.id, tier: a.tier, task_type: e.task,
      idempotency_key: pending && pending.e === e ? pending.key : engine.newKey(),
      resource_id: T.resource ? engine.resourceId(e.task, { fields, lesson: e.id, user: a.id }) : undefined,
      topic_id: (pending && pending.e === e && pending.topic) || undefined,
      lesson_id: e.id, requires_video: true, video_completed: prog(e.id).v, fields,
    };
  }

  $('#tmSubmit').addEventListener('click', async (ev) => {
    ev.preventDefault();
    const e = pending.e;
    const vals = {}; $$('#tmForm [name]').forEach((f, i) => { vals[(FIELDS[e.task][i] || [])[0] || f.name] = f.value; });
    pending.req = buildReq(e, vals);
    $('#tmSubmit').disabled = true; $('#tmSubmit').innerHTML = '<span class="spin"></span>Sending…';
    await sendTask(pending.req, $('#tmRes'));
    $('#tmSubmit').innerHTML = ico('check') + 'Submitted';
    $('#tmRetry').disabled = false;
  });
  $('#tmRetry').addEventListener('click', async () => {
    $('#tmRetry').disabled = true;
    await sendTask(pending.req, $('#tmRes'));
    $('#tmRetry').disabled = false;
  });

  async function sendTask(req, resBox) {
    $('#apiStatus').textContent = 'sending…';
    const res = await engine.request(req);
    showApi(req, res);
    const e = EP[req.lesson_id];
    const good = res.status === 201 || res.code === 'idempotent_replay';
    if (resBox) {
      resBox.className = 'modal__res on ' + (res.status === 201 ? 'ok' : res.code === 'idempotent_replay' ? 'rep' : 'bad');
      resBox.innerHTML = `<b>${res.status} ${res.code}</b>${res.status === 201 ? `Reward written once: ${res.reward.amount} ${res.reward.unit} · ${res.reward_id}${res.topic_id ? ` · topic_id <code>${res.topic_id}</code>` : ''}. The next lesson is unlocked.` : esc(res.message || '')}`;
    }
    if (good && e) {
      const p = prog(e.id, Object.values(ACCOUNTS).find((a) => a.id === req.user_id));
      p.t = true; saveP();
      if (res.status === 201) {
        const nx = nextInPath(e);
        toast(`<b>${req.task_type}</b> recorded · ${res.reward.amount} ${res.reward.unit}${nx ? ` · ${MOD[nx.module].code} EP${nx.n} unlocked` : ''}`, '', 'check');
        if (res.topic_id) toast(`topic_id <b>${res.topic_id}</b> created and linked`, '', 'link');
      } else toast('Same request again → <b>idempotent replay</b>, no new reward', '', 'shield');
      $('#nextLesson').classList.add('pulse'); setTimeout(() => $('#nextLesson').classList.remove('pulse'), 4000);
    } else if (!good) {
      toast(`<b>${res.status} ${res.code}</b> · ${esc(res.message || '')}`, res.status === 403 ? 'gold' : 'bad', res.status === 403 ? 'crown' : 'shield');
    }
    renderAll();
    return res;
  }

  function showApi(req, res) {
    const cls = res.status === 201 ? 's201' : res.status === 200 ? 's200' : res.status === 409 ? 's409' : 's4xx';
    const r = { ...req }; delete r.fields;
    $('#apiStatus').innerHTML = `<span class="${cls}">${res.status} ${res.code}</span>`;
    $('#apiReq').innerHTML = `<span style="color:var(--vio)">POST</span> /central-db/v1/tasks/complete\n${esc(JSON.stringify(r, null, 2))}\n\n<span class="${cls}">← ${res.status} ${res.code}</span>\n${esc(JSON.stringify(res, null, 2))}`;
  }

  /* ------------------------------------------------------------ Central DB console */
  let lastLedger = 0;
  function renderDB() {
    const s = engine.stats();
    const rec = engine.reconcile();
    const M = [['Requests', s.requests, ''], ['Rewards written', s.recorded, 'em'], ['Replays blocked', s.replays, 'cy'], ['Same card / link', s.resources, 'amber'], ['Daily limit hits', s.limits, 'red'], ['Paywall 403s', s.blocked, 'gold']];
    $('#metrics').innerHTML = M.map(([l, v, c]) => `<div class="metric ${c ? 'metric--' + c : ''}"><span>${l}</span><b>${v}</b></div>`).join('');
    const log = engine.s.log.slice(-80);
    $('#termLog').innerHTML = log.map((e) => {
      const c = e.res.status === 201 ? 's201' : e.res.status === 200 ? 's200' : e.res.status === 409 ? 's409' : 's4xx';
      const d = new Date(e.ts);
      return `<div><span class="ts">${d.toTimeString().slice(0, 8)}</span> <span style="color:var(--vio)">POST</span> ${e.req.task_type} <span class="ts">${e.req.user_id} ${String(e.req.idempotency_key).slice(0, 12)}</span> → <span class="${c}">${e.res.status} ${e.res.code}</span> <span class="ts">${e.ms}ms</span></div>`;
    }).join('') || '<div class="ts">// waiting for requests. Complete a task in the player or run a test.</div>';
    const tl = $('#termLog'); tl.scrollTop = tl.scrollHeight;
    const L = engine.s.ledger;
    $('#ledgerCount').textContent = L.length + ' rows';
    $('#ledgerBody').innerHTML = L.slice(-60).reverse().map((l, i) => `<tr class="${i < L.length - lastLedger ? 'new' : ''}"><td>${l.id}</td><td>${l.user_id}</td><td>${l.task_type}</td><td>${l.biz_date}</td><td>${String(l.idempotency_key).slice(0, 16)}</td><td>${l.resource_id || ''}${l.topic_id ? ' · ' + l.topic_id : ''}</td><td>${l.reward.amount} ${l.reward.unit}</td></tr>`).join('');
    lastLedger = L.length;
    const rows = rec.rows.filter((r) => r.ledger || r.balance || r.events);
    $('#reconBody').innerHTML = `<div class="recon__big"><b style="color:${rec.discrepancy ? 'var(--red)' : 'var(--em)'}">${rec.discrepancy}</b><span>reconciliation discrepancy<br>${rec.rewards} ledger rows · task events = ledger = balances</span></div>
      <table><thead><tr><th>user_id</th><th>unit</th><th>events</th><th>ledger</th><th>balance</th><th>diff</th></tr></thead><tbody>${rows.slice(0, 7).map((r) => `<tr><td>${r.user}</td><td>${r.unit}</td><td>${r.events}</td><td>${r.ledger}</td><td>${r.balance}</td><td class="${r.diff ? 's4xx' : 's201'}">${r.diff}</td></tr>`).join('')}</tbody></table>${rows.length > 7 ? `<div style="font-size:12px;color:var(--dim);padding-top:8px">+ ${rows.length - 7} more rows, all with diff 0</div>` : ''}`;
  }
  engine.onChange(() => { renderDB(); renderMember(); });
  $('#reconRun').addEventListener('click', () => { renderDB(); toast('Reconciliation re-run: task events, ledger and balances compared', '', 'db'); });

  let qaRun = Number(localStorage.getItem('tpa-qa-run') || 0);
  const qaUser = (p = 'u_qa_') => { qaRun++; localStorage.setItem('tpa-qa-run', qaRun); return p + String(qaRun).padStart(3, '0'); };

  const TESTS = {
    async idem(out) {
      const u = qaUser();
      const req = { user_id: u, tier: 'free', task_type: 'shortlink_create', idempotency_key: engine.newKey(), resource_id: 'sl_' + Math.random().toString(16).slice(2, 8), fields: {} };
      out.innerHTML = `<div class="dots">${'<i></i>'.repeat(50)}</div><div>firing 50 parallel requests as ${u}…</div>`;
      const dots = $$('.dots i', out);
      const res = await Promise.all(Array.from({ length: 50 }, (_, i) => engine.request({ ...req }, { fast: true, silent: true }).then((r) => { dots[i].className = r.status === 201 ? 'ok' : 'rep'; return r; })));
      engine.save();
      const ok = res.filter((r) => r.status === 201).length, rep = res.filter((r) => r.code === 'idempotent_replay').length;
      const rows = engine.s.ledger.filter((l) => l.user_id === u).length;
      out.lastElementChild.innerHTML = `<span class="s201">${ok} × 201 reward_recorded</span> · <span class="s200">${rep} × 200 idempotent_replay</span> · ledger rows for ${u}: <b class="s201">${rows}</b> ${rows === 1 ? '✓ PASS' : '✗ FAIL'}`;
    },
    async resource(out) {
      const u = qaUser(); const card = 'card_' + Math.random().toString(16).slice(2, 8);
      const a = await engine.request({ user_id: u, task_type: 'card_create', idempotency_key: engine.newKey(), resource_id: card });
      const b = await engine.request({ user_id: u, task_type: 'card_create', idempotency_key: engine.newKey(), resource_id: card });
      out.innerHTML = `1st (key A) → <span class="s201">${a.status} ${a.code}</span><br>2nd (key B, same ${card}) → <span class="s409">${b.status} ${b.code}</span> ${a.status === 201 && b.status === 409 ? '✓ PASS' : '✗ FAIL'}`;
    },
    async limit(out) {
      const u = qaUser();
      out.innerHTML = `<div class="dots">${'<i></i>'.repeat(12)}</div><div>sending 12 QR codes as ${u}…</div>`;
      const dots = $$('.dots i', out); let ok = 0, lim = 0;
      for (let i = 0; i < 12; i++) {
        const r = await engine.request({ user_id: u, task_type: 'qr_generate', idempotency_key: engine.newKey(), resource_id: 'qr_' + i + Math.random().toString(16).slice(2, 6) }, { fast: true });
        dots[i].className = r.status === 201 ? 'ok' : 'lim'; r.status === 201 ? ok++ : lim++;
      }
      out.lastElementChild.innerHTML = `<span class="s201">${ok} × 201</span> · <span class="s4xx">${lim} × 429 daily_limit_reached</span> (limit 10) ${ok === 10 && lim === 2 ? '✓ PASS' : '✗ FAIL'}`;
    },
    async topic(out) {
      const u = qaUser('u_qa_paid_');
      out.innerHTML = `<div class="chain" id="chainBox">
        <span class="node">trend_topic_pick<em>→ topic_id</em></span>${ico('arrow')}
        <span class="node">trend_shortlink_create<em>topic_id</em></span>${ico('arrow')}
        <span class="node">card_create<em>topic_id</em></span>${ico('arrow')}
        <span class="node">fake topic_id<em>expect 422</em></span></div><div></div>`;
      const n = $$('.node', out);
      const a = await engine.request({ user_id: u, tier: 'paid', task_type: 'trend_topic_pick', idempotency_key: engine.newKey(), fields: { topic: 'budget phones 2027' } });
      n[0].classList.add('on'); n[0].querySelector('em').textContent = a.topic_id;
      const b = await engine.request({ user_id: u, tier: 'paid', task_type: 'trend_shortlink_create', idempotency_key: engine.newKey(), resource_id: 'sl_' + Math.random().toString(16).slice(2, 8), topic_id: a.topic_id });
      n[1].classList.add(b.status === 201 ? 'on' : 'bad'); n[1].querySelector('em').textContent = b.status + ' · ' + a.topic_id;
      const c = await engine.request({ user_id: u, tier: 'paid', task_type: 'card_create', idempotency_key: engine.newKey(), resource_id: 'card_' + Math.random().toString(16).slice(2, 8), topic_id: a.topic_id });
      n[2].classList.add(c.status === 201 ? 'on' : 'bad'); n[2].querySelector('em').textContent = c.status + ' · ' + a.topic_id;
      const d = await engine.request({ user_id: u, tier: 'paid', task_type: 'trend_shortlink_create', idempotency_key: engine.newKey(), resource_id: 'sl_x' + Math.random().toString(16).slice(2, 6), topic_id: 'tp_fake00' });
      n[3].classList.add('bad'); n[3].querySelector('em').textContent = d.status + ' ' + d.code;
      out.lastElementChild.innerHTML = `All rows linked by <b>${a.topic_id}</b> · fake topic rejected ${b.status === 201 && c.status === 201 && d.status === 422 ? '✓ PASS' : '✗ FAIL'}`;
    },
    async paywall(out) {
      const n = qaUser('u_qa_');
      const f = await engine.request({ user_id: n + '_free', tier: 'free', task_type: 'trend_review', idempotency_key: engine.newKey() });
      const p = await engine.request({ user_id: n + '_paid', tier: 'paid', task_type: 'trend_review', idempotency_key: engine.newKey() });
      out.innerHTML = `free account → <span class="s4xx">${f.status} ${f.code}</span><br>paid account → <span class="s201">${p.status} ${p.code}</span> ${f.status === 403 && p.status === 201 ? '✓ PASS' : '✗ FAIL'}`;
    },
  };
  $$('.test').forEach((t) => {
    const btn = $('button', t), out = $('.test__out', t);
    btn.addEventListener('click', async () => {
      btn.disabled = true; out.classList.add('on');
      try { await TESTS[t.dataset.test](out); } finally { btn.disabled = false; }
    });
  });

  /* ------------------------------------------------------------ compliance */
  const RULES = [
    [/guaranteed?\s+(returns?|earnings?|income|profits?|payouts?)/gi, 'rewards that depend on your activity (not guaranteed)', 'Promise of guaranteed returns'],
    [/zero[-\s]?effort/gi, 'task-based', '“Zero effort” misrepresents the work involved'],
    [/passive income/gi, 'task-based rewards', '“Passive income” implies earnings without activity'],
    [/get rich( quick)?/gi, 'earn rewards for completed tasks', 'Get-rich claim'],
    [/risk[-\s]?free|no risk|without risk/gi, 'with the risks explained up front', 'Denies risk'],
    [/double your money|100% profit|guaranteed profit/gi, '[remove: unverifiable claim]', 'Unverifiable earnings figure'],
    [/easy money/gi, 'rewards for completed tasks', 'Minimises effort and risk'],
    [/just click (ads|links)|click ads/gi, 'share links where they genuinely fit', 'Encourages incentivised clicks (ad-network policy risk)'],
    [/pays? every day|daily payouts? guaranteed/gi, 'is calculated under the platform’s published rules', 'Implies fixed payout schedule'],
  ];
  const DISC = [
    [/ad revenue|revenue shar/gi, 'Ad revenue sharing', 'Ad revenue depends on genuine visits, advertiser demand and platform rules. Past results don’t predict future earnings.'],
    [/managed service|custody|managed account/gi, 'Managed services / custody', 'Assets held in custody can lose value. Read the custody terms first and only commit what you can afford to lose.'],
    [/referr|team|invite/gi, 'Referral rewards', 'Referral rewards are paid only for genuine, eligible sign-ups, never for recruitment alone.'],
  ];
  function review() {
    const txt = $('#compInput').value;
    let hl = esc(txt), out = txt; const issues = [];
    RULES.forEach(([re, rep, why]) => {
      const found = txt.match(re);
      if (found) { found.forEach((f) => issues.push([f, rep, why])); out = out.replace(re, rep); hl = hl.replace(re, (m) => `<mark>${m}</mark>`); }
    });
    const disc = [];
    DISC.forEach(([re, title, text]) => { if (re.test(txt)) { disc.push([title, text]); hl = hl.replace(re, (m) => `<mark class="d">${m}</mark>`); } re.lastIndex = 0; });
    $('#compHl').innerHTML = hl || '<span style="color:var(--dim)">Type copy above…</span>';
    $('#compScore').innerHTML = issues.length ? `<span class="s4xx">${issues.length} prohibited claim${issues.length > 1 ? 's' : ''}</span> · <span style="color:var(--gold)">${disc.length} disclosure${disc.length !== 1 ? 's' : ''} required</span>` : `<span class="s201">No prohibited claims</span>${disc.length ? ` · <span style="color:var(--gold)">${disc.length} disclosure(s)</span>` : ''}`;
    $('#compIssues').innerHTML = issues.length ? issues.map(([f, r, w]) => `<div class="issue"><s>${esc(f)}</s><span>→ ${esc(r)}</span><small>${esc(w)}</small></div>`).join('') : '<div class="ok-msg">✓ Passes the prohibited-terms list</div>';
    $('#compRewrite').textContent = out.replace(/\s+/g, ' ').trim();
    $('#compDisc').innerHTML = disc.map(([t, x]) => `<div class="disc"><b>Required disclosure · ${t}</b>${x}</div>`).join('');
  }
  $('#compInput').addEventListener('input', review);
  $('#compSample').addEventListener('click', () => { $('#compInput').value = 'Earn guaranteed income with zero effort! This passive income system is risk-free. Invite your team, double your money with our custody plan, and enjoy easy money from ad revenue sharing.'; review(); });

  /* ------------------------------------------------------------ marquee, modules, ring, roadmap */
  const chips = Object.keys(TASKS).map((t) => `<span class="chip ${TASKS[t].paid ? 'chip--gold' : 'chip--em'}">${TASKS[t].paid ? ico('crown') : ico('db')}${t}</span>`).join('');
  $('#marquee').innerHTML = chips + chips;

  $('#moduleGrid').innerHTML = MODULES.map((m) => `<button class="mod-card reveal ${m.paid ? 'mod-card--paid' : ''}" data-open="${m.episodes[0].id}"><img src="${m.cover}" alt="" loading="lazy"><small><span>${m.code}</span><span>${m.milestone}</span></small><b>${esc(m.title)}</b><em>${m.episodes.length} episodes · ${esc(m.taskNote)}</em></button>`).join('');

  const ring = $('#ring'), stage = $('#ringStage');
  const small = matchMedia('(max-width:640px)').matches;
  const N = MODULES.length, R = small ? 360 : 520;
  ring.innerHTML = MODULES.map((m, i) => `<div class="reel ${m.paid ? 'reel--paid' : ''}" data-i="${i}" data-open="${m.episodes[0].id}" style="transform:rotateY(${(360 / N) * i}deg) translateZ(${R}px)">
    ${small ? `<img src="assets/poster/${m.clip}.jpg" alt="" loading="lazy">` : `<video muted loop playsinline preload="none" poster="assets/poster/${m.clip}.jpg" src="assets/video/${m.clip}.mp4"></video>`}
    <div class="reel__lbl"><span>${m.code} · ${m.episodes.length} eps${m.paid ? ' · paid' : ''}</span><b>${esc(m.title)}</b></div></div>`).join('');
  let rot = 0, vel = 0.12, drag = null, tiltX = -8, ringVisible = false, moved = 0;
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, r: rot }; moved = 0; vel = 0; });
  addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; moved = Math.abs(dx); const nr = drag.r + dx * 0.25; vel = nr - rot; rot = nr; });
  addEventListener('pointerup', () => { if (drag) { drag = null; if (Math.abs(vel) < 0.12) vel = 0.12 * Math.sign(vel || 1); } });
  stage.addEventListener('click', (e) => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
  (function spin() {
    if (ringVisible) {
      if (!drag) { rot += vel; vel += (0.12 * Math.sign(vel || 1) - vel) * 0.02; }
      ring.style.transform = `translateZ(-${R}px) rotateX(${tiltX}deg) rotateY(${rot}deg)`;
    }
    requestAnimationFrame(spin);
  })();
  new IntersectionObserver(([en]) => {
    ringVisible = en.isIntersecting;
    $$('video', ring).forEach((v) => (ringVisible ? v.play().catch(() => {}) : v.pause()));
  }, { threshold: 0.05 }).observe(stage);

  const lazyIO = new IntersectionObserver((ents) => ents.forEach((en) => (en.isIntersecting ? en.target.play().catch(() => {}) : en.target.pause())), { threshold: 0.2 });
  $$('[data-lazyplay]').forEach((v) => lazyIO.observe(v));

  $('#roadList').insertAdjacentHTML('beforeend', MILESTONES.map(([n, t, d, del, accp]) => `<div class="ms reveal"><div class="ms__n">${n}</div><div class="ms__card"><div class="ms__top"><b>${t}</b><span class="chip chip--cy">${d}</span></div><p>${del}</p><p class="acc">${accp}</p></div></div>`).join(''));

  /* ------------------------------------------------------------ render all */
  function renderAll() { renderMember(); renderCurriculum(); if (current) renderChecks(); renderDB(); }

  /* ------------------------------------------------------------ motion */
  const nav = $('#nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 40), { passive: true });
  const glow = $('#cursorGlow');
  addEventListener('pointermove', (e) => { glow.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`; }, { passive: true });
  const dev = $('#heroDevice .phone');
  addEventListener('pointermove', (e) => {
    if (!dev) return;
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    dev.style.transform = `rotateY(${-18 + x * 16}deg) rotateX(${6 - y * 10}deg) rotateZ(2deg)`;
  }, { passive: true });
  $$('.tilt').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });

  /* reveal on scroll: native IntersectionObserver + CSS transitions (never leaves content hidden) */
  $$('.app, .metrics, .db__grid .panel, .pw-card, .comp__grid .panel').forEach((el) => el.classList.add('reveal'));
  const revealIO = new IntersectionObserver((ents) => {
    let k = 0;
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target; revealIO.unobserve(el);
      el.style.transitionDelay = (k++ * 70) + 'ms';
      el.classList.add('in');
      setTimeout(() => { el.classList.remove('reveal', 'in'); el.style.transitionDelay = ''; }, 1100 + k * 70);
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach((el) => revealIO.observe(el));

  function intro() {
    $('#loader').classList.add('done');
    if (!hasGsap) { $$('[data-count]').forEach((b) => (b.textContent = b.dataset.count)); return; }
    const { gsap } = window; gsap.registerPlugin(window.ScrollTrigger); gsap.ticker.lagSmoothing(0);
    $$('[data-count]').forEach((b) => { const o = { v: 0 }; gsap.to(o, { v: +b.dataset.count, duration: 1.8, delay: 0.8, ease: 'power2.out', onUpdate: () => (b.textContent = Math.round(o.v)) }); });
    gsap.to('.hero__inner', { yPercent: 18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__bg', { scale: 1.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    ScrollTrigger.create({ trigger: '#films', start: 'top bottom', end: 'bottom top', scrub: true, onUpdate: (s) => { tiltX = -16 + s.progress * 20; } });
    setTimeout(() => ScrollTrigger.refresh(), 1200);
    gsap.to('#roadFill', { height: '100%', ease: 'none', scrollTrigger: { trigger: '#roadList', start: 'top 70%', end: 'bottom 70%', scrub: true } });
    $$('.ms').forEach((m) => ScrollTrigger.create({ trigger: m, start: 'top 70%', onEnter: () => m.classList.add('on'), onLeaveBack: () => m.classList.remove('on') }));
  }

  /* ------------------------------------------------------------ boot */
  setTier(P.tier, true);
  const startEp = EP[P.current] && access(EP[P.current]) !== 'locked' ? EP[P.current] : EP.m5e1;
  P.current = startEp.id;
  renderCurriculum();
  loadEpisode(startEp, false);
  renderDB(); review();
  addEventListener('resize', () => { const on = $('.tier__btn.on'); if (on) { $('.tier__pill').style.left = on.offsetLeft + 'px'; $('.tier__pill').style.width = on.offsetWidth + 'px'; } });
  let booted = false;
  const go = () => { if (!booted) { booted = true; intro(); dispatchEvent(new Event('resize')); } };
  setTimeout(go, 900);
  addEventListener('load', () => { if (hasGsap) setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 300); });
})();
