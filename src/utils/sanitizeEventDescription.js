// The description editor is a contentEditable, whose raw innerHTML carries
// browser-specific markup (<div> per line, inline styles, <font>, …). Google
// Calendar only honors a small HTML subset in `description`, so what's sent
// is rebuilt from the DOM: only those tags survive, with block wrappers
// turned into line breaks.

const TAG_ALIASES = { strong: "b", em: "i", b: "b", i: "i", u: "u" };
const LIST_TAGS = new Set(["ul", "ol"]);
const BLOCK_TAGS = new Set(["div", "p", "h1", "h2", "h3", "blockquote"]);

const ALLOWED_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const escapeHtml = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const getSafeHref = (href) => {
  try {
    const url = new URL(href, "https://placeholder.invalid");
    return ALLOWED_LINK_PROTOCOLS.has(url.protocol) ? href : null;
  } catch {
    return null;
  }
};

const endsLine = (html) =>
  !html || /(<br>|<\/ul>|<\/ol>)$/.test(html);

// The editor's first line is bare text and later ones are <div>s, so a block
// that follows unterminated content has to start its own line.
const serializeChildren = (node) =>
  Array.from(node.childNodes).reduce((out, child) => {
    const isBlock =
      child.nodeType === Node.ELEMENT_NODE &&
      BLOCK_TAGS.has(child.tagName.toLowerCase());
    return out + (isBlock && !endsLine(out) ? "<br>" : "") + serializeNode(child);
  }, "");

function serializeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent);
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const tag = node.tagName.toLowerCase();
  const inner = serializeChildren(node);

  if (tag === "br") return "<br>";
  if (TAG_ALIASES[tag]) {
    return inner ? `<${TAG_ALIASES[tag]}>${inner}</${TAG_ALIASES[tag]}>` : "";
  }
  if (LIST_TAGS.has(tag)) return `<${tag}>${inner}</${tag}>`;
  if (tag === "li") return `<li>${inner}</li>`;
  if (tag === "a") {
    const href = getSafeHref(node.getAttribute("href") || "");
    return href ? `<a href="${escapeHtml(href)}">${inner}</a>` : inner;
  }
  // <div><br></div> is how a browser stores an empty line; its <br> is a
  // placeholder, not a second break.
  if (BLOCK_TAGS.has(tag)) return !inner || inner === "<br>" ? "<br>" : `${inner}<br>`;

  return inner;
}

// One-line preview of the editor's HTML, for showing next to its form row.
export const htmlToPlainText = (html) => {
  const doc = new DOMParser().parseFromString(
    (html || "").replaceAll(/<\/?(br|div|p|li|ul|ol)>/gi, " "),
    "text/html",
  );
  return doc.body.textContent.replace(/\s+/g, " ").trim();
};

export const isEditorEmpty = (html) => {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  return !doc.body.textContent.trim() && !doc.body.querySelector("li");
};

export const sanitizeEventDescription = (html) => {
  if (isEditorEmpty(html)) return "";

  const doc = new DOMParser().parseFromString(html, "text/html");

  return (
    serializeChildren(doc.body)
      // Blocks leave a trailing break; a list already ends its own line.
      .replace(/(<br>)+$/, "")
      .replace(/<\/(ul|ol)><br>/g, "</$1>")
  );
};
