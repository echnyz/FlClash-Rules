// FlClash 通用规则脚本（公共版）— 配置生成测试 + 与个人版 v5.4 的回归对照
// 运行：node tests/config-gen.test.js [脚本路径]
// 默认测试 ../flclash-rules.js，并与个人版基线（若存在）做归一化回归对照。
"use strict";
const fs = require("fs");
const path = require("path");

const PUB = process.argv[2] || path.join(__dirname, "..", "flclash-rules.js");
const BASE = "/home/hatch/workspace/goals/flclash-no-code-rule-tool/files/flclash-my-rules-v5.4.js";

let pass = 0, fail = 0;
const ok = (cond, label, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("FAIL:", label, extra ? JSON.stringify(extra).slice(0, 300) : ""); }
};
const loadMain = (src) => new Function(src + "\nreturn main;")();
const pubSrc = fs.readFileSync(PUB, "utf8");
const pubMain = loadMain(pubSrc);

const N = (name, extra) => Object.assign({ name, type: "ss", server: "10.0.0.9", port: 443, cipher: "aes-128-gcm", password: "x" }, extra);
const names = (g) => g.proxies || [];
const byName = (cfg, n) => cfg["proxy-groups"].find((g) => g.name === n);

// 通用不变量：组名不重复、显式成员都存在、规则目标都存在、无空 proxies 数组、DNS 引用组齐全
function invariants(cfg, label) {
  const gs = cfg["proxy-groups"];
  const gn = gs.map((g) => g.name);
  ok(new Set(gn).size === gn.length, label + " 组名无重复");
  const nodeNames = (cfg.proxies || []).map((p) => p.name);
  const valid = new Set([...gn, ...nodeNames, "DIRECT", "REJECT"]);
  for (const g of gs) {
    if (Array.isArray(g.proxies)) {
      ok(g.proxies.length > 0, label + " 无空 proxies 数组: " + g.name);
      for (const m of g.proxies) ok(valid.has(m), label + " 成员存在: " + g.name + " -> " + m);
    }
  }
  for (const r of cfg.rules || []) {
    const t = r.replace(/,no-resolve$/, "").split(",").pop();
    ok(valid.has(t), label + " 规则目标存在: " + r.slice(0, 60));
  }
  // DNS #引用
  const refs = new Set();
  const walk = (v) => {
    if (typeof v === "string") { const i = v.lastIndexOf("#"); if (i >= 0 && i < v.length - 1) refs.add(v.slice(i + 1).trim()); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(cfg.dns);
  for (const r of refs) ok(gn.includes(r), label + " DNS 引用组存在: " + r);
}

const baseInput = () => ({ proxies: [], rules: [], tun: { enable: true } });

// ---------- T1 纯内联普通订阅 ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01"), N("🇭🇰 香港-住宅-02"), N("🇯🇵 日本-01"), N("🇺🇸 美国-住宅-01"), N("🇺🇸 美国-01"), N("官网 example.com")];
  inp.dns = { nameserver: ["https://d.example.com/dns-query#🌐 DNS 出口"] };
  const cfg = pubMain(JSON.parse(JSON.stringify(inp)));
  invariants(cfg, "T1");
  ok(names(byName(cfg, "🏠 纯净家宽")).join() === "🇺🇸 美国-住宅-01,🇭🇰 香港-住宅-02", "T1 纯净家宽成员与排序", names(byName(cfg, "🏠 纯净家宽")));
  ok(!byName(cfg, "🔐 自有节点"), "T1 默认无自有组");
  ok(names(byName(cfg, "🤖 国外AI"))[0] === "🏠 纯净家宽", "T1 国外AI 默认纯净家宽");
  console.log("T1 done, groups:", cfg["proxy-groups"].length);
}
// ---------- T2 纯内联无家宽 ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01"), N("🇯🇵 日本-01")];
  const cfg = pubMain(inp);
  invariants(cfg, "T2");
  ok(names(byName(cfg, "🏠 纯净家宽")).length === 2, "T2 无家宽时纯净家宽降级为全部真实节点");
  console.log("T2 done");
}
// ---------- T3 纯 Provider ----------
{
  const inp = baseInput();
  inp["proxy-providers"] = { p1: { type: "http", url: "https://example.com/sub", path: "./p1.yaml", interval: 3600 } };
  const cfg = pubMain(inp);
  invariants(cfg, "T3");
  ok(cfg["proxy-groups"].length === 93, "T3 运行时模式 93 组（空自有名单；填 1 条德国自有则为 97）", cfg["proxy-groups"].length);
  ok(byName(cfg, "🇭🇰 香港快速")["include-all"] === true, "T3 地区组 include-all");
  console.log("T3 done, groups:", cfg["proxy-groups"].length);
}
// ---------- T4 内联 + Provider 混合 ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01"), N("🇺🇸 美国-住宅-01")];
  inp["proxy-providers"] = { p1: { type: "http", url: "https://example.com/sub", path: "./p1.yaml", interval: 3600 } };
  const cfg = pubMain(inp);
  invariants(cfg, "T4");
  ok(cfg["proxy-groups"].length === 95, "T4 混合 95 组（空自有名单；个人版填 1 条时为 99）", cfg["proxy-groups"].length);
  const hk = byName(cfg, "🇭🇰 香港快速");
  ok(Array.isArray(hk.use) && hk.use.join() === "p1" && names(hk).join() === "🇭🇰 香港-01", "T4 香港快速 use+内联成员");
  const jp = byName(cfg, "🇯🇵 日本纯净");
  ok(jp && Array.isArray(jp.use) && !("proxies" in jp), "T4 无内联成员的地区组省略 proxies 键");
  console.log("T4 done, groups:", cfg["proxy-groups"].length);
}
// ---------- T5 只有说明节点（退化） ----------
{
  const inp = baseInput();
  inp.proxies = [N("官网 example.com"), N("剩余流量 100G")];
  const cfg = pubMain(inp);
  invariants(cfg, "T5");
  ok(names(byName(cfg, "⚡ 快速自动")).length === 2, "T5 快速自动兜底到全部节点名");
  ok(names(byName(cfg, "🏠 纯净家宽")).length === 2, "T5 纯净家宽兜底到全部节点名");
  console.log("T5 done");
}
// ---------- T6 无任何节点 ----------
{
  const cfg = pubMain(baseInput());
  invariants(cfg, "T6");
  ok(cfg["proxy-groups"].length === 93, "T6 空订阅走运行时模式可生成");
  console.log("T6 done");
}
// ---------- T7 多 Provider 混合 ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01")];
  inp["proxy-providers"] = {
    pa: { type: "http", url: "https://a.example.com/s", path: "./pa.yaml", interval: 3600 },
    pb: { type: "http", url: "https://b.example.com/s", path: "./pb.yaml", interval: 3600 },
  };
  const cfg = pubMain(inp);
  invariants(cfg, "T7");
  ok((byName(cfg, "🇭🇰 香港快速").use || []).join() === "pa,pb", "T7 use 含全部 Provider");
  console.log("T7 done");
}
// ---------- T8 增强 DNS 开（默认） ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01")];
  const cfg = pubMain(inp);
  ok(cfg.ipv6 === true && cfg.dns && cfg.dns["enhanced-mode"] === "fake-ip", "T8 内置 DNS 生效");
  ok(JSON.stringify(cfg.tun["inet6-address"]) === '["2001:2::1/126"]', "T8 TUN inet6 配套");
  console.log("T8 done");
}
// ---------- T9 增强 DNS 关（测试副本改开关） ----------
{
  const srcOff = pubSrc.replace("const 启用增强DNS = true;", "const 启用增强DNS = false;");
  ok(srcOff !== pubSrc, "T9 开关替换成功");
  const m = loadMain(srcOff);
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01")];
  inp.dns = { enable: true, nameserver: ["https://dns.example.com/dns-query#🌐 DNS 出口"] };
  inp.ipv6 = false;
  const cfg = m(inp);
  invariants(cfg, "T9");
  ok(cfg.ipv6 === false, "T9 顶层 ipv6 保留订阅原值");
  ok(!("inet6-address" in cfg.tun), "T9 TUN inet6 不被覆盖");
  ok(cfg.dns.nameserver[0].includes("dns.example.com"), "T9 订阅 DNS 原样保留");
  console.log("T9 done");
}
// ---------- T10 自有名单为空（公共版默认，T1 已覆盖结构，这里查严格组） ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇺🇸 美国-住宅-01"), N("🇭🇰 香港-01")];
  const cfg = pubMain(inp);
  for (const g of ["🤖 国外AI", "💳 金融支付", "🎓 国外学校"]) {
    ok(names(byName(cfg, g))[0] === "🏠 纯净家宽", "T10 " + g + " 默认纯净家宽");
  }
  ok(!byName(cfg, "🔐 自有优先"), "T10 无自有优先组");
  console.log("T10 done");
}
// ---------- T11 自有匹配成功（测试副本填占位名单） ----------
{
  const srcFill = pubSrc.replace(
    'const 我的自有节点 = [\n// 例: "MyServer-DE_host",\n// 例: "自建-美国-01",\n];',
    'const 我的自有节点 = [\n"MyServer-DE_host",\n"自建-美国-01",\n];'
  );
  ok(srcFill !== pubSrc, "T11 名单替换成功");
  const m = loadMain(srcFill);
  const inp = baseInput();
  inp.proxies = [N("koyeb风格 MyServer-DE_host"), N("自建-美国-01"), N("🇭🇰 香港-住宅-01"), N("🇭🇰 香港-01")];
  const cfg = m(inp);
  invariants(cfg, "T11");
  const own = byName(cfg, "🔐 自有节点");
  ok(own && names(own).length === 2, "T11 自有组 2 名成员", own && names(own));
  ok(!!byName(cfg, "🔐 自有·德国") && !!byName(cfg, "🔐 自有·美国"), "T11 地区子组建成");
  ok(names(byName(cfg, "🤖 国外AI"))[0] === "🔐 自有优先", "T11 国外AI 默认自有优先");
  ok(names(byName(cfg, "🔐 自有优先")).join() === "🔐 自有节点,🏠 纯净家宽", "T11 自有优先成员顺序");
  console.log("T11 done");
}
// ---------- T12 自有名单填了但节点不存在 ----------
{
  const srcFill = pubSrc.replace(
    'const 我的自有节点 = [\n// 例: "MyServer-DE_host",\n// 例: "自建-美国-01",\n];',
    'const 我的自有节点 = [\n"不存在的节点-XYZ",\n];'
  );
  const m = loadMain(srcFill);
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-住宅-01"), N("🇭🇰 香港-01")];
  const cfg = m(inp);
  invariants(cfg, "T12");
  ok(!byName(cfg, "🔐 自有节点"), "T12 对不上就不建自有组");
  ok(names(byName(cfg, "🤖 国外AI"))[0] === "🏠 纯净家宽", "T12 严格组回落纯净家宽");
  console.log("T12 done");
}
// ---------- T13 地区识别边界 ----------
{
  const cases = [
    ["US", "美国"], ["美国 IEPL", "美国"], ["🇺🇸 US-01", "美国"], ["New York", "美国"],
    ["Tokyo", "日本"], ["香港", "香港"], ["HK", "香港"], ["🇭🇰 HK-01", "香港"],
    ["印度尼西亚-01", "印度尼西亚"], ["India-01", "印度"], ["Russia-01", "俄罗斯"],
    ["无地区信号的节点", null], ["Singapore", "新加坡"], ["London UK", "英国"],
  ];
  const inp = baseInput();
  inp.proxies = cases.map(([n]) => N(n));
  const cfg = pubMain(inp);
  for (const [node, region] of cases) {
    let found = null;
    for (const g of cfg["proxy-groups"]) {
      if ((g.proxies || []).includes(node) && /快速$/.test(g.name) && !g.name.startsWith("🌐")) { found = g.name; break; }
    }
    if (region === null) {
      const other = byName(cfg, "🌐 其他地区");
      ok(other && names(other).includes(node), "T13 无信号进其他地区: " + node);
    } else {
      ok(found && found.includes(region), "T13 " + node + " -> " + region, found);
    }
  }
  // Russia 不得进美国组
  const us = cfg["proxy-groups"].find((g) => g.name.includes("美国快速"));
  ok(!(us && names(us).includes("Russia-01")), "T13 Russia 不误判美国");
  console.log("T13 done");
}
// ---------- T14 DNS 引用组缺失自动补建（增强DNS关、订阅引用非标准组名） ----------
{
  const srcOff = pubSrc.replace("const 启用增强DNS = true;", "const 启用增强DNS = false;");
  const m = loadMain(srcOff);
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01")];
  inp.dns = { nameserver: ["https://dns.example.com/dns-query#🔐 自定义出口", "https://dns2.example.com/dns-query#🌐 DNS 出口"] };
  const cfg = m(inp);
  invariants(cfg, "T14");
  ok(!!byName(cfg, "🔐 自定义出口"), "T14 非标准引用组被补建");
  console.log("T14 done");
}

