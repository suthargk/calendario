module.exports = {
  root: true,
  // webextensions: the whole app (popup/side-panel React tree, not just
  // background.js/content-script.js) runs inside a Chrome extension, so
  // `chrome` is an ambient global throughout src/, not just in the
  // classic-script override below.
  env: { browser: true, webextensions: true, es2020: true },
  extends: [
    "eslint:recommended",
    "plugin:react/recommended",
    "plugin:react/jsx-runtime",
    "plugin:react-hooks/recommended",
  ],
  ignorePatterns: ["dist", ".eslintrc.cjs"],
  parserOptions: { ecmaVersion: "latest", sourceType: "module" },
  settings: { react: { version: "18.2" } },
  plugins: ["react-refresh"],
  rules: {
    "react/prop-types": "off",
    "react-refresh/only-export-components": [
      "warn",
      { allowConstantExport: true },
    ],
  },
  overrides: [
    {
      // Classic (non-module) extension scripts — background.js loads
      // background/*.js via importScripts, and content-script/*.js is listed
      // directly as multiple files in manifest.json's content_scripts entry;
      // both ways share one global scope per world, outside any bundler,
      // with `chrome` as an ambient global. Cross-file references between
      // them are intentional (see the comment at the top of background.js /
      // content-script/createLauncher.js), so no-undef can't fully verify
      // those — build + an actual unpacked-extension load are the real check
      // for this file set, same as for any other classic script split
      // across multiple <script> includes.
      files: ["background.js", "background/**/*.js", "content-script/**/*.js"],
      env: { worker: true },
      parserOptions: { sourceType: "script" },
      rules: { "no-undef": "off" },
    },
  ],
};
