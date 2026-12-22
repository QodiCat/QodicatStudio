const $ = (s) => document.querySelector(s),
  main = $("article"),
  modal = $("dialog"),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;")
      .replaceAll(">", "&gt;"),
  uid = () => crypto.randomUUID(),
  date = (n = 0, d = new Date()) => {
    let t = new Date(d + "");
    t.setDate(t.getDate() + n);
    return [
      t.getFullYear(),
      String(t.getMonth() + 1).padStart(2, 0),
      String(t.getDate()).padStart(2, 0),
    ].join("-");
  },
  today = () => date(),
  day = (s) => new Date(s + "T12:00"),
  week = (s) => date(-((day(s).getDay() + 6) % 7), day(s)),
  days = "一二三四五六日",
  now = () => today() + "T" + new Date().toTimeString().slice(0, 5);
const names = ["工作台", "信息源", "选题管理", "内容创作", "发布日历", "优秀产品"],
  icons = [
    "layout-dashboard",
    "rss",
    "lightbulb",
    "square-pen",
    "calendar-days",
    "boxes",
  ],
  types = [
    "短视频口播",
    "观点类文章",
    "热点事件解读",
    "好玩的产品介绍系列",
    "创业思考",
    "个人成长",
    "英文推文",
    "图文笔记",
    "评论",
  ],
  legacyTopicStates = ["待处理", "已选用", "创作中", "已完成", "已放弃"],
  states = ["草稿", "创作中", "待拍摄", "待剪辑", "待发布", "已发布"],
  platforms = ["X", "Reddit", "抖音", "小红书", "快手", "B站"],
  labels = {
    source: "信息源",
    account: "对标账号",
    topic: "选题",
    post: "内容",
    plan: "发布计划",
    news: "热点",
    product: "产品",
  },
  key = "qodi-studio-v1";
function seed() {
  let db = {
    source: [],
    account: [],
    news: [],
    topic: [],
    post: [],
    plan: [],
    demo: true,
  };
  let add = (k, data) => db[k].push({ id: uid(), sample: true, ...data });
  [
    [
      "GitHub",
      "https://github.com/trending",
      "本周值得关注的 10 个 AI 开源项目",
      "开源项目",
    ],
    [
      "X",
      "https://x.com/OpenAI",
      "多模态 AI 正在改变个人创作者的工作流",
      "AI 动态",
    ],
    [
      "B站",
      "https://www.bilibili.com/v/popular/all",
      "我用 AI 做了一个全自动剪辑助手",
      "视频创作",
    ],
    [
      "AIHOT",
      "https://aihot.today/",
      "从对话到行动，AI Agent 的下一个机会在哪？",
      "AI 资讯",
    ],
    [
      "Reddit",
      "https://www.reddit.com/r/SideProject/",
      "独立开发者如何找到第一批付费用户？",
      "独立开发",
    ],
    [
      "GitHub",
      "https://github.com/ollama/ollama",
      "Ollama：在电脑上运行自己的大模型",
      "开源项目",
    ],
  ].forEach(([platform, url, title, category], i) => {
    add("source", {
      title: platform + " · " + category,
      platform,
      url,
      category,
      status: "启用",
    });
    add("news", {
      title,
      platform,
      url,
      category,
      source: db.source.at(-1).id,
      score: 98 - i * 3,
      time: today(),
    });
    add("topic", {
      title,
      links: url,
      category,
      priority: i < 2 ? "高" : "中",
    });
  });
  [
    "用 AI 搭建个人知识库",
    "好玩的产品｜桌面 AI 助手",
    "独立开发第一周复盘",
    "如何写出更好的提示词",
    "我的创作工具箱",
  ].forEach((title, i) => {
    add("post", {
      title,
      type: types[i],
      status: i < 3 ? "待发布" : "草稿",
      body: "",
    });
    if (i < 3)
      add("plan", {
        title,
        post: db.post[i].id,
        platform: ["小红书", "B站", "X"][i],
        time: today() + ["T10:00", "T14:30", "T20:00"][i],
        status: "待发布",
      });
  });
  return db;
}
let db = JSON.parse(localStorage.getItem(key) || "null") || seed(),
  page = 0,
  tab = 0,
  filter = "",
  query = "",
  cursor = today(),
  selected = today(),
  active = "",
  timer;
db.product ??= [];
const find = (k, id) => db[k].find((x) => x.id === id),
  save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(db));
    } catch {
      alert("存储空间不足，修改未保存，请导出备份并精简附件。");
    }
  },
  draw = () => lucide.createIcons(),
  toast = (s) => {
    (modal.open ? modal : document.body).append($("#toast"));
    $("#toast").textContent = s;
    clearTimeout(timer);
    timer = setTimeout(() => ($("#toast").textContent = ""), 3000);
  },
  btn = (s, a, c = "", title = "") =>
    '<button class="' +
    c +
    '" onclick="' +
    a +
    '" title="' +
    title +
    '">' +
    s +
    "</button>",
  B = (i, a, t, c = "") => btn(icon(i), a, c, t),
  link = (url) =>
    /^https?:\/\//i.test(url)
      ? '<a target="_blank" rel="noopener noreferrer" title="打开链接" href="' +
        esc(url) +
        '">' +
        icon("external-link") +
        "</a>"
      : "",
  links = (s) => (s || "").split(/\s+/).map(link).join(" "),
  close = () => modal.close();
function popup(title, body) {
  document.body.append($("#toast"));
  modal.innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2>" +
    B("x", "closeDialog()", "关闭") +
    "</div>" +
    body;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  draw();
}
function closeDialog() {
  modal.close();
}
function go(p, t = 0) {
  close();
  page = p;
  tab = t;
  filter = query = active = "";
  cursor = today();
  if(p===3 && t===0 && db.post.length){
    const selected=db.post.find(p=>p.status!=="已发布")||db.post[0];
    active=selected.id;
    portfolio=selected.status==="已发布" && inPortfolio(selected);
    editorPanel="";
  }
  render();
  window.scrollTo(0, 0);
}
const pending = () => db.plan.filter((x) => x.status !== "已发布"),
  due = () => pending().filter((x) => x.time <= now()),
  news = () =>
    db.news
      .filter(
        (n) =>
          !n.hide && (!n.source || find("source", n.source)?.status === "启用"),
      )
      .sort((a, b) => b.score - a.score);
