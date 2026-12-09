# AI群聊

一个开源网页群聊：用户发送消息后，可选择 Gemini、DeepSeek、通义千问、Kimi、豆包、Grok 中的一个或多个成员依次阅读群聊上下文并回复。

## 开源说明

- 本项目采用 MIT License，详见 `LICENSE`。
- 仓库可以公开，但真实的 API Key、`APP_PASSWORD` 和聊天记录绝不能提交到仓库。
- 部署平台只通过环境变量或 Secrets 读取密钥；`.env.example` 只列变量名，不包含真实值。

## 已接入的模型服务

| 成员 | 环境变量 | 默认模型 | 申请入口 |
| --- | --- | --- | --- |
| Gemini | `GEMINI_API_KEY` | `gemini-3.5-flash-lite` | Google AI Studio |
| DeepSeek | `DEEPSEEK_API_KEY` | `deepseek-chat` | DeepSeek 开放平台 |
| 通义千问 | `DASHSCOPE_API_KEY` | `qwen-plus` | 阿里云百炼控制台 |
| Kimi | `KIMI_API_KEY` | `kimi-k3.1-pro` | Moonshot（Kimi）开放平台 |
| 豆包 | `ARK_API_KEY` | `doubao-1.5-pro-32k-250115` | 火山引擎火山方舟控制台 |
| Grok | `XAI_API_KEY` | `grok-4.7` | xAI Console |

六个服务可以只配置其中一个；未配置的成员会在页面上提示，已配置的成员仍可正常使用。模型名可分别用 `GEMINI_MODEL`、`DEEPSEEK_MODEL`、`QWEN_MODEL`、`KIMI_MODEL`、`DOUBAO_MODEL`、`GROK_MODEL` 覆盖。

豆包说明：火山方舟的 `model` 参数既可填模型 ID（如默认的 `doubao-1.5-pro-32k-250115`），也可填在方舟控制台创建的推理接入点 ID（`ep-` 开头）。如需使用更新的豆包模型或自己的接入点，用 `DOUBAO_MODEL` 覆盖即可；调用前需先在方舟控制台开通对应模型。

## Cloudflare Workers 部署

1. 把本项目推送到 GitHub 仓库。
2. 在 Cloudflare Workers 中连接仓库，部署命令使用 `npx wrangler deploy`。
3. 在 Worker 的 **Settings → Variables and Secrets** 中添加需要的 API Key 为 Secret，不要把真实值写进仓库。
4. 强烈建议同时设置 `APP_PASSWORD`，避免公开地址被他人消耗你的API额度。
5. 部署后打开 Workers 分配的 HTTPS 地址，健康检查路径为 `/health`。

## 其他部署

- **Render**：连接仓库并使用根目录的 `render.yaml` 创建 Node.js Web Service，在环境变量中填写实际启用的 API Key 与 `APP_PASSWORD`。
- **Docker 云平台**：使用根目录的 `Dockerfile` 构建；平台需注入 `PORT`（未注入时默认 3000）和实际启用的 API Key。

## 说明

- 六个AI成员只通过各自官方API回复，没有服务器 Shell 或项目文件访问权限，不会假装已经运行代码或修改文件。
- Cloudflare 版本的聊天记录保存在 Durable Object 中，最多保留 200 条；Node.js 版本保存在 `data.json`。
- 不要把 `.env`、API Key 或访问密码发到聊天里，也不要提交到 GitHub。
