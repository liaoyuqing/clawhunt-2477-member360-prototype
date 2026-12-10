"use strict";

/* ================= 演示数据（全部虚构） ================= */
var DEMO_TODAY = new Date("2026-12-10T00:00:00+08:00");
var CONTRACT_END = new Date("2027-03-07T00:00:00+08:00");

var MODEL = {
  company: {
    name: "示例新材料有限公司",
    logoText: "示新",
    tier: "金卡会员 · L3",
    onboard: "已入驻",
    memberNo: "MEM-0183",
    code: "91310000MA1FL8XK2P",
    founded: "2014",
    headcount: "120–200 人",
    main: "高分子改性材料与功能性涂层",
    room: "B 座 12F-1206",
    joinedAt: "2023-04-18",
    owner: "陈立（虚构）",
    dept: "招商一部",
    contractEnd: "2027-03-07"
  },
  viewerOwner: { name: "陈立（虚构）", role: "负责员工", canEdit: true },
  viewerGuest: { name: "周敏（虚构）", role: "非负责员工 · 只读", canEdit: false },
  tags: {
    industry: ["新材料", "精细化工", "专精特新"],
    need: ["融资对接", "检测认证", "中试场地"],
    skill: ["高分子合成", "涂层配方", "小试放大"]
  },
  fields: [
    { key: "code", label: "统一社会信用代码", value: "91310000MA1FL8XK2P", mono: true },
    { key: "founded", label: "成立年份", value: "2014" },
    { key: "headcount", label: "人员规模", value: "120–200 人" },
    { key: "main", label: "主营业务", value: "高分子改性材料与功能性涂层", demoMissing: true },
    { key: "room", label: "所在楼层与房间", value: "B 座 12F-1206", demoMissing: true },
    { key: "joinedAt", label: "入驻日期", value: "2023-04-18" }
  ],
  contacts: [
    { id: "c1", name: "王五（虚构）", role: "董事长", key: true, wx: "已认证", last: "2026-12-03 14:20", phone: "138 0000 0000", email: "wang@example.com", primary: true },
    { id: "c2", name: "李娜（虚构）", role: "采购总监", key: true, wx: "已认证", last: "2026-11-28 10:05", phone: "139 0000 0001", email: "lina@example.com", primary: false },
    { id: "c3", name: "赵强（虚构）", role: "研发经理", key: false, wx: "未认证", last: "2026-11-20 16:48", phone: "137 0000 0002", email: "zhao@example.com", primary: false },
    { id: "c4", name: "孙悦（虚构）", role: "行政对接人", key: false, wx: "审核中", last: "2026-10-31 09:12", phone: "136 0000 0003", email: "sun@example.com", primary: false }
  ]
};

var STATES = [
  { key: "normal", label: "正常数据", hint: "正常数据 · 负责员工查看" },
  { key: "empty", label: "联系人为空", hint: "联系人为空 · 负责员工查看" },
  { key: "missing", label: "字段待补充", hint: "档案字段缺失 · 显示「待补充」可点击补录" },
  { key: "masked", label: "非负责人查看", hint: "非负责员工查看 · 联系方式脱敏" },
  { key: "skeleton", label: "加载骨架", hint: "加载骨架屏 · 数据请求中" },
  { key: "error", label: "加载失败", hint: "加载失败 · 可点击重试" }
];

var state = "normal";
var guestView = false;
var activeTab = "archive";
var openTagGroup = null;
var editingField = null;
var lastRemovedTag = null;

/* ================= 工具函数 ================= */
function esc(value) {
  return String(value).replace(/[&<>"']/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
  });
}

function daysLeft() {
  return Math.round((CONTRACT_END.getTime() - DEMO_TODAY.getTime()) / 86400000);
}

function viewer() {
  return guestView ? MODEL.viewerGuest : MODEL.viewerOwner;
}

function maskPhone(phone) {
  var digits = String(phone).replace(/\D/g, "");
  return digits.slice(0, 3) + "****" + digits.slice(-4);
}

