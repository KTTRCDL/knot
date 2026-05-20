use crate::error::KnotError;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use tauri::Manager;

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct SetWindowBackgroundInput {
    pub color: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct SetWindowBackgroundOutput {}

/// Parse a two-character hex slice at `start` within `hex`.
fn parse_hex_byte(hex: &str, start: usize, label: &str) -> Result<u8, KnotError> {
    u8::from_str_radix(&hex[start..start + 2], 16).map_err(|e| KnotError::InvalidInput {
        reason: format!("bad {label}: {e}"),
    })
}

#[tauri::command]
pub async fn set_window_background<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    input: SetWindowBackgroundInput,
) -> Result<SetWindowBackgroundOutput, KnotError> {
    if !input.color.starts_with('#') || (input.color.len() != 7 && input.color.len() != 9) {
        return Err(KnotError::InvalidInput {
            reason: format!("expected #RRGGBB or #RRGGBBAA, got: {}", input.color),
        });
    }
    let win = app.get_webview_window("main").ok_or(KnotError::IoError {
        reason: "main window not found".to_string(),
    })?;
    let r = parse_hex_byte(&input.color, 1, "red")?;
    let g = parse_hex_byte(&input.color, 3, "green")?;
    let b = parse_hex_byte(&input.color, 5, "blue")?;
    let a = if input.color.len() == 9 {
        parse_hex_byte(&input.color, 7, "alpha")?
    } else {
        255
    };
    win.set_background_color(Some(tauri::window::Color(r, g, b, a)))
        .map_err(|e| KnotError::IoError {
            reason: e.to_string(),
        })?;
    Ok(SetWindowBackgroundOutput {})
}
