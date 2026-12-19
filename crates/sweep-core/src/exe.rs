// The executable that OS schedulers and autostart entries should launch.

use std::path::PathBuf;

pub const EXE_ENV: &str = "CLEARSWEEP_EXE";

pub fn job_exe() -> PathBuf {
    if let Some(p) = std::env::var_os(EXE_ENV).filter(|v| !v.is_empty()) {
        return PathBuf::from(p);
    }
    std::env::current_exe().unwrap_or_else(|_| PathBuf::from("clearsweep"))
}
