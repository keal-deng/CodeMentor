/// Tavily 搜索集成
use crate::db::{migrations, AppState};
use serde::{Deserialize, Serialize};
use tauri::State;

/// 搜索结果
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SearchResult {
    pub title: String,
    pub url: String,
    pub snippet: String,
}

/// Tavily API 响应中的单条结果
#[derive(Debug, Deserialize)]
struct TavilyResult {
    title: String,
    url: String,
    content: String,
}

/// Tavily API 响应
#[derive(Debug, Deserialize)]
struct TavilyResponse {
    results: Vec<TavilyResult>,
}

/// 从数据库读取 Tavily API Key
fn get_tavily_api_key(state: &State<AppState>) -> Result<String, String> {
    let conn = migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
    let value: String = conn
        .query_row(
            "SELECT value FROM app_config WHERE key = 'app_config'",
            [],
            |row| row.get(0),
        )
        .map_err(|_| "未找到应用配置，请先在设置中配置 Tavily API Key".to_string())?;

    let config_json: serde_json::Value =
        serde_json::from_str(&value).map_err(|e| format!("配置 JSON 解析失败: {}", e))?;

    let api_key = config_json["tavily_api_key"]
        .as_str()
        .unwrap_or("")
        .to_string();

    if api_key.is_empty() {
        return Err("Tavily API Key 未配置，请先在设置中填写".to_string());
    }

    Ok(api_key)
}

/// 执行 Tavily 搜索（内部可复用函数）
pub async fn do_search_web(
    state: &State<AppState>,
    query: &str,
) -> Result<Vec<SearchResult>, String> {
    let api_key = get_tavily_api_key(state)?;

    let client = reqwest::Client::new();
    let body = serde_json::json!({
        "api_key": api_key,
        "query": query,
        "search_depth": "basic",
        "max_results": 5,
    });

    let response = client
        .post("https://api.tavily.com/search")
        .header("Content-Type", "application/json")
        .timeout(std::time::Duration::from_secs(30))
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "搜索请求超时，请检查网络连接".to_string()
            } else if e.is_connect() {
                "无法连接搜索服务，请检查网络".to_string()
            } else {
                format!("搜索请求失败: {}", e)
            }
        })?;

    if !response.status().is_success() {
        let status = response.status();
        let error_body = response.text().await.unwrap_or_default();
        return Err(match status.as_u16() {
            401 => "Tavily API Key 无效，请检查设置".to_string(),
            429 => "搜索请求频率过高，请稍后重试".to_string(),
            _ => format!("搜索服务错误 ({}): {}", status, error_body),
        });
    }

    let tavily_resp: TavilyResponse = response
        .json()
        .await
        .map_err(|e| format!("搜索结果解析失败: {}", e))?;

    let results: Vec<SearchResult> = tavily_resp
        .results
        .into_iter()
        .map(|r| SearchResult {
            title: r.title,
            url: r.url,
            // 截断过长的内容作为摘要
            snippet: if r.content.len() > 300 {
                format!("{}...", &r.content[..300])
            } else {
                r.content
            },
        })
        .collect();

    Ok(results)
}

/// Tavily 搜索命令（Tauri 命令入口）
#[tauri::command]
pub async fn search_web(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<SearchResult>, String> {
    do_search_web(&state, &query).await
}
