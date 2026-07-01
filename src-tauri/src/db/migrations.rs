use rusqlite::Connection;
use tauri::Manager;

/// 获取数据库连接，路径基于 app_data_dir
pub fn get_connection(app: &tauri::AppHandle) -> Result<Connection, Box<dyn std::error::Error>> {
    let data_dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&data_dir)?;
    let db_path = data_dir.join("codementor.db");
    let conn = Connection::open(&db_path)?;
    // 启用外键约束
    conn.execute_batch("PRAGMA foreign_keys = ON;")?;
    Ok(conn)
}

/// 数据库迁移：创建所有业务表
pub fn run_migrations(app: &tauri::AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let conn = get_connection(app)?;

    // 创建迁移版本记录表
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS _migrations (
            version INTEGER PRIMARY KEY
        );"
    )?;

    let current_version: i32 = conn
        .query_row("SELECT COALESCE(MAX(version), 0) FROM _migrations", [], |row| row.get(0))
        .unwrap_or(0);

    // 版本1：创建所有核心业务表
    if current_version < 1 {
        conn.execute_batch(V1_UP)?;
        conn.execute("INSERT INTO _migrations (version) VALUES (1)", [])?;
    }

    Ok(())
}

/// 版本1迁移：创建所有核心业务表
const V1_UP: &str = r#"
-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,
    avatar       TEXT NOT NULL DEFAULT '',
    background   TEXT NOT NULL DEFAULT '',
    occupation   TEXT NOT NULL DEFAULT '',
    initial_interest TEXT NOT NULL DEFAULT '',
    proficiency  TEXT NOT NULL DEFAULT '',
    target_level TEXT NOT NULL DEFAULT '',
    weekly_hours INTEGER NOT NULL DEFAULT 0,
    is_active    BOOLEAN NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);

-- 学习计划表
CREATE TABLE IF NOT EXISTS learning_plans (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject      TEXT NOT NULL,
    goal         TEXT NOT NULL DEFAULT '',
    plan_content TEXT NOT NULL DEFAULT '{}',
    is_active    BOOLEAN NOT NULL DEFAULT 1,
    status       TEXT NOT NULL DEFAULT 'active',
    created_at   TEXT NOT NULL
);

-- 章节表
CREATE TABLE IF NOT EXISTS chapters (
    id           TEXT PRIMARY KEY,
    plan_id      TEXT NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    order_index  INTEGER NOT NULL DEFAULT 0,
    status       TEXT NOT NULL DEFAULT 'pending',
    completed_at TEXT NOT NULL DEFAULT ''
);

-- 每日任务表
CREATE TABLE IF NOT EXISTS daily_tasks (
    id               TEXT PRIMARY KEY,
    chapter_id       TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    day_number       INTEGER NOT NULL DEFAULT 1,
    title            TEXT NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    estimated_minutes INTEGER NOT NULL DEFAULT 30,
    status           TEXT NOT NULL DEFAULT 'pending',
    completed_at     TEXT NOT NULL DEFAULT ''
);

-- 会话表
CREATE TABLE IF NOT EXISTS sessions (
    id            TEXT PRIMARY KEY,
    chapter_id    TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    daily_task_id TEXT NOT NULL DEFAULT '' REFERENCES daily_tasks(id) ON DELETE SET DEFAULT,
    messages      TEXT NOT NULL DEFAULT '[]',
    started_at    TEXT NOT NULL,
    ended_at      TEXT NOT NULL DEFAULT ''
);

-- 笔记表
CREATE TABLE IF NOT EXISTS notes (
    id              TEXT PRIMARY KEY,
    chapter_id      TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    markdown_content TEXT NOT NULL DEFAULT '',
    created_at      TEXT NOT NULL
);

-- 测验结果表
CREATE TABLE IF NOT EXISTS quiz_results (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    quiz_type   TEXT NOT NULL DEFAULT '',
    question    TEXT NOT NULL DEFAULT '',
    user_answer TEXT NOT NULL DEFAULT '',
    ai_feedback TEXT NOT NULL DEFAULT '',
    is_correct  BOOLEAN NOT NULL DEFAULT 0
);

-- 代码提交表
CREATE TABLE IF NOT EXISTS code_submissions (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    language    TEXT NOT NULL DEFAULT '',
    source_code TEXT NOT NULL DEFAULT '',
    stdout      TEXT NOT NULL DEFAULT '',
    stderr      TEXT NOT NULL DEFAULT '',
    is_correct  BOOLEAN NOT NULL DEFAULT 0,
    ai_feedback TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL
);

-- 概念复习表（间隔重复）
CREATE TABLE IF NOT EXISTS concept_reviews (
    id                  TEXT PRIMARY KEY,
    user_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    concept_name        TEXT NOT NULL,
    chapter_id          TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    mastery_level       INTEGER NOT NULL DEFAULT 0,
    review_interval_days INTEGER NOT NULL DEFAULT 1,
    last_reviewed_at    TEXT NOT NULL DEFAULT '',
    next_review_at      TEXT NOT NULL
);

-- 应用配置表
CREATE TABLE IF NOT EXISTS app_config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
);

-- 索引：加速常用查询
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_learning_plans_user_id ON learning_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_chapters_plan_id ON chapters(plan_id);
CREATE INDEX IF NOT EXISTS idx_daily_tasks_chapter_id ON daily_tasks(chapter_id);
CREATE INDEX IF NOT EXISTS idx_sessions_chapter_id ON sessions(chapter_id);
CREATE INDEX IF NOT EXISTS idx_sessions_daily_task_id ON sessions(daily_task_id);
CREATE INDEX IF NOT EXISTS idx_notes_chapter_id ON notes(chapter_id);
CREATE INDEX IF NOT EXISTS idx_quiz_results_session_id ON quiz_results(session_id);
CREATE INDEX IF NOT EXISTS idx_code_submissions_session_id ON code_submissions(session_id);
CREATE INDEX IF NOT EXISTS idx_concept_reviews_user_id ON concept_reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_concept_reviews_next_review_at ON concept_reviews(next_review_at);
"#;
