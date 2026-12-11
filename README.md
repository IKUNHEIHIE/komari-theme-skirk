# Skirk · Komari 液态玻璃主题

以《原神》丝柯克为主题的 Komari 监控前端。采用 **Liquid Glass** 材质（真实 SVG 折射、双层高光边、弹簧动效）与冰蓝色视觉系统，支持浅色 / 深色模式。

- 在线演示：https://server.wentian.org/
- GitHub Pages 预览：https://ikunheihie.github.io/komari-theme-skirk/
- 适用：Komari 1.6.x（主题机制要求 server ≥ 1.0.5；managed 配置）

## 特性

- **Liquid Glass 组件**：顶部栏、搜索框、分段筛选、卡片、按钮、面板全部使用
  [`jcm-developer/liquid-glass-components`](https://github.com/jcm-developer/liquid-glass-components)（MIT，零依赖）
- **按 playground 参数定制的玻璃材质**：
  `Refraction 120 · Bezel 20px · Frost 4px · Tint 0.08 · Specular rim 1.00 · Chromatic edge 0.45`
- 服务器总览：在线节点、平均 CPU、实时网络速率（上下行）、累计流量（上下行分开）
- 服务器卡片：CPU / 内存 / 磁盘平滑进度动画、实时速率、运行时间、鼠标跟随玻璃光泽
- 详情页：概览卡、实时资源、系统信息、CPU 趋势
- 丝柯克壁纸背景 + 角色立绘 + 可切换角色小人
- 实时数据：WebSocket `/api/clients`（2s），断线重连；无后端时自动演示模式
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
│       ├── app.js             # 数据 / WebSocket / 渲染 / 路由
│       ├── liquid-glass/      # Liquid Glass 组件库（tokens + 组件 + JS）
│       └── *.jpg|png|svg      # 壁纸、立绘、小人、logo
└── design-system/             # 设计系统参考（MASTER / tokens / preview）
```

## 安装到 Komari

1. 将本目录打包（zip 根目录包含 `komari-theme.json` 与 `dist/`）。
2. 在 Komari 后台「主题」上传 zip，或在服务器将 zip 解压到 `<数据目录>/theme/Skirk/`。
3. 后台启用 `Skirk` 主题。

> 主题名：`Skirk` · 版本：`4.1.4`

## 本地预览

```bash
cd dist
python3 -m http.server 8123
# 打开 http://127.0.0.1:8123/ —— 无后端时自动使用演示数据
```

## 第三方组件

- [Liquid Glass Components](https://github.com/jcm-developer/liquid-glass-components) v2.1.0 · MIT
  - 使用其 `tokens.css`、`glass-surface/card/button/toolbar/search/segmented` 组件与 `liquid-glass.js`。
- 字体：Alimama FangYuanTi VF（阿里妈妈方圆体，`dist/assets/fonts/alimama.woff2`，与 boxmoe.com 同款；版权归阿里巴巴 / 原作者，商用请确认授权）。

## 版权

- 代码：MIT（见 `LICENSE`）。
- 角色图片 / 壁纸：版权归原作者所有，仅作个人学习与主题自用，请勿商用或再分发。
- 本项目与 Apple Inc.、米哈游 / HoYoverse 无关联。