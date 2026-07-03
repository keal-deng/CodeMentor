/// Judge0 代码沙箱集成
use crate::db::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

/// 执行结果
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecutionResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
    pub status: String,
}

/// Judge0 提交响应
#[derive(Debug, Deserialize)]
struct Judge0Response {
    stdout: Option<String>,
    stderr: Option<String>,
    compile_output: Option<String>,
    status: Judge0Status,
}

#[derive(Debug, Deserialize)]
struct Judge0Status {
    id: i32,
    description: String,
}

/// 语言到 Judge0 语言 ID 的映射
fn language_to_judge0_id(language: &str) -> i32 {
    match language.to_lowercase().as_str() {
        "python" => 71,
        "javascript" => 63,
        "typescript" => 74,
        "java" => 62,
        "cpp" => 54,
        "c" => 50,
        "rust" => 73,
        _ => 71,
    }
}

/// 从 URL 中提取 host 部分（用于 X-RapidAPI-Host 头）
fn extract_host(url: &str) -> String {
    url.trim_start_matches("https://")
        .trim_start_matches("http://")
        .split('/')
        .next()
        .unwrap_or("")
        .to_string()
}

/// 执行代码 - 调用 Judge0 API 提交代码并等待执行结果
#[tauri::command]
pub async fn execute_code(
    state: State<'_, AppState>,
    language: String,
    source_code: String,
) -> Result<ExecutionResult, String> {
    // 从数据库读取 Judge0 配置
    let conn =
        crate::db::migrations::get_connection(&state.app_handle).map_err(|e| e.to_string())?;
    let value: String = conn
        .query_row(
            "SELECT value FROM app_config WHERE key = 'app_config'",
            [],
            |row| row.get(0),
        )
        .map_err(|_| "未找到 Judge0 配置，请先在设置中配置 API URL".to_string())?;

    let config_json: serde_json::Value =
        serde_json::from_str(&value).map_err(|e| format!("配置 JSON 解析失败: {}", e))?;

    let judge0_api_url = config_json["judge0_api_url"]
        .as_str()
        .unwrap_or("")
        .to_string();

    if judge0_api_url.is_empty() {
        return Err("Judge0 API URL 未配置，请先在设置中填写".to_string());
    }

    let judge0_api_key = config_json["judge0_api_key"]
        .as_str()
        .unwrap_or("")
        .to_string();

    let language_id = language_to_judge0_id(&language);

    // 构建请求 URL
    let url = format!(
        "{}/submissions?base64_encoded=false&wait=true",
        judge0_api_url.trim_end_matches('/')
    );

    // 构建请求体
    let body = serde_json::json!({
        "source_code": source_code,
        "language_id": language_id,
        "stdin": "",
        "cpu_time_limit": 5,
        "memory_limit": 128000,
    });

    // 发送 HTTP 请求
    let client = reqwest::Client::new();
    let mut request = client
        .post(&url)
        .header("Content-Type", "application/json")
        .timeout(std::time::Duration::from_secs(30));

    // 如果配置了 API Key，添加认证头
    if !judge0_api_key.is_empty() {
        request = request.header("X-RapidAPI-Key", &judge0_api_key);
        let host = extract_host(&judge0_api_url);
        if !host.is_empty() {
            request = request.header("X-RapidAPI-Host", &host);
        }
    }

    let response = request.json(&body).send().await.map_err(|e| {
        if e.is_timeout() {
            "代码执行请求超时（30秒），请检查代码是否有死循环或过于复杂".to_string()
        } else if e.is_connect() {
            format!(
                "无法连接 Judge0 服务 ({}): 请检查 API URL 和网络连接",
                judge0_api_url
            )
        } else {
            format!("Judge0 API 请求失败: {}", e)
        }
    })?;

    // 检查 HTTP 状态码
    if !response.status().is_success() {
        let status = response.status();
        let error_body = response.text().await.unwrap_or_default();
        return Err(format!("Judge0 API 错误 ({}): {}", status, error_body));
    }

    // 解析响应 JSON
    let judge0_response: Judge0Response = response
        .json()
        .await
        .map_err(|e| format!("解析 Judge0 响应失败: {}", e))?;

    // 组合 stdout 和 compile_output
    let stdout = match (&judge0_response.stdout, &judge0_response.compile_output) {
        (Some(s), Some(c)) if !s.is_empty() && !c.is_empty() => format!("{}\n{}", s, c),
        (Some(s), _) => s.clone(),
        (_, Some(c)) => c.clone(),
        (None, None) => String::new(),
    };

    let stderr = judge0_response.stderr.unwrap_or_default();
    let exit_code = judge0_response.status.id;
    let status = judge0_response.status.description;

    Ok(ExecutionResult {
        stdout,
        stderr,
        exit_code,
        status,
    })
}
