import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const packagePath = path.join(distDir, "calendario.zip");

// Read manifest.json
const manifestPath = path.join(rootDir, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

// Update manifest paths for dist folder
manifest.action.default_popup = "index.html";

if (manifest.side_panel) {
  manifest.side_panel.default_path = "index.html";
}

// Update icon paths
if (manifest.icons) {
  // Icons will be copied, so paths stay relative
  manifest.icons = {
    16: "assets/extension_icons/calendario.png",
    48: "assets/extension_icons/calendario.png",
    128: "assets/extension_icons/calendario.png",
  };
}

if (manifest.action.default_icon) {
  manifest.action.default_icon = {
    16: "assets/extension_icons/calendario.png",
    48: "assets/extension_icons/calendario.png",
    128: "assets/extension_icons/calendario.png",
  };
}

// Write updated manifest to dist
const distManifestPath = path.join(distDir, "manifest.json");
fs.writeFileSync(distManifestPath, JSON.stringify(manifest, null, 2));

// Copy the background service worker to dist
const backgroundSrcPath = path.join(rootDir, "background.js");
const backgroundDistPath = path.join(distDir, "background.js");
if (fs.existsSync(backgroundSrcPath)) {
  fs.copyFileSync(backgroundSrcPath, backgroundDistPath);
  console.log("Copied background.js to dist");
} else {
  throw new Error("Missing background.js in project root");
}

// Copy the page launcher content script to dist
const contentScriptSrcPath = path.join(rootDir, "content-script.js");
const contentScriptDistPath = path.join(distDir, "content-script.js");
if (fs.existsSync(contentScriptSrcPath)) {
  fs.copyFileSync(contentScriptSrcPath, contentScriptDistPath);
  console.log("Copied content-script.js to dist");
} else {
  throw new Error("Missing content-script.js in project root");
}

// Copy icon assets to dist
const srcIconsDir = path.join(rootDir, "src", "assets", "extension_icons");
const distIconsDir = path.join(distDir, "assets", "extension_icons");

// Create directories if they don't exist
if (!fs.existsSync(distIconsDir)) {
  fs.mkdirSync(distIconsDir, { recursive: true });
}

// Copy icon files
const iconFiles = ["calendario.png", "calendar_48.png", "calendar_128.png"];
iconFiles.forEach((file) => {
  const srcFile = path.join(srcIconsDir, file);
  const distFile = path.join(distIconsDir, file);

  if (fs.existsSync(srcFile)) {
    fs.copyFileSync(srcFile, distFile);
    console.log(`Copied ${file} to dist`);
  } else {
    // If specific file doesn't exist, try to copy calendario.png to all sizes
    const fallbackFile = path.join(srcIconsDir, "calendario.png");
    if (fs.existsSync(fallbackFile)) {
      fs.copyFileSync(fallbackFile, distFile);
      console.log(`Copied calendario.png as ${file} to dist`);
    }
  }
});

const missingIcons = iconFiles.filter((file) => {
  return !fs.existsSync(path.join(distIconsDir, file));
});

if (missingIcons.length > 0) {
  throw new Error(`Missing extension icon(s): ${missingIcons.join(", ")}`);
}

fs.rmSync(path.join(distDir, ".DS_Store"), { force: true });
fs.rmSync(path.join(distDir, "__MACOSX"), { force: true, recursive: true });

if (fs.existsSync(packagePath)) {
  fs.unlinkSync(packagePath);
}

execSync(
  'zip -r -X calendario.zip . -x calendario.zip "*.DS_Store" "__MACOSX/*"',
  {
    cwd: distDir,
    stdio: "inherit",
  },
);

console.log("✅ Extension build complete!");
console.log(
  '📦 Upload dist/calendario.zip or load the "dist" folder in Chrome as an unpacked extension.',
);
