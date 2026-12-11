#!/bin/sh
# Prints the current quick-tunnel address (it changes on every cloudflared restart).
url=$(docker compose logs cloudflared 2>/dev/null | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1)
if [ -z "$url" ]; then
  echo "No quick-tunnel address yet. Is cloudflared running? (docker compose ps)" >&2
  exit 1
fi
echo "$url"
echo "Twilio number > Voice > A call comes in (Webhook, HTTP POST): $url/twiml" >&2
echo "Twilio number > Voice > Call status changes (HTTP POST):      $url/call-status" >&2