function maskEmail(email) {
  var parts = String(email).split("@");
  return parts[0].slice(0, 1) + "***@" + parts[1];
}

function wxChip(status) {
  var cls = status === "已认证" ? "chip--wx-ok" : status === "审核中" ? "chip--wx-pending" : "chip--wx-none";
  return '<span class="chip ' + cls + '" data-testid="contact-wx">小程序 ' + esc(status) + "</span>";
}

function fieldValue(key, fallback) {
  var hit = MODEL.fields.filter(function (f) { return f.key === key; })[0];
  return hit ? hit.value : fallback;
}

function isMissing(field) {
  return field.value === null || field.value === "" || field.value === undefined ||
    (field.demoMissing && state === "missing" && !field.filled);
}

/* ================= 页头 ================= */
function renderHeader() {
  var c = MODEL.company;
  var days = daysLeft();
  var v = viewer();
  var warn = days < 120 ? " is-warn" : "";
  return [
    '<header class="mem-header" data-testid="member-header">',
    '  <div class="mem-header__top">',
    '    <div class="mem-header__brand">',
    '      <div class="brand-logo" data-testid="hdr-logo" data-counted="info" role="img" aria-label="企业标识文字标牌">',
    '        <span>' + esc(c.logoText) + "</span>",
    "      </div>",
    '      <div class="brand-text">',
    '        <div class="brand-text__line">',
    '          <h1 data-testid="hdr-company" data-counted="info">' + esc(c.name) + "</h1>",
    '          <span class="badge badge--gold" data-testid="hdr-tier" data-counted="info">' + esc(c.tier) + "</span>",
    '          <span class="status status--ok" data-testid="hdr-onboard" data-counted="info"><i class="dot"></i>' + esc(c.onboard) + "</span>",
    "        </div>",
    '        <p class="brand-text__meta">会员编号 ' + esc(c.memberNo) + " · 入驻日期 " + esc(c.joinedAt) + " · 合同编号 HT-2024-0183</p>",
    "      </div>",
    "    </div>",
    '    <div class="mem-header__side">',
    '      <button class="viewer-chip" data-action="switch-viewer" data-testid="viewer-chip" title="切换查看者身份">查看者 <b>' + esc(v.name) + "</b> · " + esc(v.role) + "</button>",
    "    </div>",
    "  </div>",
    '  <div class="mem-header__facts">',
    '    <div class="fact" data-testid="hdr-owner" data-counted="info">',
    '      <span class="fact__label">负责员工</span>',
    '      <span class="fact__value">' + esc(c.owner) + "<em>" + esc(c.dept) + "</em></span>",
    "    </div>",
    '    <div class="fact" data-testid="hdr-countdown" data-counted="info">',
    '      <span class="fact__label">合同到期倒计时</span>',
    '      <span class="fact__value' + warn + '">' + days + " 天<em>至 " + esc(c.contractEnd) + "</em></span>",
    "    </div>",
    "  </div>",
    '  <div class="mem-header__actions">',
    '    <button class="btn btn--primary" data-action="quick" data-kind="record" data-counted="quick" data-testid="quick-record">记录互动</button>',
    '    <button class="btn" data-action="quick" data-kind="connect" data-counted="quick" data-testid="quick-connect">发起对接</button>',
    '    <button class="btn" data-action="quick" data-kind="task" data-counted="quick" data-testid="quick-task">新建待办</button>',
    "  </div>",
    "</header>"
  ].join("");
}

/* ================= 只读提示 ================= */
function renderMaskBanner() {
  if (!guestView) return "";
  return '<div class="mask-banner" data-testid="mask-banner" role="status"><strong>只读视图</strong><span>你不是本会员的负责员工，手机号与邮箱已脱敏，标签、档案与主联系人不可修改。</span></div>';
}

/* ================= 标签区 ================= */
var TAG_GROUPS = [
  { key: "industry", label: "行业标签", cls: "industry", tip: "来自入驻登记" },
  { key: "need", label: "需求标签", cls: "need", tip: "来自对接诉求" },
  { key: "skill", label: "能力标签", cls: "skill", tip: "来自资源盘点" }
];

