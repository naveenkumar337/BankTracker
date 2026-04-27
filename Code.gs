const SHEET_NAME = "Expenses";
const HEADERS = [
  "Timestamp (SMS)",
  "Amount",
  "Currency",
  "Bank",
  "Mode",
  "Merchant",
  "SpendType",
  "Raw SMS"
];

function doPost(e) {
  try {
    const token = extractToken_(e);
    const secret = PropertiesService.getScriptProperties().getProperty("TOKEN");
    if (secret && token !== secret) {
      return json_(401, { error: "Unauthorized" });
    }

    const body = parseBody_(e);
    const smsText = body.smsText || body.text || "";
    const receivedAt = body.receivedAt || new Date().toISOString();

    if (!smsText) {
      return json_(400, { error: "smsText is required" });
    }

    const parsed = parseSms_(smsText, receivedAt);
    appendRow_(parsed);

    return json_(200, { status: "ok", parsed });
  } catch (err) {
    return json_(500, { error: err.message || String(err) });
  }
}

function setupSheet() {
  const sheet = getSheet_();
  ensureHeaders_(sheet);
  applySpendTypeValidation_(sheet);
}

function parseSms_(smsText, receivedAt) {
  const amount = extractAmount_(smsText);
  const bank = extractBank_(smsText);
  const mode = extractMode_(smsText);
  const merchant = extractMerchant_(smsText);
  const smsDate = extractDate_(smsText, receivedAt);
  const currency = "INR";
  const spendType = "Self";

  let parsed = {
    smsDate,
    amount,
    currency,
    bank,
    mode,
    merchant,
    spendType,
    raw: smsText
  };

  parsed = maybeAiParse_(smsText, parsed);
  return parsed;
}

function maybeAiParse_(smsText, parsed) {
  const provider = PropertiesService.getScriptProperties().getProperty("AI_PROVIDER");
  const apiKey = PropertiesService.getScriptProperties().getProperty("AI_API_KEY");

  if (!provider || !apiKey) return parsed;

  const needsHelp = !parsed.amount || !parsed.bank || !parsed.mode;
  if (!needsHelp) return parsed;

  if (provider.toLowerCase() === "gemini") {
    const aiResult = callGemini_(smsText, apiKey);
    if (aiResult) {
      return {
        ...parsed,
        amount: aiResult.amount || parsed.amount,
        currency: aiResult.currency || parsed.currency,
        bank: aiResult.bank || parsed.bank,
        mode: aiResult.mode || parsed.mode,
        merchant: aiResult.merchant || parsed.merchant,
        smsDate: aiResult.smsDate || parsed.smsDate
      };
    }
  }

  return parsed;
}

function callGemini_(smsText, apiKey) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + apiKey;
  const prompt =
    "Extract amount, currency, bank, mode, merchant, and smsDate (ISO) from this SMS. " +
    "Return JSON with keys: amount, currency, bank, mode, merchant, smsDate. SMS: " + smsText;

  const payload = {
    contents: [{ role: "user", parts: [{ text: prompt }] }]
  };

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const data = JSON.parse(response.getContentText() || "{}");
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    return JSON.parse(jsonMatch[0]);
  } catch (err) {
    return null;
  }
}

function extractAmount_(text) {
  const match = text.match(/(?:Rs\.?\s*INR\s*|INR\s*|Rs\.?\s*)([0-9,]+(?:\.\d+)?)/i);
  if (!match) return "";
  return Number(match[1].replace(/,/g, ""));
}

function extractBank_(text) {
  const banks = ["HDFC", "ICICI", "SBI", "AXIS", "CANARA", "KOTAK", "INDUSIND", "YES", "PNB", "BOI", "UNION", "IDFC"];
  const upper = text.toUpperCase();
  for (var i = 0; i < banks.length; i += 1) {
    const bank = banks[i];
    if (upper.indexOf(bank) >= 0) {
      return bank + " Bank";
    }
  }

  const match = text.match(/([A-Za-z& ]+ Bank)/i);
  return match ? match[1].trim() : "";
}

function extractMode_(text) {
  const upper = text.toUpperCase();
  if (upper.indexOf("UPI") >= 0) return "UPI";
  if (upper.indexOf("CARD") >= 0) return "Card";
  if (upper.indexOf("A/C") >= 0 || upper.indexOf("ACCOUNT") >= 0) return "Account";
  return "Unknown";
}

function extractMerchant_(text) {
  const match = text.match(/(?:To|At)\s+([^\n\r]+)/i);
  if (!match) return "";
  const raw = match[1];
  return raw.split(/\bOn\b|\bby\b|\bRef\b/i)[0].trim();
}

function extractDate_(text, receivedAt) {
  const patterns = [
    /On\s+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
    /On\s+(\d{1,2}[\/\-]\d{1,2})/i,
    /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i
  ];

  let dateStr = "";
  for (var i = 0; i < patterns.length; i += 1) {
    const match = text.match(patterns[i]);
    if (match) {
      dateStr = match[1];
      break;
    }
  }

  if (!dateStr) return receivedAt;

  const parts = dateStr.split(/[\/\-]/);
  const day = Number(parts[0]);
  const month = Number(parts[1]);
  let year = parts.length > 2 ? Number(parts[2]) : new Date(receivedAt).getFullYear();
  if (year < 100) year += 2000;

  const date = new Date(year, month - 1, day);
  if (isNaN(date.getTime())) return receivedAt;
  return date.toISOString();
}

function appendRow_(parsed) {
  const sheet = getSheet_();
  ensureHeaders_(sheet);

  sheet.appendRow([
    parsed.smsDate,
    parsed.amount,
    parsed.currency,
    parsed.bank,
    parsed.mode,
    parsed.merchant,
    parsed.spendType,
    parsed.raw
  ]);
}

function getSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  return sheet;
}

function ensureHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
}

function applySpendTypeValidation_(sheet) {
  const spendTypes = ["Self", "Parents", "Wife", "Brother", "Others", "Home"];
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(spendTypes, true)
    .setAllowInvalid(false)
    .build();

  const startRow = 2;
  const spendTypeCol = HEADERS.indexOf("SpendType") + 1;
  sheet.getRange(startRow, spendTypeCol, sheet.getMaxRows() - 1).setDataValidation(rule);
}

function parseBody_(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    return {};
  }
}

function extractToken_(e) {
  const tokenParam = e?.parameter?.token || (e?.parameters?.token && e.parameters.token[0]);
  if (tokenParam) return tokenParam;

  const headers = e?.headers || {};
  return headers["X-Auth-Token"] || headers["x-auth-token"] || "";
}

function json_(status, payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON)
    .setResponseCode(status);
}
