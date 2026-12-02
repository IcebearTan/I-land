param(
    [string]$CloudHost = "root@43.139.111.113",
    [string]$PublicUrl = "https://icebear-yearning.fun/island/",
    [ValidateSet("", "default", "winter", "winter_prep", "christmas")]
    [string]$Season = "",
    [ValidateSet("", "0", "1")]
    [string]$DecorEnabled = "",
    [switch]$WaitForIdle,
    [int]$WaitTimeoutMinutes = 30,
    [switch]$ForceRestart,
    [switch]$AllowCloudDrift
)

$ErrorActionPreference = "Stop"

function Invoke-CloudBash {
    param([string]$Script, [int]$Retries = 3)
    $b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes(($Script -replace "`r", "")))
    $rc = 1
    for ($i = 1; $i -le $Retries; $i++) {
        & ssh.exe -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 $CloudHost "echo $b64 | base64 -d | bash" | Out-Host
        $rc = $LASTEXITCODE
        if ($rc -eq 0 -or $rc -eq 42 -or $rc -eq 43) { return $rc }
        if ($i -lt $Retries) {
            Write-Host "SSH command attempt $i failed (exit $rc), retrying..." -ForegroundColor Yellow
            Start-Sleep -Seconds 2
        }
    }
    return $rc
}

Write-Host "=== [1/5] Pre-flight check: live users & cloud drift guard ===" -ForegroundColor Cyan
$allowDriftFlag = if ($AllowCloudDrift) { "1" } else { "0" }
$forceFlag = if ($ForceRestart) { "1" } else { "0" }

$driftScript = "ALLOW_DRIFT=$allowDriftFlag`n" + @'
set -euo pipefail
if [ -f /opt/couple-space/iland/.deploy-manifest.sha256 ]; then
  if ! (cd /opt/couple-space/iland && sha256sum -c --quiet .deploy-manifest.sha256 2>/tmp/iland-drift.log); then
    echo "[GUARD] Cloud files inside /opt/couple-space/iland differ from last deploy manifest:"
    (cd /opt/couple-space/iland && sha256sum -c .deploy-manifest.sha256 2>&1 | grep -v ': OK$' || true)
    if [ "$ALLOW_DRIFT" != "1" ]; then
      echo "[ABORT] Refusing to overwrite cloud-modified files. Inspect or pass -AllowCloudDrift."
      exit 43
    fi
    echo "[WARN] -AllowCloudDrift specified; proceeding despite cloud drift."
  else
    echo "[OK] Cloud deploy manifest intact (0 unexpected edits)."
  fi
else
  echo "[INFO] First manifest-tracked deploy; baseline will be recorded after swap."
fi
'@
$driftRc = Invoke-CloudBash -Script $driftScript -Retries 3
if ($driftRc -eq 43) { throw "Aborted due to cloud file drift in /opt/couple-space/iland." }
if ($driftRc -ne 0) { throw "Pre-flight cloud drift check failed (exit $driftRc)." }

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
            cnt = int(info.get("online_count") or 0)
            if cnt > 0:
                who = ",".join(f"{m.get('display', m.get('account'))}({m.get('pose')})" for m in info.get("members") or [])
                reasons.append(f"room:{room}={who}")
            if room == "study":
                for acc, t in (info.get("timers") or {}).items():
                    if t.get("phase") in ("focusing", "stopwatch"):
                        reasons.append(f"study_timer:{acc}={t.get('phase')}")
    except Exception as exc:
        print(f"[WARN] digest check skipped: {exc}")
if recent_hits > 0:
    reasons.append(f"recent_90s_browser_requests={recent_hits}")
if reasons:
    print("[GUARD] Active users detected: " + "; ".join(reasons))
    sys.exit(42)
print("[OK] Island is currently idle (0 active rooms, 0 focusing timers, 0 recent browser hits).")
PY
'@

