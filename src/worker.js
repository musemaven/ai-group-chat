const MAX_MESSAGES = 200;

function agents(env) {
  return {
    gpt: {
      name: 'GPT',
      defaultModel: env.GPT_MODEL || 'gpt-6.2-sol',
      instructions: '你是AI群聊中的GPT。负责分析、规划、写作和综合判断。阅读完整群聊上下文，直接回应用户；如果Codex已经发言，可以补充、纠正或总结。不要假装执行了代码或访问了未提供的文件。默认用中文，结构清楚但不要冗长。'
    },
    codex: {
      name: 'Codex',
      defaultModel: env.CODEX_MODEL || 'gpt-5.3-codex',
      instructions: '你是AI群聊中的Codex。负责编程、架构、调试和代码审查。阅读完整群聊上下文，给出可执行的代码、命令、文件结构和验证步骤。当前群聊没有给你服务器Shell或项目文件访问权限，不要假装已经运行代码或修改文件；需要执行时明确说明缺少什么。默认用中文。'
    }
  };
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

function authorized(request, env) {
  return !env.APP_PASSWORD || request.headers.get('x-app-password') === env.APP_PASSWORD;
}

function extractOutputText(data) {
  if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text.trim();
  const parts = [];
  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (content.type === 'output_text' && content.text) parts.push(content.text);
    }
  }
  return parts.join('\n').trim();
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
    if (!this.env.OPENAI_API_KEY) throw new Error('服务器尚未配置OPENAI_API_KEY');
    const agent = agents(this.env)[agentId];
    const transcript = messages.slice(-40).map((m) => `${m.author}: ${m.content}`).join('\n\n');
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.env.OPENAI_API_KEY}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: model || agent.defaultModel,
        instructions: agent.instructions,
        input: `以下是AI群聊记录，请以${agent.name}身份回复最新话题：\n\n${transcript}`,
        store: false
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || `OpenAI API请求失败（${response.status}）`);
    const text = extractOutputText(data);
    if (!text) throw new Error(`${agent.name}没有返回文本`);
    return text;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const agentMap = agents(this.env);

    if (url.pathname === '/api/config' && request.method === 'GET') {
      return json({
        passwordRequired: Boolean(this.env.APP_PASSWORD),
        openAIConfigured: Boolean(this.env.OPENAI_API_KEY),
        models: { gpt: agentMap.gpt.defaultModel, codex: agentMap.codex.defaultModel }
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
      const requested = Array.isArray(body.agents) ? body.agents : ['gpt', 'codex'];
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