function renderTagGroup(group) {
  var v = viewer();
  var list = MODEL.tags[group.key] || [];
  var items = list.map(function (tag) {
    return '<li class="tag tag--' + group.cls + '" data-tag="' + esc(tag) + '"><span>' + esc(tag) + '</span><button class="tag__del" data-action="del-tag" data-group="' + group.key + '" data-tag="' + esc(tag) + '" aria-label="删除标签 ' + esc(tag) + '"' + (v.canEdit ? "" : " disabled") + ">×</button></li>";
  }).join("");
  var form = openTagGroup === group.key
    ? '<form class="tag-form" data-form="tag" data-group="' + group.key + '"><input id="tag-input-' + group.key + '" name="tag" maxlength="12" aria-label="新标签名" autocomplete="off" /><button class="btn btn--primary" type="submit">确定</button><button class="btn" type="button" data-action="cancel-tag">取消</button></form>'
    : "";
  return [
    '<div class="tag-group tag-group--' + group.cls + '" data-testid="tag-group-' + group.key + '">',
    '  <div class="tag-group__head">',
    '    <span class="tag-group__name"><i class="tag-group__swatch" style="background:' + swatchColor(group.cls) + '"></i>' + group.label + "</span>",
    '    <span class="tag-group__count">' + list.length + " 个</span>",
    "  </div>",
    '  <ul class="tag-list" data-testid="tag-list-' + group.key + '">' + items + "</ul>",
    '  <button class="tag-add" data-action="add-tag" data-group="' + group.key + '"' + (v.canEdit ? "" : " disabled") + ">+ 添加标签</button>",
    form,
    '  <p class="section-sub" style="margin-top:8px">' + group.tip + "</p>",
    "</div>"
  ].join("");
}

function swatchColor(cls) {
  return cls === "industry" ? "#1d4ed8" : cls === "need" ? "#9a5b00" : "#0f7b45";
}

function renderTags() {
  return [
    '<section class="card tags" data-testid="tag-section">',
    '  <div class="tags__head"><h2 class="section-title">标签</h2><span class="section-sub">三类标签用不同颜色区分，均可增删</span></div>',
    '  <div class="tag-groups">' + TAG_GROUPS.map(renderTagGroup).join("") + "</div>",
    "</section>"
  ].join("");
}

/* ================= 档案字段 ================= */
function renderField(field) {
  var v = viewer();
  var missing = isMissing(field);
  var body;
  if (missing) {
    body = '<button class="field-missing" data-action="fill" data-key="' + field.key + '" data-testid="missing-' + field.key + '"' + (v.canEdit ? "" : ' disabled title="仅负责员工可补录"') + ">待补充</button>";
  } else {
    body = '<span data-testid="value-' + field.key + '">' + esc(field.value) + "</span>";
  }
  var editor = editingField === field.key
    ? '<form class="field-editor" data-form="field" data-key="' + field.key + '"><input id="field-input-' + field.key + '" name="value" maxlength="40" aria-label="' + field.label + '补录内容" /><button class="btn btn--primary" type="submit">保存</button><button class="btn" type="button" data-action="cancel-field">取消</button></form>'
    : "";
  return [
    '<div class="field' + (field.mono ? " field--code" : "") + '" data-testid="field-' + field.key + '">',
    "  <dt>" + field.label + "</dt>",
    "  <dd>" + body + "</dd>",
    editor,
    "</div>"
  ].join("");
}

function renderArchive() {
  var missingCount = MODEL.fields.filter(isMissing).length;
  return [
    '<section class="card panel" id="panel-archive" role="tabpanel" aria-labelledby="tab-archive" data-testid="panel-archive">',
    '  <div class="archive__head">',
    '    <h2 class="section-title">企业档案</h2>',
    '    <span class="section-sub">数据来源：入驻登记表 · 最近更新 2026-11-19' + (missingCount ? " · " + missingCount + " 项待补充" : "") + "</span>",
    "  </div>",
    '  <dl class="field-grid" data-testid="field-grid">' + MODEL.fields.map(renderField).join("") + "</dl>",
    "</section>"
  ].join("");
}

