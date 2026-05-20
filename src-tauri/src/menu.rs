use std::sync::Mutex;

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use tauri::menu::{
    CheckMenuItem, Menu, MenuBuilder, MenuItem, PredefinedMenuItem, SubmenuBuilder,
};
use tauri::{AppHandle, Emitter, Manager, Wry};

use crate::error::KnotError;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    Light,
    Dark,
    System,
}

pub struct MenuRegistry {
    pub theme_light: CheckMenuItem<Wry>,
    pub theme_dark: CheckMenuItem<Wry>,
    pub theme_system: CheckMenuItem<Wry>,
}

impl MenuRegistry {
    pub fn set_theme_mode(&self, mode: ThemeMode) -> tauri::Result<()> {
        self.theme_light.set_checked(mode == ThemeMode::Light)?;
        self.theme_dark.set_checked(mode == ThemeMode::Dark)?;
        self.theme_system.set_checked(mode == ThemeMode::System)?;
        Ok(())
    }
}

pub fn build_menu(app: &AppHandle) -> tauri::Result<(Menu<Wry>, MenuRegistry)> {
    let new_file = MenuItem::with_id(app, "menu.file.new", "New", true, Some("CmdOrCtrl+N"))?;
    let open_file = MenuItem::with_id(
        app,
        "menu.file.open",
        "Open\u{2026}",
        true,
        Some("CmdOrCtrl+O"),
    )?;
    let save_file = MenuItem::with_id(app, "menu.file.save", "Save", true, Some("CmdOrCtrl+S"))?;
    let save_as = MenuItem::with_id(
        app,
        "menu.file.save_as",
        "Save As\u{2026}",
        true,
        Some("CmdOrCtrl+Shift+S"),
    )?;
    let close_window = PredefinedMenuItem::close_window(app, None)?;

    let file_menu = SubmenuBuilder::new(app, "File")
        .item(&new_file)
        .item(&open_file)
        .separator()
        .item(&save_file)
        .item(&save_as)
        .separator()
        .item(&close_window)
        .build()?;

    let app_menu = SubmenuBuilder::new(app, "KNOT")
        .about(None)
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .quit()
        .build()?;

    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;

    // Theme check items
    let theme_light = CheckMenuItem::with_id(
        app,
        "view.theme.light",
        "Light",
        true,
        false,
        None::<&str>,
    )?;
    let theme_dark = CheckMenuItem::with_id(
        app,
        "view.theme.dark",
        "Dark",
        true,
        false,
        None::<&str>,
    )?;
    let theme_system = CheckMenuItem::with_id(
        app,
        "view.theme.system",
        "System",
        true,
        true,
        None::<&str>,
    )?;

    let appearance_submenu = SubmenuBuilder::new(app, "Appearance")
        .item(&theme_light)
        .item(&theme_dark)
        .item(&theme_system)
        .build()?;

    let view_menu = SubmenuBuilder::new(app, "View")
        .item(&appearance_submenu)
        .separator()
        .fullscreen()
        .build()?;

    let menu = MenuBuilder::new(app)
        .items(&[&app_menu, &file_menu, &edit_menu, &view_menu])
        .build()?;

    let registry = MenuRegistry {
        theme_light,
        theme_dark,
        theme_system,
    };

    Ok((menu, registry))
}

pub fn handle_menu_event(app: &AppHandle, id: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.emit("menu", id);
    }
}

#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct SetThemeModeInput {
    pub mode: ThemeMode,
}

#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct SetThemeModeOutput {}

#[tauri::command]
pub async fn set_theme_mode(
    state: tauri::State<'_, Mutex<MenuRegistry>>,
    input: SetThemeModeInput,
) -> Result<SetThemeModeOutput, KnotError> {
    let registry = state.lock().map_err(|_| KnotError::IoError {
        reason: "menu registry mutex poisoned".to_string(),
    })?;
    registry.set_theme_mode(input.mode).map_err(|e| KnotError::IoError {
        reason: e.to_string(),
    })?;
    Ok(SetThemeModeOutput {})
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn theme_mode_serializes_as_lowercase_string() {
        let json = serde_json::to_string(&ThemeMode::Light).unwrap();
        assert_eq!(json, "\"light\"");
        let json = serde_json::to_string(&ThemeMode::Dark).unwrap();
        assert_eq!(json, "\"dark\"");
        let json = serde_json::to_string(&ThemeMode::System).unwrap();
        assert_eq!(json, "\"system\"");
    }
}
