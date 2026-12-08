// Assemble a new Windows bundle from the verified video-helper bundle and current debug build.
// Usage: node tools/extension/bundle-rez.cjs <existing-video-bundle> <new-output-folder>
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const [baseArg, outArg] = process.argv.slice(2);
if (!baseArg || !outArg) throw Error('Expected source bundle and NEW output folder');
const base = path.resolve(baseArg), out = path.resolve(outArg);
if (fs.existsSync(out)) throw Error('Output already exists; choose a new folder');
for (const f of ['video-tools/node/node.exe', 'video-tools/ffmpeg/ffmpeg.exe', 'video-tools/yt-dlp/yt-dlp.exe']) {
  if (!fs.existsSync(path.join(base,f))) throw Error('Missing helper: '+f);
}
fs.cpSync(base, out, { recursive: true, filter: source => !/^misterdownloadmanager(?:-nmhost)?\.exe$/i.test(path.basename(source)) });
for (const exe of ['rezdownloadmanager.exe','rezdownloadmanager-nmhost.exe']) {
  fs.copyFileSync(path.join(root,'target/debug',exe),path.join(out,exe));
}
for (const [folder,manifest] of [['extension','manifest.json'],['extension-firefox','manifest.firefox.json']]) {
  const dest=path.join(out,folder);
  for(const file of fs.readdirSync(path.join(root,'extension'))) {
    if(/\.(js|css|html)$/.test(file)) fs.copyFileSync(path.join(root,'extension',file),path.join(dest,file));
  }
  for (const dir of ["icons", "_locales"]) {
    fs.cpSync(path.join(root, "extension", dir), path.join(dest, dir), { recursive: true, filter: source => folder === "extension-firefox" || path.basename(source) !== "si" });
  }
  const next=JSON.parse(fs.readFileSync(path.join(root,'extension',manifest)));
  next.name='Rez Download Manager';
  next.description='Send browser downloads to Rez Download Manager.';
  fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify(next,null,2)+'\n');
}
fs.writeFileSync(path.join(out,'START-HERE.txt'),`Rez Download Manager — hardened browser integration

1. Extract this entire bundle to a NEW permanent folder.
2. Disable/remove the old Rez/RDM browser extension to avoid duplicate capture.
3. Close the running Rez app, then start rezdownloadmanager.exe from this folder.
4. In Rez, choose Help > Register browser extension. Alternatively, open
   PowerShell in this folder and run:
   .\\rezdownloadmanager-nmhost.exe --register
5. Chrome/Edge: open chrome://extensions or edge://extensions, enable Developer
   mode, choose Load unpacked, and select this bundle's extension folder.
   Firefox: install Rez Download Manager from Mozilla Add-ons:
   https://addons.mozilla.org/en-US/firefox/addon/rez-download-manager/

This release has its OWN identity:
  Chromium: mjcdfjnaoikhepgdpbfpepbkaecbmenj
  Firefox: integration@rezdownloadmanager.local
  Native host: com.rezdownloadmanager.host
It neither replaces nor unregisters upstream's host. Old extension settings and
remote pairings do not transfer. Re-pair servers through the new popup.
IDM's integration is also separate; enable only one automatic capture extension.
The old native registration can remain unused after the old extension is removed.

Registration writes per-user browser registry entries and manifests beside the EXE.
Keep this folder in place; register again if it moves. No administrator is needed.
To remove this integration: remove the new browser extension, then run:
   .\\rezdownloadmanager-nmhost.exe --unregister

Completed browser files are now retained, even after Rez accepts their URLs.
You may see two copies if both downloads succeed; remove duplicates yourself.
Remote pairing credentials stay in the extension's private IndexedDB, not in
content-script-accessible storage.local. Video/API/proxy response reads are bounded
and abort on timeout. Page controls and cookie-assisted downloads are preserved.

Chrome and Edge use the unpacked extension in this bundle. Firefox uses
Mozilla Add-ons for installation and updates when the listing is live.
Bundled video tools are documented in VIDEO-HELPERS.txt. Keep video-tools intact.

Rez is based on https://github.com/anefzaoui/misterdownloadmanager
under GPL-3.0-or-later. See LICENSE and ATTRIBUTION.md.
`);
console.log(out);
