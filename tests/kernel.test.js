// FlClash 通用规则脚本（公共版）— 真 Mihomo 内核测试
// 用法: node tests/kernel.test.js <mihomo二进制路径> [脚本路径]
// 例:   node tests/kernel.test.js /path/to/mihomo-v1.19.34
//       node tests/kernel.test.js /path/to/mihomo-v1.18.7
// 说明: 节点均为本机假代理（http 型，指向本机假代理服务/已关闭端口），
//       只验证配置加载、分组构成、健康检查与故障转移行为，
//       不等于真实机场节点与真实网络出口测试。
//       故障转移用例会把生成配置里的测速地址临时改成本机可达的
//       等价地址（仅测试副本，脚本本体不动）——因为库存测速地址
//       是 https，经假代理无法完成 TLS，健康节点会被误判死亡。
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const net = require("net");
const { spawn } = require("child_process");
const os = require("os");

const CORE = process.argv[2];
const SCRIPT = process.argv[3] || path.join(__dirname, "..", "flclash-rules.js");
if (!CORE || !fs.existsSync(CORE)) { console.error("用法: node kernel.test.js <mihomo二进制> [脚本]"); process.exit(2); }
const GEODIR = process.env.GEODIR || "/home/hatch/workspace/goals/flclash-no-code-rule-tool/hidden_files/kernel-test";

