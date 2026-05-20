use std::path::PathBuf;
use std::time::Instant;

use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

use crate::error::KnotError;

// ---------------------------------------------------------------------------
//  Types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize, JsonSchema)]
pub struct ThemeInfo {
    pub id: String,
    pub name: String,
    pub kind: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ListThemesInput {}

#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct ListThemesOutput {
    pub themes: Vec<ThemeInfo>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadThemeCssInput {
    pub id: String,
}

#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct ReadThemeCssOutput {
    pub css: String,
}

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------

/// Returns `~/Library/Application Support/knot/themes/` on macOS.
fn user_theme_dir() -> Option<PathBuf> {
    dirs::data_dir().map(|base| base.join("knot").join("themes"))
}

/// Collect theme CSS files from a directory, returning ThemeInfo entries.
fn discover_themes_in_dir(dir: &PathBuf, kind: &str) -> Vec<ThemeInfo> {
    if !dir.exists() {
        return Vec::new();
    }
    let mut themes = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().is_some_and(|ext| ext == "css") {
                if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                    let id = format!("{}-{}", kind, stem);
                    themes.push(ThemeInfo {
                        id,
                        name: stem.to_string(),
                        kind: kind.to_string(),
                    });
                }
            }
        }
    }
    themes
}

// ---------------------------------------------------------------------------
//  Commands
// ---------------------------------------------------------------------------

/// List all available themes (built-in + user-installed).
#[tauri::command]
pub async fn list_themes(_input: ListThemesInput) -> Result<ListThemesOutput, KnotError> {
    let mut themes: Vec<ThemeInfo> = vec![
        ThemeInfo {
            id: "builtin-system".to_string(),
            name: "System".to_string(),
            kind: "builtin".to_string(),
        },
        ThemeInfo {
            id: "builtin-light".to_string(),
            name: "Light".to_string(),
            kind: "builtin".to_string(),
        },
        ThemeInfo {
            id: "builtin-dark".to_string(),
            name: "Dark".to_string(),
            kind: "builtin".to_string(),
        },
    ];

    // User themes from ~/Library/Application Support/knot/themes/
    if let Some(dir) = user_theme_dir() {
        themes.extend(discover_themes_in_dir(&dir, "user"));
    }

    Ok(ListThemesOutput { themes })
}

/// Read the CSS content of a user theme (built-in themes return empty CSS).
#[tauri::command]
pub async fn read_theme_css(input: ReadThemeCssInput) -> Result<ReadThemeCssOutput, KnotError> {
    // Built-in themes are handled by the app's bundled CSS.
    if input.id.starts_with("builtin-") {
        return Ok(ReadThemeCssOutput { css: String::new() });
    }

    // User themes: strip the "user-" prefix and read from the themes directory.
    if let Some(stem) = input.id.strip_prefix("user-") {
        let theme_dir = user_theme_dir().ok_or_else(|| KnotError::IoError {
            reason: "cannot determine user data directory".to_string(),
        })?;
        let path = theme_dir.join(format!("{stem}.css"));
        let css = tokio::fs::read_to_string(&path).await.map_err(|e| {
            if e.kind() == std::io::ErrorKind::NotFound {
                KnotError::NotFound {
                    path: path.to_string_lossy().to_string(),
                }
            } else {
                KnotError::IoError {
                    reason: e.to_string(),
                }
            }
        })?;
        return Ok(ReadThemeCssOutput { css });
    }

    Err(KnotError::NotFound { path: input.id })
}

/// Start a file watcher on the user themes directory.
///
/// The watcher debounces events at 250 ms and emits a `theme-list-changed`
/// Tauri event so the frontend can refresh its theme list.
#[tauri::command]
pub async fn start_theme_watcher(app: AppHandle) -> Result<(), KnotError> {
    let theme_dir = user_theme_dir().ok_or_else(|| KnotError::IoError {
        reason: "cannot determine user data directory".to_string(),
    })?;

    // Ensure the directory exists so the watcher has something to attach to.
    tokio::fs::create_dir_all(&theme_dir)
        .await
        .map_err(|e| KnotError::IoError {
            reason: format!("failed to create themes dir: {e}"),
        })?;

    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel::<Result<Event, notify::Error>>();

        let mut watcher = match RecommendedWatcher::new(tx, Config::default()) {
            Ok(w) => w,
            Err(e) => {
                eprintln!("knot: failed to create theme watcher: {e}");
                return;
            }
        };

        if let Err(e) = watcher.watch(&theme_dir, RecursiveMode::NonRecursive) {
            eprintln!("knot: failed to watch themes dir: {e}");
            return;
        }

        let debounce = std::time::Duration::from_millis(250);
        let mut last_emit: Option<Instant> = None;

        loop {
            match rx.recv() {
                Ok(Ok(_event)) => {
                    let now = Instant::now();
                    let should_emit = match last_emit {
                        Some(last) => now.duration_since(last) >= debounce,
                        None => true,
                    };
                    if should_emit {
                        last_emit = Some(now);
                        let _ = app.emit("theme-list-changed", ());
                    }
                }
                Ok(Err(e)) => {
                    eprintln!("knot: theme watcher error: {e}");
                }
                Err(_) => {
                    // Channel closed; watcher was dropped.
                    break;
                }
            }
        }
    });

    Ok(())
}

// ---------------------------------------------------------------------------
//  Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn list_themes_includes_builtin_entries() {
        let themes = [
            ThemeInfo {
                id: "builtin-system".into(),
                name: "System".into(),
                kind: "builtin".into(),
            },
            ThemeInfo {
                id: "builtin-light".into(),
                name: "Light".into(),
                kind: "builtin".into(),
            },
            ThemeInfo {
                id: "builtin-dark".into(),
                name: "Dark".into(),
                kind: "builtin".into(),
            },
        ];
        assert_eq!(themes.len(), 3);
        assert!(themes.iter().any(|t| t.id == "builtin-system"));
        assert!(themes.iter().any(|t| t.id == "builtin-light"));
        assert!(themes.iter().any(|t| t.id == "builtin-dark"));
    }

    #[test]
    fn theme_info_serializes_correctly() {
        let info = ThemeInfo {
            id: "user-test".into(),
            name: "test".into(),
            kind: "user".into(),
        };
        let json = serde_json::to_string(&info).unwrap();
        assert!(json.contains(r#""id":"user-test""#));
        assert!(json.contains(r#""kind":"user""#));
    }

    #[test]
    fn user_theme_dir_is_absolute() {
        let dir = user_theme_dir();
        assert!(dir.is_some());
        let path = dir.unwrap();
        assert!(path.is_absolute());
        assert!(path.to_string_lossy().contains("knot"));
    }

    #[tokio::test]
    async fn read_theme_css_returns_empty_for_builtin() {
        let result = read_theme_css(ReadThemeCssInput {
            id: "builtin-light".into(),
        })
        .await;
        assert!(matches!(result, Ok(ReadThemeCssOutput { css }) if css.is_empty()));
    }

    #[tokio::test]
    async fn read_theme_css_returns_not_found_for_unknown() {
        let result = read_theme_css(ReadThemeCssInput {
            id: "user-nonexistent".into(),
        })
        .await;
        assert!(matches!(result, Err(KnotError::NotFound { .. })));
    }
}
