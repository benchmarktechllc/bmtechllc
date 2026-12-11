#!/bin/sh
# Prints a quick-tunnel address (it changes on every restart of that cloudflared container).
#   sh scripts/tunnel-url.sh                  the voice tunnel (service "cloudflared"), plus the Twilio webhook URLs
#   sh scripts/tunnel-url.sh cloudflared-web  the dashboard tunnel (profile "dashboard-tunnel")
service=${1:-cloudflared}
case "$service" in
  cloudflared | cloudflared-web) ;;
  *)
    echo "Unknown tunnel service: $service (use cloudflared or cloudflared-web)" >&2
    exit 2
    ;;
esac
if [ "$service" = cloudflared ]; then
  logs=$(docker compose logs cloudflared 2>/dev/null)
else
  logs=$(docker compose --profile dashboard-tunnel logs cloudflared-web 2>/dev/null)
fi
# api.trycloudflare.com shows up in cloudflared's own error lines; it is not a tunnel.
url=$(printf '%s\n' "$logs" | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | grep -v '^https://api\.' | tail -1)
if [ -z "$url" ]; then
  echo "No quick-tunnel address yet. Is $service running? (docker compose ps)" >&2
  exit 1
fi
echo "$url"
if [ "$service" = cloudflared ]; then
  echo "Twilio number > Voice > A call comes in (Webhook, HTTP POST): $url/twiml" >&2
  echo "Twilio number > Voice > Call status changes (HTTP POST):      $url/call-status" >&2
else
  echo "Dashboard link. Set BETTER_AUTH_URL=$url in .env, then: docker compose up -d --no-deps web" >&2
fi
