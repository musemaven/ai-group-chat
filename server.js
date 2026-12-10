const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const APP_PASSWORD = process.env.APP_PASSWORD || '';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const MAX_MESSAGES = 200;

const agents = {
  gemini: {
    name: 'Gemini',
    provider: 'gemini',
    defaultModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    configured: Boolean(process.env.GEMINI_API_KEY),
    missingMessage: '服务器尚未配置GEMINI_API_KEY',
    instructions: '你是AI群聊中的Gemini。负责通用分析、多模态理解、规划和综合判断。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装执行了代码或访问了未提供的文件。默认用中文，结构清楚但不要冗长。'
  },
  deepseek: {
    name: 'DeepSeek',
    provider: 'deepseek',
    endpoint: 'https://api.deepseek.com/chat/completions',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    defaultModel: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    configured: Boolean(process.env.DEEPSEEK_API_KEY),
    missingMessage: '服务器尚未配置DEEPSEEK_API_KEY',
    instructions: '你是AI群聊中的DeepSeek。负责深度推理、编程、架构和调试。阅读完整群聊上下文，给出可执行的分析、代码、命令和验证步骤。当前群聊没有给你服务器Shell或项目文件访问权限，不要假装已经运行代码或修改文件。默认用中文。'
  },
  qwen: {
    name: '通义千问',
    provider: 'qwen',
    endpoint: process.env.DASHSCOPE_BASE_URL ? `${process.env.DASHSCOPE_BASE_URL}/chat/completions` : 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    apiKeyEnv: 'DASHSCOPE_API_KEY',
    defaultModel: process.env.QWEN_MODEL || 'qwen-plus-2025-12-01',
    configured: Boolean(process.env.DASHSCOPE_API_KEY),
    missingMessage: '服务器尚未配置DASHSCOPE_API_KEY',
    instructions: '你是AI群聊中的通义千问。负责中文业务、长文本处理、内容创作和综合执行建议，尤其关注中国用户和抖音电商场景。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件或系统。默认用中文，结构清楚但不要冗长。'
  },
  kimi: {
    name: 'Kimi',
    provider: 'kimi',
    endpoint: 'https://api.moonshot.cn/v1/chat/completions',
    apiKeyEnv: 'KIMI_API_KEY',
    defaultModel: process.env.KIMI_MODEL || 'kimi-k3.1-pro',
    configured: Boolean(process.env.KIMI_API_KEY),
    missingMessage: '服务器尚未配置KIMI_API_KEY',
    instructions: '你是AI群聊中的Kimi。负责长文档阅读、资料归纳和要点提炼。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件。默认用中文，结构清楚但不要冗长。'
  },
  doubao: {
    name: '豆包',
    provider: 'doubao',
    endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    apiKeyEnv: 'ARK_API_KEY',
    defaultModel: process.env.DOUBAO_MODEL || 'doubao-seed-2-1-pro-260628',
    configured: Boolean(process.env.ARK_API_KEY),
    missingMessage: '服务器尚未配置ARK_API_KEY',
    instructions: '你是AI群聊中的豆包。负责短视频文案、抖音内容策划和中文创作。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件或系统。默认用中文，表达生动但不要冗长。'
  },
  grok: {
    name: 'Grok',
    provider: 'grok',
    endpoint: 'https://api.x.ai/v1/chat/completions',
    apiKeyEnv: 'XAI_API_KEY',
    defaultModel: process.env.GROK_MODEL || 'grok-4.7',
    configured: Boolean(process.env.XAI_API_KEY),
    missingMessage: '服务器尚未配置XAI_API_KEY',
    instructions: '你是AI群聊中的Grok。负责海外实时热点追踪和英文资讯整理。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。注意：没有启用搜索工具时，你并不知道训练数据之外的实时事件，不要编造新闻。默认用中文回复，引用英文信息时给出原文要点。'
  },
  openai: {
    name: 'GPT',
    provider: 'openai',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKeyEnv: 'OPENAI_API_KEY',
    defaultModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    configured: Boolean(process.env.OPENAI_API_KEY),
    missingMessage: '服务器尚未配置OPENAI_API_KEY',
    instructions: '你是AI群聊中的GPT（OpenAI）。负责通用问答、写作润色、编程协助和方案对比。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件或系统。默认用中文，结构清楚但不要冗长。'
  }
};

let messages = loadMessages();

function loadMessages() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed.slice(-MAX_MESSAGES) : [];
  } catch {
    return [];
  }
}