/* ================= 联系人 ================= */
function renderContact(card) {
  var v = viewer();
  var phone = v.canEdit ? card.phone : maskPhone(card.phone);
  var email = v.canEdit ? card.email : maskEmail(card.email);
  var initial = card.name.slice(0, 1);
  var keyChip = card.key ? '<span class="chip chip--key" data-testid="contact-key">关键决策人</span>' : "";
  var primaryChip = card.primary ? '<span class="chip chip--primary" data-testid="contact-primary">主联系人</span>' : "";
  var primaryBtn = card.primary
    ? '<button class="btn" disabled data-testid="set-primary-disabled">当前主联系人</button>'
    : '<button class="btn" data-action="set-primary" data-id="' + card.id + '" data-testid="set-primary"' + (v.canEdit ? "" : ' disabled title="仅负责员工可设置"') + ">设为主联系人</button>";
  return [
    '<article class="contact-card" data-testid="contact-card" data-contact-id="' + card.id + '" data-primary="' + (card.primary ? "true" : "false") + '">',
    '  <div class="contact-card__head">',
    '    <span class="avatar" aria-hidden="true">' + esc(initial) + "</span>",
    '    <div>',
    '      <div class="contact-card__name">' + esc(card.name) + primaryChip + keyChip + "</div>",
    '      <div class="contact-card__role">' + esc(card.role) + "</div>",
    "    </div>",
    "  </div>",
    '  <dl class="contact-meta">',
    '    <div><dt>手机</dt><dd data-testid="contact-phone">' + esc(phone) + "</dd></div>",
    '    <div><dt>邮箱</dt><dd data-testid="contact-email">' + esc(email) + "</dd></div>",
    '    <div><dt>小程序认证</dt><dd>' + wxChip(card.wx) + "</dd></div>",
    '    <div><dt>最近联系</dt><dd data-testid="contact-last">' + esc(card.last) + "</dd></div>",
    "  </dl>",
    '  <div class="contact-card__actions">' + primaryBtn + '<button class="btn" data-action="contact-log" data-id="' + card.id + '">记录互动</button></div>',
    "</article>"
  ].join("");
}

function renderContacts() {
  var v = viewer();
  var cards = state === "empty" ? [] : MODEL.contacts;
  var head = [
    '<div class="contacts__head">',
    '  <h2 class="section-title">联系人</h2>',
    '  <span class="count" data-testid="contact-count">' + cards.length + " 人</span>",
    (v.canEdit
      ? '  <button class="btn btn--ghost" data-action="new-contact" data-testid="new-contact">+ 新增联系人</button>'
      : '  <span class="masked-hint" data-testid="readonly-note">只读：仅负责员工可维护联系人</span>'),
    "</div>"
  ].join("");
  var body;
  if (!cards.length) {
    body = [
      '<div class="empty-state" data-testid="contacts-empty">',
      '  <div class="empty-art" aria-hidden="true"><span class="a1"></span><span class="a2"></span><span class="a3"></span></div>',
      "  <h3>该会员暂无联系人</h3>",
      "  <p>新增第一位联系人后，可标记关键决策人、小程序认证状态与主联系人，后续互动记录会自动归到联系人时间线。</p>",
      '  <button class="btn btn--primary" data-action="new-contact" data-testid="empty-new-contact">+ 新增联系人</button>',
      "  </div>"
    ].join("");
  } else {
    body = '<div class="contact-grid" data-testid="contact-grid">' + cards.map(renderContact).join("") + "</div>";
  }
  return '<section class="card contacts" data-testid="contacts-section">' + head + body + "</section>";
}

/* ================= 页内标签页 ================= */
var TABS = [
  { key: "archive", label: "档案", stub: "" },
  { key: "timeline", label: "时间线", stub: "时间线" },
  { key: "benefit", label: "权益与合同", stub: "权益与合同" },
  { key: "opportunity", label: "商机", stub: "商机" }
];

