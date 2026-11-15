import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const packagePath = path.join(distDir, "calendario.zip");
// Microsoft Edge Add-ons: the same build, minus the manifest's `key` (see below).
const edgePackagePath = path.join(distDir, "calendario-edge.zip");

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

// Copy the background/*.js modules it loads via importScripts — see the
// comment at the top of background.js for why this is importScripts rather
// than a bundler step.
const backgroundDirSrcPath = path.join(rootDir, "background");
const backgroundDirDistPath = path.join(distDir, "background");
if (fs.existsSync(backgroundDirSrcPath)) {
  fs.mkdirSync(backgroundDirDistPath, { recursive: true });
  const backgroundModuleFiles = fs
    .readdirSync(backgroundDirSrcPath)
    .filter((file) => file.endsWith(".js"));
  backgroundModuleFiles.forEach((file) => {
    fs.copyFileSync(
      path.join(backgroundDirSrcPath, file),
      path.join(backgroundDirDistPath, file),
    );
  });
  console.log(
    `Copied ${backgroundModuleFiles.length} background/*.js modules to dist`,
  );
} else {
  throw new Error("Missing background/ directory in project root");
}

// Copy the page launcher content script modules to dist — listed as
// multiple files directly in manifest.json's content_scripts.js array
// (they all share one isolated-world global scope, same reasoning as
// background.js's importScripts split), so no bundler step is needed here.
const contentScriptDirSrcPath = path.join(rootDir, "content-script");
const contentScriptDirDistPath = path.join(distDir, "content-script");
if (fs.existsSync(contentScriptDirSrcPath)) {
  fs.mkdirSync(contentScriptDirDistPath, { recursive: true });
  const contentScriptFiles = fs
    .readdirSync(contentScriptDirSrcPath)
    .filter((file) => file.endsWith(".js"));
  contentScriptFiles.forEach((file) => {
    fs.copyFileSync(
      path.join(contentScriptDirSrcPath, file),
      path.join(contentScriptDirDistPath, file),
    );
  });
  console.log(`Copied ${contentScriptFiles.length} content-script/*.js modules to dist`);
} else {
  throw new Error("Missing content-script/ directory in project root");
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
fs.rmSync(edgePackagePath, { force: true });

execSync(
  'zip -r -X calendario.zip . -x calendario.zip calendario-edge.zip "*.DS_Store" "__MACOSX/*"',
  {
    cwd: distDir,
    stdio: "inherit",
  },
);

// Edge Add-ons rejects a manifest with `key` (in Chrome it pins the
// extension ID, which unpacked builds and OAuth redirect URIs rely on; Edge
// assigns its own ID). Zip the same files with it left out, then put the
// Chrome manifest back so dist/ still loads unpacked with the Chrome ID.
// eslint-disable-next-line no-unused-vars
const { key, ...edgeManifest } = manifest;
fs.writeFileSync(distManifestPath, JSON.stringify(edgeManifest, null, 2));
try {
  execSync(
    'zip -r -X calendario-edge.zip . -x calendario.zip calendario-edge.zip "*.DS_Store" "__MACOSX/*"',
    { cwd: distDir, stdio: "ignore" },
  );
} finally {
  fs.writeFileSync(distManifestPath, JSON.stringify(manifest, null, 2));
}

console.log("✅ Extension build complete!");
console.log(
  '📦 Upload dist/calendario.zip to the Chrome Web Store (or load the "dist" folder in Chrome as an unpacked extension).',
);
console.log("📦 Upload dist/calendario-edge.zip to Microsoft Edge Add-ons.");
