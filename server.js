require("dotenv").config();

const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json({ limit: "2mb" }));

const MOONSHOT_BASE_URL = process.env.MOONSHOT_BASE_URL || "https://api.moonshot.cn/v1";
const DEFAULT_MODEL = process.env.MOONSHOT_MODEL || "moonshot-v1-8k";

function resolveMoonshotModel(requestedModel) {
  // Claude clients usually send model names like "claude-sonnet-*".
  // Forward those to the configured Moonshot model.
  if (!requestedModel) return DEFAULT_MODEL;
  if (requestedModel.startsWith("moonshot-")) return requestedModel;
  if (requestedModel.startsWith("kimi-")) return requestedModel;
  if (requestedModel.startsWith("claude-")) return DEFAULT_MODEL;
  return DEFAULT_MODEL;
}

function claudeToOpenAI(body) {
  const messages = (body.messages || []).map((m) => {
    if (Array.isArray(m.content)) {
      const text = m.content
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n");
      return { role: m.role, content: text };
    }
    return { role: m.role, content: m.content || "" };
  });

  if (body.system) {
    messages.unshift({ role: "system", content: body.system });
  }

  return {
    model: resolveMoonshotModel(body.model),
    messages,
    temperature: body.temperature,
    max_tokens: body.max_tokens
  };
}

function openAIToClaude(data, reqBody) {
  const choice = data.choices && data.choices[0];
  const text = (choice && choice.message && choice.message.content) || "";

  return {
    id: data.id || `msg_${Date.now()}`,
    type: "message",
    role: "assistant",
    model: reqBody.model || DEFAULT_MODEL,
    content: [{ type: "text", text }],
    stop_reason: (choice && choice.finish_reason) || "end_turn",
    stop_sequence: null,
    usage: {
      input_tokens: (data.usage && data.usage.prompt_tokens) || 0,
      output_tokens: (data.usage && data.usage.completion_tokens) || 0
    }
  };
}

app.get("/healthz", (_req, res) => {
  res.json({ ok: true });
});

app.post("/v1/messages", async (req, res) => {
  try {
    const moonshotApiKey = process.env.MOONSHOT_API_KEY;
    if (!moonshotApiKey) {
      return res.status(500).json({
        error: { type: "config_error", message: "MOONSHOT_API_KEY is not set" }
      });
    }

    const openaiReq = claudeToOpenAI(req.body || {});

    const r = await axios.post(
      `${MOONSHOT_BASE_URL}/chat/completions`,
      openaiReq,
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${moonshotApiKey}`
        },
        timeout: 60000
      }
    );

    const claudeResp = openAIToClaude(r.data, req.body || {});
    return res.json(claudeResp);
  } catch (e) {
    const status = (e.response && e.response.status) || 500;
    return res.status(status).json({
      error: {
        type: "proxy_error",
        message: (e.response && e.response.data) || e.message
      }
    });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Proxy listening on :${port}`);
});
