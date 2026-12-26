# Synology HIF Preview

[![Build and test](https://github.com/wuunicorn/synology-hif-preview/actions/workflows/test.yml/badge.svg)](https://github.com/wuunicorn/synology-hif-preview/actions/workflows/test.yml)
[English](README.en.md) · [下载](https://github.com/wuunicorn/synology-hif-preview/releases/latest) · [反馈](https://github.com/wuunicorn/synology-hif-preview/issues)

在群晖 File Station 网页版的缩略图视图里浏览相机拍摄的 `.HIF` 照片。双击打开大图，按 Esc 退出。支持大小写扩展名、中文和空格，无需浏览器扩展或 Synology Photos。

**兼容范围**　实测 DSM 7.4.1、File Station 1.4.4-2221、x86_64 NAS 和 macOS Safari。集成脚本只接受已验证的三份文件哈希。其他版本请先提交兼容性反馈，保留校验。

## 让 Agent 帮你安装

[Agent 安装与验收指南](AGENTS.md)

把下面这段发给能操作终端或浏览器的 Agent。也可以让它逐步指导你操作。

> 请按 https://github.com/wuunicorn/synology-hif-preview/blob/main/AGENTS.md 帮我在群晖上安装 HIF Preview。先只读检查兼容性，说明影响并确认备份和回滚方案，再执行安装。能自动完成的步骤请直接做，遇到登录、密码或风险确认时让我在本机操作。最后在 File Station 验证缩略图、新增文件和双击大图。

## 原理与限制

- SPK 在 NAS 上提供网页脚本和解码器。打开或刷新本地目录时，脚本通过当前 DSM 会话按需读取文件，在浏览器内生成预览。不会扫描全盘、改写原图或在原目录生成 JPG。
- 优先在前 384 KiB 中查找 JPEG。找不到时会读取完整文件，先尝试浏览器解码，再尝试本地 Web Worker 中的 libheif。大目录可能消耗较多带宽和内存。
- 大图预览长边最多 3200 像素。整文件读取上限为 100 MiB，备用解码器限制为 6400 万像素。未验证所有相机、HDR 色彩、远程挂载或移动端。
- **非官方集成**。安装需要修改 File Station 的 JS、压缩副本和资源配置，所有用户都会加载这段代码。请先阅读 [集成脚本](integrate.py) 和 [预览代码](src/ui/view.js)。不支持自动跨版本升级。

## 安装

1. 下载同一版本的 SPK、`integrate.py` 和 `SHA256SUMS`，在下载目录运行 `shasum -a 256 -c SHA256SUMS`。也可自行构建。
2. 在 DSM 套件中心手动安装并启动未签名的 PoemHIF。套件以普通权限运行。单装 SPK 不会改动 File Station。
3. 将审阅过的 `integrate.py` 放入 NAS 个人目录，通过 SSH 登录，在脚本所在目录依次执行以下命令。第一条检查通过后再执行第二条。

```sh
sudo /usr/bin/python3 -I integrate.py check
sudo /usr/bin/python3 -I integrate.py apply
```

4. 重新加载 DSM，打开 File Station 缩略图视图。若仍显示旧图标，可用新的登录会话复查。新增照片在文件列表出现时自动处理。

首次应用时，原文件会备份至 `/var/lib/PoemHIF-original`。脚本会备份并清除 DSM 的 JS 配置缓存，供系统重新生成。备份请留在 NAS 上。

## 停用与恢复

临时停用可在套件中心停止套件，再重新加载 DSM。**升级 File Station 或卸载套件前**，请先用对应版本的脚本恢复原文件。

```sh
sudo /usr/bin/python3 -I integrate.py restore
```

确认输出 `Verified restore` 或 `Already original` 后再卸载。若哈希不符，停止操作，避免覆盖其他版本。卸载套件不会自动恢复补丁。

## 从源码构建

在项目根目录运行，需 Python 3.9+、Node.js 22 和 npm。

```sh
npm ci --ignore-scripts
python3 build.py
node tests/thumbnail.cjs
python3 tests/check.py
```

产物为 `dist/PoemHIF-1.0.0.spk`。测试使用合成数据和临时目录。提交问题时请附 DSM、File Station、浏览器和相机型号，勿上传登录凭据、私有照片或群晖系统文件。

原创代码采用 [MIT](LICENSE)。第三方依赖及源码见 [NOTICE](NOTICE.md)。本项目与 Synology 无隶属关系。
