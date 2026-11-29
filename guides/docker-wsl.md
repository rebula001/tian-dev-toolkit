# WSL 中的 Docker Engine 安装与配置

本指南记录 Windows + WSL 2 环境中使用 Docker Engine 的计划和操作参考，不依赖 Docker Desktop。执行前以 [Docker 官方 Ubuntu 安装文档](https://docs.docker.com/engine/install/ubuntu/)为准，检查发行版、现有软件包及工作区；系统安装和服务配置需要管理员权限。

## 当前状态

- 当前环境为 `UbuntuD`、Ubuntu 26.04 LTS（`resolute`）、`amd64`；已确认 WSL 中未找到 `docker` 命令。
- 用户于 2026-11-29 在 `UbuntuD` 的 root 终端添加 Docker 官方 APT 源，安装 Docker Engine `29.10.1` 和 Docker Compose `v5.8.1`；`systemctl is-active docker` 返回 `active`。
- 用户在 root 终端运行 `docker run --rm hello-world`，成功下载镜像并显示 `Hello from Docker!`；关闭并重启 WSL 后，`systemctl is-active docker` 返回 `active`，自动启动验证通过。普通用户访问 Docker 尚未配置或验证。
- Windows 未安装 Docker Desktop；其他设备应先检查实际情况，避免与已有 Docker 安装冲突。

## 安装前检查

在 Windows PowerShell 中确认发行版及 WSL 版本：

```powershell
wsl --list --verbose
```

接下来的命令是 Linux 命令，**不要直接在 Windows PowerShell 中运行**。先打开 `UbuntuD` 的 WSL 终端；如果当前在 PowerShell，可先运行 `wsl -d UbuntuD`。然后在 WSL 中逐行执行以下只读检查；也可以一次复制全部四行：

```bash
cat /etc/os-release
dpkg --print-architecture
command -v docker
dpkg-query -W docker.io docker-ce docker-ce-cli containerd containerd.io runc 2>/dev/null
```

如果发现已有 Docker、容器运行时或软件源，先检查用途和现有数据，不直接卸载或覆盖。核对系统服务管理方式、实际磁盘空间和网络；下面的发行版名称和架构只适用于当前环境。Docker Engine 的系统级配置不属于单个项目。

## 通过官方 APT 源安装

以下命令由用户在目标发行版的 root 终端执行。没有配置 sudo 时，可从 Windows PowerShell 进入：

```powershell
wsl -d UbuntuD -u root
```

检查已有 APT 源及密钥文件；若已有同名配置，先核对内容，不直接覆盖。确认无冲突后，在 root 终端安装前置工具及 Docker 官方密钥：

```bash
apt-get update
apt-get install -y ca-certificates curl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
```

为当前 `resolute`、`amd64` 环境添加 Docker APT 源：

```bash
cat > /etc/apt/sources.list.d/docker.sources <<'EOF'
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: resolute
Components: stable
Architectures: amd64
Signed-By: /etc/apt/keyrings/docker.asc
EOF
```

安装 Engine、CLI、容器运行时、Buildx 和 Compose 插件：

```bash
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

安装失败时保留错误信息并检查软件源和依赖，不通过更换发行版代号或删除已有容器数据来强行安装。

## 启动与验证

检查服务管理方式和 Docker 版本：

```bash
ps -p 1 -o comm=
docker --version
docker compose version
```

若 WSL 已启用 systemd，可在 root 终端检查并按需启动服务：

```bash
systemctl status docker
systemctl start docker
```

systemd 不可用时先核实 WSL 配置，不将上述命令的失败视为 Docker 已正常启动。服务运行后，由用户授权下载测试镜像并验证：

```bash
docker run --rm hello-world
```

记录实际版本、服务状态与测试结果；尚未运行时明确标为待验证。

## 验证 WSL 重启后的自动启动

先保存文件并停止开发任务。`wsl --shutdown` 会关闭所有 WSL 发行版及其中运行的进程；当前 VS Code 远程连接也可能中断。

以下 `wsl` 命令必须在 Windows PowerShell 中执行，不要在 Linux 终端输入，也不要按提示安装 Linux 的 `wsl` 软件包。如果当前提示符为 `root@TW:...#` 或 `o_o@TW:...$`，先执行 `exit` 退出该 WSL 终端；确认回到类似 `PS C:\Users\TW-OMEN>` 的 PowerShell 提示符后执行：

```powershell
wsl --shutdown
wsl -d UbuntuD -u root
```

重新进入 UbuntuD 的 root 终端后执行：

```bash
systemctl is-active docker
```

输出 `active` 表示本次 WSL 启动后 Docker 服务正在运行。若不是 `active`，记录实际输出，再检查 systemd 与 Docker 服务状态；不要把服务链接存在视为自动启动已验证。

## 权限、镜像和后续配置

- 默认通过管理员权限访问 Docker；将用户加入 `docker` 组会授予相当于 root 的权限，先说明影响并由用户决定。也可评估 rootless 模式，不将其当作已配置。
- Docker Engine 本身可用于本地容器；Docker Hub 免费账户对镜像拉取有速率限制，具体以 [Docker Hub 限额](https://docs.docker.com/docker-hub/usage/pulls/)为准。下载公开镜像通常不需要登录。
- 容器服务应按需启动；部署 SonarQube 时另行检查内存、磁盘、持久化、端口和 Linux 系统参数。配置和数据不应随容器删除意外丢失。
- 发现问题先查看 `docker info`、服务状态和日志，保留原始错误；不要随意清理镜像、卷或重装。
