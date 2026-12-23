/**
 * 按 Bot 标识提交差异，仓库摘要中的角色名不参与写回。
 * @author Codex
 * @date 2026-12-23
 */
import { changedFields, type Bot, type BotChange, type BotFields } from '@/utils/bot-config';

/** 将逐行表单值转换成保存接口允许的字段，保持未改动的 Bot 不变。 */
export const collectChanges = (bots: Bot[], values: BotFields[], repository: boolean): BotChange[] =>
  bots.flatMap((bot, index) => {
    const fields = values[index];
    const next = repository ? { ...bot, workspace: fields.workspace, defaultCli: fields.defaultCli } : fields;
    const changes = changedFields(bot, next);
    return Object.keys(changes).length ? [{ id: bot.id, ...changes }] : [];
  });
