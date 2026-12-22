use sha2::{Digest, Sha256};
use std::env;
use std::fs::{self, DirBuilder, File, OpenOptions};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};
use std::time::{SystemTime, UNIX_EPOCH};

const FOOTER_LEN: u64 = 40;
const COPY_BUFFER: usize = 1024 * 1024;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum Mode {
    Install,
    Rollback,
    Uninstall,
}

impl Mode {
    fn parse(args: impl IntoIterator<Item = String>) -> Result<Self, String> {
        let args: Vec<String> = args.into_iter().collect();
        match args.as_slice() {
            [] => Ok(Self::Install),
            [mode] if mode == "install" => Ok(Self::Install),
            [mode] if mode == "rollback" => Ok(Self::Rollback),
            [mode] if mode == "uninstall" => Ok(Self::Uninstall),
            _ => Err("usage: install [install|rollback|uninstall]".into()),
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Install => "install",
            Self::Rollback => "rollback",
            Self::Uninstall => "uninstall",
        }
    }
}

struct Staging(PathBuf);

impl Staging {
    fn create() -> io::Result<Self> {
        let base = env::temp_dir();
        for attempt in 0..32_u32 {
            let now = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos();
            let path = base.join(format!("gitli-{}-{now}-{attempt}", std::process::id()));
            let mut builder = DirBuilder::new();
            #[cfg(unix)]
            {
                use std::os::unix::fs::DirBuilderExt;
                builder.mode(0o700);
            }
            match builder.create(&path) {
                Ok(()) => {
                    return Ok(Self(path));
                }
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
                Err(error) => return Err(error),
            }
        }
        Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "could not allocate unique staging directory",
        ))
    }
}