function renderTabs() {
  var btns = TABS.map(function (tab) {
    return '<button class="tab" role="tab" id="tab-' + tab.key + '" data-action="tab" data-tab="' + tab.key + '" aria-selected="' + (activeTab === tab.key ? "true" : "false") + '" aria-controls="panel-' + tab.key + '">' + tab.label + (tab.stub ? '<span class="tab__stub">后续</span>' : "") + "</button>";
  }).join("");
  var panels = TABS.filter(function (t) { return t.stub; }).map(function (tab) {
    return [
      '<section class="card panel" id="panel-' + tab.key + '" role="tabpanel" aria-labelledby="tab-' + tab.key + '" data-testid="stub-' + tab.key + '"' + (activeTab === tab.key ? "" : " hidden") + ">",
      '  <div class="stub-panel">',
      '    <span class="stub-tag">后续工单交付</span>',
      "    <h2>" + tab.label + "</h2>",
      "    <p>本单只交付「档案」页的可点击原型，该标签页保留入口与空状态，数据与交互在后续工单补齐。</p>",
      '    <button class="btn" data-action="tab" data-tab="archive">返回档案</button>',
      "  </div>",
      "</section>"
    ].join("");
  }).join("");
  return '<nav class="tabs" role="tablist" aria-label="会员详情标签页">' + btns + "</nav>" + panels;
}

/* ================= 整页渲染 ================= */
function renderSkeleton() {
  return [
    '<div class="skeleton-wrap" data-testid="state-skeleton" aria-busy="true" aria-live="polite">',
    '  <div class="sk sk--hero"></div>',
    '  <div class="sk sk--tags"></div>',
    '  <div class="sk--grid"><div class="sk sk--field"></div><div class="sk sk--field"></div><div class="sk sk--field"></div><div class="sk sk--field"></div><div class="sk sk--field"></div><div class="sk sk--field"></div></div>',
    '  <div class="sk--cards"><div class="sk sk--card"></div><div class="sk sk--card"></div></div>',
    '  <p class="sk-note">正在加载会员档案…</p>',
    "</div>"
  ].join("");
}

function renderError() {
  return [
    '<div class="card error-state" data-testid="state-error" role="alert">',
    '  <div class="error-icon" aria-hidden="true">!</div>',
    "  <h2>会员档案加载失败</h2>",
    "  <p>会员档案服务 3 秒未响应，已自动重试 1 次仍失败。请检查网络后重试，或稍后再打开。</p>",
    '  <span class="error-code" data-testid="error-code">MEM_360_TIMEOUT</span>',
    '  <div><button class="btn btn--primary" data-action="retry" data-testid="retry-btn">重试</button><button class="btn" data-action="back-normal">返回会员列表</button></div>',
    "</div>"
  ].join("");
}

function renderDemoBar() {
  var btns = STATES.map(function (item) {
    return '<button class="state-btn" data-action="state" data-state="' + item.key + '" aria-pressed="' + (state === item.key ? "true" : "false") + '">' + item.label + "</button>";
  }).join("");
  var bar = document.getElementById("state-switcher");
  if (bar) bar.innerHTML = btns;
  var hint = document.getElementById("demo-hint");
  if (hint) {
    var meta = STATES.filter(function (s) { return s.key === state; })[0];
    hint.textContent = meta ? meta.hint : "";
    hint.setAttribute("data-state", state);
  }
}

function render() {
  var app = document.getElementById("app");
  var html;
  if (state === "skeleton") {
    html = renderSkeleton();
  } else if (state === "error") {
    html = renderError();
  } else {
    html = renderHeader() + renderMaskBanner() + renderTags() + '<section class="card detail">' + renderTabs() + (activeTab === "archive" ? renderArchive() : "") + renderContacts() + "</section>";
  }
  app.setAttribute("data-state", state);
  app.innerHTML = html;
  renderDemoBar();
  if (openTagGroup) {
    var input = document.getElementById("tag-input-" + openTagGroup);
    if (input) input.focus();
  }
  if (editingField) {
    var f = document.getElementById("field-input-" + editingField);
    if (f) f.focus();
  }
}

