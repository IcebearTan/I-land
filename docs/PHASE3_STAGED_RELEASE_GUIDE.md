# 阶段三「凛冬与圣诞季」三波分层推送指南

本指南用于将阶段三（`M3A–M3G`）按**三波节奏**安全、零剧透地发布至线上生产环境，全程受 `docs/SAFE_DEPLOY_SOP.md` 守卫约束（在线用户空闲等待、WAL 安全 DB 快照、双代前端资源保留、失败自动回滚与 Donut 技能无损同步）。

---

## 三波推送对照表

| 波次 | 目标时机 | 后端配置 | 岛上可见体验 | 隐藏/锁定内容 |
| :--- | :--- | :--- | :--- | :--- |
| **第一波 · 180天凛冬初雪** | 180天零点上线 | `ILAND_SEASON=winter`<br>（自动 `decor_enabled=True`、`christmas_outfit_enabled=False`） | 主岛与 6 大子场景纯初雪景 + **全岛 6 场景实时双人空间** + 雪山登录页；**180 天纪念日庆典**（主岛古树长椅前 180 DAYS 雕花横幅牌楼、客厅壁炉前 66×64 雷霆大圆桌三层草莓奶油蛋糕、阁楼书桌专属「小熊与黑猫」情侣玩偶礼物、新壁挂月历自动标记第 180 天纪念日）；Yearning 新底模与衣橱（日常/夏日黑猫/暖冬大衣 3 套）；**共享仓库、暖冬快递与 1F/2F 全屋大件家具/摆件装修**；海风冬圃 6 款纯冬令花果 + 常青棉花花 | 无小矮人装修队、无户外圣诞大树与彩灯、无圣诞毛衣第 4 套、无花圃圣诞限定（一品红/槲寄生） |
| **第二波 · 圣诞筹备** | 12 月中旬（装修开启） | `ILAND_SEASON=winter_prep`<br>（自动 `decor_enabled=True`、`christmas_outfit_enabled=True`） | 全岛 6 名建筑小矮人圣诞装修队登岛施工 + 过渡态半亮环岛灯与树上星星；解锁共享仓库、圣诞快递寄送与拆箱仪式、1F/2F 全屋大件家具换款（首套「暖冬壁炉绒红」）与阁楼桌面自由摆放/电脑切换；衣橱解锁第 4 套「圣诞欢聚毛衣」；**海风冬圃追加 2 款圣诞限定花卉**（绒星一品红、星夜槲寄生） | 户外圣诞大树与屋檐彩灯仍在施工中，尚未完全点亮 |
| **第三波 · 圣诞盛装** | 圣诞前夜完工 | `ILAND_SEASON=christmas`<br>（零代码改配置切换） | 小矮人完工撤场；全岛与六大子场景圣诞大树、屋檐彩灯、岸线圣诞盛装全面点亮 | 全功能全盛装开放 |

---

## 执行命令速查（仅在确认上线日执行）

> 执行第一波前，先将 `feat/phase3-winter-christmas` 合并至 `main` 并推送至 GitHub。

### 第一波：发布代码并进入纯冬态（含 Donut 技能同步）
```powershell
powershell -ExecutionPolicy Bypass -File D:\OpenClaw\I-land\scripts\publish_cloud.ps1 -Season winter -WaitForIdle
```

### 第二波：开启全岛小矮人装修队 + 共享仓库/快递/全屋装修 + 圣诞装
- 若期间新增了新家具/代码改动，直接走完整发布并切阶段：
  ```powershell
  powershell -ExecutionPolicy Bypass -File D:\OpenClaw\I-land\scripts\publish_cloud.ps1 -Season winter_prep -WaitForIdle
  ```
- 若无代码改动，仅切换阶段即可（约 2 秒平滑重启，保留在线守卫）：
  ```powershell
  powershell -ExecutionPolicy Bypass -File D:\OpenClaw\I-land\scripts\switch_cloud_stage.ps1 -Season winter_prep -WaitForIdle
  ```

### 第三波：圣诞前夜一键完工亮灯盛装
```powershell
powershell -ExecutionPolicy Bypass -File D:\OpenClaw\I-land\scripts\switch_cloud_stage.ps1 -Season christmas -WaitForIdle
```

---

## 本地三波验收方式（无需动线上）

本地启动预览服或直接通过 URL 参数切换验收三波效果：
- 第一波纯冬态：`ILAND_SEASON=winter`（或开发预览加 `?season=winter`）
- 第二波圣诞筹备：`ILAND_SEASON=winter_prep`（或 `?season=winter_prep`）
- 第三波圣诞盛装：`ILAND_SEASON=christmas`（或 `?season=christmas`）

## Donut 伴侣接口契约说明

- `GET /api/agent/digest` 已同步返回 `island.features`（`decor_enabled` / `christmas_outfit_enabled` / `unlocked_outfits`）、`wardrobe.unlocked_outfits` 与 `warehouse.enabled`。
- `publish_cloud.ps1` 会自动运行 `scripts/sync_openclaw_skills.py` 将更新后的 `openclaw-skills/iland-companion/` 同步至云端小熊与她的 Donut 工作区（无损保留 `USER-RULES`）。
