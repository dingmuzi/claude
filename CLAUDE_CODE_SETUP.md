# Claude Code 接入 Kimi 代理使用说明

## 1. 项目作用

这个项目会把 Claude 风格的 `POST /v1/messages` 请求，转发到 Kimi(Moonshot) 的 `POST /v1/chat/completions`。

---

## 2. 环境配置

在项目根目录创建 `.env`（可从 `.env.example` 复制）：

```bash
cp .env.example .env
```

`.env` 示例：

```env
MOONSHOT_API_KEY=你的真实Kimi_API_Key
MOONSHOT_BASE_URL=https://api.moonshot.cn/v1
MOONSHOT_MODEL=moonshot-v1-8k
PORT=3000
```

注意：
- `MOONSHOT_API_KEY` 必须是完整 key，不是控制台列表里的掩码。
- 不要给 key 加引号，不要有行尾空格。

---

## 3. 安装依赖

```bash
npm install
```

---

## 4. 启动代理服务

开发模式（推荐）：

```bash
npm run dev
```

生产模式：

```bash
npm start
```

启动成功会看到：

```text
Proxy listening on :3000
```

---

## 5. 验证代理是否可用

健康检查：

```bash
curl http://localhost:3000/healthz
```

期望返回：

```json
{"ok":true}
```

---

## 6. 配置 Claude Code 走本地代理

在另一个终端设置环境变量后启动 Claude Code：

```bash
export ANTHROPIC_BASE_URL="http://localhost:3000"
export ANTHROPIC_API_KEY="sk-anything"
claude
```

说明：
- `ANTHROPIC_API_KEY` 在这里是给 Claude Code 本地校验用，占位值即可。
- 真正调用 Kimi 的 key 来自代理进程的 `.env` 中 `MOONSHOT_API_KEY`。

---

## 7. 常见问题

### 7.1 `EADDRINUSE: address already in use :::3000`

3000 端口被占用。处理方式：

1. 杀掉占用进程后重启：
```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
kill <PID>
npm run dev
```

2. 或修改 `.env` 的 `PORT` 为其他端口（如 `3001`），并同步修改 `ANTHROPIC_BASE_URL`。

### 7.2 `Incorrect API key provided` / `Invalid Authentication`

说明 Kimi key 鉴权失败。先直连官方接口验证：

```bash
export MOONSHOT_API_KEY='你的真实key'
curl -sS https://api.moonshot.cn/v1/users/me/balance \
  -H 'Authorization: Bearer '"$MOONSHOT_API_KEY"
```

若失败：
- 重新创建新 key（创建时完整复制一次）。
- 确认使用的是 `https://api.moonshot.cn/v1`。
- 更新 `.env` 后重启代理。

---

## 8. 安全建议

- 不要在聊天记录、截图、仓库里暴露 API key。
- 如果 key 泄露，立即在控制台删除并重建。
- `.env` 已在 `.gitignore` 中，避免误提交。
