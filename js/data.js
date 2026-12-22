/* TaskPath Academy — concept demo data.
   Course structure follows the brief: Modules 1–8 + Summary + Tool closed-loop = 34 episodes. */
(function () {
  const V = (id) => `assets/video/${id}.mp4`;
  const P = (id) => `assets/poster/${id}.jpg`;

  /* task catalogue — reward values are illustrative only */
  const TASKS = {
    referral_conversion:   { label: 'Referral conversion',    unit: 'EW',  amount: 20, limit: 10, resource: true,  note: 'Counted once per genuine, eligible sign-up' },
    daily_qa:              { label: 'Daily Q&A',              unit: 'EW',  amount: 10, limit: 3,  resource: false, note: 'Mandatory · max 3 per day' },
    partner_registration:  { label: 'Partner registration',   unit: 'ART', amount: 1,  limit: 5,  resource: true,  note: 'On demand · once per partner' },
    shortlink_create:      { label: 'Create short link',      unit: 'EW',  amount: 5,  limit: 20, resource: true,  note: 'Same link never counts twice' },
    card_create:           { label: 'CardLab card',           unit: 'EW',  amount: 5,  limit: 10, resource: true,  note: 'Same card never counts twice' },
    qr_generate:           { label: 'Generate QR code',       unit: 'EW',  amount: 2,  limit: 10, resource: true,  note: 'One per short link' },
    click_review:          { label: 'Click review',           unit: 'EW',  amount: 3,  limit: 5,  resource: false, note: 'Review genuine click data' },
    trend_review:          { label: 'Trend review',           unit: 'EW',  amount: 5,  limit: 5,  resource: false, paid: true },
    trend_topic_pick:      { label: 'Trend topic pick',       unit: 'EW',  amount: 5,  limit: 3,  resource: false, paid: true, createsTopic: true },
    longtail_mining:       { label: 'Long-tail mining',       unit: 'EW',  amount: 5,  limit: 5,  resource: false, paid: true, needsTopic: true },
    trend_shortlink_create:{ label: 'Trend short link',       unit: 'EW',  amount: 8,  limit: 10, resource: true,  paid: true, needsTopic: true },
    trend_review_back:     { label: 'Trend review back',      unit: 'EW',  amount: 5,  limit: 5,  resource: false, paid: true, needsTopic: true },
    art_exchange_custody:  { label: 'ART exchange custody',   unit: 'ART', amount: 0,  limit: 1,  resource: false, note: 'Advanced · no reward for setup' },
    check_in:              { label: 'Daily check-in',         unit: 'ART', amount: 1,  limit: 1,  resource: false, note: 'Once per business day' },
    discount_code:         { label: 'Discount code',          unit: 'ART', amount: 1,  limit: 3,  resource: true,  note: 'Each code counts once' },
    course_verify:         { label: 'Course verification',    unit: 'EW',  amount: 0,  limit: 1,  resource: false, note: 'Confirms course completion' },
  };

  /* form fields shown in the "Go Complete Task" dialog */
  const FIELDS = {
    referral_conversion:   [['Referred member (test)', 'test_ref_member_07']],
    daily_qa:              [['Question', 'How do I keep my account secure?'], ['Your answer', 'Use a unique password and turn on two-step login.', 'textarea']],
    partner_registration:  [['Partner platform', 'partner-demo.example']],
    shortlink_create:      [['Destination URL', 'https://example.com/guide/getting-started'], ['Title', 'Getting started guide']],
    card_create:           [['Card template', 'Neon / dark — 1080×1350'], ['Headline', 'Getting started guide']],
    qr_generate:           [['Short link', 'tp.link/gs-guide']],
    click_review:          [['Report period', 'Last 7 days']],
    trend_review:          [['Region', 'Thailand'], ['Shortlist', 'travel tips, budget phones, home workouts']],
    trend_topic_pick:      [['Picked topic', 'budget phones 2027']],
    longtail_mining:       [['Long-tail keywords', 'best budget phone for students, budget phone battery life']],
    trend_shortlink_create:[['Destination URL', 'https://example.com/budget-phones'], ['Post time', '19:30 (local)']],
    trend_review_back:     [['Region checked', 'Thailand · Vietnam'], ['Note', 'Interest steady, keep weekly rhythm']],
    art_exchange_custody:  [['Custody plan', 'Advanced — read terms first']],
    check_in:              [['Check-in', 'Today']],
    discount_code:         [['Discount code', 'DEMO-2027-A1']],
    course_verify:         [['Confirmation', 'I have completed all required lessons']],
  };

  /* modules: [id, code, title, milestone, cover, clip pool, episodes]
     episode: [title, task|null, requirement('none'|'required'|'optional'), produced?] */
  const RAW = [
    ['m1', 'Module 1', 'Member Registration & Basics', 'M2', 'm1', ['4915', '41638', '14669'], 'No forced task — orientation', [
      ['Create your member account', null, 'none'],
      ['Tour the Member Center', null, 'none'],
      ['How tasks, EW points and ART work', null, 'none']]],
    ['m2', 'Module 2', 'Refer New Members', 'M2', 'm2', ['41174', '4915', '43270'], 'referral_conversion', [
      ['Find your referral link', null, 'none'],
      ['Inviting people responsibly', null, 'none'],
      ['Tracking referral conversions', 'referral_conversion', 'optional']]],
    ['m3', 'Module 3', 'Daily Q&A — EW Points', 'M2', 'm3', ['43270', '14669', '41638'], 'daily_qa (mandatory)', [
      ['How Daily Q&A works', 'daily_qa', 'required'],
      ['Writing helpful answers', 'daily_qa', 'required'],
      ['Checking your EW points', 'daily_qa', 'required']]],
    ['m4', 'Module 4', 'Partner Platforms — ART Rewards', 'M3', 'm4', ['41183', '1781', '4915'], 'partner_registration (on demand)', [
      ['Partner offers explained', null, 'none'],
      ['Registering on a partner platform', 'partner_registration', 'optional'],
      ['Confirming your ART reward', null, 'none']]],
    ['m5', 'Module 5', 'Short Links — Ad Revenue Sharing', 'M3', 'm5', ['ep-m5-1', '9757', '4915', '1781', '41638'], 'shortlink · card · qr · click_review', [
      ['Create your first short link', 'shortlink_create', 'required', true],
      ['Design a card in CardLab', 'card_create', 'required'],
      ['Generate a QR code', 'qr_generate', 'required'],
      ['Review your click data', 'click_review', 'required'],
      ['Ad revenue sharing: rules & risks', null, 'none']]],
    ['m6', 'Module 6', 'Google Trending Short Links', 'M4', 'm6', ['ep-m6-1', '9607', '47214', '14142', '26776'], 'trend_* (paid exclusive)', [
      ['Browse trending searches', 'trend_review', 'required', true],
      ['Pick a topic (get a topic_id)', 'trend_topic_pick', 'required'],
      ['Long-tail keyword mining', 'longtail_mining', 'required'],
      ['Posting rhythm & trend short links', 'trend_shortlink_create', 'required'],
      ['Region selection & review back', 'trend_review_back', 'required']], true],
    ['m7', 'Module 7', 'Custody Model — Team Growth', 'M5', 'm7', ['14142', '31771', '26778'], 'ART exchange custody (advanced)', [
      ['What custody means — risks first', null, 'none'],
      ['Setting up ART exchange custody', 'art_exchange_custody', 'optional'],
      ['Growing a team responsibly', null, 'none']]],
    ['m8', 'Module 8', 'Check-in & Discount Codes', 'M5', 'm8', ['14669', '43270', '41174'], 'check_in · discount_code', [
      ['Daily check-in', 'check_in', 'required'],
      ['Using discount codes', 'discount_code', 'required'],
      ['Building a steady routine', null, 'none']]],
    ['m9', 'Summary', 'Summary & Completion', 'M5', 'm9', ['41638', '1781', '4915'], 'Verification complete', [
      ['Course recap', null, 'none'],
      ['Your daily task routine', null, 'none'],
      ['Verification complete', 'course_verify', 'required']]],
    ['m10', 'Tool loop', 'Tool Closed-Loop (topic_id)', 'M5', 'm10', ['31771', '9757', '14142'], 'topic_id task chain', [
      ['Topic → card (linked by topic_id)', 'card_create', 'required'],
      ['Topic → short link', 'shortlink_create', 'required'],
      ['Close the loop: review & reconcile', 'click_review', 'required']]],
  ];

  const SUBS = {
    'ep-m5-1': 'assets/subs/ep-m5-1',
    'ep-m6-1': 'assets/subs/ep-m6-1',
  };

  const MODULES = RAW.map(([id, code, title, milestone, cover, pool, taskNote, eps, paid]) => ({
    id, code, title, milestone, taskNote, paid: !!paid,
    cover: `assets/img/${cover}.jpg`,
    clip: pool[0].startsWith('ep-') ? pool[1] : pool[0],
    episodes: eps.map(([t, task, req, produced], i) => {
      const clip = pool[i % pool.length];
      return {
        id: `${id}e${i + 1}`,
        module: id,
        n: i + 1,
        title: t,
        task, req,
        produced: !!produced,
        paid: !!paid,
        src: V(clip),
        poster: produced ? P(clip) : P(clip),
        subs: SUBS[clip] || null,
        topicLinked: id === 'm10',
      };
    }),
  }));

  const EPISODES = MODULES.flatMap((m) => m.episodes);

  const MILESTONES = [
    ['M1', 'Scripts & compliance terms', '1.5–2.5 wks', 'Scripts for every episode (voice-over, subtitles, annotations), storyboards, compliance term list', 'Written client approval · legal/ops review'],
    ['M2', 'Modules 1–3 videos', '1.5–2 wks', '9 finished episodes · hard subs + SRT · 3s open / 5s close', '1080p30 · ≥99% subtitles · task button at end · no real data'],
    ['M3', 'Modules 4–5 videos', '2 wks', '8 episodes incl. short link, CardLab, QR and click-review demos', 'Test accounts · blur · correct task_type labels'],
    ['M4', 'Module 6 + paywall', '1.5–2 wks', '5 paid-exclusive episodes · 30s preview for free tier', 'Free vs paid test accounts behave differently, reproducibly'],
    ['M5', 'Modules 7–8, summary, tool loop', '2–3 wks', '12 episodes · topic_id task-chain demonstration', 'All 12 delivered · chain demo passes'],
    ['M6', 'Central DB integration', '1.5–2 wks', 'task_type config · idempotency keys · daily limits · topic_id field', 'No duplicate rewards · limits active · 0 reconciliation gaps'],
    ['M7', 'Unlock logic & LMS', '1.5–2.5 wks', 'Video + task → unlock · progress · task buttons · mobile playback', 'Episode-by-episode test · iOS/Android browsers'],
    ['M8', 'Acceptance & archive', '1 wk', 'Final 34 episodes · SRT · configs · reconciliation + compliance reports · source files', 'Per-episode sign-off · 0 violations · 0 discrepancies'],
  ];

  window.TPA_DATA = { TASKS, FIELDS, MODULES, EPISODES, MILESTONES };
})();
