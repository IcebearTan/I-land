# I-land 零打扰安全发布规范（Safe Release SOP）

面向日常双人高频使用场景，保障每次构建与上线做到：**不把在线对象挤下线、不覆盖 Donut/个人定制、不丢失花圃/记忆/胶囊等数据、异常可秒级回滚**。

## 一、四重硬性护栏（已内置到 `scripts/publish_cloud.ps1`）

1. **在线用户守卫（绝不盲目强制重启）**
   - 部署前自动调用云端 `/api/agent/digest` 并检查近 90 秒外部浏览器请求。
   - 若检测到任意一人处于共享房间（海边/小屋/自习室/古树）、自习番茄钟进行中（`focusing`/`stopwatch`）或刚在主岛活跃：
     - **默认直接中止部署**并打印当前在场状态，绝不打断对方体验。
     - 推荐改用 `.\scripts\publish_cloud.ps1 -WaitForIdle`（每 15 秒轮询，空闲瞬间自动上线）。
     - 仅在紧急修复且双方知情时才可使用 `-ForceRestart`（此时仍享下述优雅重连：登录态存 SQLite 不断开，房间 `4410` 断线后自动带 `resume_pose`/`resume_seat` 原位恢复坐姿/轻靠，自习计时存库不丢）。

2. **旧版静态资源双代保留（已打开的页面不刷新也不会白屏/404）**
   - 发布先解压到隔离暂存目录 `/opt/couple-space/iland-next`，绝不在服务运行时原地 `rm -rf`。
   - 自动将上一版本的哈希分包 `frontend-dist/assets/*` 非覆盖合并保留 1 代（通过 `.own-assets.list` 控制总量不膨胀），保证对象浏览器里还没刷新的标签页继续懒加载邮箱/日历/花圃/胶囊不报错。

3. **云端与 Donut 定制零覆盖守卫**
   - 代码仓严格单向流：`本地开发 -> git commit -> publish_cloud.ps1 -> /opt/couple-space/iland`。
   - 每次发布在云端写入 `.deploy-manifest.sha256`；下次发布前先校验校验和，若检测到云端 `/opt/couple-space/iland` 内有人工或 Donut 手改文件，**自动中止并列出差异文件**（需先核对或合入本地仓库，严禁静默覆盖）。
   - Donut 工作区（`/home/donut/.openclaw/workspace` 与 `workspace-her`）固定走 `scripts/sync_openclaw_skills.py` 非破坏同步：保留 `<!-- USER-RULES-START -->` 区块与外部定制，绝不覆盖 `.iland-agent.json` 或个人魔改脚本（冲突时仅写入 `.official-latest` 留档）。
   - I-land 发布脚本严禁触碰 `/opt/couple-space/portal` 与 `/var/lib/couple-space/*`。

4. **数据零丢失与自动回滚**
   - 数据库与上传文件常驻 `/var/lib/couple-space/iland/`（与代码目录物理隔离），打包脚本自动剔除本地 `*.db*` 与 `uploads/`。
   - 每次重启前自动执行 **WAL 安全在线快照**（Python `sqlite3.Connection.backup()` + `PRAGMA integrity_check`）存入 `/var/backups/couple-space/pre-deploy/`（滚动保留最近 15 次），并记录核心表行数基线（`user` / `gardenplot` / `gardenbouquet` / `gardendiscovery` / `memory` / `letter` / `anniversary` / `treecapsule` / `studysession` / `studymessage`）。
   - 采用目录原子切换（`iland -> iland-prev`，`iland-next -> iland`）；重启后自动校验 `/`、`401` 鉴权守卫、`PRAGMA integrity_check` 及所有核心表行数不减少——**任一项异常自动切回 `iland-prev` 并重启**。
   - 配合云端每日 03:30 定时全量备份（`/usr/local/bin/backup-couple-space.sh`，14 天核心备份 + 2 周媒体归档）。

## 二、每次发布标准执行步骤（日常贯彻清单）

1. **本地开发与数据库迁移红线**：
   - 新增表用 `SQLModel.metadata.create_all`，旧表加列只允许幂等 `ALTER TABLE ... ADD COLUMN`（严禁 `DROP TABLE`、`TRUNCATE` 或重建表）。
   - 本地跑通相关后端 `pytest`、前端单测、样式扫描（`STYLE_0_VIOLATIONS`）与 WSL2 `npm run build`。
2. **先提交本地 Git 检查点并推送远端**：
   - `git status` 确认无脏文件后 `git push origin main`。
3. **执行安全发布**：
   - 常规上线（无人在线立即发，有人在线自动提示中止）：
     `powershell -ExecutionPolicy Bypass -File D:\OpenClaw\I-land\scripts\publish_cloud.ps1`
   - 怕打扰对象（自动等待空闲窗口再发）：
     `powershell -ExecutionPolicy Bypass -File D:\OpenClaw\I-land\scripts\publish_cloud.ps1 -WaitForIdle`
4. **若未来 Donut 扩展了新功能**：
   - Donut 的个人工作流、技能、脚本、看板一律放在 `/home/donut/.openclaw/workspace*` 或 Portal 工作台数据目录，天然与 I-land 代码发布隔离。
   - 若确实需要由 Donut 给 I-land 本身加功能，应通过本地 Git 仓库提交后再走标准发布流，不直接手改 `/opt/couple-space/iland`；即使意外手改，发布前的 `.deploy-manifest.sha256` 守卫也会第一时间拦住并提示回收。
