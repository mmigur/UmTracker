const token = process.env.BOT_TOKEN;
const appUrl = process.env.APP_URL?.replace(/\/$/, "");

if (!token || !appUrl) {
  console.error("Need BOT_TOKEN and APP_URL");
  process.exit(1);
}

async function api(method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
}

const me = await fetch(`https://api.telegram.org/bot${token}/getMe`).then((response) => response.json());
console.log("bot", me.result?.username ?? me.description);

const webhook = await api("setWebhook", { url: `${appUrl}/api/telegram` });
console.log("webhook", webhook.ok, webhook.description ?? "");

const menu = await api("setChatMenuButton", {
  menu_button: { type: "web_app", text: "Трекер", web_app: { url: appUrl } },
});
console.log("menu", menu.ok, menu.description ?? "");

const commands = await api("setMyCommands", {
  commands: [
    { command: "start", description: "Открыть трекер тренировок" },
    { command: "app", description: "Открыть мини-приложение" },
  ],
});
console.log("commands", commands.ok, commands.description ?? "");

const description = await api("setMyDescription", {
  description: "Трекер Push / Pull / Legs: тренировка, прогресс и таймер.",
});
console.log("description", description.ok, description.description ?? "");
