use crate::error::KnotError;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct GetAppInfoInput {}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct GetAppInfoOutput {
    pub version: String,
    pub build_profile: String,
}

#[tauri::command]
pub async fn get_app_info(_input: GetAppInfoInput) -> Result<GetAppInfoOutput, KnotError> {
    Ok(GetAppInfoOutput {
        version: env!("CARGO_PKG_VERSION").to_string(),
        build_profile: if cfg!(debug_assertions) {
            "debug".into()
        } else {
            "release".into()
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn get_app_info_returns_version_and_profile() {
        let result = get_app_info(GetAppInfoInput {}).await;
        assert!(result.is_ok());
        let output = result.unwrap();
        // Version matches Cargo.toml, profile is debug in test cfg
        assert!(!output.version.is_empty(), "version should not be empty");
        assert!(
            output.version.split('.').count() == 3,
            "version should be semver"
        );
        assert_eq!(output.build_profile, "debug");
    }

    #[test]
    fn get_app_info_output_serializes_to_json() {
        let output = GetAppInfoOutput {
            version: "0.1.0".to_string(),
            build_profile: "release".to_string(),
        };
        let json = serde_json::to_string(&output).unwrap();
        assert!(json.contains(r#""version""#));
        assert!(json.contains(r#""0.1.0""#));
    }

    #[test]
    fn json_schema_can_be_generated() {
        let schema = schemars::schema_for!(GetAppInfoOutput);
        let json = serde_json::to_string(&schema).unwrap();
        assert!(json.contains("version"));
        assert!(json.contains("build_profile"));
    }
}
