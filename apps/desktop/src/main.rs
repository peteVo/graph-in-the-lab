use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

struct Server(Child);

impl Drop for Server {
    fn drop(&mut self) {
        // EOF asks the worker to stop accepting requests and close SQLite.
        drop(self.0.stdin.take());
        let deadline = Instant::now() + Duration::from_secs(8);
        while Instant::now() < deadline {
            if let Ok(Some(_)) = self.0.try_wait() {
                return;
            }
            thread::sleep(Duration::from_millis(100));
        }
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn start(smoke: bool) -> Result<(Server, tauri::Url), Box<dyn std::error::Error>> {
    let exe = std::env::current_exe()?;
    let root = exe.parent().ok_or("Missing application directory")?;
    let python = if cfg!(windows) {
        "runtime/python.exe"
    } else {
        "runtime/bin/python3"
    };
    let mut command = Command::new(root.join(python));
    command
        .current_dir(root)
        .args(["-I", "-B", "-m", "backend.desktop", "--managed"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped());
    if smoke {
        command.arg("--smoke");
    }
    let mut server = Server(command.spawn()?);
    let output = server.0.stdout.take().ok_or("Missing startup channel")?;
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let mut lines = BufReader::new(output).lines();
        let _ = tx.send(lines.next());
        for line in lines.map_while(Result::ok) {
            eprintln!("{line}");
        }
    });
    let ready = rx
        .recv_timeout(Duration::from_secs(60))?
        .ok_or("Local service failed to start")??;
    let port: u16 = ready
        .strip_prefix("READY ")
        .ok_or("Invalid startup message")?
        .parse()?;
    let url = tauri::Url::parse(&format!("http://127.0.0.1:{port}/"))?;
    Ok((server, url))
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let smoke = std::env::args().nth(1).as_deref() == Some("--smoke");
    let profile = smoke && std::env::var("GRAPH_IN_THE_LAB_PROFILE").as_deref() == Ok("1");
    let (server, url) = start(smoke)?;
    let origin = url.origin();
    let app = tauri::Builder::default()
        .setup(move |app| {
            let mut builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("Graph in the Lab")
                .inner_size(1320.0, 900.0)
                .min_inner_size(720.0, 480.0)
                .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
                .on_navigation(move |next| next.origin() == origin);
            #[cfg(windows)]
            {
                // A redirected user profile can make known-folder discovery fail.
                // WebView2's fallback beside the executable breaks safe updates.
                let local = std::env::var_os("LOCALAPPDATA")
                    .map(std::path::PathBuf::from)
                    .filter(|path| path.is_absolute())
                    .ok_or("An absolute LOCALAPPDATA path is required for WebView2")?;
                builder = builder.data_directory(local.join(&app.config().identifier));
            }
            if smoke {
                let mut script = include_str!("smoke.js").to_owned();
                if profile {
                    script.push('\n');
                    script.push_str(include_str!("layout-profile.js"));
                }
                builder = builder
                    .initialization_script(script)
                    .on_document_title_changed(move |window, title| {
                        if profile && let Some(record) = title.strip_prefix("GITL_PROFILE_JSON:") {
                            if record.len() <= 512
                                && record.starts_with('{')
                                && record.ends_with('}')
                                && record.bytes().all(|byte| {
                                    byte.is_ascii_alphanumeric() || b"{}_\":,. -".contains(&byte)
                                })
                            {
                                println!("NATIVE_PROFILE_JSON {record}");
                            } else {
                                eprintln!("Rejected malformed native profile record");
                                window.app_handle().exit(1);
                            }
                        } else if title == "GITL_SMOKE_PASSED" {
                            println!("Native create, save, reopen and layout passed");
                            window.app_handle().exit(0);
                        } else if title.starts_with("GITL_SMOKE_FAILED") {
                            eprintln!("{title}");
                            window.app_handle().exit(1);
                        }
                    });
                let handle = app.handle().clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(if profile { 300 } else { 90 }));
                    handle.exit(2);
                });
            }
            builder.build()?;
            Ok(())
        })
        .build(tauri::generate_context!())?;
    let result = app.run_return(|_, _| {});
    drop(server);
    std::process::exit(result);
}
