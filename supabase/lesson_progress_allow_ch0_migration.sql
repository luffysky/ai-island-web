-- 2026-11-30：lesson_progress.chapter_id CHECK 原本是 1~200，
-- 但 Ch00「環境準備」(chapter_id = 0) 是第一章 → 完成 Ch00 任何一課都會 insert 失敗（/api/me/lesson-reward 回 500 progress_write_failed）。
-- 放寬成 0~200（純放寬、既有資料不受影響）。
ALTER TABLE public.lesson_progress
  DROP CONSTRAINT IF EXISTS lesson_progress_chapter_id_check;

ALTER TABLE public.lesson_progress
  ADD CONSTRAINT lesson_progress_chapter_id_check
  CHECK (chapter_id >= 0 AND chapter_id <= 200);
