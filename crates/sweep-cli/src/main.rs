// Binary entry point for the command line tool.
fn main() -> std::process::ExitCode {
    sweep_cli::run(std::env::args_os())
}