$deadline = (Get-Date).AddMinutes($WaitTimeoutMinutes)
while ($true) {
    $busyRc = Invoke-CloudBash -Script $checkBusyScript -Retries 3
    if ($busyRc -eq 0) { break }
    if ($busyRc -eq 42) {
        if ($ForceRestart) {
            Write-Host "[WARN] -ForceRestart set: proceeding with graceful reconnect (~1.5s)." -ForegroundColor Yellow
            break
        }
        if ($WaitForIdle -and (Get-Date) -lt $deadline) {
            Write-Host "Waiting 15s for active island session to become idle..." -ForegroundColor Yellow
            Start-Sleep -Seconds 15
            continue
        }
        throw "Aborted: active user detected on I-land. Re-run with -WaitForIdle or -ForceRestart."
    }
    throw "Online-user pre-flight check failed (exit $busyRc)."
}

Write-Host "=== [2/5] Building I-land frontend & packing clean release bundle in WSL2 ===" -ForegroundColor Cyan
$bundle = "D:\OpenClaw\iland-release.tar.gz"
$buildRaw = (Get-Content -Raw -Encoding UTF8 "D:\OpenClaw\I-land\scripts\build_iland_bundle.sh") -replace "`r", ""
$buildB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($buildRaw))
wsl.exe -d OpenClaw -u openclaw -- bash -c "echo $buildB64 | base64 -d | bash"
if ($LASTEXITCODE -ne 0) { throw "I-land frontend build or bundle packing failed." }

Write-Host "=== [3/5] Uploading bundle to $CloudHost via scp (with auto-retry) ===" -ForegroundColor Cyan
$uploaded = $false
for ($i = 1; $i -le 6; $i++) {
    & scp.exe -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 $bundle "${CloudHost}:/tmp/iland-release.tar.gz"
    if ($LASTEXITCODE -eq 0) { $uploaded = $true; break }
    Write-Host "SCP upload attempt $i failed, retrying..." -ForegroundColor Yellow
    Start-Sleep -Seconds 2
}
Remove-Item $bundle -Force -ErrorAction SilentlyContinue
if (-not $uploaded) { throw "Failed to upload iland-release.tar.gz to cloud server." }

Write-Host "=== [4/5] WAL-safe pre-deploy DB backup + atomic staged deploy + auto-rollback ===" -ForegroundColor Cyan
$remoteScript = "TARGET_SEASON=$Season`nTARGET_DECOR=$DecorEnabled`n" + @'
set -euo pipefail
tar -tzf /tmp/iland-release.tar.gz >/dev/null

# 1. WAL-safe online SQLite backup + row-count baseline before touching service
PRE_BACKUP_DIR="/var/backups/couple-space/pre-deploy"
mkdir -p "$PRE_BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
PRE_DB="$PRE_BACKUP_DIR/iland-${STAMP}.db"
BASELINE_JSON="/tmp/iland-db-baseline-${STAMP}.json"
python3 - /var/lib/couple-space/iland/iland.db "$PRE_DB" "$BASELINE_JSON" <<'PY'
import json, os, pathlib, sqlite3, sys
src, dst, out_json = sys.argv[1], sys.argv[2], sys.argv[3]
if not pathlib.Path(src).is_file():
    raise RuntimeError(f"Missing live DB: {src}")
with sqlite3.connect(f"file:{src}?mode=ro", uri=True, timeout=15) as s:
    with sqlite3.connect(dst) as d:
        s.backup(d)
with sqlite3.connect(dst) as c:
    chk = c.execute("PRAGMA integrity_check").fetchone()
    if not chk or chk[0] != "ok":
        raise RuntimeError(f"Pre-deploy DB integrity_check failed: {chk}")
    tables = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
    counts = {t: c.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tables}
os.chmod(dst, 0o600)
pathlib.Path(out_json).write_text(json.dumps(counts), encoding="utf-8")
print(f"[backup] pre-deploy WAL-safe snapshot ok: {dst} ({os.path.getsize(dst)} bytes)")
PY
ls -t "$PRE_BACKUP_DIR"/iland-*.db 2>/dev/null | tail -n +16 | xargs -r rm -f

# 2. Extract into isolated staging dir (live /opt/couple-space/iland stays 100% untouched during prep)
rm -rf /opt/couple-space/iland-next
mkdir -p /opt/couple-space/iland-next
tar -xzf /tmp/iland-release.tar.gz -C /opt/couple-space/iland-next

