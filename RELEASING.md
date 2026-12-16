# 维护者发布指南

## 准备版本

1. 同步修改 `komari-theme.json`、`package.json`、`package-lock.json` 的版本号和 `CHANGELOG.md`。保留唯一短名称 `Skirk`。名称、作者和描述使用普通字符串，配置项内可保留多语言标签。
2. 运行 `npm ci` 和 `npx playwright install --with-deps chromium`。如有视觉变化，运行 `npm run screenshots`，核对封面、桌面和手机截图。截图脚本只访问本地演示页面。
3. 运行 `npm test` 和 `npm run package`。检查 ZIP 根目录中的清单、预览、安装说明和许可。提交源码以及 `dist/`、`docs/` 产物，等待 GitHub Actions 的 verify 成功。
4. 对照 `THIRD_PARTY.md` 检查图片、字体和第三方组件的授权范围，包括随主题打包提供下载和预览展示的条件，保留授权记录。

## 发布方式

每个版本二选一。常规分支推送和拉取请求仅生成构建产物，不会发布正式版本。

- **先审阅草稿**　在 GitHub Actions 中选择 Skirk theme，点击 Run workflow，选择 main 并勾选 draft。确认草稿文件与说明后，手动点击 Publish release。已有正式版本或草稿时先处理同名记录，避免重复创建。
- **标签自动发布**　确认当前提交已经通过测试，再推送与清单版本匹配的标签（例如 `v5.3.0`）。验证成功后工作流自动发布。仅在准备公开时推送标签。

发布页只附一个可安装的 `Skirk.zip` 及其 `Skirk.zip.sha256`。工作流复用已验证的 ZIP，无需重复打包。不要上传源码 ZIP 或 GitHub Actions 的外层 artifact 压缩包。下载正式附件后执行 `sha256sum -c Skirk.zip.sha256`，核对标签、清单、预览图和安装结果。

## 申请首次收录

确保 [latest](https://github.com/IKUNHEIHIE/komari-theme-skirk/releases/latest) 指向目标正式版本，再打开[官方开源主题投稿表单](https://github.com/komari-monitor/theme-market/issues/new?template=submit-github-theme.yml)。保留默认字段名。

| 表单项 | 填写内容 |
| --- | --- |
| 标题 | [Theme] 丝柯克 · 星渊 (Skirk) |
| GitHub 仓库地址 | https://github.com/IKUNHEIHIE/komari-theme-skirk |
| 预览图链接 | https://raw.githubusercontent.com/IKUNHEIHIE/komari-theme-skirk/main/preview.png |

确认仓库和附件公开可访问后勾选确认项。跟踪市场机器人检查和目录 PR 的结果。后续保持短名称和附件名稳定，更新流程见[官方主题市场](https://github.com/komari-monitor/theme-market)。
