# 丝柯克 · 星渊安装与设置

Skirk 是 Komari 监控面板的非营利社区主题，采用 managed 主题设置。可先在[演示站](https://ikunheihie.github.io/komari-theme-skirk/)查看桌面和手机效果。演示站仅显示模拟数据。

## 安装与升级

1. 从[项目发布页](https://github.com/IKUNHEIHIE/komari-theme-skirk/releases)下载主题附件。5.3 起文件名为 `Skirk.zip`。解压后第一层应能看到 `komari-theme.json` 和 `dist/`。
2. 升级已有的 Skirk 时先保存旧安装包和后台主题设置。主题短名称保持为 `Skirk`。
3. 在 Komari 后台「设置 → 主题」上传原始 ZIP 并启用「丝柯克 · 星渊」。打开首页，核对节点和在线数量是否与后台相符。
4. 如需回退，在后台切回原主题或重新导入先前版本并恢复设置。

校验下载文件时，将安装包和同一版本的校验文件放在同一目录。Linux 可运行 `sha256sum -c Skirk.zip.sha256`，Windows PowerShell 可运行 `Get-FileHash .\Skirk.zip -Algorithm SHA256` 并比对摘要。

## 使用

- 右上角可固定晨曦、白昼、晚霞或星夜。选择「跟随当地时间」恢复自动切换。设置和看板娘位置只保存在当前浏览器。
- 可按分组、在线状态和关键词筛选节点。按 `/` 聚焦搜索，点击节点名称进入详情。CPU 曲线、背景开关、模糊和遮罩可以在主题设置里调整。
- 实时数据每 2 秒请求一次。离开标签页后连接暂停，返回后重新连接。趋势仅覆盖本次访问的采样，缺失时段会留空。
- 详情页的剩余价值为估算值，按价格、计费周期和剩余时间计算。缺少有效数据时显示横线。
- 对动画敏感时，可启用系统的减少动态效果选项，轮播默认暂停，筛选直接切换。

## 常见问题

- **上传失败**　检查 ZIP 根目录，排除 GitHub 的 Source code 源码包以及额外嵌套目录。
- **没有实时读数**　确认已启用正式主题，反向代理可访问 `/api/public`、`/api/nodes` 并允许 `/api/clients` 的 WebSocket 升级。不要缓存这些接口。
- **升级后资源缺失**　让入口 HTML 每次重新验证。手动部署时先上传带指纹的新资源目录，再替换入口，为尚未关闭的旧页面保留旧版资源。
- **玻璃效果较弱**　浏览器能力、设备性能、节省流量、高对比度与减少透明度设置会影响折射效果。

项目主页为 [IKUNHEIHIE/komari-theme-skirk](https://github.com/IKUNHEIHIE/komari-theme-skirk)。包内代码与第三方素材的使用条件见 LICENSE 和 THIRD_PARTY.md。
