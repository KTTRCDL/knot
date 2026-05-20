use schemars::JsonSchema;
use serde::Serialize;

#[derive(Debug, Serialize, JsonSchema, thiserror::Error)]
#[serde(tag = "kind")]
pub enum KnotError {
    #[error("file not found: {path}")]
    NotFound { path: String },
    #[error("permission denied: {path}")]
    PermissionDenied { path: String },
    #[error("invalid input: {reason}")]
    InvalidInput { reason: String },
    #[error("io error: {reason}")]
    IoError { reason: String },
}

impl From<std::io::Error> for KnotError {
    fn from(e: std::io::Error) -> Self {
        use std::io::ErrorKind;
        match e.kind() {
            ErrorKind::NotFound => KnotError::NotFound {
                path: String::new(),
            },
            ErrorKind::PermissionDenied => KnotError::PermissionDenied {
                path: String::new(),
            },
            _ => KnotError::IoError {
                reason: e.to_string(),
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn not_found_serializes_with_kind_tag() {
        let e = KnotError::NotFound {
            path: "/missing/file".to_string(),
        };
        let json = serde_json::to_string(&e).unwrap();
        assert!(json.contains(r#""kind":"NotFound""#));
        assert!(json.contains(r#""path":"/missing/file""#));
    }

    #[test]
    fn permission_denied_serializes_with_kind_tag() {
        let e = KnotError::PermissionDenied {
            path: "/private/x".to_string(),
        };
        let json = serde_json::to_string(&e).unwrap();
        assert!(json.contains(r#""kind":"PermissionDenied""#));
    }

    #[test]
    fn io_error_converts_via_from() {
        let io_err = std::io::Error::other("disk full");
        let knot_err: KnotError = io_err.into();
        match knot_err {
            KnotError::IoError { reason } => assert!(reason.contains("disk full")),
            _ => panic!("expected IoError variant"),
        }
    }

    #[test]
    fn json_schema_can_be_generated() {
        let schema = schemars::schema_for!(KnotError);
        let json = serde_json::to_string(&schema).unwrap();
        assert!(json.contains("NotFound"));
        assert!(json.contains("PermissionDenied"));
    }
}
