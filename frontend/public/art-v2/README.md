# I-land ART v2 assets

Version: `art-v2.1.0` · Visual round 02 · Prepared 2026-11-07.

The authoritative integration interface is `manifest.json`. All actor frames are native 32×32 pixels with a 24px visible standing height and a fixed foot anchor `(16,29)`, origin `(0.5,0.90625)`. Keep sprite scale 1 and use the same integer camera zoom across scenes.

The two JSON hash atlases and individual PNG files are equivalent sources. `characters-pixels.json` reconstructs the same frames for the existing makeTexture and DOM portrait pipelines. This package contains 56 actor frames and 42 day/night furniture frames. No preview/demo actor layer is baked into home resources.

Left/right in `lean-left` and `lean-right` mean the visual direction of leaning, not a seat identifier. Seat 0 leans right; seat 1 leans left. All head pixels are shared between idle, walking, seated and leaning poses in the same direction. Reduced-motion frame mappings are supplied.

TV screen, window view, fireplace animation and sofa foreground are separate. Day/night furniture is already lit; avoid applying the same ambient tint twice. Furniture footprints, seat anchors and stand points are proposals for the integrator to validate in the game. Asset preparation does not certify runtime collisions, room presence, network behavior or mobile usability.

Editable sources and integration notes live in `docs/planning/designs/art-02/`. The frozen version, file list, interfaces and evidence live in `docs/planning/evaluations/visual-round-02/art/READY.json`. Per the user's 2026-11-07 instruction, no delivery checksums are generated. After READY, the HOME-02 integrator owns further changes and versioning.

## HOME-02 运行布局（2026-11-07 接入）

`home-room.tmj` 是 20×15、16px tile 的 Tiled 地图。图像层提供白天编辑预览，`atlasFrame` / `depth` 属性由运行时用于同一图集的日夜分层；动态炉火、电视节目和真实人物仍由场景绘制。

`walkable`、`walls`、`furniture`、`interaction-bounds`、`anchors` 五个对象层分别保存地板范围、墙体、脚底占地、视觉点击区和门/坐席/起身/动态内容锚点。对象层默认隐藏只影响编辑预览，不关闭碰撞或交互。`src/interior/layout.ts` 在构建时直接读取此地图，禁止再维护第二套坐标常量；编辑后重新构建。

本地图沿用联合验收后的坐标，并已用 Phaser 自带 Tiled 对象/图像解析器与运行时读取结果核对；没有在 Tiled 桌面应用中进行额外手工验收。主岛 Tiled 地图仍属后续工作。

## 2026-11-30 美术资产统一化升级（阶段一 + 阶段二 + 阶段 2.5B–2.5E · 184 PNGs 零冗余）

全库已完成全岛 6 大场景像素规格统一与零引用清理（共 **184 张** 静态 PNG，全部强制 `0` 半透明像素、`0` `#000000` 纯黑、`0` `#4a3b55` 遗留紫灰、`1:1` 整数像素网格，且树根与地面道具底部零焊死绿草以兼容后续节日雪地换肤）：