impl Drop for Staging {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn payload_start(exe_len: u64, archive_len: u64) -> Result<u64, String> {
    let tail_len = FOOTER_LEN
        .checked_add(archive_len)
        .ok_or("embedded archive length overflow")?;
    exe_len
        .checked_sub(tail_len)
        .ok_or_else(|| "installer is missing a complete embedded archive".into())
}

fn copy_and_verify(
    executable: &mut File,
    start: u64,
    length: u64,
    expected: &[u8; 32],
    dest: &Path,
) -> Result<(), String> {
    executable
        .seek(SeekFrom::Start(start))
        .map_err(|e| format!("seek embedded archive: {e}"))?;
    let mut output = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(dest)
        .map_err(|e| format!("create staged archive: {e}"))?;
    let mut hasher = Sha256::new();
    let mut remaining = length;
    let mut buffer = vec![0_u8; COPY_BUFFER];
    while remaining > 0 {
        let count = usize::try_from(remaining.min(buffer.len() as u64)).expect("bounded by buffer");
        executable
            .read_exact(&mut buffer[..count])
            .map_err(|e| format!("read embedded archive: {e}"))?;
        hasher.update(&buffer[..count]);
        output
            .write_all(&buffer[..count])
            .map_err(|e| format!("write staged archive: {e}"))?;
        remaining -= count as u64;
    }
    output
        .flush()
        .map_err(|e| format!("flush staged archive: {e}"))?;
    let actual = hasher.finalize();
    if actual.as_slice() != expected {
        return Err("embedded archive SHA-256 mismatch".into());
    }
    Ok(())
}

fn tar_program() -> Result<PathBuf, String> {
    #[cfg(target_os = "linux")]
    {
        Ok(PathBuf::from("/usr/bin/tar"))
    }
    #[cfg(target_os = "windows")]
    {
        let root = env::var_os("SystemRoot").ok_or("SystemRoot is not set")?;
        Ok(PathBuf::from(root).join("System32").join("tar.exe"))
    }
    #[cfg(not(any(target_os = "linux", target_os = "windows")))]
    {
        Err("only Windows x64 and Linux x64 are supported".into())
    }
}

fn extract(archive: &Path, root: &Path) -> Result<(), String> {
    let tar = tar_program()?;
    if !tar.is_file() {
        return Err(format!("system tar utility not found at {}", tar.display()));
    }
    #[cfg(target_os = "linux")]
    let status = Command::new(tar)
        .env("PATH", "/usr/bin:/bin")
        .env_remove("TAR_OPTIONS")
        .arg("--no-same-owner")
        .arg("-xzf")
        .arg(archive)
        .arg("-C")
        .arg(root)
        .status();
    #[cfg(target_os = "windows")]
    let status = Command::new(tar)
        .env_remove("TAR_OPTIONS")
        .arg("-xf")
        .arg(archive)
        .arg("-C")
        .arg(root)
        .status();
    let status = status.map_err(|e| format!("start system tar: {e}"))?;
    if !status.success() {
        return Err(format!("system tar exited with {status}"));
    }
    Ok(())
}

fn run_bundle(root: &Path, mode: Mode) -> Result<(), String> {
    let python = if cfg!(target_os = "windows") {
        root.join("runtime/python.exe")
    } else {
        root.join("runtime/bin/python3")
    };
    let script = root.join("install.py");
    if !python.is_file() || !script.is_file() {
        return Err("archive does not contain expected runtime and install.py".into());
    }
    let status = Command::new(python)
        .current_dir(root)
        .arg("-I")
        .arg("-B")
        .arg("install.py")
        .arg(mode.as_str())
        .status()
        .map_err(|e| format!("start bundled installer: {e}"))?;
    if !status.success() {
        return Err(format!("bundled installer exited with {status}"));
    }
    Ok(())
}

fn execute(mode: Mode) -> Result<ExitCode, String> {
    let current = env::current_exe().map_err(|e| format!("locate installer executable: {e}"))?;
    let mut executable =
        File::open(&current).map_err(|e| format!("open installer executable: {e}"))?;
    let exe_len = executable
        .metadata()
        .map_err(|e| format!("read installer size: {e}"))?
        .len();
    if exe_len < FOOTER_LEN {
        return Err("installer footer is missing".into());
    }
    executable
        .seek(SeekFrom::End(-(FOOTER_LEN as i64)))
        .map_err(|e| format!("seek installer footer: {e}"))?;
    let mut expected = [0_u8; 32];
    executable
        .read_exact(&mut expected)
        .map_err(|e| format!("read archive digest: {e}"))?;
    let mut length_bytes = [0_u8; 8];
    executable
        .read_exact(&mut length_bytes)
        .map_err(|e| format!("read archive length: {e}"))?;
    let archive_len = u64::from_le_bytes(length_bytes);
    let start = payload_start(exe_len, archive_len)?;

    let staging =
        Staging::create().map_err(|e| format!("create private staging directory: {e}"))?;
    let archive = staging.0.join(if cfg!(target_os = "windows") {
        "payload.zip"
    } else {
        "payload.tar.gz"
    });
    copy_and_verify(&mut executable, start, archive_len, &expected, &archive)?;
    let extracted = staging.0.join("extracted");
    fs::create_dir(&extracted).map_err(|e| format!("create extraction directory: {e}"))?;
    extract(&archive, &extracted)?;
    let root = extracted.join("graph-in-the-lab");
    if !root.is_dir() {
        return Err("archive does not contain graph-in-the-lab root".into());
    }
    run_bundle(&root, mode)?;
    Ok(ExitCode::SUCCESS)
}

fn main() -> ExitCode {
    let mode = match Mode::parse(env::args().skip(1)) {
        Ok(mode) => mode,
        Err(error) => {
            eprintln!("{error}");
            return ExitCode::from(2);
        }
    };
    match execute(mode) {
        Ok(code) => code,
        Err(error) => {
            eprintln!("installer: {error}");
            ExitCode::from(1)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mode_parser_accepts_only_lifecycle_modes() {
        assert_eq!(Mode::parse(Vec::<String>::new()).unwrap(), Mode::Install);
        assert_eq!(
            Mode::parse(["rollback".to_string()]).unwrap(),
            Mode::Rollback
        );
        assert_eq!(
            Mode::parse(["uninstall".to_string()]).unwrap(),
            Mode::Uninstall
        );
        assert!(Mode::parse(["--dest=/tmp/x".to_string()]).is_err());
        assert!(Mode::parse(["install".to_string(), "extra".to_string()]).is_err());
    }

    #[test]
    fn footer_length_is_checked_without_overflow() {
        assert_eq!(payload_start(140, 100).unwrap(), 0);
        assert!(payload_start(139, 100).is_err());
        assert!(payload_start(u64::MAX, u64::MAX).is_err());
    }

    #[test]
    fn archive_digest_mismatch_is_rejected() {
        let temp = Staging::create().unwrap();
        let source = temp.0.join("source");
        let dest = temp.0.join("dest");
        fs::write(&source, b"archive").unwrap();
        let mut file = File::open(source).unwrap();
        let err = copy_and_verify(&mut file, 0, 7, &[0; 32], &dest).unwrap_err();
        assert!(err.contains("SHA-256 mismatch"));
    }
}