// ---------- T15 自动选速组为 smart（v1.0.5），DNS 出口仍为 url-test ----------
{
  const inp = baseInput();
  inp.proxies = [N("🇭🇰 香港-01"), N("🇭🇰 香港-住宅-02"), N("🇯🇵 日本-01"), N("🇺🇸 美国-住宅-01")];
  inp.dns = { nameserver: ["https://d.example.com/dns-query#🌐 DNS 出口"] };
  const cfg = pubMain(inp);
  invariants(cfg, "T15");
  const hk = byName(cfg, "🇭🇰 香港快速");
  ok(hk && hk.type === "smart", "T15 地区快速组为 smart", hk && hk.type);
  ok(hk && !("lazy" in hk) && !("timeout" in hk) && !("max-failed-times" in hk), "T15 smart 组不带 lazy/timeout/max-failed-times");
  ok(hk && hk.url === "https://www.gstatic.com/generate_204" && hk.tolerance === 50 && hk.interval === 300, "T15 smart 组保留测速地址/tolerance/interval");
  const auto = byName(cfg, "⚡ 快速自动");
  ok(auto && auto.type === "smart" && auto.interval === 600, "T15 ⚡ 快速自动为 smart（interval 600）", auto && auto.type);
  const dns = byName(cfg, "🌐 DNS 出口");
  ok(dns && dns.type === "url-test" && dns.lazy === true && dns.timeout === 3000 && dns["max-failed-times"] === 3, "T15 🌐 DNS 出口仍为 url-test，参数不变", dns && dns.type);
  console.log("T15 done");
}