- `art-v2/` (4 PNGs): `characters-atlas.png`、`home-atlas.png`（2.5C 已瘦身为 `512×304` 21 帧纯日光中性图集并暖化橡木描边）、`ancient-oak-trunk.png`、`ancient-oak-canopy.png`
- `art-v2/characters/` (2 PNGs): DOM 角色静帧 `bear-idle-down.png`、`her-idle-down.png`（已清理 54 张未引用散图与旧 JSON）
- `art-v2/home/` (19 PNGs): `home-room.tmj` 引用的 14 层暖化日间底图（含 4×4 Bayer 海景窗 `window-view-day.png`）+ 阶段 2.5C 新增 5 件 16-bit 独立灯饰与家具 PNG（`wall-calendar`、`attic-ladder`、`wall-sconce`、`table-candle`、`fairy-string`）
- `art-v2/ui/` (17 PNGs): 雕花橡木与羊皮纸 9-slice 框体、按钮、槽位、牌匾，100% 绑定 `tokens.css` `--theme-*` 令牌
- `art-v2/ui/icons/` (60 PNGs): 全岛唯一统一的 `16×16` `PixelIcon` 像素图标库（覆盖 HUD、花圃、18 枚纪念日贴纸、6 枚天气章与 12 枚心情表情章，统一 `#59301b` 暖橡木描边）
- `art-v2/ceremony/` (16 PNGs): 时间胶囊埋藏/掘出仪式 V2（双层树根壤土 + 4 龄期铜盒 + 信/相框/锁 + 3 地面标记）
- `art-v2/props/` (8 PNGs): 主岛签名道具（`mailbox`、`mailbox-unread`、`bench`、`lantern`、`bottle`、`seaside-waymark`、`seaside-cushion`、`seaside-shell`）
- `art-v2/trees/` (4 PNGs): 18 棵主岛普通橡树与橄榄树 `64×72` 同画布双层 PNG（`oak-trunk/canopy`、`olive-trunk/canopy`）
- `art-v2/grove/` (5 PNGs): 《古树荫下》近景古树双层特写（`grove-oak-trunk/canopy`）+ 手工编织野餐地毯（`grove-mat`）+ 树桩清茶（`grove-tea-stump`）+ 玻璃罐灯（`grove-jar-lantern`）
- `art-v2/login/` (4 PNGs): 登录页 `16-bit` 暖阳（`sun`）与 3 款 1:1 蓬松像素云（`cloud-big/med/small`）
- `art-v2/seaside/` (12 PNGs): 看海场景 `16-bit` 雕花橡木露台+毯垫（`seaside-deck`）、漂流木柱（`seaside-post`）、黄铜马灯日/夜双态（`seaside-lantern-{day,lit}`）、热茶杯（`seaside-cups`）、藤编野餐篮（`seaside-basket`）、礁岸海星/扇贝/卵石、大小双款滨海芦苇簇与玉白满月（`seaside-moon`）
- `art-v2/garden/` (26 PNGs + 1 JSON): 海风花圃 74 帧 16-bit 纤细花卉与 3 色原生 1:1 双帧蝴蝶图集（`garden-flowers-atlas.{png,json}`）、16 张 React 弹窗直用盛开/星光花 PNG（`garden/flowers/*.png`）、以及 9 件 1px 暖边园艺道具与海风绣球灌木（`garden-pergola`、`garden-workbench`、`garden-bouquet-table`、`garden-basket-ribbon`、`garden-pots`、`garden-barrel`、`garden-hydrangea-{blue,pink,cream}`）
- `art-v2/study/` (7 PNGs + 1 JSON): 星光阁楼书房 6 件雕花暖橡木大件 PNG（`study-rug`、`study-hatch`、`study-bookshelf`、`study-clock`、`study-desk`、`study-window-frame`）+ 20 帧动态状态道具图集（`study-props-atlas.{png,json}`，含 3 态银行家台灯、开合手账本、签名茶杯与热气、瓷瓶玫瑰、4 帧呼吸小橘猫、空椅/前层椅背；壁灯直接复用 1F `home/wall-sconce.png`）
- `art-v2/characters*` & `home/home-wardrobe.png` (Phase 3A): 4 套 56 帧角色穿搭图集（`default`/`summer_cat`/`winter`/`christmas`）+ 8 张 `32x32` HUD 头像 + 客厅玄关衣帽架 `home-wardrobe.png`
- `art-v2/home/{home-warehouse-chest,parcel-kraft-red,parcel-pine-gold,decor-*}.png` (Phase 3B, 13 PNGs): 客厅雕花橡木共享储物箱、2 款圣诞快递盒与首批 10 款客厅圣诞自由摆放装饰（星光圣诞松树、缎带礼盒堆、暖光木雕驯鹿、胡桃夹子卫兵、姜饼小屋茶几、雪花水晶球座、拐杖糖松枝篮、冬日格子门垫、冬青铃铛花环、壁炉圣诞袜挂饰）
- `art-v2/winter/*.png` (Phase 3C + 3D + 3E, 40 PNGs + 1 JSON): 凛冬初雪主岛 10 件覆雪精灵 + 阶段 3D 建筑小矮人 24 帧装修队图集（`decorator-crew-atlas.{png,json}`）+ 5 件独立 16-bit 建筑彩灯松枝 PNG + 13 件环岛温润提灯/雪球暖烛灯/微灯冬青丛与户外圣诞布景 PNG + 阶段 3E 六大子场景 11 件冬日与圣诞协同 PNG（古树近景覆雪干/冠/冬日格纹毛毯/星光吊饰、海边冬日绒毯露台/霜雪芦苇双款、花圃覆雪花棚/圣诞松枝彩灯/霜雪冬青灌木、阁楼窗檐松枝灯饰）
- `art-v2/home/*-winter-hearth.png` & `decor-desk-*.png` & `art-v2/study/*-winter-hearth.png` & `study-laptop-*.png` (Phase 3F, 16 PNGs): 双人小屋（1F 客厅 + 2F 阁楼）首套「暖冬壁炉绒红」可更换大件家具（沙发底/前、红砖壁炉、奶油松绿电视柜、圣诞格纹地毯、奶油松木双人书桌、绯红绒垫书桌椅空/前、雪花阁楼大毯）、阁楼书桌 4 款桌面专属摆件（迷你松树、肉桂双烛、雪屋八音盒、热可可托盘）及 3 帧像素笔记本电脑（合盖 + 专注亮屏双帧）
- `art-v2/ui/icons/{christmas-tree,holly,bell,candy-cane}.png` (Phase 3G, 4 PNGs): `16×16` 挂历与圣诞倒计时专属像素贴纸图标（圣诞树、冬青叶、铃铛、拐杖糖）
- `art-v2/garden/garden-winter-flowers-atlas.{png,json}` + `art-v2/garden/flowers/{snowdrop,camellia,wintersweet,winterberry,strawberry,chestnut,poinsettia,mistletoe}{,-star}.png` (Phase 3I, 1 atlas 64 frames + 16 icons): 海风冬圃 8 款冬季季节花果（第一波纯冬令 4 花 2 果 + 第二波圣诞限定 2 花），含花床含苞/盛开/双人星光、花瓶插花与主岛缩微花床全形态
- `art-v2/winter/anniv180-banner.png` (`88×48`) + `art-v2/home/anniv180-cake-{0,1}.png` (`66×64`, 2 帧烛火) + `art-v2/home/decor-desk-anniv180-plush.png` (`20×18`) (Phase 3J · 180 天半年初雪纪念日): 主岛 180 DAYS 雕花橡木横幅牌楼、客厅壁炉前 2.5:1 俯斜透视雷霆大圆桌三层草莓奶油大蛋糕、阁楼书桌专属「小熊与黑猫」情侣毛绒玩偶礼物
