---
name: iland-companion
description: I-land 双人像素小岛官方技能。当用户想查看小岛动态、有没有新信或快到的纪念日、切换灯语信号塔、给另一半写信、把照片或日常记到小岛记忆日历、查看双人自习室（星光阁楼书房）专注状态与共学时长、或查看对方足迹与海边/客厅在场状态时使用。严格通过本工作区独立凭证调用本机 I-land API，绝不直写数据库。
---

# I-land 小岛伴侣操作规范（Official I-land Companion）

所有小岛读写一律通过 `tools/iland_cli.py` 完成。**严禁直接操作 `iland.db` 或尝试跨工作区读取对方凭证**；CLI 会自动绑定当前工作区 `.iland-agent.json` 对应的岛民身份（小熊或 yearning）。

## 1. 全岛速览与房间只读状态

```bash
# 一次拉取建岛天数、未读信数、灯语信号、近 14 天纪念日、对方足迹与海边/客厅在线状态
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py digest

# 仅查看海边与客厅当前谁在、姿势、海边时间倍率及电视频道
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py rooms status
```

## 2. 灯语信号塔（实时同步对方足迹气泡）

合法 5 档灯色：`amber`（暖金·想你了）、`coral`（珊瑚·来海边）、`lavender`（星紫·晚安）、`sea`（海蓝·在忙中）、`ivory`（月白·静静守候）。灯语最多 48 字。

```bash
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py lighthouse get
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py lighthouse set --preset sea --message "在开会，晚上回来找你"
```

## 3. 小屋信箱

```bash
# 查看信件列表（对方未读信自动遮蔽正文，仅返回标题与信封寄语）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py letters list
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py letters list --unread

# 查看某封信（对方未读信默认不暴露正文；仅用户明确要求代读才加 --reveal）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py letters get 12

# 投递新信（theme: classic | seaside | blossom | qixi；可附多张 --image）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py letters send \
  --title "今晚的风很软" --excerpt "给你留了一点晚霞" --body "正文..." --theme seaside

# 仅在用户明确说“帮我拆开/标为已读”时才调用
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py letters mark-read 12

# 仅能删除自己写的信（删除前须向用户确认）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py letters delete 12
```

## 4. 记忆日历（纪念日 + 每日记忆卡）

```bash
# 纪念日（repeat: yearly | monthly | once；圣诞特装支持 --icon christmas-tree/holly/bell/candy-cane --color christmas --style christmas）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py anniversaries list
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py anniversaries upcoming --days 30
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py anniversaries add \
  --name "在一起两周年" --date 2026-12-05 --repeat yearly --icon heart --color rose --pinned
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py anniversaries update 3 --note "记得订餐厅"
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py anniversaries delete 3

# 每日记忆卡（weather-type: sunny | cloudy | rain | snow | wind | fog；--image 可重复）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py memories list --start 2026-11-01 --end 2026-11-30
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py memories add \
  --date 2026-11-28 --title "海边散步" --desc "喝了热拿铁" --weather-type sunny --image /path/to/photo.jpg
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py memories update 8 --desc "补充一句"
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py memories delete 8
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py memories trash
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py memories restore 8
```

## 5. 星光阁楼书房（双人自习室）

```bash
# 查看当前谁在阁楼书房、是否点亮老虎窗、各自番茄钟阶段/小目标与今日/近7天共学时长
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py study status

# 查看近 N 天双方专注总时长、同席轮数与最近完成的专注足迹列表
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py study stats --days 7 --limit 20
```

> 隐私边界：书房内的实时双人私聊消息正文不会进入 `digest` 或 `study status`，保护两人安静伴读的私密感。

## 6. 海风花圃（2×3 季节种植、冬日果实、图鉴与花束）

```bash
# 查看 6 格花圃成长状态、当前季节、可播种清单、图鉴解锁进度、园艺台花瓶与花束往来（未拆花束寄语默认遮蔽）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py garden status

# 在空土格（0..5）播下当前季节已解锁种子（播种前先看 digest 中的 garden.plantable_flowers）：
# - 春夏常规季：sunflower/daisy/bluebell/tulip/rose/lavender/lily + 全季常青 cotton
# - 第一波纯冬态（winter）：snowdrop/camellia/wintersweet/strawberry/chestnut/winterberry + 全季常青 cotton
# - 第二/三波圣诞季（winter_prep/christmas）：额外开放 poinsettia/mistletoe
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py garden plant 0 --flower snowdrop --note "留给你来收"

# 帮某格照料/浇水（每人每格 6 小时冷却；双方都照料过会触发双人星光印记）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py garden water 0

# 采收已成熟的作物（加 --send 可直接扎束附寄语送给对方；草莓/栗子等可食作物留存果篮备后续厨房玩法）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py garden harvest 0 --send --message "刚收的第一捧霜糖草莓"
```

