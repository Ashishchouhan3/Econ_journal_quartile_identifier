// Makes the Chrome version from the same source. Chrome needs a version 3 manifest, a service worker and PNG icons.
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "../src"), out = path.resolve(process.argv[2]);
fs.cpSync(src, out, { recursive: true });
const m = JSON.parse(fs.readFileSync(path.join(src, "manifest.json")));
const icons = { 16: "icons/16.png", 32: "icons/32.png", 48: "icons/48.png", 128: "icons/128.png" };
const isSite = p => p.includes("://");
const chrome = {
  manifest_version: 3, name: m.name, version: m.version, description: m.description, minimum_chrome_version: "120", icons,
  permissions: m.permissions.filter(p => !isSite(p)), host_permissions: m.permissions.filter(isSite),
  background: { service_worker: "worker.js" }, content_scripts: m.content_scripts,
  action: { default_title: m.browser_action.default_title, default_icon: icons, default_popup: m.browser_action.default_popup },
  options_ui: m.options_ui
};
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(chrome, null, 2));
fs.writeFileSync(path.join(out, "worker.js"), `importScripts(${m.background.scripts.map(s => JSON.stringify(s)).join(", ")});\n`);
fs.rmSync(path.join(out, "icons/icon.svg"));
