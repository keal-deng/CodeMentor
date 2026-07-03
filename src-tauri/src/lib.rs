use tauri::Manager;

mod ai;
mod db;
mod export;
mod sandbox;
mod search;
mod skills;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::new().build())
        .setup(|app| {
            // 初始化数据库迁移
            db::migrations::run_migrations(app.handle())?;

            // 注册 AppState，供命令获取数据库连接
            app.manage(db::AppState {
                app_handle: app.handle().clone(),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // 用户档案
            db::commands::create_user,
            db::commands::get_users,
            db::commands::update_user,
            db::commands::delete_user,
            db::commands::switch_active_user,
            db::commands::get_active_user,
            // AI 调用
            ai::commands::chat_stream,
            ai::commands::chat_with_search,
            // 搜索
            search::commands::search_web,
            // 代码沙箱
            sandbox::commands::execute_code,
            // 计划管理
            db::commands::save_plan,
            db::commands::get_plans,
            db::commands::update_task_status,
            db::commands::check_chapter_completion,
            // 会话管理
            db::commands::create_session,
            db::commands::get_sessions,
            db::commands::append_message,
            // 笔记
            db::commands::save_note,
            db::commands::get_notes,
            export::commands::export_note,
            // 间隔重复
            db::commands::get_review_concepts,
            db::commands::save_concept_review,
            db::commands::update_review_status,
            // 配置
            db::commands::get_config,
            db::commands::save_config,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
