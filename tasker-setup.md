# Tasker Setup (Android SMS → Google Sheets)

## A) Create the Task
1. Open **Tasker** → **Tasks** → **+**.
2. Name: `SendBankSmsToSheet`.
3. Add Action: **Net → HTTP Request**
   - Method: **POST**
   - URL: `YOUR_WEB_APP_URL?token=YOUR_TOKEN`
   - Headers: `Content-Type: application/json`
   - Body:
     ```json
     {
       "smsText": "%SMSRB",
       "receivedAt": "%DATE %TIME"
     }
     ```

> `%SMSRB` = full SMS body in Tasker.

## B) Create the Profile
1. **Profiles** → **+** → **Event** → **Phone** → **Received Text**.
2. Sender: add bank senders (ex: `HDFCBK`, `CANBNK`).
3. Content Filter (optional): `Rs.|INR|DEBITED|UPI|CARD`.
4. Link the profile to the `SendBankSmsToSheet` task.

## C) Test
Send a sample SMS to your device (or wait for a real one) and check the Sheet.

## Notes
- If your SMS app blocks Tasker access, enable **SMS permission** and **Notification access**.
- MacroDroid is a good alternative if you prefer a simpler UI.
