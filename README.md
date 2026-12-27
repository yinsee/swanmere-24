# 第二十四小时

**在线玩：** https://yinsee.github.io/swanmere-24/ （电脑版 Chrome，请戴耳机）

**警告：** 游戏有强烈闪光和突然的惊吓。如果你有光敏性癫痫或心脏病，请不要玩。

第一人称恐怖游戏。它用 WebGL (three.js) 运行，使用 `scene (1).json` 的房子模型。

    npm install
    npm start          # 然后用 Chrome 打开 http://localhost:5173

| 命令 | 作用 |
|---|---|
| `npm run bake` | 用 `source/scene.json.gz` 重新生成 `assets/`（原始模型不在仓库里） |
| `npm test` | 检查锁链、房间和寻路 |
| `node test/smoke.mjs` | 用真实键盘和鼠标检查游戏 |
| `node test/ending.mjs` | 检查开门逃走和 24:00 失败 |
| `node test/bot.mjs` | 机器人玩完三个难度 (无敌)。`MORTAL=1` 关闭无敌 |
| `node test/perf.mjs` | 测量帧率 |

玩家必须在 24:00 之前找到大门钥匙，打开大门逃走。到了 24:00 还没有逃出，就输。1 分钟 = 1 小时。

规则和数值在 `src/config.js`。网址加 `?seed=7` 固定布局，加 `?dev` 显示帧率。地图只画出玩家去过的房间。

`vendor/three/` 是 three.js 0.188.0 (MIT) 的副本，GitHub Pages 需要它。

首层和地下层没有别的出口：唯一的出口是大门。去地下层要坐电梯。二楼的玻璃门可以打开，外面是环绕全屋的阳台。

标题的毛笔字来自 Zhi Mang Xing 字体 (SIL OFL 1.1，见 `vendor/fonts/OFL.txt`)。
