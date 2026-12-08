# Rez Download Manager

<img src="crates/app/assets/icons/app/rez-256.png" alt="Rez Download Manager logo" width="128">

Rez Download Manager (RDM) is a Windows download manager based on Mister Download Manager. Rez has its own branding, Windows build, and browser integration.

[Download Rez 1.0.1 for Windows](https://github.com/DoctorX12/RDM/releases/tag/v1.0.1)

![Rez Download Manager 1.0.1 running on Windows](docs/images/rez-windows-1.0.1.png)

## Getting started

1. Extract the Windows ZIP to a permanent folder and run `rezdownloadmanager.exe`.
2. To download without a browser extension, add a URL directly in Rez.
3. To connect an extension, choose **Help → Register browser extension** in Rez. Run this again if you move the app.

The Windows bundle includes yt-dlp, FFmpeg, and Node.js for supported video downloads. See `START-HERE.txt` and `VIDEO-HELPERS.txt` inside the bundle.

## Browser extensions

| Browser | Install |
| --- | --- |
| Firefox | Use [Rez Download Manager on Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/rez-download-manager/) once Mozilla makes the listing available. |
| Chrome and Edge | Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, and select the `extension` folder from the Rez ZIP. |

**Compatibility:** The official Mister Download Manager store extensions are for the upstream app. Rez uses a different native messaging host and only accepts its own extension IDs, so those extensions cannot connect to the current Rez build. Enable only one automatic download capture extension at a time.

## Credits and license

Rez is maintained by [DoctorX12](https://github.com/DoctorX12). It is based on [Mister Download Manager](https://github.com/anefzaoui/misterdownloadmanager) by Ahmed Nefzaoui and the [upstream contributors](https://github.com/anefzaoui/misterdownloadmanager/graphs/contributors). Thanks to the developers, translators, testers, and asset creators whose work Rez builds on.

See [ATTRIBUTION.md](ATTRIBUTION.md) for third-party assets and credits, and [LICENSE](LICENSE) for the GNU GPL version 3 license. Rez is distributed under GPL-3.0-or-later.