# 3. Preserve previous generation's hashed Vite assets so open browser tabs never 404 lazy chunks
if [ -d /opt/couple-space/iland-next/frontend-dist/assets ]; then
  (cd /opt/couple-space/iland-next/frontend-dist/assets && ls -1 > ../.own-assets.list)
  if [ -d /opt/couple-space/iland/frontend-dist/assets ]; then
    if [ -f /opt/couple-space/iland/frontend-dist/.own-assets.list ]; then
      while IFS= read -r fname; do
        [ -n "$fname" ] && [ -f "/opt/couple-space/iland/frontend-dist/assets/$fname" ] && \
          cp --update=none "/opt/couple-space/iland/frontend-dist/assets/$fname" /opt/couple-space/iland-next/frontend-dist/assets/ || true
      done < /opt/couple-space/iland/frontend-dist/.own-assets.list
    else
      cp -r --update=none /opt/couple-space/iland/frontend-dist/assets/. /opt/couple-space/iland-next/frontend-dist/assets/ || true
    fi
  fi
fi

# 4. Record deploy manifest for future cloud-drift detection
(cd /opt/couple-space/iland-next && find backend scripts -type f ! -path '*/__pycache__/*' | sort | xargs sha256sum > .deploy-manifest.sha256)
chown -R donut:donut /opt/couple-space/iland-next

# 5. Install Python deps ONLY when requirements.txt changed
if [ ! -f /opt/couple-space/iland/backend/requirements.txt ] || \
   ! cmp -s /opt/couple-space/iland/backend/requirements.txt /opt/couple-space/iland-next/backend/requirements.txt; then
  su - donut -c '/opt/couple-space/iland-venv/bin/pip install --quiet -i https://pypi.tuna.tsinghua.edu.cn/simple -r /opt/couple-space/iland-next/backend/requirements.txt'
else
  echo "[deps] requirements.txt unchanged; skipping pip install."
fi

# 6. Non-destructive Donut skill/tool sync (preserves USER-RULES and custom edits)
if [ -d /opt/couple-space/iland-next/openclaw-skills ] && [ -f /opt/couple-space/iland-next/scripts/sync_openclaw_skills.py ]; then
  su - donut -c 'python3 /opt/couple-space/iland-next/scripts/sync_openclaw_skills.py --source /opt/couple-space/iland-next/openclaw-skills --source-tag iland --workspace /home/donut/.openclaw/workspace --workspace /home/donut/.openclaw/workspace-her'
fi

# 7. Atomic swap (keep iland-prev for instant rollback) + optional systemd stage drop-in
DROPIN_DIR="/etc/systemd/system/couple-iland.service.d"
DROPIN_FILE="$DROPIN_DIR/phase3-stage.conf"
DROPIN_BAK="/tmp/iland-stage-dropin-${STAMP}.bak"
HAD_DROPIN=0
if [ -n "$TARGET_SEASON" ] || [ -n "$TARGET_DECOR" ]; then
  mkdir -p "$DROPIN_DIR"
  if [ -f "$DROPIN_FILE" ]; then
    cp "$DROPIN_FILE" "$DROPIN_BAK"
    HAD_DROPIN=1
  fi
  {
    echo "[Service]"
    [ -n "$TARGET_SEASON" ] && echo "Environment=ILAND_SEASON=$TARGET_SEASON"
    [ -n "$TARGET_DECOR" ] && echo "Environment=ILAND_DECOR_ENABLED=$TARGET_DECOR"
  } > "$DROPIN_FILE"
  systemctl daemon-reload
  echo "[stage] Updated $DROPIN_FILE (season=${TARGET_SEASON:-<keep>} decor=${TARGET_DECOR:-<auto>})"
fi

rm -rf /opt/couple-space/iland-prev
if [ -d /opt/couple-space/iland ]; then
  mv /opt/couple-space/iland /opt/couple-space/iland-prev
fi
mv /opt/couple-space/iland-next /opt/couple-space/iland