function applyState(key, updateHash) {
  state = key;
  guestView = key === "masked";
  activeTab = "archive";
  openTagGroup = null;
  editingField = null;
  if (updateHash !== false) {
    var target = "#/state/" + key;
    if (location.hash !== target) location.hash = target;
  }
  render();
}

/* ================= Toast ================= */
function toast(message, undo) {
  var rootEl = document.getElementById("toast-root");
  if (!rootEl) return;
  var box = document.createElement("div");
  box.className = "toast";
  var text = document.createElement("span");
  text.textContent = message;
  box.appendChild(text);
  if (undo) {
    var btn = document.createElement("button");
    btn.className = "toast__undo";
    btn.textContent = "撤销";
    btn.addEventListener("click", function () { undo(); box.remove(); });
    box.appendChild(btn);
  }
  rootEl.appendChild(box);
  setTimeout(function () { box.remove(); }, 5000);
}

/* ================= 抽屉 ================= */
var DRAWERS = {
  record: {
    title: "记录互动",
    note: "保存后写入该会员的互动时间线（示例数据，不落库）。",
    fields: [
      { type: "select", name: "方式", options: ["电话", "拜访", "微信", "邮件"] },
      { type: "text", name: "主题", value: "合同续签意向沟通" },
      { type: "text", name: "时间", value: "2026-12-10 09:30" },
      { type: "textarea", name: "纪要", value: "对方希望明年继续使用 B 座 12F 场地，面积不变。" }
    ],
    done: "已记录互动，时间线新增 1 条（示例数据）"
  },
  connect: {
    title: "发起对接",
    note: "提交后生成对接单，由资源对接台跟进（示例数据，不落库）。",
    fields: [
      { type: "text", name: "对接对象", value: "示例产业基金（虚构）" },
      { type: "select", name: "资源类型", options: ["资本", "供应链", "技术", "渠道"] },
      { type: "text", name: "期望时间", value: "2026-12-20" },
      { type: "textarea", name: "说明", value: "推进 A 轮融资，偏好新材料方向。" }
    ],
    done: "已发起对接，状态为待受理（示例数据）"
  },
  task: {
    title: "新建待办",
    note: "待办写入个人工作台（示例数据，不落库）。",
    fields: [
      { type: "text", name: "待办标题", value: "回访合同续签" },
      { type: "text", name: "截止日期", value: "2026-12-17" },
      { type: "select", name: "负责人", options: ["陈立（虚构）", "周敏（虚构）"] },
      { type: "textarea", name: "备注", value: "带上续签方案与场地平面图。" }
    ],
    done: "已创建待办，截止 2026-12-17（示例数据）"
  },
  contact: {
    title: "新增联系人",
    note: "姓名统一以「（虚构）」结尾，仅用于原型演示。",
    fields: [
      { type: "text", name: "姓名", value: "李雷（虚构）" },
      { type: "text", name: "职务", value: "市场经理" },
      { type: "text", name: "手机", value: "135 0000 0004" },
      { type: "select", name: "小程序认证", options: ["已认证", "审核中", "未认证"] },
      { type: "check", name: "标记为关键决策人" }
    ],
    done: "已新增联系人，可在联系人列表中设为联系人（示例数据）"
  }
};

