/* Simulated Central DB task service.
   Mirrors the production rules from the brief:
   - idempotency key = user_id + task_type + biz_date + idempotency_key (UNIQUE)
   - the same card / short link is counted once (UNIQUE task_type + resource_id)
   - daily limits per task_type (atomic counter)
   - topic_id association for trend + tool-loop tasks
   - paid-tier check on the server, not only in the UI
   The critical section below runs without an await, the same way a DB
   transaction + UNIQUE constraint makes the real check-and-insert atomic. */
(function () {
  const KEY = 'tpa-engine-v2';
  const TZ = 'Asia/Bangkok';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rid = (p) => p + '_' + Math.random().toString(36).slice(2, 8);
  const hash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
  };

  function bizDate(d = new Date(), offsetDays = 0) {
    const t = new Date(d.getTime() + offsetDays * 86400000);
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  }

  function fresh() {
    return {
      ledger: [],          // reward rows
      log: [],             // every request + outcome
      idem: {},            // "user|type|date|key" -> ledger id
      resources: {},       // "type|resource" -> ledger id
      counters: {},        // "user|type|date" -> n
      topics: {},          // topic_id -> {user, name}
      balances: {},        // user -> {EW, ART}
      seq: 1000,
    };
  }

  class Engine {
    constructor(tasks) {
      this.TASKS = tasks;
      this.subs = new Set();
      try { this.s = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { this.s = fresh(); }
    }
    get tz() { return TZ; }
    bizDate(o) { return bizDate(new Date(), o || 0); }
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch {} this.subs.forEach((f) => f(this)); }
    onChange(f) { this.subs.add(f); }
    reset() { this.s = fresh(); this.save(); }
    newKey() { return 'idk_' + (crypto.randomUUID ? crypto.randomUUID().slice(0, 13) : Math.random().toString(36).slice(2, 15)); }
    resourceId(type, fields) { return (type.includes('card') ? 'card_' : type.includes('qr') ? 'qr_' : type.includes('discount') ? 'code_' : type.includes('referral') ? 'ref_' : type.includes('partner') ? 'ptn_' : 'sl_') + hash(JSON.stringify(fields || {})); }
    latestTopic(user) {
      const t = Object.entries(this.s.topics).filter(([, v]) => v.user === user);
      return t.length ? t[t.length - 1][0] : null;
    }

    /* async API call with network-like latency */
    async request(req, opts = {}) {
      await sleep(opts.fast ? 30 + Math.random() * 120 : 220 + Math.random() * 380);
      const res = this.process(req);
      if (!opts.silent) this.save();
      return res;
    }

    /* critical section — synchronous == atomic */
    process(req) {
      const t0 = performance.now();
      const T = this.TASKS[req.task_type];
      const biz = req.biz_date || bizDate();
      const out = (status, code, extra = {}) => {
        const r = { status, code, task_type: req.task_type, user_id: req.user_id, biz_date: biz, idempotency_key: req.idempotency_key, ...extra };
        this.s.log.push({ ts: Date.now(), ms: Math.round(performance.now() - t0 + 1), req: { ...req, biz_date: biz }, res: r });
        if (this.s.log.length > 5000) this.s.log.splice(0, this.s.log.length - 5000);
        return r;
      };
      if (!T) return out(400, 'unknown_task_type');
      if (T.paid && req.tier !== 'paid') return out(403, 'tier_required', { message: 'Paid membership required for this task.' });
      if (req.requires_video && !req.video_completed) return out(412, 'video_not_completed', { message: 'Finish the lesson video first.' });

      const ik = [req.user_id, req.task_type, biz, req.idempotency_key].join('|');
      if (this.s.idem[ik]) {
        const row = this.s.ledger.find((l) => l.id === this.s.idem[ik]);
        return out(200, 'idempotent_replay', { reward_id: this.s.idem[ik], reward: row ? row.reward : null, message: 'Same request already processed — no new reward.' });
      }
      let topic = req.topic_id || null;
      if (T.needsTopic) {
        if (!topic) return out(422, 'topic_required', { message: 'Pick a topic first (trend_topic_pick).' });
        if (!this.s.topics[topic] || this.s.topics[topic].user !== req.user_id) return out(422, 'topic_invalid', { message: 'topic_id not found for this user.' });
      } else if (topic && (!this.s.topics[topic] || this.s.topics[topic].user !== req.user_id)) {
        return out(422, 'topic_invalid', { message: 'topic_id not found for this user.' });
      }
      const rk = req.resource_id ? req.task_type + '|' + req.resource_id : null;
      if (rk && this.s.resources[rk]) return out(409, 'resource_already_counted', { resource_id: req.resource_id, reward_id: this.s.resources[rk], message: 'This card / link was already counted.' });
      const ck = [req.user_id, req.task_type, biz].join('|');
      const n = this.s.counters[ck] || 0;
      if (n >= T.limit) return out(429, 'daily_limit_reached', { limit: T.limit, message: `Daily limit of ${T.limit} reached for ${req.task_type}.` });

      // --- write: counter + ledger + balance + idempotency in one "transaction"
      this.s.counters[ck] = n + 1;
      const id = 'rw_' + (++this.s.seq);
      if (T.createsTopic) {
        topic = 'tp_' + hash(req.user_id + (req.fields ? JSON.stringify(req.fields) : '') + this.s.seq);
        this.s.topics[topic] = { user: req.user_id, name: (req.fields && Object.values(req.fields)[0]) || 'topic', biz };
      }
      const reward = { unit: T.unit, amount: T.amount };
      this.s.ledger.push({ id, ts: Date.now(), user_id: req.user_id, task_type: req.task_type, biz_date: biz, idempotency_key: req.idempotency_key, resource_id: req.resource_id || null, topic_id: topic, lesson: req.lesson_id || null, reward });
      this.s.idem[ik] = id;
      if (rk) this.s.resources[rk] = id;
      const b = (this.s.balances[req.user_id] = this.s.balances[req.user_id] || { EW: 0, ART: 0 });
      b[T.unit] += T.amount;
      return out(201, 'reward_recorded', { reward_id: id, reward, topic_id: topic, daily_count: n + 1, daily_limit: T.limit });
    }

    /* reconciliation: task events vs ledger vs balances */
    reconcile() {
      const users = new Set([...Object.keys(this.s.balances), ...this.s.ledger.map((l) => l.user_id)]);
      const rows = [];
      users.forEach((u) => {
        ['EW', 'ART'].forEach((unit) => {
          const ledger = this.s.ledger.filter((l) => l.user_id === u && l.reward.unit === unit).reduce((a, l) => a + l.reward.amount, 0);
          const events = this.s.log.filter((e) => e.res.code === 'reward_recorded' && e.res.user_id === u && e.res.reward && e.res.reward.unit === unit).reduce((a, e) => a + e.res.reward.amount, 0)
            + this.s.ledger.filter((l) => l.seeded && l.user_id === u && l.reward.unit === unit).reduce((a, l) => a + l.reward.amount, 0);
          const balance = (this.s.balances[u] || {})[unit] || 0;
          rows.push({ user: u, unit, events, ledger, balance, diff: Math.abs(ledger - balance) + Math.abs(events - ledger) });
        });
      });
      const dupKeys = Object.keys(this.s.idem).length !== new Set(Object.values(this.s.idem)).size ? 1 : 0;
      return { rows, discrepancy: rows.reduce((a, r) => a + r.diff, 0) + dupKeys, rewards: this.s.ledger.length };
    }

    stats() {
      const c = (code) => this.s.log.filter((e) => e.res.code === code).length;
      return {
        requests: this.s.log.length,
        recorded: c('reward_recorded'),
        replays: c('idempotent_replay'),
        resources: c('resource_already_counted'),
        limits: c('daily_limit_reached'),
        blocked: c('tier_required'),
        topics: c('topic_invalid') + c('topic_required'),
      };
    }

    /* seed historical rows (yesterday) so the demo starts at Module 5 */
    seed(user, items) {
      const biz = bizDate(new Date(), -1);
      items.forEach(([type, lesson]) => {
        const T = this.TASKS[type];
        const id = 'rw_' + (++this.s.seq);
        const key = 'seed_' + lesson;
        this.s.ledger.push({ id, ts: Date.now() - 86400000, user_id: user, task_type: type, biz_date: biz, idempotency_key: key, resource_id: T.resource ? 'seed_' + hash(lesson + user) : null, topic_id: null, lesson, reward: { unit: T.unit, amount: T.amount }, seeded: true });
        this.s.idem[[user, type, biz, key].join('|')] = id;
        const b = (this.s.balances[user] = this.s.balances[user] || { EW: 0, ART: 0 });
        b[T.unit] += T.amount;
      });
      this.save();
    }
  }

  window.TPAEngine = Engine;
})();
