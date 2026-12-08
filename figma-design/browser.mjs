const cdp = (process.env.FOODSENSE_CDP_URL || "http://127.0.0.1:9223").replace(/\/$/, "");
const app = (process.env.FOODSENSE_PREVIEW_URL || "http://127.0.0.1:8766").replace(/\/$/, "");
const targets = await (await fetch(cdp + "/json/list")).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
const pending = new Map();
let id = 0;
const errors = [];
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const next = pending.get(message.id);
    if (!next) return;
    pending.delete(message.id);
    if (message.error) next.reject(new Error(JSON.stringify(message.error)));
    else next.resolve(message.result);
  }
  if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails);
});
export const wait = (delay = 160) => new Promise((resolve) => setTimeout(resolve, delay));
export const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const key = ++id;
    pending.set(key, { resolve, reject });
    ws.send(JSON.stringify({ id: key, method, params }));
  });
export async function js(expression) {
  const result = await call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
export const navigate = async (path = "/") => {
  await call("Page.navigate", { url: app + "/#" + path });
  await wait();
  await js("document.fonts.ready.then(()=>true)");
};
export const run = (fn, ...params) =>
  js("(" + fn.toString() + ")(..." + JSON.stringify(params) + ")");
export const viewport = (width, height) =>
  call("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
export const end = () => {
  ws.close();
  if (errors.length) throw new Error(JSON.stringify(errors));
};
await call("Page.enable");
await call("Runtime.enable");
