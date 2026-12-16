<div align="center">

# 丝柯克 · 星渊

**Skirk · A liquid glass theme for Komari**

[在线体验](https://ikunheihie.github.io/komari-theme-skirk/)　·　[下载安装包](https://github.com/IKUNHEIHIE/komari-theme-skirk/releases/latest)　·　[安装与设置](INSTALL.md)　·　[版本记录](CHANGELOG.md)

</div>

![晚霞模式下的 Skirk 总览，包含实时速率、节点资源和看板娘](preview.png)

在一页里看清哪些节点离线、哪台机器负载升高、流量去了哪里。点节点名称进入详情，返回时保留搜索词和筛选条件。想先试试手感，可以打开[演示站](https://ikunheihie.github.io/komari-theme-skirk/)，页面使用八台模拟节点，截图也来自这套示例数据。

## 安装

1. 在 [Releases](https://github.com/IKUNHEIHIE/komari-theme-skirk/releases) 选择正式版本，下载附件中的主题 ZIP。GitHub 自动生成的 Source code 是开发源码。
2. 在 Komari 后台进入「设置 → 主题」，上传 ZIP，启用「丝柯克 · 星渊」。
3. 右上角可选择外观。后台主题设置可以调整壁纸、模糊、遮罩和 CPU 曲线。

5.3 起发布附件统一命名为 `Skirk.zip`。本地打包文件名带版本号，两者内容相同。升级前请备份原主题及配置。[查看安装、升级与排错说明](INSTALL.md)

## 一天里的四种颜色

默认按浏览器当地时间切换，不读取位置。手动固定的配色会保存在当前浏览器中。

| 晨曦 · 05:00–08:59 | 白昼 · 09:00–16:59 |
| :---: | :---: |
| ![晨曦，浅青与暖白](screenshots/dawn.jpg) | ![白昼，冰蓝玻璃](screenshots/day.jpg) |
| **晚霞 · 17:00–19:59** | **星夜 · 20:00–04:59** |
| ![晚霞，粉紫渐变](screenshots/dusk.jpg) | ![星夜，深蓝玻璃](screenshots/night.jpg) |

## 手机上也能单手操作

| 总览 | 统计 | 网络 |
| :---: | :---: | :---: |
| ![手机总览和筛选栏](screenshots/mobile-list.jpg) | ![手机资源统计](screenshots/mobile-stats.jpg) | ![手机网络监控](screenshots/mobile-network.jpg) |

- **滑动筛选**　在分组栏或状态栏上左右滑动。卡片区跟随最近一次操作的筛选栏，短距离滑动松手可回弹。
- **查看趋势**　切换到统计或网络页会保留顶部汇总卡片。趋势图显示本次访问最近 90 个采样，节点详情显示最近 40 个 CPU 采样。
- **看板娘**　点击可查看在线概况、换表情或回到顶部。拖动可重新停靠。她会在连续采样中提醒节点状态变化，重连时先建立新的比较基准。
- **按需渲染**　视口附近启用折射，远处的节点保留最新数据。切到后台暂停实时连接，回到前台重新取数。支持减少动态效果和高对比度。

## 开发与构建

使用 Node.js 24、npm、Python 3 和 Chromium。浏览器测试使用本地模拟接口。

```bash
npm ci
npx playwright install --with-deps chromium
npm test
npm run package
```

- 修改 `src/` 后运行 `npm run build`，提交源码及生成的 `dist/` 和 `docs/`。生产和演示共用脚本、样式与素材。
- `npm run screenshots` 使用演示数据更新封面和截图。已有 Chromium 时可用 `CHROME_PATH` 指定路径。
- `npm run package` 生成可安装的 ZIP 和 SHA-256 校验文件。详细步骤见[发布说明](RELEASING.md)。
- 使用 Nginx 反向代理时，可参考[带指纹资源的缓存示例](deploy/skirk-cache.conf)。

## 许可与署名

由 [IKUNHEIHIE](https://github.com/IKUNHEIHIE) 维护。项目代码沿用 [MIT 许可](LICENSE)，保留 CodeArts 的原始版权声明。角色插画、壁纸与看板娘仅用于非营利展示，不随代码取得 MIT 授权。字体、图标及玻璃组件见[第三方素材与许可](THIRD_PARTY.md)。

本项目是社区主题，与米哈游、HoYoverse 及 Komari 官方无隶属关系。
