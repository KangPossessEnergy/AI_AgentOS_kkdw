/**
 * 统一处理业务成功码，保留 Axios 响应头和取消信号。
 * @author Codex
 * @date 2026-12-21
 */
import type { AxiosResponse, AxiosRequestConfig } from 'axios';

import { client } from '../services/client';

// 每次请求独立设置回执校验规则，不修改共享客户端。
export interface RequestOptions extends Pick<AxiosRequestConfig, 'headers' | 'signal' | 'timeout'> {
  successCode?: string | number; // 默认使用数字 200，字符串成功码需显式指定
  allowMissingCodeWith?: string; // 缺少业务码时要求 HTTP 200 且响应含此字段
  responseType?: 'text';
}

/**
 * 在 HTTP 请求成功后检查业务结果，取消请求和网络错误仍由 Axios 处理。
 * @param request - 已发起的 Axios 请求。
 * @param options - 业务成功码和允许省略业务码时的标志字段。
 * @returns 校验通过的原始响应，保留状态码和响应头。
 * @throws 业务校验失败时以包含错误码、原始数据和提示的响应拒绝请求。
 */
const httpMethodWrapper = async <T>(
  request: Promise<AxiosResponse<T>>,
  options: Pick<RequestOptions, 'successCode' | 'allowMissingCodeWith'> = {},
): Promise<AxiosResponse<T>> => {
  const { successCode = 200, allowMissingCodeWith } = options;
  const response = await request;
  // 显式请求原文时由调用方自行解析，避免长整数标识丢失精度。
  if (response.config.responseType === 'text') return response;
  const body: Record<string, unknown> = response.data && typeof response.data === 'object'
    ? response.data as Record<string, unknown> : {};

  if ('code' in body) {
    if (body.code === successCode) return response;
  } else if (allowMissingCodeWith && response.status === 200 && Object.hasOwn(body, allowMissingCodeWith)) {
    return response;
  }

  const { code, data, message } = body;
  return Promise.reject({ ...response, data: { code, data, message: message || '请求失败, 服务端错误' } });
};

/**
 * 发起查询，将成功码约定留在前端，不拼入请求地址。
 * @param url - 查询地址。
 * @param params - 由 Axios 编码到地址的查询条件。
 * @param options - 当前请求的配置和回执校验规则。
 * @returns 包含响应头和业务数据的完整响应。
 */
export const get = <T = unknown>(url: string, params?: unknown, options: RequestOptions = {}): Promise<AxiosResponse<T>> => {
  const { successCode, allowMissingCodeWith, ...config } = options;
  return httpMethodWrapper(client.get<T>(url, { ...config, params }), { successCode, allowMissingCodeWith });
};

/**
 * 提交业务数据，请求头、超时和取消信号只用于当前请求。
 * @param url - 提交地址。
 * @param body - 业务请求体。
 * @param options - 本次请求的配置和回执校验规则。
 * @returns 通过业务校验的完整响应。
 */
export const post = <T = unknown>(url: string, body?: unknown, options: RequestOptions = {}): Promise<AxiosResponse<T>> => {
  const { successCode, allowMissingCodeWith, ...config } = options;
  return httpMethodWrapper(client.post<T>(url, body, config), { successCode, allowMissingCodeWith });
};

/**
 * 提交完整更新。
 * @param url - 待更新的资源地址。
 * @param body - 更新内容。
 * @returns 通过默认业务成功码校验的响应。
 */
export const put = <T = unknown>(url: string, body?: unknown): Promise<AxiosResponse<T>> =>
  httpMethodWrapper(client.put<T>(url, body));

/**
 * 删除指定的资源。
 * @param url - 待删除的资源地址。
 * @param config - 当前请求使用的 Axios 配置。
 * @returns 通过默认业务成功码校验的响应。
 */
export const del = <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> =>
  httpMethodWrapper(client.delete<T>(url, config));
