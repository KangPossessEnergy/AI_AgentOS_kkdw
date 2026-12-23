import { fileURLToPath } from 'node:url';

export const CLARIFICATION_TOOL_NAME = 'request_clarification';
export const PRODUCT_SPEC_TOOL_NAME = 'request_spec_approval';
export const DISPATCH_TASK_TOOL_NAME = 'dispatch_task';
export const REQUEST_APPROVAL_TOOL_NAME = 'request_approval';
export const SCHEDULE_MANAGE_TOOL_NAME = 'schedule_manage';
export const CLAUDE_CLARIFICATION_TOOL_NAME =
  `mcp__agent_os__${CLARIFICATION_TOOL_NAME}`;
export const CLAUDE_PRODUCT_SPEC_TOOL_NAME =
  `mcp__agent_os__${PRODUCT_SPEC_TOOL_NAME}`;
export const CLAUDE_DISPATCH_TASK_TOOL_NAME =
  `mcp__agent_os__${DISPATCH_TASK_TOOL_NAME}`;
export const CLAUDE_REQUEST_APPROVAL_TOOL_NAME =
  `mcp__agent_os__${REQUEST_APPROVAL_TOOL_NAME}`;
export const CLAUDE_SCHEDULE_MANAGE_TOOL_NAME =
  `mcp__agent_os__${SCHEDULE_MANAGE_TOOL_NAME}`;

function serverInvocation(): { command: string; args: string[] } {
  const runningFromTypeScript = import.meta.url.endsWith('.ts');
  const server = fileURLToPath(
    new URL(
      runningFromTypeScript ? '../mcp/app-tools-server.ts' : '../mcp/app-tools-server.js',
      import.meta.url,
    ),
  );
  if (!runningFromTypeScript) {
    return { command: process.execPath, args: [server] };
  }
  // 直接在 MCP 进程内加载 TypeScript，省去 tsx 启动进程及其 IPC 管道。
  // 必须从 Agent OS 解析加载器，子进程的工作目录可能属于另一个项目。
  return { command: process.execPath, args: ['--import', import.meta.resolve('tsx'), server] };
}

export function claudeAppToolArgs(): string[] {
  const invocation = serverInvocation();
  return [
    '--mcp-config',
    JSON.stringify({
      mcpServers: {
        agent_os: {
          type: 'stdio',
          command: invocation.command,
          args: invocation.args,
        },
      },
    }),
  ];
}

export function codexAppToolArgs(): string[] {
  const invocation = serverInvocation();
  return [
    '-c',
    `mcp_servers.agent_os.command=${JSON.stringify(invocation.command)}`,
    '-c',
    `mcp_servers.agent_os.args=${JSON.stringify(invocation.args)}`,
  ];
}
