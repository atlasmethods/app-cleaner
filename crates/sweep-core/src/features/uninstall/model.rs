// Wire and internal types of the uninstall feature.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Dpkg,
    Rpm,
    Pacman,
    Flatpak,
    Snap,
    Appimage,
    Windows,
    Macapp,
    Brew,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppEntry {
    pub id: String,
    pub name: String,
    pub version: String,
    pub publisher: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub install_date: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<u64>,
    pub source: Source,
    pub uninstallable: bool,
    pub can_repair: bool,
    pub can_modify: bool,
    pub is_system: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Hive {
    Hklm64,
    Hklm32,
    Hkcu,
}

impl Hive {
    pub fn tag(self) -> &'static str {
        match self {
            Hive::Hklm64 => "hklm64",
            Hive::Hklm32 => "hklm32",
            Hive::Hkcu => "hkcu",
        }
    }
    pub fn from_tag(s: &str) -> Option<Hive> {
        match s {
            "hklm64" => Some(Hive::Hklm64),
            "hklm32" => Some(Hive::Hklm32),
            "hkcu" => Some(Hive::Hkcu),
            _ => None,
        }
    }
    pub fn reg_path(self, key: &str) -> String {
        let base = match self {
            Hive::Hklm64 => r"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
            Hive::Hklm32 => r"HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
            Hive::Hkcu => r"HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
        };
        format!(r"{base}\{key}")
    }
    pub fn needs_admin(self) -> bool {
        !matches!(self, Hive::Hkcu)
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum Action {
    Dpkg(String),
    Rpm(String),
    Pacman(String),
    Flatpak(String),
    Snap(String),
    AppImage(PathBuf),
    Windows(WinAction),
    MacApp(PathBuf),
    Brew { name: String, cask: bool },
}

#[derive(Debug, Clone, PartialEq)]
pub struct WinAction {
    pub hive: Hive,
    pub key_name: String,
    pub uninstall_string: Option<String>,
    pub quiet_uninstall_string: Option<String>,
    pub modify_path: Option<String>,
    pub msi_product_code: Option<String>,
}

#[derive(Debug, Clone)]
pub struct Found {
    pub entry: AppEntry,
    pub action: Action,
}

impl Found {
    pub fn new(id: String, name: String, version: String, source: Source, action: Action) -> Found {
        Found {
            entry: AppEntry {
                id,
                name,
                version,
                publisher: String::new(),
                install_date: None,
                size_bytes: None,
                source,
                uninstallable: true,
                can_repair: false,
                can_modify: false,
                is_system: false,
                icon: None,
            },
            action,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Leftover {
    pub path: String,
    pub size_bytes: u64,
    pub kind: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunResult {
    pub id: String,
    pub name: String,
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exit_code: Option<i32>,
    pub message: String,
    #[serde(default)]
    pub also_removes: Vec<String>,
    #[serde(default)]
    pub needs_force: bool,
    #[serde(default)]
    pub reboot_required: bool,
    #[serde(default)]
    pub leftovers: Vec<Leftover>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub bundle_id: Option<String>,
}