function openDrawer(kind) {
  var cfg = DRAWERS[kind];
  if (!cfg) return;
  var rows = cfg.fields.map(function (field, idx) {
    var id = "dr-" + kind + "-" + idx;
    var label = '<label for="' + id + '">' + field.name + "</label>";
    if (field.type === "textarea") return '<div class="form-row">' + label + '<textarea id="' + id + '" name="' + field.name + '">' + esc(field.value || "") + "</textarea></div>";
    if (field.type === "select") {
      var opts = field.options.map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("");
      return '<div class="form-row">' + label + '<select id="' + id + '" name="' + field.name + '">' + opts + "</select></div>";
    }
    if (field.type === "check") return '<label class="form-check"><input type="checkbox" id="' + id + '" name="' + field.name + '" />' + esc(field.name) + "</label>";
    return '<div class="form-row">' + label + '<input id="' + id + '" name="' + field.name + '" value="' + esc(field.value || "") + '" /></div>';
  }).join("");
  var html = [
    '<div class="drawer-overlay" data-testid="drawer-overlay">',
    '  <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" data-testid="drawer" data-kind="' + kind + '">',
    '    <div class="drawer__head"><h2 id="drawer-title">' + cfg.title + '</h2><button class="drawer__close" data-action="drawer-close" aria-label="关闭">×</button></div>',
    '    <div class="drawer__body">' + rows + '<p class="drawer__hint">' + cfg.note + "</p></div>",
    '    <div class="drawer__foot"><button class="btn" data-action="drawer-close">取消</button><button class="btn btn--primary" data-action="drawer-save" data-kind="' + kind + '" data-testid="drawer-save">保存</button></div>',
    "  </aside>",
    "</div>"
  ].join("");
  document.getElementById("drawer-root").innerHTML = html;
  var first = document.querySelector(".drawer input, .drawer select, .drawer textarea");
  if (first) first.focus();
}

function closeDrawer() {
  document.getElementById("drawer-root").innerHTML = "";
}

/* ================= 交互 ================= */
function guardEdit() {
  if (viewer().canEdit) return true;
  toast("当前为非负责员工（只读），无法修改会员资料");
  return false;
}

function addTag(group, value) {
  var name = String(value || "").trim();
  if (!name) return;
  if (MODEL.tags[group].indexOf(name) >= 0) { toast("标签「" + name + "」已存在"); return; }
  MODEL.tags[group].push(name);
  openTagGroup = null;
  render();
  toast("已新增标签「" + name + "」");
}

function delTag(group, tag) {
  var list = MODEL.tags[group];
  var idx = list.indexOf(tag);
  if (idx < 0) return;
  list.splice(idx, 1);
  lastRemovedTag = { group: group, index: idx, tag: tag };
  render();
  toast("已删除标签「" + tag + "」", function () {
    MODEL.tags[group].splice(lastRemovedTag.index, 0, lastRemovedTag.tag);
    lastRemovedTag = null;
    render();
    toast("已撤销删除");
  });
}

function setPrimary(id) {
  if (!guardEdit()) return;
  MODEL.contacts.forEach(function (c) { c.primary = c.id === id; });
  render();
  toast("已设为主联系人");
}

function saveField(key, value) {
  var name = String(value || "").trim();
  if (!name) { toast("补录内容不能为空"); return; }
  MODEL.fields.forEach(function (f) { if (f.key === key) f.value = name; });
  MODEL.fields.forEach(function (f) { if (f.key === key) f.filled = true; });
  editingField = null;
  render();
  toast("已补录「" + name + "」并保存（示例数据）");
}

function onAction(ev) {
  var el = ev.target.closest("[data-action]");
  if (!el) return;
  var action = el.getAttribute("data-action");
  if (action === "state") { applyState(el.getAttribute("data-state")); return; }
  if (action === "tab") { activeTab = el.getAttribute("data-tab"); render(); return; }
  if (action === "switch-viewer") {
    guestView = !guestView;
    if (guestView && state === "normal") state = "masked";
    else if (!guestView && state === "masked") state = "normal";
    render();
    return;
  }
  if (action === "quick" || action === "contact-log") {
    var kind = action === "quick" ? el.getAttribute("data-kind") : "record";
    if (!guardEdit()) return;
    openDrawer(kind);
    return;
  }
  if (action === "new-contact") {
    if (!guardEdit()) return;
    openDrawer("contact");
    return;
  }
  if (action === "add-tag") {
    if (!guardEdit()) return;
    openTagGroup = el.getAttribute("data-group");
    render();
    return;
  }
  if (action === "cancel-tag") { openTagGroup = null; render(); return; }
  if (action === "del-tag") {
    if (!guardEdit()) return;
    delTag(el.getAttribute("data-group"), el.getAttribute("data-tag"));
    return;
  }
  if (action === "fill") {
    if (!guardEdit()) return;
    editingField = el.getAttribute("data-key");
    render();
    return;
  }
  if (action === "cancel-field") { editingField = null; render(); return; }
  if (action === "set-primary") { setPrimary(el.getAttribute("data-id")); return; }
  if (action === "retry") {
    state = "skeleton";
    render();
    setTimeout(function () { applyState("normal"); toast("重试成功，已加载 示例新材料有限公司"); }, 900);
    return;
  }
  if (action === "back-normal") { applyState("normal"); return; }
  if (action === "drawer-close") { closeDrawer(); return; }
  if (action === "drawer-save") { saveDrawer(el.getAttribute("data-kind")); return; }
}

