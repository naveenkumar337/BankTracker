# Parsing Notes (Regex)

## Amount
- Pattern used: `/(?:Rs\.?\s*INR\s*|INR\s*|Rs\.?\s*)([0-9,]+(?:\.\d+)?)/i`

## Bank
- Detects common bank names (HDFC, ICICI, SBI, AXIS, CANARA, etc.).
- Falls back to `"<Name> Bank"` regex when present.

## Mode
- UPI if `UPI` present
- Card if `CARD` present
- Account if `A/C` or `ACCOUNT` present

## Merchant
- Extracted from `To ...` or `At ...` up to `On/by/Ref` keywords.
