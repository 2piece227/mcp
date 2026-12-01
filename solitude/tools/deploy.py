#!/usr/bin/env python3
"""dist/game.mjs를 OasisW 'Solitude' 프로젝트의 game.mjs 스크립트에 올린다 (hana.oasisw.ai, 토큰은 프록시가 주입)."""
import json, urllib.request, os, sys
PROJECT = "03857df8-7147-4d08-a0e1-7ccaf6cf269d"
SCRIPT_ASSET = "dd18fab3-53f4-46c5-ac38-4b65a4c8123e"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'dist', 'game.mjs'), encoding='utf-8').read()
req = urllib.request.Request("https://hana.oasisw.ai/api/mcp", data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
    "params": {"name": "update_script", "arguments": {"projectId": PROJECT, "assetId": SCRIPT_ASSET, "source": src}}}).encode(),
    headers={"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "Authorization": "Bearer proxy-injected", "User-Agent": "curl/8.5.0"})
r = json.loads(urllib.request.urlopen(req, timeout=120).read().decode())
print(r.get("result", r)); sys.exit(1 if "error" in r or r.get("result", {}).get("isError") else 0)
