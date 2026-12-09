# AI群聊

一个开源、可部署到 Altare、Render 或任意 Docker/Node.js 云平台的网页群聊：用户发送消息后，GPT 与 Codex 依次阅读群聊上下文并回复。

## 开源说明

- 本项目采用 MIT License，详见 `LICENSE`。
- 仓库可以公开，但真实的 `OPENAI_API_KEY`、`APP_PASSWORD` 和聊天记录 `data.json` 绝不能提交到仓库。
- 部署平台只通过环境变量读取密钥；`.env.example` 只列变量名，不包含真实值。

## 不依赖 Altare 的部署

- **Render**：把本目录推送到 GitHub 仓库，在 Render 选择 **New → Blueprint** 并连接仓库；仓库根目录的 `render.yaml` 会创建 Node.js Web Service。部署时只在 Render 的环境变量提示中填写 `OPENAI_API_KEY` 和 `APP_PASSWORD`，不要把真实值写进仓库。`GPT_MODEL`、`CODEX_MODEL` 可留空使用默认值，或填写你的 OpenAI 账户可用模型。
- **Docker 云平台**：直接使用仓库根目录的 `Dockerfile` 构建；平台需注入 `PORT`（未注入时默认 3000），并设置 `OPENAI_API_KEY`、`APP_PASSWORD`。健康检查路径为 `/health`。
- 环境变量名称见 `.env.example`；该文件只列名称，不应填入真实密钥后提交。

## Altare 部署

1. 把本目录推送到 GitHub 仓库。
2. 在 Altare 控制台打开 **Apps → New app → GitHub repository**，连接仓库。
3. Runtime 选择 Node.js，Start command 使用 `npm start`。
4. 在应用环境变量中设置：
   - `OPENAI_API_KEY`：OpenAI API Key，只填在 Altare，不要提交到 GitHub。
   - `APP_PASSWORD`：群聊访问密码，强烈建议设置。
   - `GPT_MODEL`：可选，默认 `gpt-6.2-sol`。
   - `CODEX_MODEL`：可选，默认 `gpt-5.3-codex`。
5. Health check path 设置为 `/health`。
6. 部署后打开 Altare 分配的 `go.altare.global` HTTPS 地址。

## 说明

- GPT 与 Codex 通过 OpenAI Responses API 回复。
- 当前版本中 Codex 负责代码方案、代码片段和审查，不直接访问服务器 Shell 或项目文件。
- 聊天记录保存在应用目录的 `data.json`；重新部署时可能被替换。需要长期保存时，应接入 Altare Postgres/KV 等持久化资源。
- 不要把 `.env`、API Key 或访问密码提交到 GitHub。
