const MAX_MESSAGES = 200;

function agents(env) {
  return {
    gemini: {
      name: 'Gemini',
      provider: 'gemini',
      defaultModel: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      configured: Boolean(env.GEMINI_API_KEY),
      missingMessage: '服务器尚未配置GEMINI_API_KEY',
      instructions: '你是AI群聊中的Gemini。负责通用分析、多模态理解、规划和综合判断。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装执行了代码或访问了未提供的文件。默认用中文，结构清楚但不要冗长。'
    },
    deepseek: {
      name: 'DeepSeek',
      provider: 'deepseek',
      endpoint: 'https://api.deepseek.com/chat/completions',
      apiKeyEnv: 'DEEPSEEK_API_KEY',
      defaultModel: env.DEEPSEEK_MODEL || 'deepseek-chat',
      configured: Boolean(env.DEEPSEEK_API_KEY),
      missingMessage: '服务器尚未配置DEEPSEEK_API_KEY',
      instructions: '你是AI群聊中的DeepSeek。负责深度推理、编程、架构和调试。阅读完整群聊上下文，给出可执行的分析、代码、命令和验证步骤。当前群聊没有给你服务器Shell或项目文件访问权限，不要假装已经运行代码或修改文件。默认用中文。'
    },
    qwen: {
      name: '通义千问',
      provider: 'qwen',
      endpoint: env.DASHSCOPE_BASE_URL ? `${env.DASHSCOPE_BASE_URL}/chat/completions` : 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      apiKeyEnv: 'DASHSCOPE_API_KEY',
      defaultModel: env.QWEN_MODEL || 'qwen-plus-2025-12-01',
      configured: Boolean(env.DASHSCOPE_API_KEY),
      missingMessage: '服务器尚未配置DASHSCOPE_API_KEY',
      instructions: '你是AI群聊中的通义千问。负责中文业务、长文本处理、内容创作和综合执行建议，尤其关注中国用户和抖音电商场景。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件或系统。默认用中文，结构清楚但不要冗长。'
    },
    kimi: {
      name: 'Kimi',
      provider: 'kimi',
      endpoint: 'https://api.moonshot.cn/v1/chat/completions',
      apiKeyEnv: 'KIMI_API_KEY',
      defaultModel: env.KIMI_MODEL || 'kimi-k3.1-pro',
      configured: Boolean(env.KIMI_API_KEY),
      missingMessage: '服务器尚未配置KIMI_API_KEY',
      instructions: '你是AI群聊中的Kimi。负责长文档阅读、资料归纳和要点提炼。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件。默认用中文，结构清楚但不要冗长。'
    },
    doubao: {
      name: '豆包',
      provider: 'doubao',
      endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
      apiKeyEnv: 'ARK_API_KEY',
      defaultModel: env.DOUBAO_MODEL || 'doubao-seed-2-1-pro-260628',
      configured: Boolean(env.ARK_API_KEY),
      missingMessage: '服务器尚未配置ARK_API_KEY',
      instructions: '你是AI群聊中的豆包。负责短视频文案、抖音内容策划和中文创作。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件或系统。默认用中文，表达生动但不要冗长。'
    },
    grok: {
      name: 'Grok',
      provider: 'grok',
      endpoint: 'https://api.x.ai/v1/chat/completions',
      apiKeyEnv: 'XAI_API_KEY',
      defaultModel: env.GROK_MODEL || 'grok-4.7',
      configured: Boolean(env.XAI_API_KEY),
      missingMessage: '服务器尚未配置XAI_API_KEY',
      instructions: '你是AI群聊中的Grok。负责海外实时热点追踪和英文资讯整理。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。注意：没有启用搜索工具时，你并不知道训练数据之外的实时事件，不要编造新闻。默认用中文回复，引用英文信息时给出原文要点。'
    },
    openai: {
      name: 'GPT',
      provider: 'openai',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKeyEnv: 'OPENAI_API_KEY',
      defaultModel: env.OPENAI_MODEL || 'gpt-4o-mini',
      configured: Boolean(env.OPENAI_API_KEY),
      missingMessage: '服务器尚未配置OPENAI_API_KEY',
      instructions: '你是AI群聊中的GPT（OpenAI）。负责通用问答、写作润色、编程协助和方案对比。阅读完整群聊上下文，直接回应用户；如果其他AI已经发言，可以补充、纠正或总结。不要假装访问了未提供的文件或系统。默认用中文，结构清楚但不要冗长。'
    }
  };
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

function authorized(request, env) {
  return !env.APP_PASSWORD || request.headers.get('x-app-password') === env.APP_PASSWORD;
}

function providerConfig(env) {
  const map = agents(env);
  return Object.fromEntries(Object.entries(map).map(([id, agent]) => [id, {
    name: agent.name,
    configured: agent.configured,
    model: agent.defaultModel
  }]));
}

function extractChatText(data) {
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || '').join('\n').trim();
}