let pass = 0, fail = 0;
const ok = (c, label, extra) => { if (c) pass++; else { fail++; console.log("FAIL:", label, extra ? JSON.stringify(extra).slice(0, 300) : ""); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- YAML 输出：先写 JSON，再用 PyYAML 转（JSON 直喂内核解析器不可靠） ----------
const { execFileSync } = require("child_process");
function toYAML(obj) {
  const tmp = path.join(os.tmpdir(), "pubk-" + process.pid + "-" + Math.random().toString(36).slice(2) + ".json");
  fs.writeFileSync(tmp, JSON.stringify(obj));
  try {
    return execFileSync("python3", ["-c",
      "import json,sys,yaml; d=json.load(open(sys.argv[1])); sys.stdout.write(yaml.safe_dump(d, allow_unicode=True, sort_keys=False))",
      tmp], { maxBuffer: 16 * 1024 * 1024 }).toString();
  } finally { fs.rmSync(tmp, { force: true }); }
}

// ---------- 假代理：CONNECT 隧道到本机目标站；明文 GET 直接回 204/200 ----------
function startFakeProxy() {
  return new Promise((resolve) => {
    const target = http.createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/plain" }); res.end("ok"); });
    target.listen(0, "127.0.0.1", () => {
      const tport = target.address().port;
      const srv = http.createServer((req, res) => { res.writeHead(req.url.includes("204") ? 204 : 200); res.end(); });
      srv.on("connect", (req, clientSocket, head) => {
        clientSocket.on("error", () => {});
        const up = net.connect(tport, "127.0.0.1", () => { clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n"); if (head && head.length) up.write(head); up.pipe(clientSocket); clientSocket.pipe(up); });
        up.on("error", () => clientSocket.destroy());
      });
      srv.listen(0, "127.0.0.1", () => resolve({ srv, target, port: srv.address().port }));
    });
  });
}

const loadMain = (src) => new Function(src + "\nreturn main;")();
const pubSrc = fs.readFileSync(SCRIPT, "utf8");

let seq = 0;
async function boot(cfgObj, label, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pubk-"));
  if (files) for (const [fn, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, fn), content);
  for (const f of ["geosite.dat", "geoip.metadb", "Country.mmdb"]) {
    try { fs.symlinkSync(path.join(GEODIR, f), path.join(dir, f)); } catch (e) {}
  }
  const apiPort = 19100 + (seq++) * 7;
  cfgObj["mixed-port"] = apiPort + 1;
  cfgObj["external-controller"] = "127.0.0.1:" + apiPort;
  cfgObj["allow-lan"] = false;
  cfgObj["log-level"] = "warning";
  fs.writeFileSync(path.join(dir, "config.yaml"), toYAML(cfgObj));
  const proc = spawn(CORE, ["-d", dir, "-f", "config.yaml"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  proc.stdout.on("data", (d) => { log += d; });
  proc.stderr.on("data", (d) => { log += d; });
  const api = (p, method) => new Promise((res, rej) => {
    const req = http.request({ host: "127.0.0.1", port: apiPort, path: p, method: method || "GET", timeout: 8000 }, (r) => {
      let b = ""; r.on("data", (c) => { b += c; }); r.on("end", () => { try { res(JSON.parse(b)); } catch (e) { res(b); } });
    });
    req.on("error", rej); req.on("timeout", () => req.destroy(new Error("timeout"))); req.end();
  });
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { await api("/version"); up = true; } catch (e) { await sleep(300); } }
  ok(up, label + " 内核启动并响应 API", log.slice(-300));
  return { proc, api, dir, log: () => log };
}
const kill = async (h) => { try { h.proc.kill("SIGKILL"); } catch (e) {} await sleep(300); fs.rmSync(h.dir, { recursive: true, force: true }); };
const enc = encodeURIComponent;

(async () => {
  const fake = await startFakeProxy();
  const LIVE = fake.port;
  const DEAD = 1; // 1 端口必然关闭
  const HN = (name, port) => ({ name, type: "http", server: "127.0.0.1", port });
  const patchUrls = (cfg) => { for (const g of cfg["proxy-groups"]) if (g.url) g.url = `http://127.0.0.1:${LIVE}/204`; return cfg; };

  // ---------- K1 纯内联 ----------
  {
    const m = loadMain(pubSrc);
    const cfg = m({ proxies: [HN("🇭🇰 香港-01", LIVE), HN("🇭🇰 香港-住宅-02", LIVE), HN("🇺🇸 美国-住宅-01", LIVE), HN("官网 example.com", LIVE)], rules: [], tun: { enable: true }, dns: { nameserver: ["https://d.example.com/dns-query#🌐 DNS 出口"] } });
    const h = await boot(cfg, "K1");
    if (h.proc.exitCode === null) {
      const all = await h.api("/proxies");
      const grp = all.proxies["🏠 纯净家宽"];
      ok(grp && JSON.stringify(grp.all) === JSON.stringify(["🇺🇸 美国-住宅-01", "🇭🇰 香港-住宅-02"]), "K1 纯净家宽成员与顺序", grp && grp.all);
      ok(Object.keys(all.proxies).length > 30, "K1 分组齐全");
    }
    await kill(h);
    console.log("K1 done");
  }
  // ---------- K2 纯 Provider（无健康检查配置） ----------
  {
    const provNodes = [HN("日本-01", LIVE), HN("日本-住宅-01", LIVE), HN("美国-01", LIVE)];
    const m = loadMain(pubSrc);
    const cfg = m({ proxies: [], rules: [], tun: { enable: true }, "proxy-providers": { p1: { type: "file", path: "./prov.yaml" } } });
    const h = await boot(patchUrls(cfg), "K2", { "prov.yaml": toYAML({ proxies: provNodes }) });
    if (h.proc.exitCode === null) {
      await h.api(`/group/${enc("🇯🇵 日本快速")}/delay?url=${enc(`http://127.0.0.1:${LIVE}/204`)}&timeout=3000`).catch(() => {});
      await sleep(500);
      const g = (await h.api("/proxies")).proxies["🇯🇵 日本快速"];
      ok(g && g.all && g.all.includes("日本-01"), "K2 日本快速含 Provider 节点", g && g.all);
      ok(g && g.now === "日本-01", "K2 无 Provider 健康检查时组仍选到活节点", g && g.now);
      const res = (await h.api("/proxies")).proxies["🏠 纯净家宽"];
      ok(res && res.all && res.all.includes("日本-住宅-01"), "K2 纯净家宽含 Provider 家宽节点", res && res.all);
    }
    await kill(h);
    console.log("K2 done");
  }
  // ---------- K3 混合下发 ----------
  {
    const m = loadMain(pubSrc);
    const cfg = m({ proxies: [HN("🇭🇰 香港-01", LIVE)], rules: [], tun: { enable: true }, "proxy-providers": { p1: { type: "file", path: "./prov.yaml" } } });
    const h = await boot(cfg, "K3", { "prov.yaml": toYAML({ proxies: [HN("日本-02", LIVE), HN("香港-02", LIVE)] }) });
    if (h.proc.exitCode === null) {
      // Provider 异步加载，轮询等成员补齐（最多约 10 秒）
      let all = {};
      for (let i = 0; i < 20; i++) {
        all = (await h.api("/proxies")).proxies;
        const hk0 = all["🇭🇰 香港快速"];
        if (hk0 && hk0.all && hk0.all.includes("香港-02")) break;
        await sleep(500);
      }
      const hk = all["🇭🇰 香港快速"];
      ok(hk && hk.all.includes("🇭🇰 香港-01") && hk.all.includes("香港-02"), "K3 香港快速 = 内联 + Provider", hk && hk.all);
      ok(hk && new Set(hk.all).size === hk.all.length, "K3 香港快速无重复成员", hk && hk.all);
      const jp = all["🇯🇵 日本快速"];
      ok(jp && jp.all && jp.all.includes("日本-02"), "K3 无内联成员的日本快速由 Provider 补入", jp && jp.all);
    }
    await kill(h);
    console.log("K3 done");
  }
  // ---------- K4 自有层（测试副本填占位名单）+ 两级回落 ----------
  {
    const srcFill = pubSrc.replace(
      'const 我的自有节点 = [\n// 例: "MyServer-DE_host",\n// 例: "自建-美国-01",\n];',
      'const 我的自有节点 = [\n"MyServer-DE_host",\n];'
    );
    ok(srcFill !== pubSrc, "K4 名单替换成功");
    const m = loadMain(srcFill);
    const cfg = m({ proxies: [], rules: [], tun: { enable: true }, "proxy-providers": { p1: { type: "file", path: "./prov.yaml" } } });
    const h = await boot(patchUrls(cfg), "K4", { "prov.yaml": toYAML({ proxies: [HN("MyServer-DE_host", DEAD), HN("🇺🇸 美国-住宅-LIVE", LIVE)] }) });
    if (h.proc.exitCode === null) {
      const testUrl = enc(`http://127.0.0.1:${LIVE}/204`);
      // 故障转移由健康检查驱动且启动期有懒加载竞态：轮询触发检查直到回落（最多约 20 秒）
      let all = {}, pref = null;
      for (let i = 0; i < 20; i++) {
        for (const gname of ["🔐 自有节点", "🏠 纯净家宽", "🔐 自有优先"]) {
          await h.api(`/group/${enc(gname)}/delay?url=${testUrl}&timeout=3000`).catch(() => {});
        }
        await sleep(700);
        all = (await h.api("/proxies")).proxies;
        pref = all["🔐 自有优先"];
        if (pref && pref.now === "🏠 纯净家宽") break;
      }
      ok(all["🔐 自有节点"] && all["🔐 自有节点"].all.includes("MyServer-DE_host"), "K4 自有组含占位节点", all["🔐 自有节点"] && all["🔐 自有节点"].all);
      ok(!!all["🔐 自有·德国"], "K4 自有·德国子组存在");
      ok(pref && pref.now === "🏠 纯净家宽", "K4 自有全死时自有优先回落纯净家宽", pref && pref.now);
    }
    await kill(h);
    console.log("K4 done");
  }
  // ---------- K5 退化：只有说明节点 ----------
  {
    const m = loadMain(pubSrc);
    const cfg = m({ proxies: [HN("官网 example.com", LIVE), HN("剩余流量 100G", LIVE)], rules: [], tun: { enable: true } });
    const h = await boot(cfg, "K5");
    if (h.proc.exitCode === null) {
      const g = (await h.api("/proxies")).proxies["⚡ 快速自动"];
      ok(g && g.all && g.all.length === 2, "K5 退化订阅可加载且兜底组非空", g && g.all);
    }
    await kill(h);
    console.log("K5 done");
  }
  // ---------- K6 R1 回归：英文代码名（大小写与正则字面不一致）在 Provider 模式下应被地区组吸收 ----------
  // v1.0.0 及更早：JS 侧正则带 i 标志、序列化成内核 filter 后大小写敏感，P-JP-01 不被吸收（既有限制）。
  // v1.0.1 起 filter 统一带 (?i) 前缀，本用例断言吸收成立，计入通过/失败。详见 tests/risk-list.md R1。
  {
    const m = loadMain(pubSrc);
    const cfg = m({ proxies: [], rules: [], tun: { enable: true }, "proxy-providers": { p1: { type: "file", path: "./prov.yaml" } } });
    const h = await boot(cfg, "K6", { "prov.yaml": toYAML({ proxies: [HN("P-JP-01", LIVE), HN("US-01", LIVE)] }) });
    if (h.proc.exitCode === null) {
      await sleep(1500);
      const all = (await h.api("/proxies")).proxies;
      const jp = all["🇯🇵 日本快速"];
      const us = all["🇺🇸 美国快速"];
      ok(!!(jp && jp.all && jp.all.includes("P-JP-01")), "K6 英文代码名 P-JP-01 被日本快速吸收（R1 已修复）", jp && jp.all);
      ok(!!(us && us.all && us.all.includes("US-01")), "K6 英文代码名 US-01 被美国快速吸收（R1 已修复）", us && us.all);
    }
    await kill(h);
    console.log("K6 done");
  }

  fake.srv.close(); fake.target.close();
  console.log(`\n内核测试 (${CORE}): PASS ${pass} / FAIL ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("RUNNER ERROR", e); process.exit(2); });
