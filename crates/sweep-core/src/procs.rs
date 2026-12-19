// Running-process access behind a trait so cleaning logic is testable without real apps.

use ::sysinfo as si;
use std::sync::atomic::{AtomicUsize, Ordering};
#[cfg(any(test, feature = "testutil"))]
use std::sync::Mutex;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProcInfo {
    pub pid: u32,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ProcDetail {
    pub pid: u32,
    pub name: String,
    pub exe: Option<String>,
    pub memory_bytes: u64,
    pub cpu_percent: f32,
    pub is_mine: bool,
}

pub trait ProcessSource: Send + Sync {
    fn list(&self) -> Vec<ProcInfo>;
    fn details(&self) -> Vec<ProcDetail> {
        self.list()
            .into_iter()
            .map(|p| ProcDetail {
                pid: p.pid,
                name: p.name,
                exe: None,
                memory_bytes: 0,
                cpu_percent: 0.0,
                is_mine: true,
            })
            .collect()
    }
    fn request_exit(&self, pid: u32) -> bool;
}

#[derive(Debug, Default, Clone, Copy)]
pub struct SystemProcesses;

fn fake_details_from_env() -> Option<Vec<ProcDetail>> {
    let v = std::env::var("CLEARSWEEP_FAKE_PROCESSES").ok()?;
    Some(
        v.split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .enumerate()
            .map(|(i, entry)| {
                let mut f = entry.split('|');
                let name = f.next().unwrap_or_default().to_string();
                let exe = f.next().filter(|s| !s.is_empty()).map(str::to_string);
                let mb: u64 = f.next().and_then(|s| s.parse().ok()).unwrap_or(0);
                let cpu: f32 = f.next().and_then(|s| s.parse().ok()).unwrap_or(0.0);
                ProcDetail {
                    pid: 4_000_000 + i as u32,
                    name,
                    exe,
                    memory_bytes: mb * 1024 * 1024,
                    cpu_percent: cpu,
                    is_mine: true,
                }
            })
            .collect(),
    )
}

fn fake_from_env() -> Option<Vec<ProcInfo>> {
    Some(
        fake_details_from_env()?
            .into_iter()
            .map(|d| ProcInfo {
                pid: d.pid,
                name: d.name,
            })
            .collect(),
    )
}

pub fn seq_step(seq: &str, step: usize) -> Vec<ProcInfo> {
    let steps: Vec<&str> = seq.split(';').collect();
    let names = steps[step.min(steps.len() - 1)];
    names
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .enumerate()
        .map(|(i, n)| ProcInfo {
            pid: 4_100_000 + i as u32,
            name: n.to_string(),
        })
        .collect()
}

fn fake_seq_from_env() -> Option<Vec<ProcInfo>> {
    static STEP: AtomicUsize = AtomicUsize::new(0);
    let v = std::env::var("CLEARSWEEP_FAKE_PROCESSES_SEQ").ok()?;
    Some(seq_step(&v, STEP.fetch_add(1, Ordering::SeqCst)))
}

impl ProcessSource for SystemProcesses {
    fn list(&self) -> Vec<ProcInfo> {
        if let Some(f) = fake_seq_from_env() {
            return f;
        }
        if let Some(f) = fake_from_env() {
            return f;
        }
        let mut sys = si::System::new();
        sys.refresh_processes(si::ProcessesToUpdate::All, true);
        sys.processes()
            .iter()
            .map(|(pid, p)| ProcInfo {
                pid: pid.as_u32(),
                name: p.name().to_string_lossy().into_owned(),
            })
            .collect()
    }

    fn details(&self) -> Vec<ProcDetail> {
        if let Some(f) = fake_details_from_env() {
            return f;
        }
        let kind = si::ProcessRefreshKind::nothing()
            .with_memory()
            .with_cpu()
            .with_exe(si::UpdateKind::OnlyIfNotSet)
            .with_user(si::UpdateKind::OnlyIfNotSet);
        let mut sys = si::System::new();
        sys.refresh_processes_specifics(si::ProcessesToUpdate::All, true, kind);
        std::thread::sleep(si::MINIMUM_CPU_UPDATE_INTERVAL);
        sys.refresh_processes_specifics(si::ProcessesToUpdate::All, true, kind);
        let me = si::get_current_pid()
            .ok()
            .and_then(|p| sys.process(p))
            .and_then(|p| p.user_id().cloned());
        sys.processes()
            .iter()
            .map(|(pid, p)| ProcDetail {
                pid: pid.as_u32(),
                name: p.name().to_string_lossy().into_owned(),
                exe: p.exe().map(|e| e.to_string_lossy().into_owned()),
                memory_bytes: p.memory(),
                cpu_percent: p.cpu_usage(),
                is_mine: match (&me, p.user_id()) {
                    (Some(a), Some(b)) => a == b,
                    _ => false,
                },
            })
            .collect()
    }

    fn request_exit(&self, pid: u32) -> bool {
        if fake_from_env().is_some() || std::env::var_os("CLEARSWEEP_FAKE_PROCESSES_SEQ").is_some()
        {
            return false;
        }
        let mut sys = si::System::new();
        let pid = si::Pid::from_u32(pid);
        sys.refresh_processes(si::ProcessesToUpdate::Some(&[pid]), true);
        match sys.process(pid) {
            Some(p) => p.kill_with(si::Signal::Term).unwrap_or(false),
            None => false,
        }
    }
}

pub fn name_matches(name: &str, want: &str) -> bool {
    if name.eq_ignore_ascii_case(want) {
        return true;
    }
    let bytes = want.as_bytes();
    if bytes.len() > 15 {
        if let Some(prefix) = want.get(..15) {
            return name.eq_ignore_ascii_case(prefix);
        }
    }
    false
}

#[cfg(any(test, feature = "testutil"))]
#[derive(Default)]
pub struct FakeProcesses {
    procs: Mutex<Vec<ProcInfo>>,
    pub terminate_closes: bool,
    exit_requests: Mutex<Vec<u32>>,
    measured: Mutex<Vec<ProcDetail>>,
}

#[cfg(any(test, feature = "testutil"))]
impl FakeProcesses {
    pub fn new(names: &[&str], terminate_closes: bool) -> Self {
        Self {
            procs: Mutex::new(
                names
                    .iter()
                    .enumerate()
                    .map(|(i, n)| ProcInfo {
                        pid: 1000 + i as u32,
                        name: (*n).to_string(),
                    })
                    .collect(),
            ),
            terminate_closes,
            exit_requests: Mutex::new(Vec::new()),
            measured: Mutex::new(Vec::new()),
        }
    }
    pub fn with_details(details: Vec<ProcDetail>, terminate_closes: bool) -> Self {
        let procs = details
            .iter()
            .map(|d| ProcInfo {
                pid: d.pid,
                name: d.name.clone(),
            })
            .collect();
        Self {
            procs: Mutex::new(procs),
            terminate_closes,
            exit_requests: Mutex::new(Vec::new()),
            measured: Mutex::new(details),
        }
    }
    pub fn exit_requests(&self) -> Vec<u32> {
        self.exit_requests.lock().unwrap().clone()
    }
}

#[cfg(any(test, feature = "testutil"))]
impl ProcessSource for FakeProcesses {
    fn list(&self) -> Vec<ProcInfo> {
        self.procs.lock().unwrap().clone()
    }
    fn details(&self) -> Vec<ProcDetail> {
        let live: Vec<u32> = self.procs.lock().unwrap().iter().map(|p| p.pid).collect();
        let measured = self.measured.lock().unwrap();
        if measured.is_empty() {
            drop(measured);
            return self
                .list()
                .into_iter()
                .map(|p| ProcDetail {
                    pid: p.pid,
                    name: p.name,
                    exe: None,
                    memory_bytes: 0,
                    cpu_percent: 0.0,
                    is_mine: true,
                })
                .collect();
        }
        measured
            .iter()
            .filter(|d| live.contains(&d.pid))
            .cloned()
            .collect()
    }
    fn request_exit(&self, pid: u32) -> bool {
        self.exit_requests.lock().unwrap().push(pid);
        if self.terminate_closes {
            self.procs.lock().unwrap().retain(|p| p.pid != pid);
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn name_matching() {
        assert!(name_matches("chrome", "chrome"));
        assert!(name_matches("Chrome.EXE", "chrome.exe"));
        assert!(name_matches("chromium-browse", "chromium-browser"));
        assert!(!name_matches("chromium", "chrome"));
        assert!(!name_matches("notchrome", "chrome"));
    }

    #[test]
    fn scripted_sequence_steps() {
        let names = |s: &str, i: usize| -> Vec<String> {
            seq_step(s, i).into_iter().map(|p| p.name).collect()
        };
        assert_eq!(names("chrome,slack;;code", 0), ["chrome", "slack"]);
        assert!(names("chrome,slack;;code", 1).is_empty());
        assert_eq!(names("chrome,slack;;code", 2), ["code"]);
        assert_eq!(
            names("chrome,slack;;code", 99),
            ["code"],
            "the last step repeats"
        );
        assert!(names("", 0).is_empty());
    }

    #[test]
    fn system_source_lists_this_process() {
        let me = std::process::id();
        assert!(SystemProcesses.list().iter().any(|p| p.pid == me));
    }
}
