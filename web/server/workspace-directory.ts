/**
 * 通过本机系统对话框选择 Bot 工作区或已有的 JSON 配置文件。
 * @author Codex
 * @date 2026-12-23
 */
import { promisify } from 'node:util';
import { posix, win32 } from 'node:path';
import { lstat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { execFile, type ExecFileOptionsWithStringEncoding } from 'node:child_process';

// 系统对话框的程序和参数固定，不拼接浏览器传入的路径或命令。
interface DialogCommand {
  file: string;
  args: string[];
}

// 测试可替代进程调用，避免真的弹出选择框。
type RunDialog = (
  file: string,
  args: string[],
  options: ExecFileOptionsWithStringEncoding,
) => Promise<{ stdout: string }>;

// 入口中间件已校验本机同源访问和请求方法。
type WorkspaceDialog = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

/** 由服务器指定选择对象，配置文件和工作区使用不同的系统对话框。 */
type DialogKind = 'workspace' | 'config';

const MAC_SELECTION = {
  workspace: 'choose folder with prompt "选择代码仓库目录"',
  config:
    'choose file of type {"public.json"} with prompt "选择 Bot 配置文件" without multiple selections allowed',
};

const WINDOWS_SELECTION = {
  workspace: `$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = '选择代码仓库目录'
$dialog.ShowNewFolderButton = $false`,
  config: `$dialog = New-Object System.Windows.Forms.OpenFileDialog
$dialog.Title = '选择 Bot 配置文件'
$dialog.Filter = 'JSON (*.json)|*.json'
$dialog.Multiselect = $false
$dialog.CheckFileExists = $true`,
};

// 用户取消会产生错误码 -128，只有这类错误可以视为空选择。
const macDialog = (kind: DialogKind): string => `try
  set selectedItem to ${MAC_SELECTION[kind]}
  return POSIX path of selectedItem
on error number -128
  return ""
end try`;

// 文件和目录选择器分别从 FileName 和 SelectedPath 获取用户确认的路径。
const windowsDialog = (kind: DialogKind): string => `$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
${WINDOWS_SELECTION[kind]}
if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::Write($dialog.${kind === 'config' ? 'FileName' : 'SelectedPath'})
}`;

const runDialog: RunDialog = promisify(execFile);

const ERRORS = {
  400: '选择工作区时不接受请求参数',
  403: '请从 Bot 配置页选择工作区',
  409: '请先完成已打开的目录选择',
  500: '无法打开目录选择器，请手动填写工作区路径',
  501: '当前系统不支持目录选择，请手动填写工作区路径',
  504: '选择目录超时，请重试',
};

// 使用系统程序的完整路径，避免运行项目目录中的同名程序。
const getCommand = (platform: NodeJS.Platform, kind: DialogKind): DialogCommand => {
  if (platform === 'darwin') return { file: '/usr/bin/osascript', args: ['-e', macDialog(kind)] };
  if (platform === 'linux') {
    const args =
      kind === 'config'
        ? ['--file-selection', '--file-filter=JSON | *.json *.JSON', '--title=选择 Bot 配置文件']
        : ['--file-selection', '--directory', '--title=选择代码仓库目录'];
    return { file: '/usr/bin/zenity', args };
  }
  if (platform === 'win32') {
    return {
      file: win32.join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32/WindowsPowerShell/v1.0/powershell.exe',
      ),
      args: ['-NoProfile', '-NonInteractive', '-STA', '-Command', windowsDialog(kind)],
    };
  }
  throw Object.assign(new Error('当前系统不支持选择器'), { code: 'ENOENT' });
};

// 保留文件名中的空格，仅去掉程序额外输出的换行和 macOS 的目录尾斜杠。
const readSelection = (platform: NodeJS.Platform, stdout: string, kind: DialogKind): string | null => {
  const path = stdout.replace(/\r?\n$/, '');
  if (!path) return null;
  const paths = platform === 'win32' ? win32 : posix;
  if (!paths.isAbsolute(path) || /[\0\r\n]/.test(path)) throw new Error('选择结果无效');
  if (kind === 'config' && paths.extname(path).toLowerCase() !== '.json') {
    throw Object.assign(new Error('请选择 JSON 文件'), { code: 'EINVAL' });
  }
  return kind === 'workspace' && platform === 'darwin' && path !== '/' ? path.replace(/\/$/, '') : path;
};