function saveDrawer(kind) {
  var cfg = DRAWERS[kind];
  if (!cfg) return;
  if (kind === "contact") {
    var nameInput = document.querySelector('[name="姓名"]');
    var roleInput = document.querySelector('[name="职务"]');
    var phoneInput = document.querySelector('[name="手机"]');
    var name = nameInput ? nameInput.value.trim() : "";
    if (!name) { toast("请填写联系人姓名"); return; }
    if (name.indexOf("（虚构）") < 0) name = name + "（虚构）";
    var role = roleInput && roleInput.value.trim() ? roleInput.value.trim() : "未填写职务";
    MODEL.contacts.push({
      id: "c" + (MODEL.contacts.length + 1),
      name: name,
      role: role,
      key: document.querySelector('[name="标记为关键决策人"]') ? document.querySelector('[name="标记为关键决策人"]').checked : false,
      wx: (document.querySelector('[name="小程序认证"]') || {}).value || "未认证",
      last: "尚未联系",
      phone: phoneInput && phoneInput.value.trim() ? phoneInput.value.trim() : "135 0000 0004",
      email: "contact@example.com",
      primary: MODEL.contacts.length === 0
    });
    closeDrawer();
    applyState("normal");
    toast("已新增联系人「" + name + "」（示例数据）");
    return;
  }
  closeDrawer();
  toast(cfg.done);
}

function onSubmit(ev) {
  var form = ev.target.closest('form[data-form]');
  if (!form) return;
  ev.preventDefault();
  var kind = form.getAttribute("data-form");
  if (kind === "tag") {
    if (!guardEdit()) return;
    var input = form.querySelector("input[name=tag]");
    addTag(form.getAttribute("data-group"), input ? input.value : "");
    return;
  }
  if (kind === "field") {
    if (!guardEdit()) return;
    var input2 = form.querySelector("input[name=value]");
    saveField(form.getAttribute("data-key"), input2 ? input2.value : "");
  }
}

function onKeydown(ev) {
  if (ev.key === "Escape") {
    if (document.getElementById("drawer-root").innerHTML) { closeDrawer(); return; }
    if (openTagGroup) { openTagGroup = null; render(); return; }
    if (editingField) { editingField = null; render(); }
  }
}

/* ================= 启动 ================= */
function initialFromHash() {
  var m = /^#\/state\/([a-z]+)$/.exec(location.hash || "");
  if (m && STATES.some(function (s) { return s.key === m[1]; })) return m[1];
  return "normal";
}

document.addEventListener("click", onAction);
document.addEventListener("submit", onSubmit);
document.addEventListener("keydown", onKeydown);
window.addEventListener("hashchange", function () { applyState(initialFromHash(), false); });

/* 演示锚点：用与真实点击相同的函数进入指定交互态，便于截图与分享（详见 docs/interaction.md） */
function applyDemo() {
  var demo = new URLSearchParams(location.search).get("demo");
  if (!demo) return;
  if (demo === "tag-add") { openTagGroup = "industry"; render(); }
  else if (demo === "tag-added") { addTag("industry", "低碳工艺"); }
  else if (demo === "tag-deleted") { delTag("industry", "专精特新"); }
  else if (demo === "drawer-record") { openDrawer("record"); }
}

applyState(initialFromHash(), false);
applyDemo();