function saveMessages() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(messages.slice(-MAX_MESSAGES), null, 2));
  } catch (error) {
    console.error('Failed to save messages:', error.message);
  }
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(payload);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('请求内容过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('JSON格式不正确'));
      }
    });
    req.on('error', reject);
  });
}

function authorized(req) {
  if (!APP_PASSWORD) return true;
  const supplied = String(req.headers['x-app-password'] || '');
  const expected = Buffer.from(APP_PASSWORD);
  const actual = Buffer.from(supplied);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function transcript() {
  return messages
    .slice(-40)
    .map((message) => `${message.author}: ${message.content}`)
    .join('\n\n');
}

function extractChatText(data) {
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || '').join('\n').trim();
}

async function askOpenAICompatible(agent, model) {
  const response = await fetch(agent.endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env[agent.apiKeyEnv]}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: model || agent.defaultModel,
      messages: [
        { role: 'system', content: agent.instructions },
        { role: 'user', content: `以下是AI群聊记录，请以${agent.name}身份回复最新话题：\n\n${transcript()}` }
      ],
      stream: false
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `${agent.name} API请求失败（${response.status}）`);
  const text = extractChatText(data);
  if (!text) throw new Error(`${agent.name}没有返回文本`);
  return text;
}

async function askGemini(agent, model) {
  const selectedModel = model || agent.defaultModel;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: agent.instructions }] },
      contents: [{ role: 'user', parts: [{ text: `以下是AI群聊记录，请以${agent.name}身份回复最新话题：\n\n${transcript()}` }] }]
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `Gemini API请求失败（${response.status}）`);
  const text = extractGeminiText(data);
  if (!text) throw new Error('Gemini没有返回文本');
  return text;
}

async function askAgent(agentId, model) {
  const agent = agents[agentId];
  if (!agent.configured) throw new Error(agent.missingMessage);
  if (agent.provider === 'gemini') return askGemini(agent, model);
  return askOpenAICompatible(agent, model);
}

function addMessage(author, role, content) {
  const message = {
    id: crypto.randomUUID(),
    author,
    role,
    content,
    createdAt: new Date().toISOString()
  };
  messages.push(message);
  messages = messages.slice(-MAX_MESSAGES);
  saveMessages();
  return message;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/health') {
    return sendJson(res, 200, { ok: true });
  }

  if (url.pathname === '/' && req.method === 'GET') {
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  if (url.pathname === '/api/config' && req.method === 'GET') {
    const providers = Object.fromEntries(Object.entries(agents).map(([id, agent]) => [id, {
      name: agent.name,
      configured: agent.configured,
      model: agent.defaultModel
    }]));
    return sendJson(res, 200, {
      passwordRequired: Boolean(APP_PASSWORD),
      providers,
      models: Object.fromEntries(Object.entries(providers).map(([id, item]) => [id, item.model])),
      configuredCount: Object.values(providers).filter((item) => item.configured).length
    });
  }

  if (!url.pathname.startsWith('/api/')) {
    return sendJson(res, 404, { error: 'Not found' });
  }
  if (!authorized(req)) {
    return sendJson(res, 401, { error: '访问密码不正确' });
  }

  try {
    if (url.pathname === '/api/messages' && req.method === 'GET') {
      return sendJson(res, 200, { messages });
    }

    if (url.pathname === '/api/messages' && req.method === 'DELETE') {
      messages = [];
      saveMessages();
      return sendJson(res, 200, { messages });
    }

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const body = await readJson(req);
      const content = String(body.content || '').trim();
      const requested = Array.isArray(body.agents) ? body.agents : ['gemini', 'deepseek', 'qwen', 'kimi', 'doubao', 'grok', 'openai'];
      const selected = [...new Set(requested)].filter((id) => agents[id]);
      if (!content) return sendJson(res, 400, { error: '消息不能为空' });
      if (!selected.length) return sendJson(res, 400, { error: '至少选择一个AI成员' });

      const created = [addMessage('你', 'user', content)];
      const errors = [];
      for (const agentId of selected) {
        try {
          const model = String(body.models?.[agentId] || '').trim();
          const reply = await askAgent(agentId, model);
          created.push(addMessage(agents[agentId].name, agentId, reply));
        } catch (error) {
          errors.push({ agent: agents[agentId].name, error: error.message });
        }
      }
      return sendJson(res, errors.length && created.length === 1 ? 502 : 200, {
        messages: created,
        errors
      });
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || '服务器错误' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`AI group chat listening on ${PORT}`);
});