// 对话框本身的扩展名筛选不能代替文件检查，目录和符号链接均不可作为配置文件。
const isRegularFile = async (path: string): Promise<boolean> => (await lstat(path)).isFile();

// Zenity 取消时退出码为 1，无法连接图形界面时也可能返回 1 但会输出错误。
const isZenityCancel = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  return 'code' in error && error.code === 1 && 'stderr' in error && error.stderr === '';
};

/**
 * 两类系统对话框共用超时、取消和路径校验，测试时可替换进程调用和文件检查。
 * @param kind - 由工作区或配置文件入口固定指定。
 * @param signal - 请求中止时终止等待。
 * @param platform - 本机系统类型。
 * @param run - 直接启动系统程序，不使用命令行解释器。
 * @param isFile - 确认用户选中的配置文件存在且是普通文件。
 * @returns 用户确认的单个绝对路径，取消返回 null。
 */
export const selectSystemPath = async (
  kind: DialogKind,
  signal: AbortSignal,
  platform: NodeJS.Platform,
  run: RunDialog,
  isFile = isRegularFile,
): Promise<string | null> => {
  signal.throwIfAborted();
  const command = getCommand(platform, kind);
  try {
    const { stdout } = await run(command.file, command.args, {
      signal,
      timeout: 120_000,
      encoding: 'utf8',
      windowsHide: true,
      shell: false,
    });
    signal.throwIfAborted();
    const path = readSelection(platform, stdout, kind);
    if (kind === 'config' && path && !(await isFile(path))) {
      throw Object.assign(new Error('请选择已有的 JSON 文件'), { code: 'EINVAL' });
    }
    return path;
  } catch (error) {
    if (platform === 'linux' && isZenityCancel(error)) return null;
    throw error;
  }
};

/**
 * 由本机系统选择一个已有的 Bot 配置文件，不接收浏览器提供的文件路径。
 * @param signal - 页面关闭或请求取消时中断选择。
 * @returns 所选 JSON 文件的绝对路径，取消返回 null。
 */
export const pickBotConfigFile = async (signal: AbortSignal): Promise<string | null> =>
  selectSystemPath('config', signal, process.platform, runDialog);

// 将系统错误转换为目录接口的通用提示，进程输出不发送到页面。
const failureStatus = (error: unknown): 500 | 501 | 504 => {
  if (!error || typeof error !== 'object') return 500;
  if ('killed' in error && error.killed) return 504;
  if (!('code' in error)) return 500;
  if (error.code === 'ENOENT') return 501;
  return 500;
};

/**
 * 同一时间只允许一个标签页选择工作区，关闭页面时终止仍在等待的对话框。
 * @param platform - 看板服务所在的系统。
 * @param run - 直接启动系统选择器，离线测试用模拟进程代替。
 * @returns 检查请求头并返回绝对路径的处理函数，取消时路径为 null。
 */
export const createWorkspaceDialog = (
  platform: NodeJS.Platform = process.platform,
  run: RunDialog = runDialog,
): WorkspaceDialog => {
  let pending = false;

  return async (req, res) => {
    // 程序异常可能包含本机文件路径，只将固定的提示返回页面。
    const fail = (status: keyof typeof ERRORS): void => {
      res.statusCode = status;
      res.end(JSON.stringify({ error: ERRORS[status] }));
    };
    if (req.headers['x-agent-os-dialog'] !== 'workspace') return fail(403);
    if (req.url?.includes('?') || req.headers['transfer-encoding'] || Number(req.headers['content-length'])) {
      return fail(400);
    }
    if (pending) return fail(409);

    const controller = new AbortController();
    const abort = (): void => controller.abort();
    pending = true;
    res.once('close', abort);
    try {
      const path = await selectSystemPath('workspace', controller.signal, platform, run);
      if (!controller.signal.aborted) res.end(JSON.stringify({ path }));
    } catch (error) {
      if (!controller.signal.aborted) fail(failureStatus(error));
    } finally {
      res.off('close', abort);
      pending = false;
    }
  };
};