rollback() {
  echo "[ROLLBACK] New release failed health/data check; restoring /opt/couple-space/iland-prev ..."
  rm -rf /opt/couple-space/iland-failed
  mv /opt/couple-space/iland /opt/couple-space/iland-failed || true
  if [ -d /opt/couple-space/iland-prev ]; then
    mv /opt/couple-space/iland-prev /opt/couple-space/iland
  fi
  if [ -n "$TARGET_SEASON" ] || [ -n "$TARGET_DECOR" ]; then
    if [ "$HAD_DROPIN" = "1" ] && [ -f "$DROPIN_BAK" ]; then
      mv "$DROPIN_BAK" "$DROPIN_FILE"
    else
      rm -f "$DROPIN_FILE"
    fi
    systemctl daemon-reload || true
  fi
  systemctl restart couple-iland.service || true
  rm -f /tmp/iland-release.tar.gz "$BASELINE_JSON" "$DROPIN_BAK"
  exit 1
}

systemctl restart couple-iland.service
sleep 2
systemctl is-active --quiet couple-iland.service || rollback
HOME_CODE="$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/ || echo 000)"
AUTH_CODE="$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/api/auth/me || echo 000)"
META_JSON="$(curl -sS http://127.0.0.1:8000/api/meta || echo '{}')"
echo "ILAND_HEALTH home=$HOME_CODE auth_guard=$AUTH_CODE meta=$META_JSON"
[ "$HOME_CODE" = "200" ] && [ "$AUTH_CODE" = "401" ] || rollback
if [ -n "$TARGET_SEASON" ]; then
  python3 - "$META_JSON" "$TARGET_SEASON" <<'PY' || rollback
import json, sys
meta = json.loads(sys.argv[1])
expected = sys.argv[2]
if meta.get("season") != expected:
    raise RuntimeError(f"Expected season={expected}, got {meta.get('season')}")
print(f"[stage] Verified /api/meta season={meta['season']} features={meta.get('features')}")
PY
fi

# 8. Post-deploy DB integrity & zero-data-loss verification
python3 - /var/lib/couple-space/iland/iland.db "$BASELINE_JSON" <<'PY' || rollback
import json, pathlib, sqlite3, sys
db_path, base_path = sys.argv[1], sys.argv[2]
before = json.loads(pathlib.Path(base_path).read_text(encoding="utf-8"))
guard_tables = [
    "user", "gardenplot", "gardenbouquet", "gardendiscovery",
    "memory", "letter", "anniversary", "treecapsule", "studysession", "studymessage",
    "warehouseitem", "homeplacement", "homefixture", "homeparcel",
]
with sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=15) as c:
    chk = c.execute("PRAGMA integrity_check").fetchone()
    if not chk or chk[0] != "ok":
        raise RuntimeError(f"Post-deploy integrity_check failed: {chk}")
    after = {t: c.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in guard_tables if t in before}
for t, prev_cnt in before.items():
    if t in after and after[t] < prev_cnt:
        raise RuntimeError(f"Data loss guard triggered on table {t}: before={prev_cnt}, after={after[t]}")
print("[verify] DB integrity ok; core tables preserved:", ", ".join(f"{k}={v}" for k, v in after.items()))
PY

rm -f /tmp/iland-release.tar.gz "$BASELINE_JSON" "$DROPIN_BAK"
'@

$deployRc = Invoke-CloudBash -Script $remoteScript -Retries 3
if ($deployRc -ne 0) { throw "Remote deploy failed (exit $deployRc)." }

Write-Host "=== [5/5] Verifying public HTTPS endpoint ===" -ForegroundColor Green
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$pubCode = & curl.exe -sS -o NUL -w "%{http_code}" --max-time 8 $PublicUrl 2>&1
$exitCode = $LASTEXITCODE
$ErrorActionPreference = $prevPref
if ($exitCode -eq 0 -and "$pubCode" -eq "200") {
    Write-Host "Public $PublicUrl -> HTTP $pubCode" -ForegroundColor Green
} else {
    Write-Host "[WARN] Local public HTTPS check did not complete ($pubCode) - cloud service itself is active & healthy." -ForegroundColor Yellow
}
Write-Host "[OK] I-land published safely to $CloudHost !" -ForegroundColor Green
