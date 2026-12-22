# TaskPath Academy: concept demo

Interactive concept demo for a member task-based video training course (34 episodes, 10 modules) integrated with a Central DB task system.

**What it demonstrates**
- Course player with "watch ≥ 90% + complete task → unlock next lesson" logic, anti-skip tracking and Member Center progress
- Two fully produced sample episodes (1920×1080 / 30 fps, 3 s intro, 5 s outro, burned-in subtitles + SRT, on-screen annotations, sensitive-data blur)
- Paid-exclusive Module 6: free test account gets a 30-second preview and `403 tier_required` on tasks; paid account gets full access
- Simulated Central DB task service: idempotency key (user_id + task_type + biz_date + idempotency_key), same card/link counted once, daily limits, topic_id task chain, reconciliation report
- Compliance checker for prohibited claims and required risk disclosures

All data is mock data stored in the browser. Reward values are illustrative; earnings are never guaranteed.

Credits: sample footage and music from Mixkit (free licence), photos from Unsplash, 3D with three.js, motion with GSAP.
