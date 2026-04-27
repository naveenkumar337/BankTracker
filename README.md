# SMS-to-Sheets Expense Agent

This setup captures Android bank SMS messages, parses amount/date/bank/mode/merchant, and appends them to a Google Sheet. You can edit **Merchant** and **SpendType** directly in the sheet.

## 1) Create the Google Sheet
1. Create a new Google Sheet.
2. Open **Extensions → Apps Script**.
3. Replace the default file content with `apps-script/Code.gs`.
4. Save the project.

## 2) Configure Script Properties
In Apps Script:
- Open **Project Settings → Script Properties** and set:
  - `TOKEN` = a long random string (used for webhook auth)
  - (Optional) `AI_PROVIDER` = `gemini`
  - (Optional) `AI_API_KEY` = your Gemini API key

> If you don’t set AI_* properties, the script will use regex only.

## 3) Initialize the Sheet
Run `setupSheet()` once from Apps Script to create headers and the SpendType dropdown.

## 4) Deploy as Web App
1. Click **Deploy → New deployment**.
2. Choose **Web App**.
3. Execute as: **Me**.
4. Who has access: **Anyone** (or anyone with the link if you prefer).
5. Copy the Web App URL.

## 5) Android SMS Forwarding (Tasker or MacroDroid)
- Use the steps in `tasker-setup.md` to create an SMS trigger that POSTs to the Web App.

## 6) Expected Sheet Columns
- Timestamp (SMS)
- Amount
- Currency
- Bank
- Mode
- Merchant
- SpendType (dropdown)
- Raw SMS (read-only)

## Notes
- You can manually edit **Merchant** and **SpendType** anytime.
- Keep **Raw SMS** protected to avoid accidental edits.
