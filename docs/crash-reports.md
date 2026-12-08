# Crash reports

[← Back to docs index](README.md)

If Rez Download Manager closes unexpectedly or stops responding, a **crash report** window opens. It shows what happened, lets you read the whole report, and can send it to the developers on GitHub. Each report helps fix the problem for everyone.

![The crash report window after RDM stopped responding](images/crash-report.webp)

## What you see

- **Rez Download Manager closed unexpectedly**: RDM crashed, or hit an internal error and closed.
- **Rez Download Manager stopped responding**: its window didn't answer for 8 seconds. RDM is still running, frozen. **End and restart RDM** closes the frozen copy and starts a new one. If RDM answers again by itself, the window says so.

In the window:

1. **What were you doing when it happened?** is optional. A few words, such as "I opened Add URL", help a lot.
2. **The report** shows everything that would be sent. Read it first if you like.
3. **Send on GitHub** (**Send manually** where reports can also go automatically) opens GitHub's **Crash report** form in your browser, already filled in, along with the folder that holds the report. Drag the report's file into the form, check it, and submit. You need a GitHub account. **Nothing is sent by itself**, unless you chose to [send reports automatically](#sending-reports-automatically).
4. If someone already reported the same problem, the window says so (**Already reported as issue #…**). **Open the reported issue** opens it and puts your report on the clipboard, so you can add it as a comment.

The other buttons copy the report, open its folder, or start RDM again.

## Sending reports automatically

In a published release, the window offers **Send automatically** beside **Send manually**.

- **Send automatically** sends this report to RDM's developers at once, and from then on every crash, freeze or internal error report goes by itself when you close its window, through RDM's own connection, its proxy settings included. Offline, it waits and is sent at a later start (it is tried a few times, for up to 30 days). The report is filed on GitHub as one issue per problem, by RDM's crash reporter; the window says **Reported: #…** with a link to follow it, and **Options → General** shows the last one.
- **Send manually** is the browser's way above, for this report only.
- **See what's sent**, next to **The report**, shows exactly what would leave your computer, nothing more: where in RDM's code the problem is (the stack, as RDM's own function names and places in its program files), the kind of problem, RDM's version, your system's name, version and processor, and what draws RDM's windows. Never the text report, the log, the crash data file, folder or file names, download addresses, or your user or computer name.

With automatic reports on, **What were you doing when it happened?** goes with the report, but privately: only RDM's developer reads it, and it is never posted on GitHub.

Turn it on or off any time in **Options → General → Send crash reports automatically**. A copy of RDM built between releases (a pre-release, or from source) never sends by itself: its reports keep the browser's way.

## What a report contains

- **What happened:** the error and the place in RDM's code where it happened.
- **The stack:** the place in RDM's code where it crashed or froze, and what every other part of it was doing.
- **RDM's recent log:** for example "command AddUrl" or "window opened: add-url".
- **The system:** RDM's version and how you installed it, your operating system and its version, the processor, the language and theme, and how many downloads and queues you have. These are counts only.

It does **not** contain:

- your download addresses or file names;
- your user name, which shows as `~` in folder paths.

If an error message quotes something you typed, that text is in the report, so read it before sending.

**The crash data file (`.dmp`)** is a snapshot of what RDM was running at that moment. It helps the developers most, but it can hold pieces of what RDM had in memory, such as download addresses, cookies and saved passwords. It is only attached when you tick **Also attach the crash data**.

## Where reports are kept

In RDM's data folder:

- `crashes\`: each report (`.txt`) and its crash data (`.dmp`);
- `logs\`: RDM's log (`mdm.log`, with older ones as `mdm.1.log` and so on, 2 MB each).

RDM's data folder is `%APPDATA%\rezdownloadmanager` on Windows, `~/Library/Application Support/rezdownloadmanager` on macOS, and `~/.local/share/rezdownloadmanager` on Linux. In [portable mode](portable.md) it is the `data` folder next to the program.

The log records what RDM does, so a report can show what led to a problem. To log more detail, start RDM with the environment variable `RDM_LOG=debug`.

## For developers

How it works: a second copy of RDM, the **monitor**, starts beside it with `--crash-monitor`. The crash code lives in `crates/crash` and `crates/app/src/crash.rs`.

- **Catching problems.** When RDM crashes (a Windows exception, a signal on Linux, a Mach exception on macOS), panics, or freezes, it asks the monitor for a dump. A freeze is a frame of the window running more than 8 s, seen by a watchdog thread that ignores time spent asleep and the first minute after the computer wakes, while its disk, network and screen come back: a stall then is written to the log, and reported only if it lasts past that minute. It times both parts of a frame: what RDM handles (the commands that come in, the clock of downloads, queues and the Scheduler), which runs minimized too, and the drawing; never the wait between frames, nor, on macOS, the time a system Open or Save dialog is open (macOS runs it on the window's thread, which waits there for your answer). The watchdog also measures how much processor time the window thread got meanwhile, and the report says what that means: it ran all along (a loop), it waited in a lock or on I/O (a deadlock), or it hardly ran in ordinary code, which is a computer too busy to run RDM or slow to load it from disk, most likely not RDM's bug (those share one signature, `freeze while the computer was busy`). Each report also names what the frame was doing when it stopped (the tray icon, the downloads' progress, drawing the main window). When the window thread is already back in the event loop, or in the pause after a frame of a hidden window, by the time the dump is written, the freeze was over before the snapshot, so its stack can't explain it; those reports say so and share the signature `freeze over before the snapshot`. macOS doesn't measure it yet. The monitor then writes a **minidump** of every thread from outside, through `minidumper` and `crash-handler`. RDM and the monitor meet on minidumper's Unix domain socket; where Windows has none (Windows 7 and 8.x, and Windows 10 before version 1803, [#2649](https://github.com/anefzaoui/misterdownloadmanager/issues/2649)), they meet on 127.0.0.1 instead (`crates/crash/src/loopback.rs`), with the same messages: the monitor listens on a port the system picks, and writes it with a random secret to a file in your own temporary folder; a connection that doesn't send the secret first is closed unheard, and only RDM's own process is ever dumped. A crashed process never writes its own dump, which is how Firefox, Crashpad and Sentry do it too.
- **Reading the dump.** The monitor reads the dump with Mozilla's `rust-minidump`. It uses the release's Breakpad symbols when they are found. A build from source can also read the native debug info beside it (its `.pdb`, DWARF) when built with `--features mdm-crash/native-symbols`; the shipped app goes without that reader, several MB. The report's **Signature** (for example `freeze in rezdownloadmanager::winui::combo_edit`) stays the same across reports of one problem, and the window searches existing issues for it.
- **Symbols.** Release builds keep line tables (`debug = "line-tables-only"`), but no download includes the debug info. CI turns it into `RezDownloadManager-<version>-symbols-<platform>.zip` (one per download that has programs of its own: `windows-x64`, `windows-arm64`, `windows-x86`, `linux-x86_64`, `linux-arm64`, `macos-arm64`, `macos-x86_64`) (`tools/installer/symbols.py`, using Mozilla's `dump_syms`), published beside the release's other files. The report window fetches the zip for its own version when a stack shows bare addresses.
- **Automatic reports ([#2707](https://github.com/anefzaoui/misterdownloadmanager/issues/2707)).** `crates/crash/src/auto.rs` makes the small report RDM sends, only with the user's consent, to its crash relay (`services/crash-relay`): the signature, the kind, RDM's version and build, the system's name, version and processor, what draws, and the stack as module names, offsets and RDM's own function names. Never the text report, its log, the dump, paths, addresses, file names, or the user's or computer's name; text shaped like a path, an address or an e-mail is left out whole. The answer is kept in `crash-reports.json` in the data folder. A report waits in `crashes\outbox\` until the relay answers; the monitor sends what waits at each start, and after a report window closes it sends for up to 8 seconds. One the relay can't take now is tried 10 times at most, and dropped after 30 days; filed reports are listed in `crashes\reported.json`. The window and Options are in `crates/app/src/crashui.rs`, `crashsend.rs` and `options.rs`. `RDM_CRASH_RELAY_URL` points it at a test relay (`npx wrangler dev --ip 127.0.0.1` in `services/crash-relay`), and in a test copy (`RDM_CRASH_TEST=1`) `RDM_CRASH_TEST_RELEASE=1` makes a build count as a release.
- **A `.dmp` from an issue:**

  ```
  cargo run -p mdm-crash --bin mdm-symbolicate -- crash.dmp RezDownloadManager-<version>-symbols-windows-x64.zip
  ```

- **Testing it.** `cargo test -p mdm-crash` runs a real freeze, panic and crash (`examples/crashy.rs`) and checks each report's signature. To try it in the app, start RDM with `RDM_CRASH_TEST=1`, then run `rezdownloadmanager /show crash-test:freeze` (a deadlock; or `spin`, 12 s of a busy window thread, `panic`, `crash`, `abort`). `cargo test -p mdm-app --test freeze_report -- --ignored` does that in a copy of the app off the screens, its window visible and minimized.
