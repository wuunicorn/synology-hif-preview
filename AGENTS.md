# Synology HIF Preview · Agent 安装与验收指南

[English](AGENTS.en.md) · [中文说明](README.md)

适用于 [v1.0.0](https://github.com/wuunicorn/synology-hif-preview/releases/tag/v1.0.0)。用用户的语言沟通。本文件供部署任务使用。用户只要求解释、检查、开发或审查代码时，不要安装或修改 NAS。

## 先判断能做到哪一步

- **可自动执行**。用户已授权目标 NAS 和操作，且有可用的 SSH、管理员授权和 DSM 界面。按下文执行到实机验收。已有授权不必重复询问。
- **需要用户协助**。能运行部分命令时，先完成可做的步骤。遇到 DSM 登录、未签名套件风险确认、sudo 密码或双重验证，请用户只在自己的界面或终端完成该步，随后接着验证。不要索取、记录或转发密码、私钥、验证码、Cookie 或令牌。
- **只有聊天能力**。逐步给出适合用户系统的操作和预期结果，每次只请用户反馈必要的非敏感信息。明确区分用户反馈与亲自验证。

先从用户提供的上下文确认 NAS、连接方式和允许查看的 HIF 测试目录。缺什么问什么，不猜主机、不扫描网络、不遍历私人目录。没有 SSH 时可先做 DSM 检查，管理员步骤需要有权访问 NAS 终端的人执行。不要自行开放端口、关闭主机校验或放宽 DSM 安全设置。

写入前讲清影响。该 SPK 未签名，使用普通权限。另一个管理员脚本会修改所有用户共用的 File Station 前端文件，并让 DSM 重建 JS 配置缓存。如果用户尚未授权这两项操作，先征得同意。无需安装浏览器扩展，无需 Synology Photos。

## 1. 只读检查

以下命令在目标 NAS 的 SSH 终端执行。先核对主机身份。首次 SSH 连接时，让用户通过可信渠道核实指纹。

```sh
hostname
uname -m
grep -E '^(productversion|buildnumber|smallfixnumber)=' /etc.defaults/VERSION
grep '^version=' /var/packages/FileStation/INFO
command -v python3
if test -f /var/packages/PoemHIF/INFO; then
  grep '^version=' /var/packages/PoemHIF/INFO
fi
cd /var/packages/FileStation/target/ui/file_browser && sha256sum FileBrowser.js FileBrowser.js.gz config
```

已验证 DSM 7.4.1、File Station 1.4.4-2221、x86_64 和 macOS Safari。记录当前三份文件的哈希。核对 /usr/bin/python3 可用。File Station 版本不同、文件缺失、旧试验补丁或哈希不符时停止写入，报告差异。不要替换脚本里的哈希来强行通过。

如果已是 1.0.0-0010，先检查启用状态和实际显示。能正常使用就跳到验收。发现其他已安装版本时先查对应版本的迁移说明，不要自动降级。

## 2. 下载并核验

在本机新建空目录。用 GitHub CLI 下载同一标签的三个文件，无需登录用户的 NAS 账号到任何外部服务。

```sh
gh release download v1.0.0 --repo wuunicorn/synology-hif-preview --pattern PoemHIF-1.0.0.spk --pattern integrate.py --pattern SHA256SUMS
shasum -a 256 -c SHA256SUMS
```

没有 gh 时可从本页顶部的发布链接下载。Linux 可用 `sha256sum -c SHA256SUMS`。两项都应为 OK。以下为本次发布的 SHA-256，源码自行构建的包可能不同。校验和不能代替发布者签名。

```text
127aaad5b09454bfd9b472e24a263301ef93d914c460d058db189173e5634abf  PoemHIF-1.0.0.spk
043fb6f9e14495036276fc9b9c863dba80a37130d2fc4cf741fb41fe580894f1  integrate.py
```

检查 [集成脚本](https://github.com/wuunicorn/synology-hif-preview/blob/v1.0.0/integrate.py)、套件脚本和预览代码。用已核实的 SSH 连接或 File Station 将三个文件上传到 NAS 个人目录下新的私有文件夹。不要覆盖既有文件。以下命令均在 NAS 上该文件夹内执行，每步成功后再继续。

```sh
sha256sum -c SHA256SUMS
sudo /usr/bin/python3 -I integrate.py check
```

干净安装应输出 `Supported original files`。存在备份时可能输出 `Supported files`，表示当前文件在脚本接受范围内，仍需确认服务状态。任何异常都先定位原因。若用户只要求检查，到此结束。

## 3. 安装并启用

仅在未安装时选择一种方式。需要用户确认风险时，明确告知风险并等待本人确认。

- **图形界面**。DSM 套件中心 → 手动安装 → 选择本机的 PoemHIF-1.0.0.spk → 确认并启动。
- **命令行**。已获相应权限且系统支持时，在 NAS 上执行 `sudo /usr/syno/bin/synopkg install "$PWD/PoemHIF-1.0.0.spk"`。同时检查命令输出和实际文件，退出码为零也可能有错误。不要同时在两个界面安装。

```sh
grep '^version=' /var/packages/PoemHIF/INFO
cat /usr/syno/synoman/webman/3rdparty/PoemHIF/enabled.txt
```

预期为 `1.0.0-0010` 和 `hif-10`。若未启动，在套件中心启动，或运行 `sudo /usr/syno/bin/synopkg start PoemHIF` 后复查。状态正确后应用集成。

```sh
sudo /usr/bin/python3 -I integrate.py apply
sudo sha256sum /var/lib/PoemHIF-original/FileBrowser.js /var/lib/PoemHIF-original/FileBrowser.js.gz /var/lib/PoemHIF-original/config
sha256sum /var/packages/FileStation/target/ui/file_browser/FileBrowser.js /var/packages/FileStation/target/ui/file_browser/FileBrowser.js.gz /var/packages/FileStation/target/ui/file_browser/config
```

首次应用时脚本先备份并校验原文件，再逐个替换。确认 `Verified apply`，核对备份与原版哈希、在线文件与脚本输出。保留备份与同版恢复脚本，勿上传到公开仓库。若 File Station 无法正常打开，按下文恢复。

## 4. 在 File Station 验收

1. 重新载入 DSM，进入用户指定的本地文件夹，切换到缩略图视图。确认显示实际照片，记录成功数和总数。检查不同照片是否对应各自文件名。
2. 若用户允许创建测试副本，在可控的私有目录内复制一张获准使用的照片，换用尚不存在的名称，如 `新照片 01.hif`。刷新目录，确认新增文件自动出现缩略图。不改原件。只清理本次创建且内容未变的测试副本。无写入授权时使用已有新文件或注明未测。
3. 双击缩略图，确认实际画面和尺寸，按 Esc 返回。确认普通文件仍可浏览。不要把界面截图或照片外发。
4. 若只有白图标，先查套件状态、目录权限和视图模式，再用新的登录会话复查，避免清空全部浏览数据。若只有部分文件失败，记录相机、文件大小和非敏感错误，区分格式兼容性与集成故障。不要反复重装。
5. 没有界面权限时，请用户核对这三项并反馈结果。仅凭安装成功、文件哈希或 HTTP 200，不能宣称缩略图或大图已通过。

这是按需预览。套件从 NAS 提供代码，浏览器通过当前 DSM 会话解码。没有后台全盘索引。整文件读取上限 100 MiB，备用解码器上限 6400 万像素，大图显示长边最多 3200 像素。

## 5. 恢复和交付

临时停用时停止套件并重新加载 DSM。卸载或升级 File Station 之前，先用安装时保存的同版脚本恢复。若用户要求回滚，或本次改动造成 File Station 故障且已获恢复授权，执行以下命令。

```sh
sudo /usr/bin/python3 -I integrate.py restore
sha256sum /var/packages/FileStation/target/ui/file_browser/FileBrowser.js /var/packages/FileStation/target/ui/file_browser/FileBrowser.js.gz /var/packages/FileStation/target/ui/file_browser/config
```

确认 `Verified restore` 或 `Already original`，比对原版哈希并复查 File Station。只在用户要求卸载时再卸载套件。若脚本因版本、哈希或备份异常拒绝恢复，保留现场，说明具体差异，不要强行覆盖。

最后说明目标版本、实际改动、测试范围、自动验证和用户确认的结果、备份位置、恢复命令、未验证项。遇到阻碍时明确只差哪一步以及谁可以完成。
