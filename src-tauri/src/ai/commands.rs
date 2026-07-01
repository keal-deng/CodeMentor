/// AI 流式响应命令
use crate::ai::stream::{self, ChatMessage};
use crate::db::{migrations, AppState};
use crate::skills::{needs_analyzer, planner, note_writer, teacher};
use serde_json::json;
use tauri::State;

/// AI API 配置
#[derive(Debug, serde::Deserialize)]
struct AiConfig {
    api_key: String,
    #[serde(default = "default_api_url")]
    api_url: String,
    #[serde(default = "default_model")]
    model: String,
}

fn default_api_url() -> String {
    "https://api.deepseek.com/chat/completions".to_string()
}

fn default_model() -> String {
    "deepseek-chat".to_string()
}

/// 从数据库读取 AI 配置
fn get_ai_config(state: &State<AppState>) -> Result<AiConfig, String> {
    let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
    let value: String = conn
        .query_row(
            "SELECT value FROM app_config WHERE key = 'app_config'",
            [],
            |row| row.get(0),
        )
        .map_err(|_| "未找到 AI 配置，请先在设置中配置 API Key".to_string())?;

    let config_json: serde_json::Value =
        serde_json::from_str(&value).map_err(|e| format!("配置 JSON 解析失败: {}", e))?;

    let api_key = config_json["ai_api_key"]
        .as_str()
        .unwrap_or("")
        .to_string();
    if api_key.is_empty() {
        return Err("API Key 未配置，请先在设置中填写".to_string());
    }

    let api_url = config_json["ai_api_url"]
        .as_str()
        .unwrap_or("https://api.deepseek.com/chat/completions")
        .to_string();
    let model = config_json["ai_model"]
        .as_str()
        .unwrap_or("deepseek-chat")
        .to_string();

    Ok(AiConfig {
        api_key,
        api_url,
        model,
    })
}

/// 根据 skill_type 获取系统提示词
fn get_system_prompt(skill_type: &str) -> &'static str {
    match skill_type {
        "needs_analyzer" => needs_analyzer::NEEDS_ANALYZER_SYSTEM_PROMPT,
        "planner" => planner::PLANNER_SYSTEM_PROMPT,
        "note_writer" => note_writer::NOTE_WRITER_SYSTEM_PROMPT,
        "teacher" => teacher::TEACHER_SYSTEM_PROMPT,
        _ => "你是一个有帮助的AI助手。",
    }
}

/// 构建发送给 AI API 的请求体
fn build_request_body(
    config: &AiConfig,
    messages: Vec<ChatMessage>,
    skill_type: &str,
) -> serde_json::Value {
    let mut body = json!({
        "model": config.model,
        "messages": messages,
        "stream": true,
    });

    // needs_analyzer 支持 function calling
    if skill_type == "needs_analyzer" {
        body["tools"] = json!([
            {
                "type": "function",
                "function": {
                    "name": "search_web",
                    "description": "搜索互联网获取最新信息，当需要了解最新技术动态、教程资源或验证信息时使用",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "query": {
                                "type": "string",
                                "description": "搜索关键词"
                            }
                        },
                        "required": ["query"]
                    }
                }
            }
        ]);
    }

    body
}

/// AI 流式对话命令
/// 接收 prompt、可选上下文、skill_type，调用 DeepSeek API 流式返回
#[tauri::command]
pub async fn chat_stream(
    app_handle: tauri::AppHandle,
    state: State<'_, AppState>,
    prompt: String,
    context: Option<String>,
    skill_type: String,
) -> Result<(), String> {
    let config = get_ai_config(&state)?;

    // 构建消息列表
    let system_prompt = get_system_prompt(&skill_type);
    let mut messages = vec![ChatMessage {
        role: "system".into(),
        content: system_prompt.into(),
    }];

    // 如果有上下文（历史对话），解析并加入
    if let Some(ref ctx) = context {
        if let Ok(history) = serde_json::from_str::<Vec<ChatMessage>>(ctx) {
            messages.extend(history);
        }
    }

    // 添加当前用户消息
    messages.push(ChatMessage {
        role: "user".into(),
        content: prompt,
    });

    // 应用滑动窗口裁剪
    stream::trim_context(&mut messages, 20);

    // 构建请求
    let body = build_request_body(&config, messages, &skill_type);

    let client = reqwest::Client::new();
    let response = client
        .post(&config.api_url)
        .header("Authorization", format!("Bearer {}", config.api_key))
        .header("Content-Type", "application/json")
        .timeout(std::time::Duration::from_secs(60))
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            let msg = if e.is_timeout() {
                "AI API 请求超时，请检查网络连接后重试".to_string()
            } else if e.is_connect() {
                "无法连接 AI 服务，请检查网络或 API 地址".to_string()
            } else {
                format!("AI API 请求失败: {}", e)
            };
            stream::emit_stream_error(&app_handle, msg.clone());
            msg
        })?;

    // 检查 HTTP 状态码
    if !response.status().is_success() {
        let status = response.status();
        let error_body = response.text().await.unwrap_or_default();
        let msg = match status.as_u16() {
            401 => "API Key 无效，请检查设置中的 API Key".to_string(),
            429 => "API 请求频率过高，请稍后重试".to_string(),
            500..=599 => "AI 服务暂时不可用，请稍后重试".to_string(),
            _ => format!("AI API 错误 ({}): {}", status, error_body),
        };
        stream::emit_stream_error(&app_handle, msg.clone());
        return Err(msg);
    }

    // 处理 SSE 流
    stream::process_sse_stream(response, &app_handle).await?;

    Ok(())
}

/// AI 带搜索的对话命令
/// 先执行搜索，将搜索结果作为上下文，再调用 AI
#[tauri::command]
pub async fn chat_with_search(
    app_handle: tauri::AppHandle,
    state: State<'_, AppState>,
    prompt: String,
    context: Option<String>,
    skill_type: String,
) -> Result<(), String> {
    // 先执行搜索
    let search_results = crate::search::commands::do_search_web(&state, &prompt).await?;

    // 将搜索结果格式化为上下文
    let search_context = if search_results.is_empty() {
        String::new()
    } else {
        let results_text: Vec<String> = search_results
            .iter()
            .map(|r| format!("- {} ({})\n  {}", r.title, r.url, r.snippet))
            .collect();
        format!("\n\n[搜索结果]\n{}", results_text.join("\n"))
    };

    // 合并上下文
    let combined_context = match context {
        Some(ctx) => format!("{}{}", ctx, search_context),
        None if search_context.is_empty() => None,
        None => search_context,
    };

    // 调用流式对话
    chat_stream(app_handle, state, prompt, combined_context, skill_type).await
}
