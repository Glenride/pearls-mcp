# Pearls ShortageSignal — production MCP server (iMac)

## Submission server (v1.2.3)

Live: https://pearls-mcp.glenride.com/mcp
Server: `pearls` v1.2.3, 4 tools (search_shortages,
get_drug_shortage_record, get_shortage_snapshot,
render_shortage_widget). No auth, no accounts, no clinical
guidance, no Witness claims, no STANZA/credits/tokens. All tools
are strictly read-only (no writes of any kind).

- Code: /home/housedv/projects/pearls-plugin-glenride
- Container: `pearls-mcp-glenride` (node:22-alpine), network
  `thinktank-os_default`, `--restart unless-stopped`, user
  1000:1000, port 8790, no host port published.
- Snapshots: mounted from /home/housedv/projects/pearls-plugin/snapshots
  (newest dated dir wins automatically).
- DNS: pearls-mcp.glenride.com CNAME to the imac-homelab tunnel;
  tunnel rule pearls-mcp.glenride.com -> http://pearls-mcp-glenride:8790.
- Domain verification: /.well-known/openai-apps-challenge serves
  the portal token as plain text.

Rebuild after a package change:

  cd /home/housedv/projects/pearls-plugin-glenride
  npm ci --no-audit --no-fund && npm run build
  docker restart pearls-mcp-glenride

## Legacy server (prior build, still running)

Live: https://pearls-mcp.dvaughnhouse.com
Container `pearls-mcp`, port 8788, code
/home/housedv/projects/pearls-plugin. This serves the prior build
for the existing ChatGPT connection; do not break it. The
submission package (mcp.json, agents/openai.yaml) points at the
glenride endpoint above.

## Weekly snapshot sync (Mondays)

The servers re-read the snapshot directory on EVERY tool call and
pick the newest valid dated dir automatically — no restart needed
when a new Monday snapshot lands. (They cache per dated dir, so
never rewrite a dated dir in place; GA-01 always writes a new
dated dir.)

After each Monday GA-01 ingest on the VM, sync the new dated dir
to the iMac snapshots dir (shared by both containers). From the VM:

  rsync -avz -e "ssh -o ProxyCommand='python3 /home/hatch/.ssh/tsconnect.py %h %p' -o StrictHostKeyChecking=accept-new -i /home/hatch/.ssh/id_ed25519" /home/hatch/workspace/goals/glenride-weekly-drug-shortage-digest/files/snapshots/ housedv@100.81.149.115:/home/housedv/projects/pearls-plugin/snapshots/

Verify after sync: call get_shortage_snapshot against
https://pearls-mcp.glenride.com/mcp and confirm the new snapshot date.

## Privacy / Terms (separate host)

The plugin declares pearls.glenride.com/privacy and /terms. Those
pages live on the Cloudflare Pages project `pearls` (subdomain
pearls-osk.pages.dev), built by
~/workspace/goals/glenride-weekly-drug-shortage-digest/files/pearls-app-build/build-legal.py
and deployed with pages_wrangler_deploy.py --project pearls.

## Legacy server KILLED Dec 2, 2026 (his order: Kill the old one)

pearls-mcp.dvaughnhouse.com removed: container pearls-mcp stopped + removed, tunnel ingress rule deleted, DNS CNAME deleted. Verified dead (HTTP 530/1016); glenride endpoint v1.2.2 unaffected. The section above is historical.