async function askOpenAICompatible(env, agent, model, transcript) {
  const response = await fetch(agent.endpoint, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env[agent.apiKeyEnv]}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: model || agent.defaultModel,
      messages: [
        { role: 'system', content: agent.instructions },
        { role: 'user', content: `以下是AI群聊记录，请以${agent.name}身份回复最新话题：\n\n${transcript}` }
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

async function askGemini(env, agent, model, transcript) {
  const selectedModel = model || agent.defaultModel;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': env.GEMINI_API_KEY,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: agent.instructions }] },
      contents: [{
        role: 'user',
        parts: [{ text: `以下是AI群聊记录，请以${agent.name}身份回复最新话题：\n\n${transcript}` }]
      }]
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `Gemini API请求失败（${response.status}）`);
  const text = extractGeminiText(data);
  if (!text) throw new Error('Gemini没有返回文本');
  return text;
}

export class ChatRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async getMessages() {
    return (await this.state.storage.get('messages')) || [];
  }

  async saveMessages(messages) {
    await this.state.storage.put('messages', messages.slice(-MAX_MESSAGES));
  }

  async addMessage(messages, author, role, content) {
    const message = { id: crypto.randomUUID(), author, role, content, createdAt: new Date().toISOString() };
    messages.push(message);
    await this.saveMessages(messages);
    return message;
  }

  async askAgent(agentId, model, messages) {
    const agent = agents(this.env)[agentId];
    if (!agent.configured) throw new Error(agent.missingMessage);
    const transcript = messages.slice(-40).map((m) => `${m.author}: ${m.content}`).join('\n\n');
    if (agent.provider === 'gemini') return askGemini(this.env, agent, model, transcript);
    return askOpenAICompatible(this.env, agent, model, transcript);
  }

  async fetch(request) {
    const url = new URL(request.url);
    const agentMap = agents(this.env);

    if (url.pathname === '/api/config' && request.method === 'GET') {
      const providers = providerConfig(this.env);
      return json({
        passwordRequired: Boolean(this.env.APP_PASSWORD),
        providers,
        models: Object.fromEntries(Object.entries(providers).map(([id, item]) => [id, item.model])),
        configuredCount: Object.values(providers).filter((item) => item.configured).length
      });
    }
    if (!authorized(request, this.env)) return json({ error: '访问密码不正确' }, 401);

    if (url.pathname === '/api/messages' && request.method === 'GET') {
      return json({ messages: await this.getMessages() });
    }
    if (url.pathname === '/api/messages' && request.method === 'DELETE') {
      await this.saveMessages([]);
      return json({ messages: [] });
    }
    if (url.pathname === '/api/chat' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const content = String(body.content || '').trim();
      const requested = Array.isArray(body.agents) ? body.agents : ['gemini', 'deepseek', 'qwen', 'kimi', 'doubao', 'grok', 'openai'];
      const selected = [...new Set(requested)].filter((id) => agentMap[id]);
      if (!content) return json({ error: '消息不能为空' }, 400);
      if (!selected.length) return json({ error: '至少选择一个AI成员' }, 400);

      const messages = await this.getMessages();
      const created = [await this.addMessage(messages, '你', 'user', content)];
      const errors = [];
      for (const agentId of selected) {
        try {
          const model = String(body.models?.[agentId] || '').trim();
          const reply = await this.askAgent(agentId, model, messages);
          created.push(await this.addMessage(messages, agentMap[agentId].name, agentId, reply));
        } catch (error) {
          errors.push({ agent: agentMap[agentId].name, error: error.message });
        }
      }
      return json({ messages: created, errors }, errors.length && created.length === 1 ? 502 : 200);
    }
    return json({ error: 'Not found' }, 404);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') return json({ ok: true });
    if (url.pathname.startsWith('/api/')) {
      const id = env.CHAT_ROOM.idFromName('main');
      return env.CHAT_ROOM.get(id).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
