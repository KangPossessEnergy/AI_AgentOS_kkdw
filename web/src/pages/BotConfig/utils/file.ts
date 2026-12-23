/**
 * 在浏览器内读写用户选择的 Bot 配置文件。
 * @author Codex
 * @date 2026-12-23
 */

// 保存时用上次读取的原文检查文件是否被改过，句柄决定唯一的写入目标。
export interface LocalFile {
  name: string;
  text: string;
  handle: FileSystemFileHandle;
}

// 部分浏览器支持从系统选择器取得文件句柄。
interface PickerWindow extends Window {
  showOpenFilePicker?: (options: {
    excludeAcceptAllOption: boolean;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle[]>;
}

// 支持单独申请写权限时，在用户点击保存后再申请。
interface WritableHandle extends FileSystemFileHandle {
  requestPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
}

/** 判断当前页面能否打开系统文件选择器并取得文件句柄。 */
export const supportsFilePicker = (): boolean =>
  typeof window !== 'undefined' && typeof (window as PickerWindow).showOpenFilePicker === 'function';

/**
 * 取得用户选择的 JSON 文件及原始句柄，取消时抛出 AbortError。
 * @returns 文件名、打开时的原文和同一文件的可写句柄。
 */
export const openFile = async (): Promise<LocalFile> => {
  const browser: PickerWindow = window;
  if (!browser.showOpenFilePicker) throw new DOMException('', 'NotSupportedError');
  const [handle] = await browser.showOpenFilePicker({
    excludeAcceptAllOption: true,
    types: [{ description: 'JSON 配置文件', accept: { 'application/json': ['.json'] } }],
  });
  if (!handle) throw new DOMException('', 'AbortError');
  const input = await handle.getFile();
  if (!/\.json$/i.test(input.name)) throw new DOMException('', 'TypeMismatchError');
  if (typeof handle.createWritable !== 'function') throw new DOMException('', 'NotSupportedError');
  return { name: input.name, text: await input.text(), handle };
};

/**
 * 将修改写回浏览器授权的同一文件。
 * @param file - 打开文件或上次保存成功后的快照。
 * @param text - 修改后的配置全文。
 * @throws 权限不足、原文有变化或写入失败时保留错误，供页面提示。
 */
export const saveFile = async (file: LocalFile, text: string): Promise<void> => {
  const handle: WritableHandle = file.handle;
  if (handle.requestPermission && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
    throw new DOMException('', 'NotAllowedError');
  }

  // 写入暂存文件之前和提交之前都检查一次，避免覆盖编辑器刚保存的内容。
  const checkOriginal = async (): Promise<void> => {
    if ((await (await handle.getFile()).text()) !== file.text) throw new DOMException('', 'ConflictError');
  };
  await checkOriginal();
  const stream = await handle.createWritable();
  try {
    await stream.write(text);
    await checkOriginal();
    await stream.close();
  } catch (error) {
    // 写入失败时流可能已经关闭，清理失败也保留最初的错误。
    await stream.abort().catch(() => undefined);
    throw error;
  }
};

/**
 * 将文件操作异常转换为提示，避免展示包含路径或文件内容的异常原文。
 * @param error - 选择、读取或保存时捕获的异常。
 * @returns 可直接展示的操作提示。
 */
export const fileError = (error: unknown): string => {
  const name = error && typeof error === 'object' && 'name' in error ? error.name : '';
  switch (name) {
    case 'ConflictError':
      return '本地文件已被修改，请重新选择文件后再编辑';
    case 'TypeMismatchError':
      return '请选择 JSON 配置文件';
    case 'NotAllowedError':
    case 'SecurityError':
      return '没有文件访问权限，请重新授权后再试';
    case 'NotFoundError':
      return '文件已移动或删除，请重新选择文件';
    case 'NoModificationAllowedError':
    case 'NotReadableError':
      return '文件无法读写，请检查文件权限或是否被占用';
    case 'QuotaExceededError':
      return '磁盘空间不足，请清理后再保存';
    case 'AbortError':
      return '文件操作已取消';
    default:
      return '无法读写配置文件，请重新选择文件后再试';
  }
};
