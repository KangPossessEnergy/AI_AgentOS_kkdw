/**
 * 前端跨组件消息总线，事件名统一在 emitterChannel 维护。
 * @author Codex
 * @date 2026-12-21
 */
import mitt from 'mitt';

export const emitter = mitt();
export const emitterChannel = {} as const;