// ---------- 回归对照：公共版 vs v5.4 归一化基线（清空单+开关归位后应逐项一致） ----------
if (fs.existsSync(BASE)) {
  let base = fs.readFileSync(BASE, "utf8");
  base = base.replace(/const 我的直连域名 = \[[^\]]*\];/, "const 我的直连域名 = [];")
             .replace(/const 我的自有节点 = \[[^\]]*\];/, "const 我的自有节点 = [];")
             .replace("const 封锁自带DNS = true;", "const 封锁自带DNS = false;");
  const bm = loadMain(base);
  const scenarios = {
    R1纯内联: () => { const i = baseInput(); i.proxies = [N("🇭🇰 香港-01"), N("🇭🇰 香港-住宅-02"), N("🇯🇵 日本-01"), N("🇺🇸 美国-住宅-01"), N("官网 x.com")]; i.dns = { nameserver: ["https://d.example.com/dns-query#🌐 DNS 出口"] }; return i; },
    R2无家宽: () => { const i = baseInput(); i.proxies = [N("🇭🇰 香港-01"), N("🇯🇵 日本-01")]; return i; },
    R3纯Provider: () => { const i = baseInput(); i["proxy-providers"] = { p1: { type: "http", url: "https://e.com/s", path: "./p.yaml", interval: 3600 } }; return i; },
    R4混合: () => { const i = baseInput(); i.proxies = [N("🇭🇰 香港-01"), N("🇺🇸 美国-住宅-01")]; i["proxy-providers"] = { p1: { type: "http", url: "https://e.com/s", path: "./p.yaml", interval: 3600 } }; return i; },
    R5退化: () => { const i = baseInput(); i.proxies = [N("官网 x.com"), N("剩余流量 1G")]; return i; },
  };
  const canon = (v) => JSON.stringify(v, (k, val) => {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const o = {}; for (const kk of Object.keys(val).sort()) o[kk] = val[kk]; return o;
    } return val;
  });
  // v1.0.1 起公共版 filter / exclude-filter 带 (?i) 前缀（R1 修复），
  // 与 v5.4 基线（无此修复）的唯一预期差异就是这些前缀，对照前先剥掉。
  const stripCI = (v) => { const c = JSON.parse(JSON.stringify(v)); for (const g of c["proxy-groups"] || []) for (const k of ["filter", "exclude-filter"]) if (typeof g[k] === "string") g[k] = g[k].split("(?i)").join(""); return c; };
  // v1.0.4 起「🛡️ 人机验证」组不再回落纯净家宽（自有组没建成时
  // 兜底 DIRECT），与 v5.4 基线的唯一预期差异就是该组的 proxies
  // （已逐场景核对原始 diff：仅此一处），对照前把两边该字段
  // 统一抹平，其余字段仍逐项对照。
  const stripCaptcha = (v) => { const c = JSON.parse(JSON.stringify(v)); for (const g of c["proxy-groups"] || []) if (g.name === "🛡️ 人机验证") g.proxies = "<CAPTCHA>"; return c; };
  // v1.0.5 起自动选速组（地区「快速」组、「🌐 其他地区」、
  // ⚡ 快速自动）由 url-test 改 smart，与 v5.4 基线的唯一预期
  // 差异就是这些组的类型与三项健康检查键（smart 不带
  // lazy / timeout / max-failed-times），对照前把智能组映射
  // 回 url-test 参数；基线本来就是 url-test，该映射对它
  // 无操作。
  const isFast = (g) => g.name === "⚡ 快速自动" || g.name === "🌐 其他地区" || g.name.endsWith("快速");
  const stripSmart = (v) => { const c = JSON.parse(JSON.stringify(v)); for (const g of c["proxy-groups"] || []) if (isFast(g) && g.type === "smart") { g.type = "url-test"; g.lazy = true; g.timeout = 3000; g["max-failed-times"] = 3; } return c; };
  for (const [label, mk] of Object.entries(scenarios)) {
    const a = stripSmart(stripCaptcha(stripCI(pubMain(mk()))));
    const b = stripSmart(stripCaptcha(bm(mk())));
    ok(canon(a) === canon(b), "回归 " + label + " 与归一化 v5.4 逐项一致");
    console.log("回归", label, canon(a) === canon(b) ? "IDENTICAL" : "DIFF");
  }
} else {
  console.log("基线文件不存在，跳过回归对照");
}

console.log(`\n配置生成测试: PASS ${pass} / FAIL ${fail}`);
process.exit(fail ? 1 : 0);
