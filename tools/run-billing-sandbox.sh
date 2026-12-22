#!/bin/bash
set -eu
set +x
cd "$(dirname "$0")/.."
if [[ ! -t 0 ]]; then echo "Run from an interactive terminal."; exit 1; fi
echo "Market Vendor Toolkit | Default sandbox only"
echo "The sandbox secret is hidden and used for this run only."
read -r -s -p "Paste the sk_test_ key here and press Enter: " sandbox_key
echo
printf '%s' "$sandbox_key" | node --use-env-proxy --use-system-ca --experimental-test-module-mocks tools/billing-sandbox.mjs --stripe
