#!/usr/bin/env node
/**
 * verify.mjs —— 会员 360 原型自检：源码卫生 + 无头浏览器渲染断言 + 画板截图。
 * 用法: node scripts/verify.mjs [--static-only] [--no-shots]
 * 退出码: 0 全部通过 / 1 有断言失败 / 2 用法或环境问题。
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const PROTO = path.join(ROOT, "prototype");
const SHOTS = path.join(ROOT, "docs", "screens");
const STATIC_ONLY = process.argv.includes("--static-only");
const NO_SHOTS = process.argv.includes("--no-shots");

const results = [];
function pass(name, detail) { results.push({ ok: true, name, detail: detail || "" }); }
function fail(name, detail) { results.push({ ok: false, name, detail: detail || "" }); }
function check(name, cond, detail) { cond ? pass(name, detail) : fail(name, detail); }

const read = (p) => fs.readFileSync(p, "utf8");
const count = (s, sub) => s.split(sub).length - 1;

/* ---------------- 1. 源码卫生 ---------------- */
const html = read(path.join(PROTO, "index.html"));
const css = read(path.join(PROTO, "styles.css"));
const js = read(path.join(PROTO, "app.js"));
const sources = { "prototype/index.html": html, "prototype/styles.css": css, "prototype/app.js": js };
for (const rel of ["README.md", "docs/interaction.md", "scripts/verify.mjs"]) {
  const p = path.join(ROOT, rel);
  if (fs.existsSync(p)) sources[rel] = read(p);
}
const all = Object.values(sources).join("\n");

