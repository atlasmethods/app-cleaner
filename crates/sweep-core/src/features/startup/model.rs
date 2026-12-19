// Types shared by the startup manager's platform modules.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Autostart,
    Service,
    ScheduledTask,
    ContextMenu,
    Cron,
    LaunchAgent,
    LaunchDaemon,
    LoginItem,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Scope {
    User,
    System,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Impact {
    High,
    Medium,
    Low,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartupItem {
    pub id: String,
    pub name: String,
    pub command: String,
    pub location: String,
    pub kind: Kind,
    pub scope: Scope,
    pub enabled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub publisher: Option<String>,
    pub impact: Impact,
    pub can_disable: bool,
    pub can_delete: bool,
    pub critical: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub warning: Option<String>,
}

impl StartupItem {
    pub fn new(id: impl Into<String>, name: impl Into<String>, kind: Kind, scope: Scope) -> Self {
        StartupItem {
            id: id.into(),
            name: name.into(),
            command: String::new(),
            location: String::new(),
            kind,
            scope,
            enabled: true,
            publisher: None,
            impact: Impact::Unknown,
            can_disable: true,
            can_delete: false,
            critical: false,
            warning: None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum WinHive {
    Hkcu,
    Hklm,
}

impl WinHive {
    pub fn name(self) -> &'static str {
        match self {
            WinHive::Hkcu => "HKCU",
            WinHive::Hklm => "HKLM",
        }
    }
    pub fn needs_admin(self) -> bool {
        self == WinHive::Hklm
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RunLoc {
    pub hive: WinHive,
    pub key: String,
    pub approved: Option<&'static str>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Target {
    Xdg {
        file: String,
        user_path: PathBuf,
        system_path: Option<PathBuf>,
    },
    Systemd {
        unit: String,
        user: bool,
    },
    Cron {
        line: String,
        nth: usize,
    },
    WinRun {
        loc: RunLoc,
        name: String,
    },
    WinFolder {
        path: PathBuf,
        file: String,
        all_users: bool,
    },
    WinTask {
        name: String,
    },
    WinService {
        name: String,
    },
    WinContext {
        hive: WinHive,
        key: String,
        handler: String,
    },
    MacPlist {
        path: PathBuf,
        label: String,
        domain: String,
        daemon: bool,
        in_home: bool,
    },
    MacLogin {
        name: String,
        path: String,
    },
}

#[derive(Debug, Clone)]
pub struct Entry {
    pub item: StartupItem,
    pub target: Target,
    pub exe: Option<String>,
    pub icon: Option<String>,
}

impl Entry {
    pub fn new(item: StartupItem, target: Target) -> Self {
        Entry {
            item,
            target,
            exe: None,
            icon: None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct ToggleOpts {
    pub stop_now: bool,
}