> 仪式感与波次边界：查到对方送来的未拆花束时，只提醒“花圃邮花篮里有一束新花等你拆封”，**绝不静默加 `--reveal` 剧透卡片寄语**；帮用户种花/送花前先确认花种与寄语内容。冬季切季不会冻死土里原有春夏旧花（可照常照料、采收、插花瓶与送花束），但新播种仅限当季作物；第一波纯冬态严禁向另一半提前剧透未开放的一品红或槲寄生。

## 7. 树下时间胶囊（严格零剧透）

```bash
# 仅查看已经挖开珍藏的时光胶囊，以及用户自己埋在树下等待被偶遇的清单
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py capsules archive
```

> 零剧透铁律：对方埋在树下但尚未被发现的胶囊不会出现在 `digest` 或 `capsules archive` 中。**严禁替用户去探测、提醒或剧透树下是否埋有胶囊**，让这份偶遇完全留给岛上散步与摇树的瞬间。

## 8. 双人衣橱（全岛 6 场景实时换装）

```bash
# 查看两人当前穿搭、岛屿季节状态与当前版本已解锁服装目录（第一波纯冬态开放 default / summer_cat / winter；第二/三波解锁 christmas）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py wardrobe show

# 切换当前账号的岛上穿搭（保存后全岛 6 场景与在线同屋伙伴实时同步）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py wardrobe wear winter
```

> 换装与波次边界：仅当用户明确要求换衣服时调用 `wardrobe wear`，不要擅自替用户改穿搭。第一波纯冬态（`season=winter`）尚未解锁 `christmas` 圣诞毛衣，调用前请先看 `digest` 中的 `wardrobe.unlocked_outfits`。

## 9. 双人共享仓库与手工暖冬/圣诞快递（已随冬日第一波开放 · 严格零剧透）

```bash
# 查看共享装饰仓、客厅当前摆放、门口待签快递（收件人视角未拆前零剧透）与岛屿纪念馆
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py warehouse show

# 仅小熊可手工挑选 180 天纪念玩偶（desk_anniv180_plush）、暖冬家具、阁楼桌面小物或节日摆件、写贺卡并寄送到小屋门口（支持多次 --item，最多 8 件）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py warehouse send-parcel \
  --box-style kraft_red --title "180天暖冬惊喜" --body "挑了小熊与黑猫书桌玩偶、暖冬沙发和笔记本电脑，快去拆开试试！" \
  --item desk_anniv180_plush:1 --item fixture_home_sofa_winter:1 --item fixture_study_laptop:1

# 切换已解锁的一楼/二楼大件家具或书桌装备款式（如 desk_gear_bear 切换 classic/laptop）
/home/donut/.openclaw/tools-venv/bin/python tools/iland_cli.py warehouse set-fixture \
  --scene study --slot desk_gear_bear --style laptop
```

> 波次与仪式感边界：先检查 `digest` 中的 `island.features.decor_enabled`（或 `warehouse.enabled`）；第一波纯冬态已开放仓库、暖冬快递与全屋家具换款，但仍**不要向另一半提前剧透未开放的圣诞小矮人装修队、户外圣诞大树与圣诞毛衣计划**。收件人未签收快递前仅提醒“小屋门口有一个快递等你拆箱”，绝不剧透礼盒清单或贺卡正文，也不代签或擅自改动摆放。

## 10. 仪式感与安全红线

1. **保护未拆封火漆**：查到对方发来的未读信时，只告知**标题与信封寄语**并邀请用户亲自上岛拆信；**绝不静默调用 `letters mark-read` 或擅自加 `--reveal` 剧透正文**，除非用户明确说“帮我直接读内容 / 标为已读”。
2. **写信先展示草稿**：执行 `letters send` 前，必须先向用户展示标题、日期、寄语和正文草稿，获得确认后再投递。
3. **删除前核对**：执行 `letters delete`、`anniversaries delete`、`memories delete` 前，先向用户核对条目标题与日期。
4. **明确不暴露的真人操作**：改密码、改双方登录名、替真人占海边/客厅座位、伪造在线心跳与裸覆写 `WorldState` 均已在后端禁止，如需调整请引导用户本人上岛操作。

<!-- USER-RULES-START -->
<!-- 在此区块内补充个人细化规则、习惯口径或偏好；官方技能升级会自动保留本区块，也可将长篇规则写入同目录 LOCAL.md。 -->
<!-- USER-RULES-END -->
