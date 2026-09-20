// Pulls email addresses out of a spreadsheet the user picks (csv, xlsx or
// xls) without being told which column holds them: every column is looked at,
// and only the ones that are made of email addresses are read.

export const GUEST_FILE_ACCEPT = ".csv,.xlsx,.xls";
export const MAX_GUEST_FILE_BYTES = 5 * 1024 * 1024;
const MAX_SHEET_ROWS = 20000;

// Finds addresses inside a cell, so "Ada <ada@x.com>" and "a@x.com; b@y.com"
// both work.
const EMAIL_IN_TEXT = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

export const extractEmails = (text) => (String(text ?? "").match(EMAIL_IN_TEXT) || []).map((email) => email.toLowerCase());

// A column is "an email column" when most of what's in it is email addresses,
// or when its header says so and it holds at least one — so a "Notes" column
// that happens to mention one address is left alone.
const EMAIL_SHARE = 0.6;
const EMAIL_HEADER = /e-?mail/i;

const columnLetter = (index) => {
  let letter = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter;
  }
  return letter;
};

export const findEmailColumns = (rows) => {
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const columns = [];

  for (let index = 0; index < columnCount; index += 1) {
    const cells = rows.map((row) => String(row[index] ?? "").trim());
    const filled = cells.filter(Boolean);
    const withEmail = filled.filter((cell) => extractEmails(cell).length);
    if (!withEmail.length) continue;

    // A first filled cell with no address in it is a header, not data.
    const header = filled[0] && !extractEmails(filled[0]).length ? filled[0] : "";
    const dataCells = filled.length - (header ? 1 : 0);
    const isEmailColumn =
      withEmail.length / Math.max(dataCells, 1) >= EMAIL_SHARE || EMAIL_HEADER.test(header);

    if (isEmailColumn) {
      columns.push({
        index,
        label: header || `Column ${columnLetter(index)}`,
        emails: cells.flatMap(extractEmails),
      });
    }
  }
  return columns;
};

// Comma, semicolon, tab or pipe — whichever the first line uses most (Excel
// in many locales saves "CSV" with semicolons).
const sniffDelimiter = (text) => {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const counts = [",", ";", "\t", "|"].map((delimiter) => [
    delimiter,
    firstLine.split(delimiter).length - 1,
  ]);
  return counts.sort((a, b) => b[1] - a[1])[0][1] > 0 ? counts[0][0] : ",";
};

// RFC 4180: quoted fields may hold delimiters, line breaks and doubled quotes.
export const parseCsv = (rawText) => {
  const text = rawText.replace(/^\uFEFF/, "");
  const delimiter = sniffDelimiter(text);
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      endField();
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      endRow();
    } else {
      field += char;
    }
    if (rows.length > MAX_SHEET_ROWS) break;
  }
  if (field || row.length) endRow();
  return rows;
};

const getExtension = (name) => name.slice(name.lastIndexOf(".")).toLowerCase();

const readSheets = async (file) => {
  const extension = getExtension(file.name);

  if (extension === ".csv") {
    return [{ name: null, rows: parseCsv(await file.text()) }];
  }

  // The workbook reader is a few hundred KB, so it's fetched only now.
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), {
    type: "array",
    sheetRows: MAX_SHEET_ROWS + 1,
  });
  return workbook.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, raw: false, defval: "" }),
  }));
};

// Resolves with the distinct addresses in file order and where they were
// found; rejects with an Error whose `message` is an i18n key.
export const importGuestEmails = async (file) => {
  if (![".csv", ".xlsx", ".xls"].includes(getExtension(file.name))) {
    throw new Error("guestImportUnsupported");
  }
  if (file.size > MAX_GUEST_FILE_BYTES) throw new Error("guestImportTooLarge");

  let sheets;
  try {
    sheets = await readSheets(file);
  } catch {
    throw new Error("guestImportFailed");
  }

  const seen = new Set();
  const emails = [];
  const columns = [];
  let found = 0;

  sheets.forEach(({ name, rows }) => {
    findEmailColumns(rows).forEach((column) => {
      columns.push({ label: sheets.length > 1 && name ? `${name} › ${column.label}` : column.label });
      column.emails.forEach((email) => {
        found += 1;
        if (!seen.has(email)) {
          seen.add(email);
          emails.push(email);
        }
      });
    });
  });

  if (!emails.length) throw new Error("guestImportNoEmails");
  return { emails, columns, found };
};
