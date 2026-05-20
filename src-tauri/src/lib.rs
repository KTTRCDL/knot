mod commands;
pub mod error;
mod menu;

use std::sync::Mutex;
use tauri::Manager;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let (menu, registry) = menu::build_menu(app.handle())?;
            app.set_menu(menu)?;
            app.manage(Mutex::new(registry));
            Ok(())
        })
        .on_menu_event(|app, event| {
            menu::handle_menu_event(app, event.id().as_ref());
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            commands::fs::read_file,
            commands::fs::write_file_atomic,
            commands::fs::file_exists,
            commands::window::set_window_background,
            commands::theme::list_themes,
            commands::theme::read_theme_css,
            commands::theme::start_theme_watcher,
            commands::info::get_app_info,
            crate::menu::set_theme_mode,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
