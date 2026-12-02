param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("default", "winter", "winter_prep", "christmas")]
    [string]$Season,
    [ValidateSet("", "0", "1")]
    [string]$DecorEnabled = "",
    [string]$CloudHost = "root@43.139.111.113",
    [switch]$WaitForIdle,
    [int]$WaitTimeoutMinutes = 30,
    [switch]$ForceRestart
)

$ErrorActionPreference = "Stop"

function Invoke-CloudBash {
    param([string]$Script, [int]$Retries = 3)
    $b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes(($Script -replace "`r", "")))
    $rc = 1
    for ($i = 1; $i -le $Retries; $i++) {
        & ssh.exe -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 $CloudHost "echo $b64 | base64 -d | bash" | Out-Host
        $rc = $LASTEXITCODE
        if ($rc -eq 0 -or $rc -eq 42) { return $rc }
        if ($i -lt $Retries) { Start-Sleep -Seconds 2 }
    }
    return $rc
}

Write-Host "=== [1/2] Checking online users before switching I-land stage to '$Season' ===" -ForegroundColor Cyan
$checkBusyScript = @'
set -euo pipefail
TOKEN="$(systemctl show couple-iland.service -p Environment --value | tr ' ' '\n' | grep '^ILAND_AGENT_TOKENS=' | sed -E 's/.*bear:([^," ]+).*/\1/' || true)"
RECENT_HITS="$({ journalctl -u couple-iland.service --since '90 seconds ago' --no-pager 2>/dev/null | grep -E 'HTTP/1\.1" (200|201|204|304)' | grep -v '127\.0\.0\.1:' || true; } | wc -l | tr -d '[:space:]')"
python3 - "$TOKEN" "$RECENT_HITS" <<'PY'
import json, sys, urllib.request
token, recent_hits = sys.argv[1], int(sys.argv[2].strip() or "0")
reasons = []
if token:
    try:
        req = urllib.request.Request("http://127.0.0.1:8000/api/agent/digest", headers={"Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=4) as r:
            d = json.loads(r.read())
        for room, info in (d.get("rooms") or {}).items():
            if int(info.get("online_count") or 0) > 0:
                reasons.append(f"room:{room}")
            if room == "study":
                for acc, t in (info.get("timers") or {}).items():
                    if t.get("phase") in ("focusing", "stopwatch"):
                        reasons.append(f"study_timer:{acc}")
    except Exception as exc:
        print(f"[WARN] digest check skipped: {exc}")
if recent_hits > 0:
    reasons.append(f"recent_90s_hits={recent_hits}")
if reasons:
    print("[GUARD] Active users detected: " + "; ".join(reasons))
    sys.exit(42)
print("[OK] Island is idle.")
PY
'@

$deadline = (Get-Date).AddMinutes($WaitTimeoutMinutes)
while ($true) {
    $busyRc = Invoke-CloudBash -Script $checkBusyScript -Retries 3
    if ($busyRc -eq 0) { break }
    if ($busyRc -eq 42) {
        if ($ForceRestart) { break }
        if ($WaitForIdle -and (Get-Date) -lt $deadline) {
            Write-Host "Waiting 15s for active island session to become idle..." -ForegroundColor Yellow
            Start-Sleep -Seconds 15
            continue
        }
        throw "Aborted: active user detected. Re-run with -WaitForIdle or -ForceRestart."
    }
    throw "Idle check failed (exit $busyRc)."
}

Write-Host "=== [2/2] Applying systemd drop-in & restarting couple-iland.service ===" -ForegroundColor Cyan
$switchScript = "TARGET_SEASON=$Season`nTARGET_DECOR=$DecorEnabled`n" + @'
set -euo pipefail
DROPIN_DIR="/etc/systemd/system/couple-iland.service.d"
DROPIN_FILE="$DROPIN_DIR/phase3-stage.conf"
DROPIN_BAK="/tmp/iland-stage-switch.bak"
HAD_DROPIN=0
mkdir -p "$DROPIN_DIR"
if [ -f "$DROPIN_FILE" ]; then
  cp "$DROPIN_FILE" "$DROPIN_BAK"
  HAD_DROPIN=1
fi

rollback() {
  echo "[ROLLBACK] Stage switch failed; restoring previous systemd drop-in..."
  if [ "$HAD_DROPIN" = "1" ] && [ -f "$DROPIN_BAK" ]; then
    mv "$DROPIN_BAK" "$DROPIN_FILE"
  else
    rm -f "$DROPIN_FILE"
  fi
  systemctl daemon-reload || true
  systemctl restart couple-iland.service || true
  exit 1
}

{
  echo "[Service]"
  echo "Environment=ILAND_SEASON=$TARGET_SEASON"
  [ -n "$TARGET_DECOR" ] && echo "Environment=ILAND_DECOR_ENABLED=$TARGET_DECOR"
} > "$DROPIN_FILE"
systemctl daemon-reload
systemctl restart couple-iland.service
sleep 2
systemctl is-active --quiet couple-iland.service || rollback

META_JSON="$(curl -sS http://127.0.0.1:8000/api/meta || echo '{}')"
python3 - "$META_JSON" "$TARGET_SEASON" <<'PY' || rollback
import json, sys
meta = json.loads(sys.argv[1])
if meta.get("season") != sys.argv[2]:
    raise RuntimeError(f"Expected season={sys.argv[2]}, got {meta}")
print(f"[OK] Switched I-land to season={meta['season']} features={meta.get('features')}")
PY
rm -f "$DROPIN_BAK"
'@

$rc = Invoke-CloudBash -Script $switchScript -Retries 3
if ($rc -ne 0) { throw "Cloud stage switch failed (exit $rc)." }
Write-Host "[OK] Cloud stage switched cleanly to $Season !" -ForegroundColor Green
