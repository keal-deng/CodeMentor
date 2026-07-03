/// SSE 流式响应解析器和上下文滑动窗口管理
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri::Emitter;

/// DeepSeek SSE 响应中的 delta 片段
#[derive(Debug, Deserialize)]
struct SseDelta {
    content: Option<String>,
}

/// DeepSeek SSE 响应中的 choice 项
#[derive(Debug, Deserialize)]
struct SseChoice {
    delta: SseDelta,
    finish_reason: Option<String>,
}

/// DeepSeek SSE 响应的 JSON 结构
#[derive(Debug, Deserialize)]
struct SseResponse {
    choices: Vec<SseChoice>,
}

/// 流式事件 payload
#[derive(Debug, Serialize, Clone)]
pub struct StreamTokenPayload {
    pub token: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct StreamEndPayload {
    pub full_text: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct StreamErrorPayload {
    pub error: String,
}

/// 解析单行 SSE 数据，返回提取的文本 token
/// DeepSeek 格式: data: {"choices":[{"delta":{"content":"..."}}]}
/// 结束标记: data: [DONE]
fn parse_sse_line(line: &str) -> Option<SseParseResult> {
    let line = line.trim();

    // 跳过空行和注释
    if line.is_empty() || line.starts_with(':') {
        return None;
    }

    // 提取 data: 后的内容
    let data = line.strip_prefix("data: ")?;

    // 结束标记
    if data == "[DONE]" {
        return Some(SseParseResult::Done);
    }

    // 解析 JSON
    let parsed: SseResponse = serde_json::from_str(data).ok()?;

    let mut token = String::new();
    let mut is_finished = false;

    for choice in &parsed.choices {
        if let Some(ref content) = choice.delta.content {
            token.push_str(content);
        }
        if choice.finish_reason.as_deref() == Some("stop") {
            is_finished = true;
        }
    }

    if is_finished {
        Some(SseParseResult::Finished(token))
    } else if token.is_empty() {
        None
    } else {
        Some(SseParseResult::Token(token))
    }
}

/// SSE 解析结果
enum SseParseResult {
    /// 普通 token 片段
    Token(String),
    /// 最后一个 token（带 finish_reason=stop）
    Finished(String),
    /// 流结束标记 [DONE]
    Done,
}

/// 处理 SSE 流，将 token 通过 Tauri 事件推送到前端
/// 使用 session_id 作用域的事件名（如 stream-token-{session_id}）
pub async fn process_sse_stream(
    stream: reqwest::Response,
    app: &AppHandle,
    session_id: &str,
) -> Result<String, String> {
    use futures::StreamExt;

    let mut full_text = String::new();
    let mut stream = stream.bytes_stream();
    let token_event = format!("stream-token-{}", session_id);
    let end_event = format!("stream-end-{}", session_id);
    let error_event = format!("stream-error-{}", session_id);

    // 缓冲区：处理可能被拆分的 SSE 行
    let mut buffer = String::new();

    while let Some(chunk_result) = stream.next().await {
        let chunk = chunk_result.map_err(|e| format!("读取流数据失败: {}", e))?;
        let text = String::from_utf8_lossy(&chunk);
        buffer.push_str(&text);

        // 按行处理缓冲区
        while let Some(newline_pos) = buffer.find('\n') {
            let remaining = buffer.split_off(newline_pos);
            let line = std::mem::take(&mut buffer);
            buffer = remaining[1..].to_string(); // 跳过换行符

            match parse_sse_line(&line) {
                Some(SseParseResult::Token(token)) => {
                    full_text.push_str(&token);
                    let _ = app.emit(&token_event, StreamTokenPayload { token });
                }
                Some(SseParseResult::Finished(token)) => {
                    full_text.push_str(&token);
                    if !token.is_empty() {
                        let _ = app.emit(&token_event, StreamTokenPayload { token });
                    }
                }
                Some(SseParseResult::Done) => {
                    let _ = app.emit(&end_event, StreamEndPayload {
                        full_text: full_text.clone(),
                    });
                    return Ok(full_text);
                }
                None => continue,
            }
        }
    }

    // 流意外结束，仍然发送 end 事件
    let _ = app.emit(&end_event, StreamEndPayload {
        full_text: full_text.clone(),
    });

    Ok(full_text)
}

/// 发送流式错误事件（session 作用域）
pub fn emit_stream_error(app: &AppHandle, session_id: &str, error: String) {
    let event = format!("stream-error-{}", session_id);
    let _ = app.emit(&event, StreamErrorPayload { error });
}

// ============ 上下文滑动窗口 ============

/// 聊天消息
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

/// 上下文滑动窗口：保留最近 max_rounds 轮对话
/// 每轮 = 一条 user + 一条 assistant

/// 裁剪对话历史，保留最近 max_rounds 轮
/// 输入消息应包含 system + 历史对话，输出裁剪后的消息列表
pub fn trim_context(messages: &mut Vec<ChatMessage>, max_rounds: usize) {
    if max_rounds == 0 {
        return;
    }

    // 分离 system 消息
    let system_msgs: Vec<ChatMessage> = messages
        .drain(..)
        .filter(|m| m.role == "system")
        .collect();

    let remaining: Vec<ChatMessage> = messages.drain(..).collect();

    // 计算轮数，每轮 = user + assistant
    let total_rounds = remaining.len() / 2;
    if total_rounds <= max_rounds {
        // 不需要裁剪，还原
        messages.splice(.., system_msgs.into_iter().chain(remaining));
        return;
    }

    // 保留最近 max_rounds 轮（即 max_rounds * 2 条消息）
    let keep_count = max_rounds * 2;
    let skip = remaining.len().saturating_sub(keep_count);
    let trimmed: Vec<ChatMessage> = remaining.into_iter().skip(skip).collect();

    messages.splice(.., system_msgs.into_iter().chain(trimmed));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_sse_line_normal_token() {
        let line = r#"data: {"choices":[{"delta":{"content":"你好"}}]}"#;
        let result = parse_sse_line(line);
        match result {
            Some(SseParseResult::Token(t)) => assert_eq!(t, "你好"),
            _ => panic!("期望 Token 变体"),
        }
    }

    #[test]
    fn test_parse_sse_line_done() {
        let line = "data: [DONE]";
        let result = parse_sse_line(line);
        assert!(matches!(result, Some(SseParseResult::Done)));
    }

    #[test]
    fn test_parse_sse_line_finished() {
        let line = r#"data: {"choices":[{"delta":{"content":"!"},"finish_reason":"stop"}]}"#;
        let result = parse_sse_line(line);
        match result {
            Some(SseParseResult::Finished(t)) => assert_eq!(t, "!"),
            _ => panic!("期望 Finished 变体"),
        }
    }

    #[test]
    fn test_parse_sse_line_empty() {
        assert!(parse_sse_line("").is_none());
        assert!(parse_sse_line(": comment").is_none());
    }

    #[test]
    fn test_trim_context_no_trimming_needed() {
        let mut msgs = vec![
            ChatMessage { role: "system".into(), content: "sys".into() },
            ChatMessage { role: "user".into(), content: "u1".into() },
            ChatMessage { role: "assistant".into(), content: "a1".into() },
        ];
        trim_context(&mut msgs, 20);
        assert_eq!(msgs.len(), 3);
        assert_eq!(msgs[0].role, "system");
    }

    #[test]
    fn test_trim_context_removes_old_rounds() {
        let mut msgs = vec![
            ChatMessage { role: "system".into(), content: "sys".into() },
        ];
        // 添加 25 轮对话
        for i in 0..25 {
            msgs.push(ChatMessage { role: "user".into(), content: format!("u{}", i) });
            msgs.push(ChatMessage { role: "assistant".into(), content: format!("a{}", i) });
        }
        // 1 system + 50 对话 = 51 条
        assert_eq!(msgs.len(), 51);

        trim_context(&mut msgs, 20);
        // 1 system + 40 对话 = 41 条
        assert_eq!(msgs.len(), 41);
        assert_eq!(msgs[0].role, "system");
        // 保留的是最近 20 轮，即 u5~u24
        assert_eq!(msgs[1].content, "u5");
        assert_eq!(msgs[2].content, "a5");
    }
}
