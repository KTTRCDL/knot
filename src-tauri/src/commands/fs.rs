use crate::error::KnotError;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadFileInput {
    pub path: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadFileOutput {
    pub content: String,
}

#[tauri::command]
pub async fn read_file(input: ReadFileInput) -> Result<ReadFileOutput, KnotError> {
    let path = PathBuf::from(&input.path);
    if !path.exists() {
        return Err(KnotError::NotFound { path: input.path });
    }
    let content = tokio::fs::read_to_string(&path)
        .await
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::PermissionDenied => KnotError::PermissionDenied {
                path: input.path.clone(),
            },
            _ => KnotError::IoError {
                reason: e.to_string(),
            },
        })?;
    Ok(ReadFileOutput { content })
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct WriteFileInput {
    pub path: String,
    pub content: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct WriteFileOutput {
    pub bytes_written: u64,
}

#[tauri::command]
pub async fn write_file_atomic(input: WriteFileInput) -> Result<WriteFileOutput, KnotError> {
    let target = PathBuf::from(&input.path);

    // Validate parent directory exists.
    let parent = target.parent().ok_or_else(|| KnotError::InvalidInput {
        reason: format!("path has no parent: {}", input.path),
    })?;
    if !parent.exists() {
        return Err(KnotError::InvalidInput {
            reason: format!("parent directory does not exist: {}", parent.display()),
        });
    }

    // Atomic write via sibling temp file + rename.
    let suffix: u32 = rand::random();
    let tmp = parent.join(format!(
        ".{}.knot-tmp-{:08x}",
        target
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("knot"),
        suffix
    ));

    let bytes = input.content.len() as u64;
    tokio::fs::write(&tmp, input.content.as_bytes())
        .await
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::PermissionDenied => KnotError::PermissionDenied {
                path: input.path.clone(),
            },
            _ => KnotError::IoError {
                reason: e.to_string(),
            },
        })?;

    tokio::fs::rename(&tmp, &target).await.map_err(|e| {
        // Best-effort cleanup of stale temp.
        let tmp = tmp.clone();
        tokio::spawn(async move {
            let _ = tokio::fs::remove_file(&tmp).await;
        });
        KnotError::IoError {
            reason: e.to_string(),
        }
    })?;

    Ok(WriteFileOutput {
        bytes_written: bytes,
    })
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct FileExistsInput {
    pub path: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct FileExistsOutput {
    pub exists: bool,
}

#[tauri::command]
pub async fn file_exists(input: FileExistsInput) -> Result<FileExistsOutput, KnotError> {
    let path = PathBuf::from(&input.path);
    Ok(FileExistsOutput {
        exists: path.exists(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    // --- read_file tests ---

    #[tokio::test]
    async fn read_file_returns_content_for_existing_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("hello.md");
        tokio::fs::write(&path, "hello").await.unwrap();
        let result = read_file(ReadFileInput {
            path: path.to_string_lossy().into_owned(),
        })
        .await;
        assert!(matches!(result, Ok(ReadFileOutput { content }) if content == "hello"));
    }

    #[tokio::test]
    async fn read_file_returns_not_found_for_missing_file() {
        let result = read_file(ReadFileInput {
            path: "/this/path/definitely/does/not/exist.md".to_string(),
        })
        .await;
        assert!(matches!(result, Err(KnotError::NotFound { .. })));
    }

    // --- write_file_atomic tests ---

    #[tokio::test]
    async fn write_file_atomic_writes_content_to_path() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("out.md");
        let result = write_file_atomic(WriteFileInput {
            path: path.to_string_lossy().into_owned(),
            content: "hello world".to_string(),
        })
        .await;
        assert!(matches!(result, Ok(WriteFileOutput { bytes_written }) if bytes_written == 11));
        let read_back = tokio::fs::read_to_string(&path).await.unwrap();
        assert_eq!(read_back, "hello world");
    }

    #[tokio::test]
    async fn write_file_atomic_rejects_missing_parent_dir() {
        let result = write_file_atomic(WriteFileInput {
            path: "/nonexistent/dir/out.md".to_string(),
            content: "x".to_string(),
        })
        .await;
        assert!(matches!(result, Err(KnotError::InvalidInput { .. })));
    }

    #[tokio::test]
    async fn write_file_atomic_uses_randomized_temp_suffix() {
        // Two concurrent writes to different files in same dir must not collide.
        let dir = tempdir().unwrap();
        let path1 = dir.path().join("a.md");
        let path2 = dir.path().join("b.md");
        let (r1, r2) = tokio::join!(
            write_file_atomic(WriteFileInput {
                path: path1.to_string_lossy().into_owned(),
                content: "1".to_string(),
            }),
            write_file_atomic(WriteFileInput {
                path: path2.to_string_lossy().into_owned(),
                content: "2".to_string(),
            }),
        );
        assert!(r1.is_ok());
        assert!(r2.is_ok());
    }

    // --- file_exists tests ---

    #[tokio::test]
    async fn file_exists_returns_true_for_existing_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("present.md");
        tokio::fs::write(&path, "").await.unwrap();
        let result = file_exists(FileExistsInput {
            path: path.to_string_lossy().into_owned(),
        })
        .await;
        assert!(matches!(result, Ok(FileExistsOutput { exists: true })));
    }

    #[tokio::test]
    async fn file_exists_returns_false_for_missing_file() {
        let result = file_exists(FileExistsInput {
            path: "/this/does/not/exist.md".to_string(),
        })
        .await;
        assert!(matches!(result, Ok(FileExistsOutput { exists: false })));
    }
}