function render() {
  releaseImages();
  $("aside").innerHTML =
    "<strong><b>" +
    icon("cat") +
    "</b>Qodicat Studio</strong>" +
    names
      .map((n, i) =>
        btn(
          icon(icons[i]) + "<span>" + n + "</span>",
          "go(" + i + ")",
          page === i ? "on" : "",
          n,
        ),
      )
      .join("") +
    "<footer>" +
    btn(
      icon("settings") + "<span>系统设置</span>",
      "settings()",
      "",
      "系统设置",
    ) +
    '<div class="flex"><b class="face">Q</b><span>Qodi<small>个人工作空间</small></span></div></footer>';
  $("header").innerHTML =
    "<h2>" +
    (active || (page===3 && !tab) ? "内容工作台" : names[page]) +
    '</h2><div class="flex">' +
    btn(
      icon("search") + "<span>搜索工作空间</span><kbd>Ctrl K</kbd>",
      "searchAll()",
      "search",
      "搜索",
    ) +
    B("bell", "reminders()", "发布提醒", due().length ? "dot" : "") +
    btn(icon("plus") + "新建" + icon("chevron-down"), "quick()", "primary") +
    "</div>";
  if (active) editor();
  else if (page===3 && !tab) {
    main.innerHTML = '<div class="studio"><section id="shelf"></section><section><h2>开始写作</h2>'+btn(icon("file-plus")+"新增文章","openPost()","primary wide")+'</section></div>';
    railClosed=false;
    drawShelf();
  }
  else if (!page) home();
  else if (page === 4) calendar();
  else library();
  draw();
}
function quick() {
  popup(
    "快捷新建",
    Object.keys(labels)
      .map((k) =>
        btn(
          icon(
            {
              topic: "lightbulb",
              source: "rss",
              account: "users",
              post: "square-pen",
              plan: "calendar-plus",
              news: "flame",
              product: "boxes",
            }[k],
          ) +
            "新建" +
            labels[k],
          "edit('" + k + "')",
          "wide",
        ),
      )
      .join(""),
  );
}
function badge(p) {
  return (
    '<b class="brand p' +
    ["GitHub", "X", "B站", "AIHOT", "Reddit", "小红书", "抖音", "快手"].indexOf(
      p,
    ) +
    '">' +
    ({
      GitHub: icon("github"),
      X: "𝕏",
      B站: icon("tv-minimal-play"),
      AIHOT: icon("flame"),
      Reddit: icon("bot"),
      小红书: "小红书",
      抖音: "♪",
      快手: icon("video"),
    }[p] || esc(p?.[0] || "创")) +
    "</b>"
  );
}
let expandedFeed = false;
function home() {
  let d = new Date(),
    h = d.getHours(),
    list = news(),
    plans = db.plan
      .filter((x) => x.time.startsWith(selected))
      .sort((a, b) => a.time.localeCompare(b.time));
  main.innerHTML = `<section class="hero"><h1>${h < 6 ? "夜深了" : h < 12 ? "早上好" : h < 18 ? "下午好" : "晚上好"}，Qodi</h1><div class="flex">${icon("calendar-days")}${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日　星期${days[(d.getDay() + 6) % 7]}</div></section>
<div class="metrics">${["推荐热点", "选题总数", "待创作内容", "待发布内容"].map((s, i) => `<button style="--c:${["#fc835a", "#7764ed", "#398cf2", "#16b69a"][i]}" onclick="${i ? "go(" + (i + 1) + "," + (i === 3 ? 2 : i === 2 ? 1 : 0) + ");filter=" + ["", "''", "'未完成'", "'待发布'"][i] + ";render()" : "document.querySelector('.feed').scrollIntoView()"}"><div class="flex"><b>${icon(["flame", "lightbulb", "pen-line", "send"][i])}</b>${s}</div><div class="row"><strong>${[list.length, db.topic.length, db.post.filter((x) => states.indexOf(x.status) < 4).length, pending().length][i]}</strong>${spark(i)}</div></button>`).join("")}</div>
<div class="grid"><section class="feed"><div class="row"><h2>${icon("flame")}今日推荐${db.demo ? '<small style="margin:0;font-weight:400">含示例</small>' : ""}</h2>${list.length > 6 ? btn(expandedFeed ? "收起" : "查看全部" + icon("chevron-right"), "expandedFeed=!expandedFeed;render()", "muted") : ""}</div>${list.slice(0, expandedFeed ? list.length : 6).map(recommend).join("") || empty}</section>
<section><div class="row"><h2>${icon("calendar-days")}发布计划</h2>${B("plus", "edit('plan','',{time:selected+'T18:00'})", "添加发布计划", "soft")}</div><div class="row month">${btn(selected.slice(0, 7).replace("-", "年") + "月", "go(4)")}<div>${B("chevron-left", "shiftDay(-7)", "上周")}${B("chevron-right", "shiftDay(7)", "下周")}</div></div><div class="strip">${[
    ...days,
  ]
    .map((s, i) => {
      let v = date(i, day(week(selected)));
      return btn(
        s + "<b>" + Number(v.slice(-2)) + "</b>",
        "selected='" + v + "';render()",
        (selected === v ? "primary " : "") +
          (db.plan.some((x) => x.time.startsWith(v)) ? "mark" : ""),
      );
    })
    .join(
      "",
    )}</div>${plans.map((x) => `<div class="slot" onclick="edit('plan','${x.id}')"><time>${x.time.slice(11)}</time><div><h3>${esc(x.title)}</h3><small>${badge(x.platform)}${esc(x.platform)} <em>${x.status}</em></small></div></div>`).join("") || empty}${btn("查看发布日历" + icon("arrow-right"), "go(4)", "wide soft")}</section></div>${db.demo ? "<small>包含示例数据，可在系统设置中清除。推荐示例链接指向对应渠道。</small>" : ""}`;
}
const empty = '<p class="empty">暂无记录</p>';
function shiftDay(n) {
  selected = date(n, day(selected));
  render();
}
function spark(i) {
  let arr = [db.news, db.topic, db.post, db.plan][i],
    points = Array.from(
      { length: 7 },
      (_, j) =>
        arr.filter((x) => (x.created || x.time || "").startsWith(date(j - 6)))
          .length,
    );
  if (db.demo)
    points = [
      [2, 4, 3, 6, 4, 5, 8],
      [2, 3, 6, 4, 5, 4, 7],
      [1, 4, 3, 5, 3, 7, 6],
      [1, 2, 4, 2, 5, 4, 7],
    ][i];
  let path = "M0 " + (30 - points[0] * 3);
  if (!db.demo) path = "M0 " + (30 - (points[0] * 25) / Math.max(1, ...points));
  points
    .slice(1)
    .forEach(
      (x, j) =>
        (path +=
          " C" +
          (j * 15 + 7) +
          " " +
          (30 - (points[j] * 25) / Math.max(1, ...points)) +
          " " +
          (j * 15 + 8) +
          " " +
          (30 - (x * 25) / Math.max(1, ...points)) +
          " " +
          (j * 15 + 15) +
          " " +
          (30 - (x * 25) / Math.max(1, ...points))),
    );
  return `<svg viewBox="0 0 90 34"><title>${db.demo ? "示例趋势" : "近七日新增量"}</title><defs><linearGradient id="g${i}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".25"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="${path}V34H0Z" fill="url(#g${i})"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}
function recommend(x) {
  return `<div class="item">${badge(x.platform)}<div class="grow" onclick="actions('${x.id}')"><h3>${esc(x.title)}</h3><small>${esc(x.platform)} · ${esc(x.category)} <span class="score">${icon("flame")}${esc(x.score)}</span></small></div>${B("plus", "collect('" + x.id + "')", "加入选题池", "outline")}${B("ellipsis", "actions('" + x.id + "')", "更多操作")}</div>`;
}
function collect(id) {
  let x = find("news", id);
  if (!db.topic.some((t) => t.origin === id)) {
    db.topic.unshift({
      id: uid(),
      created: today(),
      origin: id,
      title: x.title,
      event: x.event,
      links: x.url,
      category: x.category,
      priority: "中",
    });
    save();
  }
  close();
  render();
  toast("已加入选题池");
}
function actions(id) {
  let x = find("news", id);
  popup(
    "热点详情",
    "<h3>" +
      esc(x.title) +
      "</h3><p>" +
      esc(x.event || "") +
      "</p>查看原文 " +
      link(x.url) +
      btn("加入选题池", "collect('" + id + "')", "wide soft") +
      ["思路碰撞", "直接创作", "直接评论"]
        .map((s, i) =>
          btn(
            icon("sparkles") + s,
            "compose('news','" + id + "'," + i + ")",
            "wide",
          ),
        )
        .join("") +
      btn(
        "忽略",
        "find('news','" + id + "').hide=true;save();closeDialog();render()",
      ) +
      btn("编辑热点", "edit('news','" + id + "')"),
  );
}

const field = (name, label, v = "", type = "", req = false) =>
  `<label>${label}${
    Array.isArray(type)
      ? '<select name="' +
        name +
        '">' +
        type
          .map((o) => {
            let [a, b] = Array.isArray(o) ? o : [o, o];
            return (
              '<option value="' +
              esc(a) +
              '" ' +
              (v === a ? "selected" : "") +
              ">" +
              esc(b) +
              "</option>"
            );
          })
          .join("") +
        "</select>"
      : type === "area"
        ? '<textarea name="' + name + '">' + esc(v) + "</textarea>"
        : '<input name="' +
          name +
          '" value="' +
          esc(v) +
          '" ' +
          (type.startsWith("@")
            ? 'list="' + type.slice(1) + '"'
            : 'type="' + (type || "text") + '"') +
          (req ? " required" : "") +
          ">"
  }</label>`;
const options = (k) => [["", "不关联"], ...db[k].map((x) => [x.id, x.title])],
  dataList = (id, a) =>
    '<datalist id="' +
    id +
    '">' +
    [...new Set(a)]
      .filter(Boolean)
      .map((v) => '<option value="' + esc(v) + '">')
      .join("") +
    "</datalist>",
  plist = () =>
    dataList("platforms", [
      ...platforms,
      "GitHub",
      "AIHOT",
      ...db.source.concat(db.account, db.plan).map((x) => x.platform),
    ]);
function edit(k, id = "", data = {}) {
  if (k === "post") return openPost(id, data);
  let x = find(k, id) || data,
    f = (n, l, t, d, r) => field(n, l, x[n] ?? d, t, r),
    p = f("platform", "平台（可自定义）", "@platforms", "", true),
    category = f("category", "分类 / 内容方向", "@categories", "AI");
  let body =
    f("title", k === "account" ? "账号名称" : k === "product" ? "产品名称" : "名称", "", "", true) +
    {
      product:
        f("url", "产品链接（可选）", "url") +
        f("category", "自定义分类", "@productCategories", page === 5 && filter !== "未分类" ? filter : "") +
        dataList("productCategories", ["AI 工具","设计","效率","开发",...db.product.map(p=>p.category)]) +
        f("intro", "一句话介绍") +
        f("reason", "推荐理由 / 值得借鉴的设计", "area") +
        f("note", "个人笔记", "area"),
      source:
        p +
        f("url", "渠道链接", "url", "", true) +
        category +
        f("feed", "RSS / Atom 地址（可选，需支持跨域）", "url") +
        f("status", "状态", ["启用", "停用"]),
      account:
        p +
        f("url", "主页链接", "url", "", true) +
        category +
        f("reason", "对标原因", "area") +
        f("note", "备注", "area"),
      topic:
        f("event", "原始事件", "area") +
        f("links", "来源链接（每行一个）", "area") +
        links(x.links) +
        f("idea", "个人思考", "area") +
        f("priority", "优先级", ["高", "中", "低"], "中") +
        f("time", "计划创作日期", "date") +
        f("category", "自定义分类", "@categories", page === 2 && filter !== "未分类" ? filter : "") +
        db.post
          .filter((z) => id && z.topic === id)
          .map((z) => btn(esc(z.title), "openPost('" + z.id + "')", "wide"))
          .join(""),
      news:
        p +
        f("url", "原文链接", "url") +
        category +
        f("event", "事件摘要", "area") +
        f("score", "价值评分（0–100）", "number", 80) +
        f("source", "关联渠道", options("source")),
      plan:
        f("post", "关联内容", options("post")) +
        p +
        f("format", "发布形式", "@formats", "原创") +
        f("body", "平台专属文案", "area") +
        f("time", "发布时间", "datetime-local", today() + "T18:00", true) +
        f("status", "状态", ["待创作", ...states.slice(1)], "待发布") +
        f("url", "发布链接", "url") +
        link(x.url),
    }[k];
  popup(
    (id ? "编辑" : "新建") + labels[k],
    "<form>" +
      body +
      plist() +
      dataList("categories", [
        "AI",
        "创业",
        "科技",
        "成长",
        ...db.topic.map((z) => z.category),
      ]) +
      dataList("formats", [
        "原创推文",
        "评论回复",
        "引用转发",
        "社区发帖",
        "图文",
        "动态",
        "短视频",
        "视频",
      ]) +
      '<div class="row end">' +
      (id
        ? btn("删除", "removeItem('" + k + "','" + id + "')", "danger")
        : "") +
      (k === "plan" && id
        ? btn(
            "确认已发布",
            "this.form.elements.status.value='已发布';this.form.requestSubmit()",
          )
        : "") +
      '<button type="submit" class="primary">保存</button></div></form>',
  );
  let form = $("dialog form");
  if (k === "plan") {
    let copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = "复制平台文案";
    copy.className = "soft";
    copy.onclick = () => copyText(form.elements.body.value);
    form.elements.body.parentElement.after(copy);
  }
  form
    .querySelectorAll("button:not([type])")
    .forEach((b) => (b.type = "button"));
  if (k === "plan")
    form.elements.post.onchange = (e) => {
      let z = find("post", e.target.value);
      if (z) {
        form.elements.title.value = z.title;
        form.elements.body.value = z.body || "";
      }
    };
  form.onsubmit = (e) => {
    e.preventDefault();
    let v = Object.fromEntries(new FormData(form));
    if (!v.title.trim()) return toast("请填写名称");
    if (k === "product") {
      if (v.url && !/^https?:\/\//i.test(v.url)) return toast("请使用 HTTP 或 HTTPS 链接");
      v.title = v.title.trim();
      v.category = v.category.trim();
      if (page === 5) {
        if (filter) filter = categoryOf(v);
        if (!matches(v, query)) query = "";
      }
    }
    if (k === "topic") {
      v.category = v.category.trim();
      if (page === 2 && filter) filter = categoryOf(v);
    }
    if (k === "news") v.score = Math.max(0, Math.min(100, +v.score));
    if (!id) {
      x = { id: uid(), created: today() };
      db[k].unshift(x);
    }
    Object.assign(x, v);
    if (k === "plan" && v.post) {
      let z = find("post", v.post);
      if (z)
        z.status = db.plan
          .filter((q) => q.post === z.id)
          .every((q) => q.status === "已发布")
          ? "已发布"
          : v.status === "已发布"
            ? "待发布"
            : v.status === "待创作"
              ? "草稿"
              : v.status;
      cursor = selected = v.time.slice(0, 10);
    }
    save();
    close();
    render();
    toast("已保存");
  };
}
function deleteTopics(ids) {
  db.topic = db.topic.filter((topic) => !ids.has(topic.id));
  for (const post of db.post) {
    if (ids.has(post.topic)) post.topic = "";
  }
}
function removeItem(k, id) {
  const post = k === "post" && find(k,id);
  if (!confirm(post ? `确定从内容库删除《${post.title || "未命名内容"}》？本地 Markdown、图片和发布计划会保留。` : "确定删除这条记录？")) return;
  if (k === "topic") deleteTopics(new Set([id]));
  else db[k] = db[k].filter((z) => z.id !== id);
  if (k === "source")
    db.news.forEach((z) => {
      if (z.source === id) z.source = "";
    });
  save();
  close();
  if (post) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (active !== id) return refreshShelf();
    const next=db.post.find(onShelf)||db.post[0];
    if(next)return openPost(next.id);
    active="";
    tab=0;
    portfolio=false;
  }
  render();
}
function tabs(a) {
  return (
    '<div class="flex tabs">' +
    a
      .map((s, i) =>
        btn(s, "tab=" + i + ";filter=query='';render()", tab === i ? "on" : ""),
      )
      .join("") +
    "</div>"
  );
}
function topicSelection() {
  const results = $("#results");
  const cards = [...results.querySelectorAll(".item")];
  if (!cards.length) return;
  const bar = document.createElement("div");
  bar.className = "row topic-selection";
  bar.innerHTML = `<div class="flex"><label><input type="checkbox">全选当前结果</label><span></span></div>
    <button class="danger" disabled>${icon("trash-2")}批量删除</button>`;
  results.prepend(bar);
  const all = bar.querySelector("input");
  const remove = bar.querySelector("button");
  const boxes = cards.map((card) => {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.setAttribute("aria-label", "选择选题 " + card.querySelector("h3").textContent);
    box.value = card.dataset.id;
    box.onchange = update;
    card.prepend(box);
    return box;
  });
  function update() {
    const count = boxes.filter((box) => box.checked).length;
    all.checked = count === boxes.length;
    all.indeterminate = count > 0 && !all.checked;
    bar.querySelector("span").textContent = "已选 " + count + " / " + boxes.length;
    remove.disabled = !count;
  }
  all.onchange = () => {
    boxes.forEach((box) => (box.checked = all.checked));
    update();
  };
  remove.onclick = () => {
    const ids = new Set(boxes.filter((box) => box.checked).map((box) => box.value));
    if (!ids.size || !confirm(`确定删除选中的 ${ids.size} 个选题？此操作无法撤销，已关联的稿件和发布计划会保留。`)) return;
    deleteTopics(ids);
    save();
    render();
    toast(`已删除 ${ids.size} 个选题`);
  };
  update();
}
function enableSorting(items, visible, refresh) {
  const rows = Array.from(document.querySelectorAll("#results .item"));
  if (rows.length < 2) return;
  // Keep filtered-out records in their original slots.
  const shown = new Set(visible);
  function reorder(from, to) {
    if (from === to || to < 0 || to >= rows.length) return;
    const sorted = visible.slice();
    sorted.splice(to, 0, sorted.splice(from, 1)[0]);
    let next = 0;
    items.forEach((item, index) => {
      if (shown.has(item)) items[index] = sorted[next++];
    });
    save();
    refresh();
    document.querySelectorAll("#results .sort-grip")[to]?.focus({preventScroll:true});
  }
  rows.forEach((row, from) => {
    row.draggable = false;
    row.removeAttribute("ondragstart");
    const grip = document.createElement("button");
    grip.className = "sort-grip";
    grip.title = "拖动排序，也可使用上下方向键";
    grip.setAttribute("aria-label", "调整顺序 " + visible[from].title);
    grip.innerHTML = icon("grip-vertical");
    row.prepend(grip);
    grip.onkeydown = (e) => {
      if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      reorder(from, from + (e.key === "ArrowUp" ? -1 : 1));
    };
    grip.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      grip.setPointerCapture(e.pointerId);
      const boxes = rows.map(el => el.getBoundingClientRect());
      const start = boxes[from];
      const scroll = window.scrollY;
      let y = e.clientY, to = from, frame;
      row.classList.add("sorting");
      function update() {
        const offset = y - e.clientY + window.scrollY - scroll;
        const center = start.top + start.height / 2 + offset;
        to = from;
        while (to < rows.length - 1 && center >= boxes[to+1].top) to++;
        while (to > 0 && center < boxes[to-1].bottom) to--;
        rows.forEach((el, i) => {
          const dy = i === from ? offset :
            i > from && i <= to ? -start.height :
            i < from && i >= to ? start.height : 0;
          el.style.transform = dy ? "translateY(" + dy + "px)" : "";
        });
      }
      function autoScroll() {
        if (!grip.isConnected) return;
        const edge = $("header").getBoundingClientRect().bottom + 35;
        if (y < edge || y > innerHeight - 50) {
          window.scrollBy(0, y < edge ? -10 : 10);
          update();
        }
        frame = requestAnimationFrame(autoScroll);
      }
      grip.onpointermove = event => {
        y = event.clientY;
        update();
        if (!frame) frame = requestAnimationFrame(autoScroll);
      };
      function finish(event) {
        cancelAnimationFrame(frame);
        grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = null;
        rows.forEach(el => el.style.transform = "");
        row.classList.remove("sorting");
        if (event.type === "pointerup") reorder(from, to);
      }
      grip.onpointerup = grip.onlostpointercapture = finish;
    };
  });
}
function updateVisitColors(timestamp = Date.now()) {
  const cutoff = timestamp - 24 * 60 * 60 * 1000;
  const localDay = new Date(timestamp).toDateString();
  document.querySelectorAll(".source-visit time").forEach(time => {
    const visited = new Date(time.dateTime);
    const read = visited.toDateString() === localDay;
    const label = time.previousElementSibling;
    label.classList.toggle("read-today", read);
    label.textContent = read ? "今日已读" : "上次点击";
    time.classList.toggle("overdue", visited.getTime() < cutoff);
  });
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && page === 1) updateVisitColors();
});
function sourceVisit(x) {
  const date = new Date(x.lastClicked);
  if (!x.lastClicked || !Number.isFinite(date.getTime()))
    return '<span class="source-visit">从未点击</span>';
  const text = date.toLocaleString("sv-SE").slice(0,16);
  return `<span class="source-visit"><span>上次点击</span><time datetime="${date.toISOString()}" title="${date.toLocaleString("zh-CN")}">${text}</time></span>`;
}
const categoryOf = x => x.category?.trim() || "未分类";
function library() {
  let k = ["", ["source", "account"][tab], "topic", "post", "plan", "product"][page],
    status =
      page === 3
          ? [...states, "未完成"]
          : [],
    items = db[k];
  const trackVisits = k === "source" || k === "account";
  const categorized = trackVisits || k === "topic" || k === "product";
  const orderKey = k + "Order";
  const categories = categorized ? [...new Set(items.map(categoryOf))] : [];
  main.innerHTML =
    '<div class="row wrap">' +
    (page === 1
      ? tabs(["热点信息源", "对标账号"])
      : page === 2
        ? tabs(["列表", "看板"])
        : k === "product" ? `<h2>产品收藏 <small>共 ${items.length} 款</small></h2>` : "<h1>内容库</h1>") +
    '<div class="flex">' +
    (k === "source"
      ? btn(icon("refresh-cw") + "采集", "syncFeeds(true)", "outline")
      : "") +
    btn(icon("plus") + (k === "product" ? "记录产品" : "新建" + labels[k]), "edit('" + k + "')", "primary") +
    '</div></div>' +
    (categorized
      ? `<div class="flex source-categories" role="group" aria-label="${labels[k]}分类"></div>`
      : "") +
    (trackVisits ? "" : '<div class="flex tools"><input placeholder="搜索' +
        labels[k] +
        '" value="' +
        esc(query) +
        '" oninput="query=this.value;show()">' +
        (status.length
          ? field("filter", "", filter, [["", "全部状态"], ...status])
          : "") +
        '</div>') +
    '<div id="results"></div>';
  if (categorized) {
    if (!categories.includes(filter)) filter = "";
    const bar = $(".source-categories");
    for (const category of ["", ...categories]) {
      const button = document.createElement("button");
      button.textContent = category === "全部" ? "分类：全部" : category || "全部";
      button.setAttribute("aria-pressed", String(category === filter));
      button.onclick = () => {
        if (category === filter) return;
        bar.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
        button.setAttribute("aria-pressed", "true");
        filter = category;
        show();
      };
      bar.append(button);
    }
  }
  if (trackVisits) {
    const bar = $(".source-categories");
    const order = document.createElement("select");
    order.className = "source-order";
    order.setAttribute("aria-label", labels[k] + "排序");
    order.add(new Option("最久未点击优先", "time"));
    order.add(new Option("手动排序", "manual"));
    order.value = db[orderKey] === "manual" ? "manual" : "time";
    order.onchange = () => {
      db[orderKey] = order.value;
      save();
      show();
    };
    bar.append(order);
    const results = $("#results");
    function track(event) {
      if (event.button !== 0 && event.button !== 1) return;
      const anchor = event.target.closest("a.grow");
      if (!anchor) return;
      const item = find(k, anchor.closest(".item").dataset.id);
      item.lastClicked = Date.now();
      save();
      // Keep the anchor attached until the browser opens its new tab.
      setTimeout(() => { if (results.isConnected) show(); }, 0);
    }
    results.onclick = results.onauxclick = track;
  }
  if (status.length)
    $("[name=filter]").onchange = (e) => {
      filter = e.target.value;
      show();
    };
  function show() {
    const a = categorized
      ? items.filter(x => (!filter || categoryOf(x) === filter) && (!query || matches(x,query)))
      : items.filter(
      (x) =>
        matches(x, query) &&
        (!filter ||
          (filter === "未完成"
            ? states.indexOf(x.status) < 4
            : filter === x.status)),
    );
    const byTime = trackVisits && db[orderKey] !== "manual";
    if (byTime) a.sort((a,b) => (a.lastClicked || 0) - (b.lastClicked || 0));
    $("#results").innerHTML =
      k === "product" ? productGrid(a) : k === "topic" && tab
        ? '<div class="board">' +
          (filter ? [filter] : categories)
            .map(
              (s) =>
                `<div data-category="${esc(s)}" ondragover="event.preventDefault()" ondrop="move(event,'category',this.dataset.category)"><h3>${esc(s)} · ${a.filter((x) => categoryOf(x) === s).length}</h3>${a
                  .filter((x) => categoryOf(x) === s)
                  .map((x) => card(k, x, true))
                  .join("")}</div>`,
            )
            .join("") +
          "</div>"
        : "<section>" +
          (a.map((x) => card(k, x)).join("") ||
            empty) +
          "</section>";
    if (k === "topic") topicSelection();
    if (trackVisits) updateVisitColors();
    if (trackVisits && !byTime) enableSorting(items, a, show);
    draw();
  }
  window.show = show;
  show();
}
function productGrid(products) {
  if (!db.product.length) return `<section class="product-empty">
    ${icon("boxes")}<h2>记录第一款优秀产品</h2>
    <p>记下产品解决的问题、打动你的细节和自己的想法。</p>
    ${btn(icon("plus")+"记录第一款产品","edit('product')","soft")}</section>`;
  if (!products.length) return '<section class="empty">没有匹配的产品</section>';
  return '<div class="product-grid">' + products.map(p=>{
    const title = /^https?:\/\//i.test(p.url)
      ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.title)}${icon("external-link")}</a>`
      : esc(p.title);
    return `<section>
      <div class="row"><span class="product-tag">${esc(categoryOf(p))}</span>${B("pencil","edit('product','"+p.id+"')","编辑产品")}</div>
      <h2>${title}</h2>
      ${p.intro ? "<p>"+esc(p.intro)+"</p>" : ""}
      ${p.reason ? "<h3>推荐理由</h3><p>"+esc(p.reason)+"</p>" : ""}
      ${p.note ? "<h3>个人笔记</h3><p>"+esc(p.note)+"</p>" : ""}
      <div class="row"><small>${esc(p.created)} 记录</small>${btn(icon("lightbulb")+"转为选题","productTopic('"+p.id+"')","soft")}</div>
    </section>`;
  }).join("") + "</div>";
}
function productTopic(id) {
  const p = find("product",id);
  edit("topic","",{title:p.title,category:p.category,links:p.url,
    event:[p.intro,p.reason].filter(Boolean).join("\n"),idea:p.note});
}
function matches(x, q) {
  return [
    x.title,
    x.platform,
    x.category,
    x.type,
    x.event,
    x.body,
    x.idea,
    x.note,
    x.intro,
    x.reason,
    x.url,
    x.links,
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.toLowerCase());
}
function card(k, x, compact = false) {
  let action = "edit('" + k + "','" + x.id + "')";
  const external = (k === "source" || k === "account") && /^https?:\/\//i.test(x.url);
  const start = external
    ? `<a class="grow" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" draggable="false">`
    : `<div class="grow" onclick="${action}">`;
  return `<div class="item ${compact ? "compact" : ""}" data-id="${esc(x.id)}" draggable="true" ondragstart="drag(event,'${k}','${x.id}')">${x.platform ? badge(x.platform) : ""}${start}<h3>${esc(x.title)}</h3><small>${esc([x.platform, x.category, x.type, x.priority && x.priority + "优先级", x.time?.replace("T", " "), k === "topic" ? "" : x.status].filter(Boolean).join(" · "))}</small></${external ? "a" : "div"}>${k === "source" || k === "account" ? sourceVisit(x) : link(x.url)}${k === "topic" ? B("pen-line", "compose('topic','" + x.id + "',1)", "开始创作", "soft") : ""}${B("pencil", action, "编辑")}</div>`;
}
function searchAll() {
  popup(
    "搜索工作空间",
    '<input autofocus placeholder="输入关键词"><div id="hits"></div>',
  );
  let el = $("dialog input");
  el.oninput = () => {
    $("#hits").innerHTML =
      Object.keys(labels)
        .flatMap((k) =>
          db[k]
            .filter((x) => matches(x, el.value))
            .map((x) =>
              btn(
                labels[k] + " · " + esc(x.title),
                "edit('" + k + "','" + x.id + "')",
                "wide",
              ),
            ),
        )
        .join("") || empty;
  };
  el.focus();
}
function reminders() {
  popup(
    "到期提醒",
    due()
      .map((x) => card("plan", x))
      .join("") || "<p>没有逾期或到点的发布计划</p>",
  );
}
function drag(e, k, id) {
  e.dataTransfer.setData("text/plain", k + ":" + id);
}
function move(e, key, val) {
  e.preventDefault();
  let [k, id] = e.dataTransfer.getData("text/plain").split(":");
  if (!["topic", "plan"].includes(k)) return;
  if (key === "category" && k !== "topic") return;
  let x = find(k, id);
  if (!x) return;
  x[key] = key === "category" && val === "未分类" ? "" : val + (k === "plan" ? x.time.slice(10) : "");
  save();
  render();
}
function calendar() {
  let d = day(cursor),
    first = cursor.slice(0, 8) + "01",
    start = tab === 1 ? week(cursor) : week(first),
    all = [
      ...db.topic.filter((x) => x.time).map((x) => ({ ...x, k: "topic" })),
      ...db.plan.map((x) => ({ ...x, k: "plan" })),
    ].sort((a, b) => a.time.localeCompare(b.time));
  function event(x) {
    return `<button class="event ${x.k}" draggable="true" ondragstart="drag(event,'${x.k}','${x.id}')" onclick="edit('${x.k}','${x.id}')">${x.time.slice(11)} ${esc(x.platform || "创作")} · ${esc(x.title)} · ${esc(x.k === "topic" ? categoryOf(x) : x.status)}</button>`;
  }
  main.innerHTML =
    '<div class="row wrap">' +
    tabs(["月视图", "周视图", "列表"]) +
    btn("+ 添加发布计划", "edit('plan','',{time:cursor+'T18:00'})", "primary") +
    "</div>" +
    (tab === 2
      ? "<section>" +
        field("filter", "", filter, [
          ["", "全部状态"],
          "待发布",
          "已发布",
          "创作计划",
        ]) +
        (all
          .filter(
            (x) =>
              !filter ||
              (filter === "待发布"
                ? x.k === "plan" && x.status !== "已发布"
                : filter === "创作计划"
                  ? x.k === "topic"
                  : x.status === filter),
          )
          .map((x) => card(x.k, x))
          .join("") || empty) +
        "</section>"
      : `<section><div class="row"><h2>${cursor.slice(0, 7).replace("-", "年")}月</h2><div class="flex">${B("chevron-left", "shiftCal(-1)", "上一页")}${btn("今天", "cursor=today();render()")}${B("chevron-right", "shiftCal(1)", "下一页")}</div></div><div class="cal">${[...days].map((s) => "<center>周" + s + "</center>").join("")}${Array.from(
          { length: tab ? 7 : 42 },
          (_, i) => {
            let v = date(i, day(start));
            return `<div class="${v === today() ? "on" : ""}" ondragover="event.preventDefault()" ondrop="move(event,'time','${v}')">${btn(v.slice(5), "edit('plan','',{time:'" + v + "T18:00'})")}${all
              .filter((x) => x.time.startsWith(v))
              .map(event)
              .join("")}</div>`;
          },
        ).join("")}</div></section>`);
  if (tab === 2)
    $("[name=filter]").onchange = (e) => {
      filter = e.target.value;
      render();
    };
}
function shiftCal(n) {
  let d = day(cursor);
  cursor = tab
    ? date(n * 7, d)
    : date(0, new Date(d.getFullYear(), d.getMonth() + n, 1));
  render();
}

