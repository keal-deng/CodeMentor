pub mod migrations;

use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

/// 应用状态：持有 AppHandle 以获取数据库连接
pub struct AppState {
    pub app_handle: tauri::AppHandle,
}

// ============ 数据模型 ============

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: String,
    pub name: String,
    pub avatar: String,
    pub background: String,
    pub occupation: String,
    pub initial_interest: String,
    pub proficiency: String,
    pub target_level: String,
    pub weekly_hours: i32,
    pub is_active: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateUserInput {
    pub name: String,
    pub avatar: Option<String>,
    pub background: Option<String>,
    pub occupation: Option<String>,
    pub initial_interest: Option<String>,
    pub proficiency: Option<String>,
    pub target_level: Option<String>,
    pub weekly_hours: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserInput {
    pub id: String,
    pub name: Option<String>,
    pub avatar: Option<String>,
    pub background: Option<String>,
    pub occupation: Option<String>,
    pub initial_interest: Option<String>,
    pub proficiency: Option<String>,
    pub target_level: Option<String>,
    pub weekly_hours: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningPlan {
    pub id: String,
    pub user_id: String,
    pub subject: String,
    pub goal: String,
    pub plan_content: String,
    pub is_active: bool,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavePlanInput {
    pub id: Option<String>,
    pub user_id: String,
    pub subject: String,
    pub goal: Option<String>,
    pub plan_content: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTaskStatusInput {
    pub task_id: String,
    pub status: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: String,
    pub chapter_id: String,
    pub daily_task_id: String,
    pub messages: String,
    pub started_at: String,
    pub ended_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSessionInput {
    pub chapter_id: String,
    pub daily_task_id: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppendMessageInput {
    pub session_id: String,
    pub message: String, // JSON 格式的单条消息
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub chapter_id: String,
    pub markdown_content: String,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveNoteInput {
    pub id: Option<String>,
    pub chapter_id: String,
    pub markdown_content: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConceptReview {
    pub id: String,
    pub user_id: String,
    pub concept_name: String,
    pub chapter_id: String,
    pub mastery_level: i32,
    pub review_interval_days: i32,
    pub last_reviewed_at: String,
    pub next_review_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateReviewStatusInput {
    pub id: String,
    pub mastery_level: Option<i32>,
    pub review_interval_days: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub key: String,
    pub value: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfigInput {
    pub ai_api_key: String,
    pub ai_api_url: String,
    pub ai_model: String,
    pub tavily_api_key: String,
    pub judge0_api_url: String,
    pub judge0_api_key: String,
    pub data_path: String,
}

// ============ 命令实现 ============

pub mod commands {
    use super::*;

    // -------- 用户档案 --------

    #[tauri::command]
    pub fn create_user(state: State<AppState>, input: CreateUserInput) -> Result<User, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let now = Utc::now().to_rfc3339();
        let id = Uuid::new_v4().to_string();

        conn.execute(
            "INSERT INTO users (id, name, avatar, background, occupation, initial_interest, proficiency, target_level, weekly_hours, is_active, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                id,
                input.name,
                input.avatar.unwrap_or_default(),
                input.background.unwrap_or_default(),
                input.occupation.unwrap_or_default(),
                input.initial_interest.unwrap_or_default(),
                input.proficiency.unwrap_or_default(),
                input.target_level.unwrap_or_default(),
                input.weekly_hours.unwrap_or(0),
                false,
                now,
                now,
            ],
        ).map_err(|e| format!("创建用户失败: {}", e))?;

        // 如果是第一个用户，自动设为活跃
        let count: i32 = conn
            .query_row("SELECT COUNT(*) FROM users", [], |row| row.get(0))
            .unwrap_or(0);
        if count == 1 {
            conn.execute("UPDATE users SET is_active = 1 WHERE id = ?1", params![id])
                .map_err(|e| format!("设置活跃用户失败: {}", e))?;
        }

        Ok(User {
            id,
            name: input.name,
            avatar: input.avatar.unwrap_or_default(),
            background: input.background.unwrap_or_default(),
            occupation: input.occupation.unwrap_or_default(),
            initial_interest: input.initial_interest.unwrap_or_default(),
            proficiency: input.proficiency.unwrap_or_default(),
            target_level: input.target_level.unwrap_or_default(),
            weekly_hours: input.weekly_hours.unwrap_or(0),
            is_active: count == 1,
            created_at: now.clone(),
            updated_at: now,
        })
    }

    #[tauri::command]
    pub fn get_users(state: State<AppState>) -> Result<Vec<User>, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let mut stmt = conn
            .prepare("SELECT id, name, avatar, background, occupation, initial_interest, proficiency, target_level, weekly_hours, is_active, created_at, updated_at FROM users ORDER BY created_at")
            .map_err(|e| format!("查询用户失败: {}", e))?;

        let users = stmt
            .query_map([], |row| {
                Ok(User {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    avatar: row.get(2)?,
                    background: row.get(3)?,
                    occupation: row.get(4)?,
                    initial_interest: row.get(5)?,
                    proficiency: row.get(6)?,
                    target_level: row.get(7)?,
                    weekly_hours: row.get(8)?,
                    is_active: row.get(9)?,
                    created_at: row.get(10)?,
                    updated_at: row.get(11)?,
                })
            })
            .map_err(|e| format!("读取用户数据失败: {}", e))?
            .filter_map(|r| r.ok())
            .collect();

        Ok(users)
    }

    #[tauri::command]
    pub fn update_user(state: State<AppState>, input: UpdateUserInput) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let now = Utc::now().to_rfc3339();

        // 先获取现有用户信息，只更新非 None 字段
        let existing: User = conn
            .query_row(
                "SELECT id, name, avatar, background, occupation, initial_interest, proficiency, target_level, weekly_hours, is_active, created_at, updated_at FROM users WHERE id = ?1",
                params![input.id],
                |row| {
                    Ok(User {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        avatar: row.get(2)?,
                        background: row.get(3)?,
                        occupation: row.get(4)?,
                        initial_interest: row.get(5)?,
                        proficiency: row.get(6)?,
                        target_level: row.get(7)?,
                        weekly_hours: row.get(8)?,
                        is_active: row.get(9)?,
                        created_at: row.get(10)?,
                        updated_at: row.get(11)?,
                    })
                },
            )
            .map_err(|e| format!("用户不存在: {}", e))?;

        conn.execute(
            "UPDATE users SET name=?1, avatar=?2, background=?3, occupation=?4, initial_interest=?5, proficiency=?6, target_level=?7, weekly_hours=?8, updated_at=?9 WHERE id=?10",
            params![
                input.name.unwrap_or(existing.name),
                input.avatar.unwrap_or(existing.avatar),
                input.background.unwrap_or(existing.background),
                input.occupation.unwrap_or(existing.occupation),
                input.initial_interest.unwrap_or(existing.initial_interest),
                input.proficiency.unwrap_or(existing.proficiency),
                input.target_level.unwrap_or(existing.target_level),
                input.weekly_hours.unwrap_or(existing.weekly_hours),
                now,
                input.id,
            ],
        ).map_err(|e| format!("更新用户失败: {}", e))?;

        Ok(())
    }

    #[tauri::command]
    pub fn delete_user(state: State<AppState>, user_id: String) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        conn.execute("DELETE FROM users WHERE id = ?1", params![user_id])
            .map_err(|e| format!("删除用户失败: {}", e))?;
        Ok(())
    }

    #[tauri::command]
    pub fn switch_active_user(state: State<AppState>, user_id: String) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        // 先取消所有活跃用户
        conn.execute("UPDATE users SET is_active = 0", [])
            .map_err(|e| format!("取消活跃用户失败: {}", e))?;
        // 设置目标用户为活跃
        let affected = conn
            .execute("UPDATE users SET is_active = 1 WHERE id = ?1", params![user_id])
            .map_err(|e| format!("设置活跃用户失败: {}", e))?;
        if affected == 0 {
            return Err("用户不存在".to_string());
        }
        Ok(())
    }

    #[tauri::command]
    pub fn get_active_user(state: State<AppState>) -> Result<Option<User>, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
        let result = conn
            .query_row(
                "SELECT id, name, avatar, background, occupation, initial_interest, proficiency, target_level, weekly_hours, is_active, created_at, updated_at FROM users WHERE is_active = 1",
                [],
                |row| {
                    Ok(User {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        avatar: row.get(2)?,
                        background: row.get(3)?,
                        occupation: row.get(4)?,
                        initial_interest: row.get(5)?,
                        proficiency: row.get(6)?,
                        target_level: row.get(7)?,
                        weekly_hours: row.get(8)?,
                        is_active: row.get(9)?,
                        created_at: row.get(10)?,
                        updated_at: row.get(11)?,
                    })
                },
            )
            .ok();
        Ok(result)
    }

    // -------- 计划管理 --------

    #[tauri::command]
    pub fn save_plan(state: State<AppState>, input: SavePlanInput) -> Result<LearningPlan, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let now = Utc::now().to_rfc3339();

        if let Some(id) = input.id {
            // 更新已有计划
            conn.execute(
                "UPDATE learning_plans SET subject=?1, goal=?2, plan_content=?3 WHERE id=?4",
                params![
                    input.subject,
                    input.goal.unwrap_or_default(),
                    input.plan_content.unwrap_or_default(),
                    id,
                ],
            )
            .map_err(|e| format!("更新计划失败: {}", e))?;

            Ok(LearningPlan {
                id,
                user_id: input.user_id,
                subject: input.subject,
                goal: input.goal.unwrap_or_default(),
                plan_content: input.plan_content.unwrap_or_default(),
                is_active: true,
                status: "active".to_string(),
                created_at: now,
            })
        } else {
            // 创建新计划
            let id = Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO learning_plans (id, user_id, subject, goal, plan_content, is_active, status, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, 1, 'active', ?6)",
                params![
                    id,
                    input.user_id,
                    input.subject,
                    input.goal.unwrap_or_default(),
                    input.plan_content.unwrap_or_default(),
                    now,
                ],
            )
            .map_err(|e| format!("创建计划失败: {}", e))?;

            Ok(LearningPlan {
                id,
                user_id: input.user_id,
                subject: input.subject,
                goal: input.goal.unwrap_or_default(),
                plan_content: input.plan_content.unwrap_or_default(),
                is_active: true,
                status: "active".to_string(),
                created_at: now,
            })
        }
    }

    #[tauri::command]
    pub fn get_plans(state: State<AppState>, user_id: String) -> Result<Vec<LearningPlan>, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let mut stmt = conn
            .prepare("SELECT id, user_id, subject, goal, plan_content, is_active, status, created_at FROM learning_plans WHERE user_id = ?1 ORDER BY created_at")
            .map_err(|e| format!("查询计划失败: {}", e))?;

        let plans = stmt
            .query_map(params![user_id], |row| {
                Ok(LearningPlan {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    subject: row.get(2)?,
                    goal: row.get(3)?,
                    plan_content: row.get(4)?,
                    is_active: row.get(5)?,
                    status: row.get(6)?,
                    created_at: row.get(7)?,
                })
            })
            .map_err(|e| format!("读取计划数据失败: {}", e))?
            .filter_map(|r| r.ok())
            .collect();

        Ok(plans)
    }

    #[tauri::command]
    pub fn update_task_status(state: State<AppState>, input: UpdateTaskStatusInput) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let completed_at = if input.status == "completed" {
            Utc::now().to_rfc3339()
        } else {
            String::new()
        };

        conn.execute(
            "UPDATE daily_tasks SET status = ?1, completed_at = ?2 WHERE id = ?3",
            params![input.status, completed_at, input.task_id],
        )
        .map_err(|e| format!("更新任务状态失败: {}", e))?;

        Ok(())
    }

    // -------- 会话管理 --------

    #[tauri::command]
    pub fn create_session(state: State<AppState>, input: CreateSessionInput) -> Result<Session, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let daily_task_id = input.daily_task_id.unwrap_or_default();

        conn.execute(
            "INSERT INTO sessions (id, chapter_id, daily_task_id, messages, started_at, ended_at)
             VALUES (?1, ?2, ?3, '[]', ?4, '')",
            params![id, input.chapter_id, daily_task_id, now],
        )
        .map_err(|e| format!("创建会话失败: {}", e))?;

        Ok(Session {
            id,
            chapter_id: input.chapter_id,
            daily_task_id,
            messages: "[]".to_string(),
            started_at: now,
            ended_at: String::new(),
        })
    }

    #[tauri::command]
    pub fn get_sessions(state: State<AppState>, chapter_id: String) -> Result<Vec<Session>, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let mut stmt = conn
            .prepare("SELECT id, chapter_id, daily_task_id, messages, started_at, ended_at FROM sessions WHERE chapter_id = ?1 ORDER BY started_at DESC")
            .map_err(|e| format!("查询会话失败: {}", e))?;

        let sessions = stmt
            .query_map(params![chapter_id], |row| {
                Ok(Session {
                    id: row.get(0)?,
                    chapter_id: row.get(1)?,
                    daily_task_id: row.get(2)?,
                    messages: row.get(3)?,
                    started_at: row.get(4)?,
                    ended_at: row.get(5)?,
                })
            })
            .map_err(|e| format!("读取会话数据失败: {}", e))?
            .filter_map(|r| r.ok())
            .collect();

        Ok(sessions)
    }

    #[tauri::command]
    pub fn append_message(state: State<AppState>, input: AppendMessageInput) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;

        // 获取当前消息列表
        let current_messages: String = conn
            .query_row(
                "SELECT messages FROM sessions WHERE id = ?1",
                params![input.session_id],
                |row| row.get(0),
            )
            .map_err(|e| format!("会话不存在: {}", e))?;

        // 解析为 JSON 数组，追加新消息，再写回
        let mut messages: Vec<serde_json::Value> =
            serde_json::from_str(&current_messages).unwrap_or_default();
        let new_msg: serde_json::Value =
            serde_json::from_str(&input.message).unwrap_or_else(|_| serde_json::json!({"content": input.message}));
        messages.push(new_msg);
        let updated = serde_json::to_string(&messages).unwrap_or_default();

        conn.execute(
            "UPDATE sessions SET messages = ?1 WHERE id = ?2",
            params![updated, input.session_id],
        )
        .map_err(|e| format!("追加消息失败: {}", e))?;

        Ok(())
    }

    // -------- 章节完成检测 --------

    #[tauri::command]
    pub fn check_chapter_completion(state: State<AppState>, chapter_id: String) -> Result<bool, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
        let total: i32 = conn
            .query_row(
                "SELECT COUNT(*) FROM daily_tasks WHERE chapter_id = ?1",
                params![chapter_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        if total == 0 {
            return Ok(false);
        }

        let completed: i32 = conn
            .query_row(
                "SELECT COUNT(*) FROM daily_tasks WHERE chapter_id = ?1 AND status = 'completed'",
                params![chapter_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(completed == total)
    }

    // -------- 笔记 --------

    #[tauri::command]
    pub fn save_note(state: State<AppState>, input: SaveNoteInput) -> Result<Note, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let now = Utc::now().to_rfc3339();

        if let Some(id) = input.id {
            // 更新已有笔记
            conn.execute(
                "UPDATE notes SET markdown_content = ?1 WHERE id = ?2",
                params![input.markdown_content, id],
            )
            .map_err(|e| format!("更新笔记失败: {}", e))?;

            Ok(Note {
                id,
                chapter_id: input.chapter_id,
                markdown_content: input.markdown_content,
                created_at: now,
            })
        } else {
            // 创建新笔记
            let id = Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO notes (id, chapter_id, markdown_content, created_at) VALUES (?1, ?2, ?3, ?4)",
                params![id, input.chapter_id, input.markdown_content, now],
            )
            .map_err(|e| format!("创建笔记失败: {}", e))?;

            Ok(Note {
                id,
                chapter_id: input.chapter_id,
                markdown_content: input.markdown_content,
                created_at: now,
            })
        }
    }

    #[tauri::command]
    pub fn get_notes(state: State<AppState>, chapter_id: String) -> Result<Vec<Note>, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let mut stmt = conn
            .prepare("SELECT id, chapter_id, markdown_content, created_at FROM notes WHERE chapter_id = ?1 ORDER BY created_at")
            .map_err(|e| format!("查询笔记失败: {}", e))?;

        let notes = stmt
            .query_map(params![chapter_id], |row| {
                Ok(Note {
                    id: row.get(0)?,
                    chapter_id: row.get(1)?,
                    markdown_content: row.get(2)?,
                    created_at: row.get(3)?,
                })
            })
            .map_err(|e| format!("读取笔记数据失败: {}", e))?
            .filter_map(|r| r.ok())
            .collect();

        Ok(notes)
    }

    #[tauri::command]
    pub fn export_note(state: State<AppState>, note_id: String) -> Result<String, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
        let content: String = conn
            .query_row(
                "SELECT markdown_content FROM notes WHERE id = ?1",
                params![note_id],
                |row| row.get(0),
            )
            .map_err(|e| format!("笔记不存在: {}", e))?;

        Ok(content)
    }

    // -------- 间隔重复 --------

    #[tauri::command]
    pub fn get_review_concepts(state: State<AppState>, user_id: String) -> Result<Vec<ConceptReview>, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let now = Utc::now().to_rfc3339();

        // 查询需要复习的概念：next_review_at <= 当前时间
        let mut stmt = conn
            .prepare("SELECT id, user_id, concept_name, chapter_id, mastery_level, review_interval_days, last_reviewed_at, next_review_at FROM concept_reviews WHERE user_id = ?1 AND next_review_at <= ?2 ORDER BY next_review_at")
            .map_err(|e| format!("查询复习概念失败: {}", e))?;

        let concepts = stmt
            .query_map(params![user_id, now], |row| {
                Ok(ConceptReview {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    concept_name: row.get(2)?,
                    chapter_id: row.get(3)?,
                    mastery_level: row.get(4)?,
                    review_interval_days: row.get(5)?,
                    last_reviewed_at: row.get(6)?,
                    next_review_at: row.get(7)?,
                })
            })
            .map_err(|e| format!("读取复习概念数据失败: {}", e))?
            .filter_map(|r| r.ok())
            .collect();

        Ok(concepts)
    }

    #[tauri::command]
    pub fn save_concept_review(state: State<AppState>, concept_name: String, user_id: String, chapter_id: String) -> Result<ConceptReview, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let next_review = Utc::now() + chrono::Duration::days(1);

        // 新概念初始间隔 1 天，下次复习为当前时间 + 1 天
        conn.execute(
            "INSERT INTO concept_reviews (id, user_id, concept_name, chapter_id, mastery_level, review_interval_days, last_reviewed_at, next_review_at)
             VALUES (?1, ?2, ?3, ?4, 0, 1, ?5, ?6)",
            params![id, user_id, concept_name, chapter_id, now, next_review.to_rfc3339()],
        )
        .map_err(|e| format!("创建概念复习记录失败: {}", e))?;

        Ok(ConceptReview {
            id,
            user_id,
            concept_name,
            chapter_id,
            mastery_level: 0,
            review_interval_days: 1,
            last_reviewed_at: now,
            next_review_at: next_review.to_rfc3339(),
        })
    }

    #[tauri::command]
    pub fn update_review_status(state: State<AppState>, input: UpdateReviewStatusInput) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let now = Utc::now().to_rfc3339();

        // 获取当前复习记录
        let current: ConceptReview = conn
            .query_row(
                "SELECT id, user_id, concept_name, chapter_id, mastery_level, review_interval_days, last_reviewed_at, next_review_at FROM concept_reviews WHERE id = ?1",
                params![input.id],
                |row| {
                    Ok(ConceptReview {
                        id: row.get(0)?,
                        user_id: row.get(1)?,
                        concept_name: row.get(2)?,
                        chapter_id: row.get(3)?,
                        mastery_level: row.get(4)?,
                        review_interval_days: row.get(5)?,
                        last_reviewed_at: row.get(6)?,
                        next_review_at: row.get(7)?,
                    })
                },
            )
            .map_err(|e| format!("概念复习记录不存在: {}", e))?;

        let new_interval = input.review_interval_days.unwrap_or(current.review_interval_days);
        let mastery = input.mastery_level.unwrap_or(current.mastery_level);

        // 遗忘曲线调度逻辑：
        // - mastery >= 3 (掌握良好): 间隔翻倍，最大 32 天
        // - mastery <= 1 (掌握不佳): 间隔重置为 1 天
        // - 其他情况: 保持当前间隔
        let final_interval = if mastery >= 3 {
            (new_interval * 2).min(32)
        } else if mastery <= 1 {
            1
        } else {
            new_interval
        };

        // 计算下次复习时间
        let next_review = Utc::now() + chrono::Duration::days(final_interval as i64);

        conn.execute(
            "UPDATE concept_reviews SET mastery_level = ?1, review_interval_days = ?2, last_reviewed_at = ?3, next_review_at = ?4 WHERE id = ?5",
            params![mastery, final_interval, now, next_review.to_rfc3339(), input.id],
        )
        .map_err(|e| format!("更新复习状态失败: {}", e))?;

        Ok(())
    }

    // -------- 配置 --------

    #[tauri::command]
    pub fn get_config(state: State<AppState>) -> Result<AppConfigInput, String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
        let value: String = conn
            .query_row(
                "SELECT value FROM app_config WHERE key = 'app_config'",
                [],
                |row| row.get(0),
            )
            .unwrap_or_default();

        if value.is_empty() {
            return Ok(AppConfigInput {
                ai_api_key: String::new(),
                ai_api_url: "https://api.deepseek.com/chat/completions".to_string(),
                ai_model: "deepseek-chat".to_string(),
                tavily_api_key: String::new(),
                judge0_api_url: String::new(),
                judge0_api_key: String::new(),
                data_path: String::new(),
            });
        }

        serde_json::from_str(&value).map_err(|e| format!("配置解析失败: {}", e))
    }

    #[tauri::command]
    pub fn save_config(state: State<AppState>, config: AppConfigInput) -> Result<(), String> {
        let conn = migrations::get_connection(&state.app_handle).map_err(|e| format!("数据库连接失败: {}", e))?;
        let value = serde_json::to_string(&config).map_err(|e| format!("配置序列化失败: {}", e))?;
        conn.execute(
            "INSERT INTO app_config (key, value) VALUES ('app_config', ?1) ON CONFLICT(key) DO UPDATE SET value = ?1",
            [&value],
        )
        .map_err(|e| format!("保存配置失败: {}", e))?;
        Ok(())
    }
}