check("index.html 引用本地样式与脚本", html.includes('href="styles.css"') && html.includes('src="app.js"') && !/https?:\/\//i.test(html), "无外部资源引用");
check("styles.css 无外链字体或图片", !/url\(\s*['"]?https?:/i.test(css), "");
check("页面声明语言与视口", /<html lang="zh-CN">/.test(html) && /name="viewport"/.test(html), "");

/* 检测用的字面量按片段拼接：本仓库自身也要通过这套卫生检查，不能在脚本里留下被扫的原文。 */
const FRAG = (...parts) => parts.join("");
const LOOPBACK_HOSTS = [FRAG("local", "host"), ["127", "0", "0", "1"].join("\\."), "0\\.0\\.0\\.0"].join("|");
const BANNED = [
  { id: "平台密钥", re: new RegExp(FRAG("cp", "h_") + "[A-Za-z0-9]{6,}") },
  { id: "GitHub token", re: new RegExp(FRAG("gh", "[pou]_") + "[A-Za-z0-9]{10,}") },
  { id: "Authorization 头", re: /Authorization\s*:\s*Bearer/i },
  { id: "本机回环地址", re: new RegExp("\\b(?:" + LOOPBACK_HOSTS + ")\\b", "i") },
  { id: "裸 IP", re: /\b\d{1,3}(?:\.\d{1,3}){3}\b/ },
  { id: "40 位 sha", re: /\b[0-9a-f]{40}\b/i },
  { id: "待办标记", re: new RegExp("\\b" + FRAG("TO", "DO") + "\\b|\\b" + FRAG("x", "xx") + "\\b|" + FRAG("lorem", " ipsum") + "|" + FRAG("place", "holder"), "i") },
  { id: "Windows 绝对路径", re: /[A-Za-z]:\\[A-Za-z0-9_.\\-]{2,}/ }
];
const HYGIENE_SAMPLE = [
  FRAG("cp", "h_abcdefgh"),
  FRAG("gh", "p_0123456789abcdef"),
  FRAG("Authorization", ": ", "Bearer x"),
  FRAG("local", "host") + ":8080",
  ["10", "1", "2", "3"].join("."),
  "0123456789abcdef".repeat(2) + "01234567",
  FRAG("TO", "DO") + ": fix",
  "C" + ":" + "\\" + "tmp" + "\\" + "x"
].join(" | ");
check("卫生规则自检：样例全部命中", BANNED.every((rule) => rule.re.test(HYGIENE_SAMPLE)), "");
for (const rule of BANNED) {
  const hit = all.match(rule.re);
  check("源码无" + rule.id, !hit, hit ? "命中: " + hit[0].slice(0, 40) : "");
}

/* ---------------- 2. 需求静态约束 ---------------- */
const industryBg = (css.match(/\.tag--industry\s*\{[^}]*background[\t ]*:[\t ]*#([0-9a-f]{6})/i) || [])[1];
const needBg = (css.match(/\.tag--need\s*\{[^}]*background[\t ]*:[\t ]*#([0-9a-f]{6})/i) || [])[1];
const skillBg = (css.match(/\.tag--skill\s*\{[^}]*background[\t ]*:[\t ]*#([0-9a-f]{6})/i) || [])[1];
check("三类标签颜色互不相同", Boolean(industryBg && needBg && skillBg) && new Set([industryBg, needBg, skillBg]).size === 3, [industryBg, needBg, skillBg].map(function (v) { return v ? "#" + v : v; }).join(" / "));

const contactsBlock = js.slice(js.indexOf("contacts: ["), js.indexOf("]\n};"));
const nameMatches = [...contactsBlock.matchAll(/name: "([^"]+)"/g)].map((m) => m[1]);
check("样例联系人为 4 名且姓名带（虚构）", nameMatches.length === 4 && nameMatches.every((n) => n.endsWith("（虚构）")), nameMatches.join("、"));
check("示例企业为虚构命名", js.includes("示例新材料有限公司") && js.includes("示例"), "");
check("脱敏函数按 3+4 位保留", /slice\(0, 3\)\s*\+\s*"\*\*\*\*"\s*\+\s*digits\.slice\(-4\)/.test(js), "");
check("标签区包含三类标签", ["行业标签", "需求标签", "能力标签"].every((t) => js.includes(t)), "");
check("页内四个标签页", ["档案", "时间线", "权益与合同", "商机"].every((t) => js.includes(t)), "");

/* ---------------- 3. 无头渲染 ---------------- */
function findBrowser() {
  const cands = [process.env.EDGE_BIN].filter(Boolean);
  const bases = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const rels = [
    ["Microsoft", "Edge", "Application", "msedge.exe"],
    ["Google", "Chrome", "Application", "chrome.exe"]
  ];
  for (const base of bases) for (const rel of rels) cands.push(path.join(base, ...rel));
  for (const dir of String(process.env.PATH || "").split(path.delimiter)) {
    if (!dir) continue;
    for (const exe of ["msedge.exe", "chrome.exe"]) {
      try { cands.push(path.join(dir, exe)); } catch (err) { /* 跳过非法 PATH 项 */ }
    }
  }
  for (const c of cands) { try { if (fs.existsSync(c)) return c; } catch (err) { /* 跳过不可读路径 */ } }
  return null;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "m360-"));
const profile = path.join(tmp, "profile");
const pageUrl = (state, demo) => "file:///" + encodeURI(path.join(PROTO, "index.html").replace(/\\/g, "/")) +
  (demo ? "?demo=" + demo : "") + "#/state/" + state;

function render(state, shotPath, demo, size) {
  const browser = BIN;
  const key = state + (demo ? "-" + demo : "");
  const domFile = path.join(tmp, "dom-" + key + ".html");
  const errFile = path.join(tmp, "err-" + key + ".log");
  const args = ["--headless=old", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
    "--user-data-dir=" + profile, "--virtual-time-budget=2000",
    "--window-size=" + (size || SHOT_SIZE[state] || "1440,1500")];
  if (shotPath && !NO_SHOTS) args.push("--screenshot=" + shotPath);
  args.push("--dump-dom", pageUrl(state, demo));
  const outFd = fs.openSync(domFile, "w");
  const errFd = fs.openSync(errFile, "w");
  const r = spawnSync(browser, args, { stdio: ["ignore", outFd, errFd], timeout: 90000 });
  fs.closeSync(outFd);
  fs.closeSync(errFd);
  const dom = fs.readFileSync(domFile, "utf8");
  const err = fs.readFileSync(errFile, "utf8");
  return { dom, err: err, status: r.status, error: r.error };
}

const SHOT_SIZE = {
  normal: "1440,1560",
  empty: "1440,1180",
  missing: "1440,1520",
  masked: "1440,1620",
  skeleton: "1440,1080",
  error: "1440,820"
};

const BIN = findBrowser();
check("找到无头浏览器", Boolean(BIN), BIN ? path.basename(BIN) + "（本机路径已隐去）" : "未找到 Edge/Chrome，可设置 EDGE_BIN");
if (!BIN) { printSummary(); process.exit(2); }
fs.mkdirSync(SHOTS, { recursive: true });

/* ---------------- 4. 各状态断言 ---------------- */
const SHOT_NAMES = {
  normal: "01-normal.png",
  empty: "02-contacts-empty.png",
  missing: "03-fields-missing.png",
  masked: "04-guest-masked.png",
  skeleton: "05-loading-skeleton.png",
  error: "06-load-error.png"
};

const dom = {};
for (const state of Object.keys(SHOT_NAMES)) {
  const shot = path.join(SHOTS, SHOT_NAMES[state]);
  const out = render(state, shot);
  dom[state] = out.dom;
  check("状态 " + state + " 渲染无脚本错误", out.status === 0 && !/Uncaught|SyntaxError|ReferenceError/i.test(out.err), out.status === 0 ? "" : "exit " + out.status);
  check("状态 " + state + " 输出非空", out.dom.length > 1200, out.dom.length + " 字符");
  if (!NO_SHOTS) {
    const size = fs.existsSync(shot) ? fs.statSync(shot).size : 0;
    check("状态 " + state + " 画板截图已生成", size > 20000, SHOT_NAMES[state] + " " + Math.round(size / 1024) + " KB");
  }
}

/* 交互分镜：与真实点击走同一批函数，覆盖新增/删除/抽屉 */
const DEMO_FRAMES = [
  { demo: "tag-add", file: "07-tag-add-form.png", size: "1440,780" },
  { demo: "tag-added", file: "08-tag-added.png", size: "1440,780" },
  { demo: "tag-deleted", file: "09-tag-deleted.png", size: "1440,780" },
  { demo: "drawer-record", file: "10-drawer-record.png", size: "1440,900" }
];
const demoDom = {};
for (const frame of DEMO_FRAMES) {
  const shot = path.join(SHOTS, frame.file);
  const outR = render("normal", shot, frame.demo, frame.size);
  demoDom[frame.demo] = outR.dom;
  check("交互分镜 " + frame.demo + " 渲染无错误", outR.status === 0 && !/Uncaught|SyntaxError|ReferenceError/i.test(outR.err), "");
  if (!NO_SHOTS) {
    const size = fs.existsSync(shot) ? fs.statSync(shot).size : 0;
    check("交互分镜 " + frame.demo + " 截图已生成", size > 15000, frame.file + " " + Math.round(size / 1024) + " KB");
  }
}
check("AC2 新增标签：表单打开且可输入", /<form class="tag-form" data-form="tag" data-group="industry"/.test(demoDom["tag-add"]) && demoDom["tag-add"].includes("tag-input-industry"), "");
check("AC2 新增标签：提交后行业标签变为 4 个", count(demoDom["tag-added"], 'class="tag tag--industry"') === 4 && demoDom["tag-added"].includes("低碳工艺"), "");
check("AC2 删除标签：删除后行业标签变为 2 个且有撤销提示", count(demoDom["tag-deleted"], 'class="tag tag--industry"') === 2 && demoDom["tag-deleted"].includes("已删除标签"), "");
check("快捷按钮打开抽屉", demoDom["drawer-record"].includes('data-testid="drawer"') && demoDom["drawer-record"].includes("记录互动") && demoDom["drawer-record"].includes('name="纪要"'), "");

const n = dom.normal;
check("AC1 页头 6 个信息项", count(n, 'data-counted="info"') === 6, count(n, 'data-counted="info"') + " 项");
check("AC1 三个快捷按钮", count(n, 'data-counted="quick"') === 3 && ["记录互动", "发起对接", "新建待办"].every((t) => n.includes(t)), "");
check("AC1 页头含企业名称/等级/入驻状态/负责员工/倒计时",
  ["示例新材料有限公司", "金卡会员 · L3", "已入驻", "陈立（虚构）", "合同到期倒计时"].every((t) => n.includes(t)) && /\d+ 天/.test(n), "");
check("AC1 页头信息项标注（testid）齐全", ["hdr-logo", "hdr-company", "hdr-tier", "hdr-onboard", "hdr-owner", "hdr-countdown"].every((id) => n.includes('data-testid="' + id + '"')), "");
check("AC1 三个快捷按钮标注齐全", ["quick-record", "quick-connect", "quick-task"].every((id) => n.includes('data-testid="' + id + '"')), "");
check("AC2 标签区三组且可增删", ["tag-group-industry", "tag-group-need", "tag-group-skill"].every((id) => n.includes('data-testid="' + id + '"')) && count(n, 'data-action="del-tag"') >= 9 && count(n, 'data-action="add-tag"') === 3, "删除按钮 " + count(n, 'data-action="del-tag"') + " 个");
check("AC2 三类标签渲染出不同颜色类", ["tag--industry", "tag--need", "tag--skill"].every((c) => n.includes(c)), "");
check("AC3 状态一 联系人为空", count(dom.empty, 'data-testid="contact-card"') === 0 && dom.empty.includes('data-testid="contacts-empty"') && dom.empty.includes("该会员暂无联系人"), "");
check("AC3 状态二 待补充可点击补录", count(dom.missing, 'data-action="fill"') === 2 && dom.missing.includes("待补充") && dom.missing.includes('data-testid="field-main"') && dom.missing.includes('data-testid="field-room"'), count(dom.missing, 'data-action="fill"') + " 个待补充字段");
check("AC3 状态三 非负责员工联系方式脱敏", /1\d{2}\*{4}\d{4}/.test(dom.masked) && !dom.masked.includes("138 0000 0000") && !dom.masked.includes("139 0000 0001") && dom.masked.includes("周敏（虚构）") && dom.masked.includes('data-testid="mask-banner"'), "");
check("AC3 状态三 只读禁用写操作", /<button class="tag-add"[^>]*disabled/.test(dom.masked) && /<button class="tag__del"[^>]*disabled/.test(dom.masked), "");
check("AC3 骨架与报错两态", dom.skeleton.includes('data-testid="state-skeleton"') && dom.skeleton.includes('aria-busy="true"') && dom.error.includes('data-testid="state-error"') && dom.error.includes("MEM_360_TIMEOUT") && dom.error.includes('data-testid="retry-btn"'), "");
check("AC4 页面上 4 张联系人卡片且姓名含（虚构）", count(n, 'data-testid="contact-card"') === 4 && /王五（虚构）/.test(n) && /李娜（虚构）/.test(n) && /赵强（虚构）/.test(n) && /孙悦（虚构）/.test(n), "");
check("页内标签页四个、后三个仅有空状态", count(n, 'role="tab"') === 4 && ["timeline", "benefit", "opportunity"].every((k) => n.includes('data-testid="stub-' + k + '"')), "");
check("档案六个字段齐全", ["code", "founded", "headcount", "main", "room", "joinedAt"].every((k) => n.includes('data-testid="field-' + k + '"')), "");
check("联系人卡片含职务/关键决策人/小程序认证/最近联系", ["董事长", "关键决策人", "小程序 已认证", "最近联系", "2026-12-03 14:20"].every((t) => n.includes(t)), "");
check("主联系人标记与设置按钮", n.includes('data-testid="contact-primary"') && count(n, 'data-action="set-primary"') === 3, "");

/* ---------------- 5. 汇总 ---------------- */
function printSummary() {
  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log((r.ok ? "[PASS] " : "[FAIL] ") + r.name + (r.detail ? "  -> " + r.detail : ""));
  console.log("");
  console.log("合计 " + results.length + " 项，通过 " + (results.length - failed.length) + " 项，失败 " + failed.length + " 项");
}
printSummary();
process.exitCode = results.some((r) => !r.ok) ? 1 : 0;