function compose(k, id, mode) {
  let x = find(k, id);
  openPost("", {
    title: x.title,
    event: x.event,
    links: x.links || x.url,
    idea: x.idea,
    topic: k === "topic" ? id : "",
    mode: String(mode),
    type: mode === 2 ? "评论" : types[0],
  });
}
function openPost(id, data = {}) {
  editorPanel=data.mode!=null?"ai":"";
  close();
  page = 3;
  active = id || uid();
  if (!id) {
    db.post.unshift({
      id: active,
      created: today(),
      title: "未命名内容",
      status: "草稿",
      type: types[0],
      body: "",
      ...data,
    });
    save();
    startDocument(current());
  }
  portfolio=inPortfolio(current()) && (portfolio || current().status==="已发布");
  closedFolders.delete(current().folder);
  render();
}
const current = () => find("post", active);
let railClosed=false, portfolio=false, editorPanel="";
function toggleShelf(){
  railClosed=!railClosed;
  $(".studio").classList.toggle("closed",railClosed);
}
function switchShelf(published) {
  portfolio=published;
  drawShelf();
  draw();
}
const closedFolders = new Set();
const inPortfolio = p => p.inPortfolio ?? (p.status === "已发布");
const onShelf = p => portfolio ? inPortfolio(p) : p.status !== "已发布" || !inPortfolio(p);
function refreshShelf(){
  drawShelf();
  draw();
}
function drawShelf(){
  const shelf=$("#shelf");
  if(!shelf)return;
  const folders=db.folders??=[];
  const done=db.post.filter(inPortfolio).length;
  const drafts=db.post.filter(p=>p.status!=="已发布" || !inPortfolio(p)).length;
  const posts=db.post.filter(onShelf);
  shelf.innerHTML=`<div class="shelf-tabs">
    ${btn("草稿 "+drafts,"switchShelf(false)",portfolio?"":"on")}
    ${btn("作品集 "+done,"switchShelf(true)",portfolio?"on":"")}
  </div><div class="row shelf-head"><small>${portfolio?"收录文章":"我的文章"}</small><div class="flex">${B("folder-plus","folderDialog()","新建文件夹")}${B("file-plus-2","openPost()","新建内容","soft")}</div></div>
  <div class="shelf-list"></div>`;
  const list=shelf.querySelector(".shelf-list");
  const addPost=(post,parent)=>{
    const button=document.createElement("button");
    button.className=post.id===active?"on":"";
    button.dataset.post=post.id;
    button.title=post.title||"未命名内容";
    button.innerHTML=icon("file-text")+"<span>"+esc(button.title)+"</span>";
    button.onclick=()=>openPost(post.id);
    parent.append(button);
  };
  for(const folder of folders){
    const group=document.createElement("details");
    group.dataset.folder=folder.id;
    group.open=!closedFolders.has(folder.id);
    group.ontoggle=()=>{if(group.isConnected)closedFolders[group.open?"delete":"add"](folder.id)};
    const children=posts.filter(p=>p.folder===folder.id);
    group.innerHTML=`<summary>${icon("chevron-right")}${icon("folder")}<span>${esc(folder.name)}</span><small>${children.length}</small></summary>`;
    for(const post of children)addPost(post,group);
    list.append(group);
  }
  for(const post of posts)if(!folders.some(f=>f.id===post.folder))addPost(post,list);
  if(!list.children.length)list.innerHTML=empty;
  shelf.oncontextmenu=e=>{
    e.preventDefault();
    const post=find("post",e.target.closest("[data-post]")?.dataset.post);
    const folder=folders.find(f=>f.id===e.target.closest("[data-folder]")?.dataset.folder);
    showShelfMenu(e,post,folder);
  };
}
function shelfDialog(title,fields,apply){
  popup(title,'<form>'+fields+'<button type="submit" class="primary wide">保存</button></form>');
  const form=$("dialog form");
  const input=form.elements[0];
  input.focus();
  input.select?.();
  form.onsubmit=e=>{
    e.preventDefault();
    const value=input.value.trim();
    if(input.tagName==="INPUT"&&!value)return toast("名称不能为空");
    if(apply(value)===false)return;
    closeDialog();
    save();
    refreshShelf();
  };
}
function folderDialog(folder,post){
  const folders=db.folders??=[];
  shelfDialog(folder?"重命名文件夹":"新建文件夹",field("folderName","文件夹名称",folder?.name,"text",true),name=>{
    if(folders.some(f=>f!==folder&&f.name===name)){
      toast("已存在同名文件夹");
      return false;
    }
    if(folder)folder.name=name;
    else{
      const id=uid();
      folders.push({id,name});
      if(post)post.folder=id;
    }
  });
}
function moveToFolder(post){
  if(!db.folders.length)return folderDialog(null,post);
  const options=[["","不放入文件夹"],...db.folders.map(f=>[f.id,f.name])];
  shelfDialog("移动到文件夹",field("folder","目标文件夹",post.folder,options),id=>{
    post.folder=id;
    closedFolders.delete(id);
  });
}
function showShelfMenu(e,post,folder){
  $("#shelfMenu")?.remove();
  const menu=document.createElement("div");
  menu.id="shelfMenu";
  menu.popover="auto";
  const add=(symbol,label,action,danger=false)=>{
    const button=document.createElement("button");
    button.innerHTML=icon(symbol)+label;
    if(danger)button.className="danger";
    button.onclick=()=>{menu.hidePopover();action()};
    menu.append(button);
  };
  add("file-plus-2","新增文章",()=>{
    openPost("",{folder:folder?.id||""});
    $(".writing .title").select();
  });
  add("folder-plus","新建文件夹",()=>folderDialog());
  if(post){
    add("pencil","重命名文章",()=>{
      shelfDialog("重命名文章",field("postTitle","文章标题",post.title,"text",true),title=>{
        if(title===post.title)return;
        snapshot(post,true);
        post.title=title;
        if(post===current())$(".writing .title").value=title;
        queueDocument(post);
      });
    });
    add("folder-input","移动到文件夹",()=>moveToFolder(post));
    add(inPortfolio(post)?"bookmark-minus":"bookmark-plus",inPortfolio(post)?"从作品集移除":"添加到作品集",()=>{
      post.inPortfolio=!inPortfolio(post);
      save();
      refreshShelf();
      toast(post.inPortfolio?"已添加到作品集":"已从作品集移除");
    });
    add("trash-2","删除文章",()=>removeItem("post",post.id),true);
  }else if(folder){
    add("pencil","重命名文件夹",()=>folderDialog(folder));
    add("trash-2","删除文件夹",()=>{
      if(!confirm("删除文件夹「"+folder.name+"」？其中的文章会保留在列表中。"))return;
      db.folders=db.folders.filter(f=>f!==folder);
      for(const p of db.post)if(p.folder===folder.id)delete p.folder;
      save();
      refreshShelf();
    },true);
  }
  document.body.append(menu);
  draw();
  menu.showPopover();
  menu.style.left=Math.max(6,Math.min(e.clientX,innerWidth-menu.offsetWidth-6))+"px";
  menu.style.top=Math.max(6,Math.min(e.clientY,innerHeight-menu.offsetHeight-6))+"px";
  menu.ontoggle=event=>{if(event.newState==="closed")menu.remove()};
}
function togglePanel(name){
  editorPanel=editorPanel===name?"":name;
  $(".editor").dataset.panel=editorPanel;
  document.querySelectorAll("[data-tool]").forEach(el=>el.classList.toggle("on",el.dataset.tool===editorPanel));
}
async function titleIdeas(){
  if(!db.endpoint)return settings();
  const x=current();
  toast("正在生成标题…");
  try{
    const result=await ai(["给出五个不同的标题，每行一个，不加编号和说明。",x.title,x.event,x.idea,x.body].join("\n"));
    if(current()!==x)return;
    const ideas=result.split("\n").map(t=>t.trim().replace(/^\d+[.、)]\s*/,"")).filter(Boolean).slice(0,5);
    popup("选择标题",ideas.map(t=>'<button class="wide">'+esc(t)+'</button>').join("")||empty);
    modal.querySelectorAll(".wide").forEach((el,i)=>el.onclick=()=>{
      const title=$(".writing .title");
      title.value=ideas[i];
      title.dispatchEvent(new Event("input",{bubbles:true}));
      closeDialog();
    });
  }catch(e){toast(e.message)}
}
function editor() {
  let x = current(),
    f = (n, l, t, d) => field(n, l, x[n] ?? d, t);
  main.innerHTML = `<div class="row wrap studio-head"><div class="flex">${B("panel-left","toggleShelf()","展开或收起稿件列表")}${btn("内容库","go(3,1)")}<small>自动保存</small></div><div class="flex">${B("trash-2", "removeItem('post',active)", "删除")}${btn(icon("history") + "历史", "historyView()")}${btn("一稿多发", "multi()", "outline")}${btn("发布排期", "schedulePost()", "primary")}</div></div>
<div class="studio ${railClosed?"closed":""}"><section id="shelf"></section>
<form class="editor" data-panel="${editorPanel}"><section class="materials"><h2>${icon("book-open")}创作素材</h2>${f("topic", "关联选题", options("topic"))}${f("event", "原始事件 / 输入素材", "area")}${f("links", "参考链接", "area")}<div id="urls">${links(x.links)}</div>${f("idea", "个人想法", "area")}<label>附件（单个 500 KB 内）<input type="file" id="file"></label>${(x.files || []).map((a, i) => '<a download="' + esc(a.name) + '" href="' + esc(a.data) + '">' + esc(a.name) + "</a>" + B("x", "current().files.splice(" + i + ",1);save();render()", "移除")).join("")}</section>
<section class="writing"><div class="row wrap"><div class="flex">${f("type", "", types)}${f("status", "", states)}</div><div class="flex"><button data-tool="materials" onclick="togglePanel(\'materials\')">${icon("paperclip")}素材</button><button data-tool="ai" onclick="togglePanel(\'ai\')">${icon("sparkles")}AI 助手</button></div></div><div class="row headline"><input name="title" class="title" value="${esc(x.title)}" placeholder="输入标题">${btn(icon("sparkles")+"生成标题候选","titleIdeas()","soft")}</div>${markdownTools()}<textarea hidden name="body" placeholder="支持 Markdown 语法，可粘贴或拖入图片…">${esc(x.body)}</textarea><div id="preview"></div><div class="row"><small id="count">${x.body.length} 字</small>${btn(icon("copy") + "复制正文", "copyText(current().body)")}</div></section>
<section class="ai-panel"><h2>${icon("sparkles")}AI Agent</h2>${["思路拓展与碰撞", "直接撰写正文", "直接评论"].map((s, i) => btn(icon(["lightbulb", "pen-line", "message-circle"][i]) + s, "current().mode='" + i + "';" + (i === 2 ? "current().type='评论';" : i === 1 && x.type === "评论" ? "current().type=types[0];" : "") + "save();render()", String(i) === (x.mode || "0") ? "wide on" : "wide")).join("")}${x.mode === "2" ? f("tone", "评论风格", ["专业补充型", "幽默调侃型", "独立观点型", "反向思考型", "提问互动型"]) : ""}${f("language", "语言", ["中文", "英文"], x.type === "英文推文" ? "英文" : "中文")}${f("length", "目标字数", "number", x.mode === "2" ? 80 : 500)}${f("style", "风格提示词与表达方式", "area")}${btn(icon("sparkles") + "生成 / 重新生成", "generate()", "primary wide")}${btn("润色选中片段", "generate(true)", "wide soft")}${btn("复制提示词", "copyText(promptText())", "wide")}${!db.endpoint ? btn("配置模型接口", "settings()", "wide") : ""}<div id="ideas">${(x.ideas || []).map((s, i) => '<label><input type="checkbox" value="' + i + '">' + esc(s) + "</label>").join("")}</div>${x.ideas?.length ? btn("按所选思路生成正文", "generate(false,true)", "wide primary") : ""}</section></form></div>`;
  let form = $(".editor");
  drawShelf();
  if(editorPanel)form.querySelector("[data-tool="+editorPanel+"]").classList.add("on");
  mountMarkdown(form, x);
  form.querySelectorAll("button").forEach((b) => (b.type = "button"));
  form.onsubmit = (e) => e.preventDefault();
  form.oninput = (e) => {
    let { name, value } = e.target;
    if (!name) return;
    if (name === "body" || name === "title") snapshot(x);
    x[name] = value;
    if(name==="title" && $("#shelf .shelf-list .on span"))$("#shelf .shelf-list .on span").textContent=value||"未命名内容";
    if(name==="status"){portfolio=value==="已发布"&&inPortfolio(x);refreshShelf()}
    if (name === "body" || name === "title") queueDocument(x);
    if (name === "links") $("#urls").innerHTML = links(value);
    if (name === "body") $("#count").textContent = value.length + " 字";
    save();
  };
  form.elements.topic.onchange = (e) => {
    let t = find("topic", e.target.value);
    if (t) {
      Object.assign(x, { event: t.event, idea: t.idea, links: t.links });
      if (x.title === "未命名内容") x.title = t.title;
      queueDocument(x);
      save();
      render();
    }
  };
  form.elements.type.onchange = (e) => {
    if (e.target.value === "英文推文") {
      x.language = "英文";
      save();
      render();
    }
  };
  $("#file").onchange = (e) => {
    let a = e.target.files[0];
    if (!a) return;
    if (a.size > 512000) return toast("附件超过 500 KB");
    let r = new FileReader();
    r.onload = () => {
      (x.files ??= []).push({
        name: a.name,
        data: "data:application/octet-stream;base64," + r.result.split(",")[1],
      });
      save();
      render();
    };
    r.readAsDataURL(a);
  };
}
function snapshot(x, force = false) {
  let a = (x.history ??= []);
  if (force || !a.length || Date.now() - a[0].ts > 30000) {
    a.unshift({ title: x.title, body: x.body, ts: Date.now() });
    a.length = Math.min(15, a.length);
  }
}
function historyView() {
  popup(
    "历史版本",
    (current().history || [])
      .map((x, i) =>
        btn(
          new Date(x.ts).toLocaleString() +
            " · " +
            esc(x.title + " " + x.body.slice(0, 40)) +
            "（恢复）",
          "restore(" + i + ")",
          "wide",
        ),
      )
      .join("") || empty,
  );
}
function restore(i) {
  let x = current(),
    { title, body } = x.history[i];
  snapshot(x, true);
  Object.assign(x, { title, body });
  queueDocument(x);
  save();
  close();
  render();
}
async function copyText(s) {
  try {
    await navigator.clipboard.writeText(s);
    toast("已复制");
  } catch {
    popup("请手动复制", field("text", "", s, "area"));
  }
}
function promptText(part = "", fromIdeas = false) {
  let x = current(),
    f = $(".editor").elements;
  return [
    part
      ? "仅润色以下选中片段，保持原意：" + part
      : fromIdeas || x.mode === "1"
        ? "直接撰写完整" + x.type + "，只输出正文。"
        : x.mode === "2"
          ? "直接生成一条" + f.tone.value + "评论。"
          : "分别给出事件核心、多个角度、正反观点、反常识观点、争议、创作切入点和标题建议，每个思路独占一行。",
    f.language.value +
      "，约" +
      f.length.value +
      "字。风格：" +
      (x.style || "自然清晰"),
    "主题：" + x.title,
    x.event,
    x.links,
    x.idea,
    ...Array.from(
      document.querySelectorAll("#ideas input:checked"),
      (el) => x.ideas[el.value],
    ),
  ]
    .filter(Boolean)
    .join("\n");
}
let token = "";
async function ai(prompt) {
  if (!db.endpoint) throw Error("请先在系统设置配置模型接口");
  let r = await fetch(db.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({
      model: db.model,
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (!r.ok) throw Error("模型请求失败 " + r.status);
  let s = (await r.json()).choices?.[0]?.message?.content;
  if (!s) throw Error("接口未返回正文");
  return s.trim();
}
async function generate(polish = false, fromIdeas = false) {
  let x = current(),
    el = $("[name=body]"),
    start = el.selectionStart,
    end = el.selectionEnd,
    body = x.body,
    ideas = !polish && !fromIdeas && (!x.mode || x.mode === "0");
  if (polish && start === end) return toast("请先在正文中选中要润色的文字");
  if (!db.endpoint) return settings();
  toast("生成中…");
  try {
    let result = await ai(
      promptText(polish ? body.slice(start, end) : "", fromIdeas),
    );
    if (ideas) x.ideas = result.split("\n").filter(Boolean);
    else if (x.body !== body) {
      (x.history ??= []).unshift({
        title: x.title,
        body: result,
        ts: Date.now(),
      });
      toast("当前正文已变化，生成结果已存入历史");
    } else {
      snapshot(x, true);
      x.body = polish
        ? body.slice(0, start) + result + body.slice(end)
        : result;
      x.status = "创作中";
      queueDocument(x);
    }
    save();
    if (x === current()) render();
  } catch (e) {
    toast(e.message);
  }
}
function schedulePost() {
  let x = current();
  edit("plan", "", { post: x.id, title: x.title, body: x.body });
}
function multi() {
  popup(
    "一稿多发",
    platforms
      .map(
        (p) =>
          '<label><input name="channel" type="checkbox" value="' +
          p +
          '">' +
          p +
          "</label>",
      )
      .join("") +
      field("custom", "其他平台") +
      field("when", "默认发布时间", today() + "T18:00", "datetime-local") +
      btn("创建独立排期", "distribute(false)", "wide outline") +
      btn("AI 适配并排期", "distribute(true)", "wide primary"),
  );
}
async function distribute(adapt) {
  let x = current(),
    time = $("[name=when]").value,
    a = [
      ...new Set(
        [
          ...Array.from(
            document.querySelectorAll("[name=channel]:checked"),
            (e) => e.value,
          ),
          $("[name=custom]").value.trim(),
        ].filter(Boolean),
      ),
    ];
  if (!time || !a.length) return toast("请选择平台并填写时间");
  if (adapt && !db.endpoint) return settings();
  try {
    let body = x.body;
    close();
    toast("处理中…");
    let plans = await Promise.all(
      a.map(async (platform) => ({
        platform,
        id: uid(),
        created: today(),
        post: x.id,
        time,
        status: "待发布",
        title: x.title,
        body: adapt
          ? await ai(
              "改写成适合" +
                platform +
                "的" +
                (["X", "Reddit"].includes(platform) ? "英文帖子" : "中文文案") +
                "，仅输出正文：" +
                body,
            )
          : body,
      })),
    );
    db.plan.push(...plans);
    x.status = "待发布";
    save();
    go(4, 2);
  } catch (e) {
    toast(e.message);
  }
}

function settings() {
  popup(
    "系统设置",
    `<form><h3>AI 模型</h3><p>填写支持跨域的 Chat Completions 完整地址。生成时将向该地址发送相关创作素材。密钥仅本次页面有效。</p>${field("endpoint", "接口地址", db.endpoint, "url")}${field("model", "模型名称", db.model)}${field("token", "API Key（可选）", token, "password")}${field("profile", "个人 IP 定位", db.profile)}<label><input name="score" type="checkbox" ${db.score ? "checked" : ""}>采集时发送标题给模型评分</label><button class="primary wide">保存设置</button></form><h3>本机数据</h3><p>数据仅存于当前浏览器，请定期备份。页面打开时每小时采集启用的订阅，并检查到期计划。</p>${btn("导出 JSON 备份", "backup()", "soft")}<label>导入备份<input type="file" accept=".json" onchange="recover(this)"></label>${db.demo ? btn("清除示例数据", "clearDemo()", "danger") : ""}`,
  );
  $("dialog form").onsubmit = (e) => {
    e.preventDefault();
    let v = Object.fromEntries(new FormData(e.target));
    if (v.endpoint && !/^https?:\/\//i.test(v.endpoint))
      return toast("请填写 HTTP 或 HTTPS 地址");
    token = v.token;
    Object.assign(db, {
      endpoint: v.endpoint,
      model: v.model,
      profile: v.profile,
      score: !!v.score,
    });
    save();
    close();
    render();
  };
}
function clearDemo() {
  if (!confirm("清除全部示例记录，包括修改过的示例？")) return;
  for (let k in labels) db[k] = db[k].filter((x) => !x.sample);
  db.demo = false;
  save();
  go(0);
}
function backup() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(db)], { type: "application/json" }),
  );
  a.download = "Qodicat-" + today() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function recover(el) {
  try {
    let v = JSON.parse(await el.files[0].text());
    v.product ??= [];
    for (let k in labels)
      if (
        !Array.isArray(v[k]) ||
        v[k].some(
          (x) =>
            !/^[-a-f0-9]{36}$/.test(x.id) ||
            typeof x.title !== "string" ||
            (x.status &&
              !["启用", "停用", "待创作", ...states, ...legacyTopicStates].includes(
                x.status,
              )) ||
            (x.time && !/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(x.time)) ||
            (k === "plan" && !x.time),
        )
      )
        throw Error();
    for (let x of v.post) {
      if (typeof x.body !== "string" || (x.files && !Array.isArray(x.files)))
        throw Error();
      for (let a of x.files || [])
        if (!/^data:application\/octet-stream;base64,/.test(a.data))
          throw Error();
    }
    const folders=v.folders??[];
    if(!Array.isArray(folders)||folders.some(f=>!/^[-a-f0-9]{36}$/.test(f.id)||typeof f.name!=="string"))throw Error();
    if (confirm("使用备份覆盖当前数据？模型配置保留本机设置。")) {
      db.folders=folders;
      for (let k in labels) db[k] = v[k];
      db.demo = v.demo;
      save();
      go(0);
    }
  } catch {
    toast("无法读取备份");
  }
}
async function syncFeeds(manual = false) {
  let count = 0,
    failed = 0,
    feeds = db.source.filter((x) => x.status === "启用" && x.feed);
  if (!feeds.length)
    return manual && toast("请先编辑信息源，填写 RSS / Atom 地址");
  for (let x of feeds)
    try {
      let r = await fetch(x.feed, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw Error();
      let xml = new DOMParser().parseFromString(
          await r.text(),
          "application/xml",
        ),
        items = [...xml.querySelectorAll("item,entry")].slice(0, 10);
      if (!items.length) throw Error();
      for (let n of items) {
        let l = n.querySelector("link"),
          url = l?.getAttribute("href") || l?.textContent.trim(),
          title = n.querySelector("title")?.textContent.trim();
        if (!url || !title || db.news.some((z) => z.url === url)) continue;
        let score = 50;
        if (db.score && db.endpoint)
          try {
            let scores = JSON.parse(
              await ai(
                "按热度、新颖性、个人IP匹配、传播潜力、创作价值各评0到100分，仅返回5个数字组成的JSON数组。定位：" +
                  db.profile +
                  "。新闻标题：" +
                  title,
              ),
            );
            if (
              scores.length === 5 &&
              scores.every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
            )
              score = Math.round(scores.reduce((a, b) => a + b) / 5);
          } catch {
            failed++;
          }
        db.news.unshift({
          id: uid(),
          created: today(),
          title,
          url,
          score,
          platform: x.platform,
          category: x.category,
          source: x.id,
        });
        count++;
      }
    } catch {
      failed++;
    }
  save();
  if (!page || page === 1) render();
  if (manual || count)
    toast(
      "新增 " +
        count +
        " 条热点" +
        (failed ? "，采集或评分失败 " + failed + " 次" : ""),
    );
}
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    searchAll();
  }
});
let last = now();
setInterval(() => {
  if (page === 1) updateVisitColors();
  let next = now();
  if (next === last) return;
  let a = due().filter((x) => x.time > last);
  if (a.length) toast("发布提醒：" + a.map((x) => x.title).join("、"));
  if (!page && !modal.open) {
    if (last.slice(0, 10) !== today()) selected = today();
    render();
  } else
    $('header button[title="发布提醒"]').classList.toggle(
      "dot",
      !!due().length,
    );
  last = next;
}, 15000);
save();
render();
syncFeeds();
setInterval(() => syncFeeds(), 3600000);
