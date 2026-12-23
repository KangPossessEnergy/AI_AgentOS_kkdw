#!/bin/sh
# 与工作区直接执行 node 使用相同的环境、权限和退出码，不缓存任何成功结果。
set -eu
if [ "$#" -eq 0 ] || [ ! -f "$1" ]; then
  echo '请提供要执行的 Node 验收脚本路径。' >&2
  exit 64
fi

# 只对现有脚本的只读描述符加锁。不能把源文件路径交给默认会删锁文件的 lockf。
exec 9<"$1"
if [ "$(uname -s)" = Darwin ] && [ -x /usr/bin/lockf ]; then
  /usr/bin/lockf -t 0 9
elif command -v flock >/dev/null 2>&1; then
  flock -n 9 || { echo '未取得脚本锁，本次没有启动验收。' >&2; exit 75; }
fi

# 进程退出即解锁，测试失败或中途停止也无需清理锁文件。
exec node -- "$@"
