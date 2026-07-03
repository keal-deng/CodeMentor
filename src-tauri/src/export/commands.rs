use crate::db::{migrations, AppState};
use tauri::State;

/// 导出笔记为 .md 文件
/// 使用 dirs::document_dir() 获取文档目录，写入 .md 文件，返回文件路径
#[tauri::command]
pub fn export_note(state: State<AppState>, note_id: String) -> Result<String, String> {
    // 从数据库查询笔记内容
    let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
    let (chapter_id, markdown_content): (String, String) = conn
        .query_row(
            "SELECT chapter_id, markdown_content FROM notes WHERE id = ?1",
            rusqlite::params![note_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|e| format!("笔记不存在: {}", e))?;

    // 获取文档目录
    let doc_dir = dirs::document_dir().ok_or_else(|| "无法获取文档目录".to_string())?;
    let export_dir = doc_dir.join("CodeMentor").join("notes");
    std::fs::create_dir_all(&export_dir).map_err(|e| format!("无法创建导出目录: {}", e))?;

    // 生成文件名：使用章节ID前8位 + 时间戳
    let timestamp = chrono::Utc::now().format("%Y%m%d%H%M%S");
    let short_id = if chapter_id.len() > 8 {
        &chapter_id[..8]
    } else {
        &chapter_id
    };
    let file_name = format!("note_{}_{}.md", short_id, timestamp);
    let file_path = export_dir.join(&file_name);

    // 写入文件
    std::fs::write(&file_path, &markdown_content)
        .map_err(|e| format!("写入文件失败: {}", e))?;

    Ok(file_path.to_string_lossy().to_string())
}
