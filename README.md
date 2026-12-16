# Skirk 5.1.0 · 星渊

以《原神》丝柯克为主题的 Komari 监控前端。采用 **Liquid Glass** 材质（真实 SVG 折射、双层高光边、弹簧动效）与冰蓝色视觉系统，支持按当地时间自动切换的四种外观。

- 在线演示：https://server.wentian.org/
- GitHub Pages 预览：https://ikunheihie.github.io/komari-theme-skirk/
- 适用：Komari 1.6.x（主题机制要求 server ≥ 1.0.5；managed 配置）

## 星渊 5.1.0 的使用说明

首次使用 5.1 时默认跟随设备当地时间，不请求定位权限。右上角的外观菜单可以固定一种配色，选择「跟随当地时间」可恢复自动切换。选择保存在当前浏览器。

| 当地时间 | 外观 |
| --- | --- |
| 05:00–08:59 | 晨曦 · 冰蓝 |
| 09:00–16:59 | 白昼 · 浅蓝 |
| 17:00–19:59 | 晚霞 · 淡紫 |
| 20:00–次日 04:59 | 星夜 · 深蓝 |

鼠标悬停或键盘聚焦看板娘可收到分时问候。90 秒没有操作时她会打盹，操作页面即可唤醒。监控数据连续更新时，单台节点恢复也会触发提示。首次连接和重新连接以首帧为基准。减少动态效果时停用晃动、打盹和跳跃。

点击分组或状态标签，或在对应的筛选栏上左右滑动，即可切换分组或状态。卡片区默认滑动切换状态，使用分组栏后改为切换分组，再点状态栏即可切回。短距离拖动松开后回弹，开启减少动态效果时直接切换。

按状态、分组或关键词筛选时，保留仍然匹配的卡片和玻璃效果，只增删筛选结果有变化的卡片。

服务器卡片在圆角和边缘加强折射，鼠标移过时高光随之移动。浅色模式下背景图更清晰。

总览、资源统计和网络监控共用四张汇总卡。切换时保留搜索和筛选条件，页面高度允许时保留滚动位置。开启减少动态效果后直接切换内容。

- 从悬浮导航进入总览、[资源统计](https://server.wentian.org/#stats)和[网络监控](https://server.wentian.org/#network)。选中节点名称可查看详情。
- 统计与网络曲线只使用本次访问收到的最近 90 个采样。平均值按有相应上报值的在线节点计算。累计流量为当前在线节点的上报值之和。
- 剩余价值按节点价格乘以剩余天数再除以计费周期天数估算。缺少日期或周期时显示横线。
- 点击看板娘查看在线概况、换表情或回到顶部。拖动可改变停靠位置，位置仅保存在本浏览器。
- 海报默认每 18 秒切换，支持手动切换和暂停。系统要求减少动态效果时默认暂停。
- 当前版本的代码、图片和玻璃组件在 `dist/assets/starfall-5.1.0/`。旧版文件用于兼容缓存中的页面。

## 特性

- 采用 liquidglass.dev 的玻璃折射引擎与小说站同款弹簧按钮，适配可换行的分组筛选和实时更新的监控卡片。
- 仅在视口附近启用镜片，支持减少动态效果、减少透明度与高对比度。
- 服务器总览：在线节点、平均 CPU、实时网络速率（上下行）、累计流量（上下行分开）
- 服务器卡片：CPU / 内存 / 磁盘平滑进度动画、实时速率、运行时间、鼠标跟随玻璃光泽
- 详情页：概览卡、实时资源、系统信息、CPU 趋势
- 丝柯克壁纸背景 + 角色立绘 + 可切换角色小人
- 实时数据：WebSocket `/api/clients`（2s），断线重连；仅 localhost 和回环地址允许使用示例数据
- **字体**：阿里妈妈方圆体 VF（内置 `alimama.woff2`，与 boxmoe.com 同款）
- 无障碍：`prefers-reduced-motion` / `prefers-reduced-transparency` / 高对比度回退

## 目录结构

```
.
├── komari-theme.json          # 主题元数据与配置 schema
├── preview.png                # 主题预览图
├── dist/
│   ├── index.html             # Komari 主题入口（保留 title/meta 占位符）
│   └── assets/
│       ├── app.css            # 主题视觉系统
│       ├── app.js             # 4.2 兼容入口
│       ├── liquid-glass/      # 原主题的 CSS 布局和回退样式
│       ├── starfall-5.1.0/    # 主程序、主题样式、折射组件和许可证
│       └── *.jpg|png|svg      # 壁纸、立绘、小人、logo
└── LICENSE
```

## 安装到 Komari

1. 将本目录打包（zip 根目录包含 `komari-theme.json` 与 `dist/`）。
2. 在 Komari 后台「主题」上传 zip，或在服务器将 zip 解压到 `<数据目录>/theme/Skirk/`。
3. 后台启用 `Skirk` 主题。

> 主题名：`Skirk` · 版本：`5.1.0`

## 本地预览

```bash
cd dist
python3 -m http.server 8123
# 打开 http://127.0.0.1:8123/ —— 无后端时自动使用演示数据
```

## 第三方组件

- [flag-icons](https://github.com/lipis/flag-icons) v7.8.0 · MIT，地区图标和许可文件位于 `dist/assets/starfall-5.1.0/flags/`。
- [Liquid Glass Components](https://github.com/jcm-developer/liquid-glass-components) v2.1.0 · MIT
  - 使用其 `tokens.css`、`glass-surface/card/button/toolbar/search/segmented` 组件样式。
- [Liquid Glass](https://liquidglass.dev/) v1.0.0 · gentpan · MIT，见 `dist/assets/starfall-5.1.0/LICENSE.txt`。
- 字体：Alimama FangYuanTi VF（阿里妈妈方圆体，`dist/assets/fonts/alimama.woff2`，与 boxmoe.com 同款；版权归阿里巴巴 / 原作者，商用请确认授权）。

## 版权

- 代码：MIT（见 `LICENSE`）。
- 角色图片 / 壁纸：版权归原作者所有，仅作个人学习与主题自用，请勿商用或再分发。
- 本项目与 Apple Inc.、米哈游 / HoYoverse 无关联。