// Browser drafts stay in localStorage. Directory handles and the last disk
// revision live separately so importing JSON never grants filesystem access.
const handles = new Promise((resolve, reject) => {
  const req = indexedDB.open("qodicat-files:" + location.pathname, 1);
  req.onupgradeneeded = () => req.result.createObjectStore("docs");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
}).catch(() => null);

async function record(key, value) {
  const database = await handles;
  if (!database) throw Error("浏览器无法保存目录授权，请使用普通浏览窗口");
  return new Promise((resolve, reject) => {
    const tx = database.transaction("docs", value ? "readwrite" : "readonly");
    const store = tx.objectStore("docs");
    const req = value ? store.put(value, key) : store.get(key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
let previewMode = false,
  writeChain = Promise.resolve();
const statuses = new Map(),
  timers = new Map(),
  permission = { mode: "readwrite" };
const formatDoc = (x) => "# " + (x.title || "未命名内容") + "\n\n" + x.body;
const pathLabel = (entry) => entry.folder.name + "/正文.md";
function statusFor(x, message) {
  statuses.set(x.id, message);
  if (current() === x && $("#diskStatus"))
    $("#diskStatus").textContent = message;
}
async function checkPermission(folder, ask) {
  if ((await folder.queryPermission(permission)) === "granted") return;
  if (ask && (await folder.requestPermission(permission)) === "granted") return;
  throw Error("请点击保存，重新授权文件夹");
}
async function pickFolder() {
  if (!window.showDirectoryPicker)
    throw Error("请选择桌面版 Edge 或 Chrome，并允许文件夹访问");
  const root = await window.showDirectoryPicker({
    id: "qodicat",
    mode: "readwrite",
  });
  await record("root", root);
  return root;
}
async function ensureEntry(x, ask) {
  let entry = await record(x.id);
  if (entry) {
    await checkPermission(entry.folder, ask);
    return entry;
  }
  let root = await record("root");
  if (!root && ask) root = await pickFolder();
  if (!root) return;
  await checkPermission(root, ask);
  const title = (x.title || "未命名内容")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .trim()
    .slice(0, 50);
  const folder = await root.getDirectoryHandle(title + "-" + x.id.slice(0, 8), {
    create: true,
  });
  entry = { folder };
  await record(x.id, entry);
  return entry;
}
async function writeFile(handle, data) {
  const writer = await handle.createWritable();
  try {
    await writer.write(data);
    await writer.close();
  } catch (e) {
    await writer.abort().catch(() => {});
    throw e;
  }
}
function reportFailure(x, error) {
  const msg =
    error.name === "AbortError"
      ? "已取消，未写入磁盘"
      : error.name === "Error"
        ? error.message
        : "写入失败，请检查文件夹和权限";
  statusFor(x, msg);
  if (current() === x) toast(msg);
}
function enqueue(x, action) {
  writeChain = writeChain.then(action).catch((e) => reportFailure(x, e));
  return writeChain;
}
async function writeDocument(x, ask) {
  if (!db.post.includes(x)) return;
  const entry = await ensureEntry(x, ask);
  if (!entry) {
    statusFor(x, "仅浏览器草稿 · 选择文件夹后保存为 Markdown");
    return;
  }
  const file = await entry.folder.getFileHandle("正文.md", { create: true });
  const before = await (await file.getFile()).text(),
    content = formatDoc(x);
  if (before !== content) {
    if (
      before !== (entry.last ?? "") &&
      !(
        ask &&
        confirm(
          "磁盘文件已被其他应用修改。用当前稿件覆盖 " +
            pathLabel(entry) +
            " 吗？",
        )
      )
    )
      throw Error("磁盘内容有变化，已暂停写入，请核对后点击保存");
    await writeFile(file, content);
  }
  await record(x.id, { ...entry, last: content });
  statusFor(x, "已保存 · " + pathLabel(entry));
}
function saveDocument(x = current(), ask = true) {
  clearTimeout(timers.get(x.id));
  timers.delete(x.id);
  statusFor(x, "正在保存…");
  return enqueue(x, () => writeDocument(x, ask));
}
function queueDocument(x) {
  clearTimeout(timers.get(x.id));
  statusFor(x, "浏览器草稿 · 等待写入文件");
  timers.set(
    x.id,
    setTimeout(() => saveDocument(x, false), 450),
  );
}
async function startDocument(x) {
  try {
    if (await record("root")) queueDocument(x);
  } catch (e) {
    reportFailure(x, e);
  }
}
async function chooseLocation() {
  const x = current();
  try {
    const entry = await record(x.id);
    if (entry) {
      const root = await record("root");
      if (
        !confirm(
          "本篇保存在 " +
            pathLabel(entry) +
            "。更改默认文件夹只影响新稿件，已有稿件仍在原处保存。是否更改" +
            (root ? "当前目录「" + root.name + "」" : "默认目录") +
            "？",
        )
      )
        return;
    }
    const root = await pickFolder();
    if (!entry) await saveDocument(x);
    else toast("新稿件将保存到 " + root.name);
  } catch (e) {
    reportFailure(x, e);
  }
}

const md = window.markdownit({ html: false, breaks: true, linkify: true });
md.renderer.rules.link_open = (tokens, i, opts, env, self) => {
  tokens[i].attrSet("target", "_blank");
  tokens[i].attrSet("rel", "noopener noreferrer");
  return self.renderToken(tokens, i, opts);
};
// Local paths are resolved only inside this article's images folder.
md.renderer.rules.image = (tokens, i) => {
  const src = tokens[i].attrGet("src"),
    alt = md.utils.escapeHtml(tokens[i].content);
  if (/^https?:\/\//i.test(src))
    return (
      '<img referrerpolicy="no-referrer" alt="' +
      alt +
      '" src="' +
      md.utils.escapeHtml(src) +
      '">'
    );
  if (!/^(?:\.\/)?images\/[\w.-]+\.(png|jpe?g|gif|webp|avif)$/i.test(src))
    return alt;
  return '<img alt="' + alt + '" data-local="' + src.split("/").pop() + '">';
};
let objectUrls = [];
function releaseImages() {
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls = [];
}
async function switchMarkdown(preview) {
  previewMode = preview;
  releaseImages();
  const el = $("#preview"),
    body = $(".writing textarea"),
    x = current();
  body.hidden = preview;
  el.hidden = !preview;
  $("#mdEdit").classList.toggle("on", !preview);
  $("#mdView").classList.toggle("on", preview);
  if (!preview) return;
  el.innerHTML = md.render(x.body) || "<p>输入 Markdown 后在此查看效果</p>";
  for (const img of el.querySelectorAll("[data-local]")) {
    try {
      const entry = await record(x.id);
      const folder = await entry.folder.getDirectoryHandle("images");
      const file = await (
        await folder.getFileHandle(img.dataset.local)
      ).getFile();
      if (!img.isConnected || !previewMode) return;
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      img.src = url;
    } catch {
      img.alt = "无法读取图片，请检查目录权限或文件是否存在";
    }
  }
}
function markdownTools() {
  return `<div class="mdbar">
  <button id="mdEdit" onclick="switchMarkdown(false)">编辑</button>
  <button id="mdView" onclick="switchMarkdown(true)">预览</button>
  <span></span>
  ${B("heading-2", "formatSelection('heading')", "二级标题")}
  ${B("bold", "formatSelection('bold')", "加粗")}
  ${B("list", "formatSelection('list')", "无序列表")}
  ${B("image-plus", "selectImage()", "插入图片")}
  ${B("folder-open", "chooseLocation()", "选择本地文件夹")}
  ${B("save", "saveDocument()", "保存 Markdown（Ctrl+S）")}
  <input id="mdImages" type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp,image/avif" hidden>
  </div><small id="diskStatus">仅浏览器草稿 · 选择文件夹后保存为 Markdown</small>`;
}
function insertText(body, text, start, end) {
  switchMarkdown(false);
  body.focus();
  body.setRangeText(text, start, end, "end");
  body.dispatchEvent(new Event("input", { bubbles: true }));
}
function formatSelection(kind) {
  const body = $(".writing textarea"),
    start = body.selectionStart,
    end = body.selectionEnd;
  const text =
    body.value.slice(start, end) ||
    { heading: "标题", bold: "粗体", list: "列表项" }[kind];
  const prefix =
    kind === "bold"
      ? "**"
      : (start && body.value[start - 1] !== "\n" ? "\n" : "") +
        (kind === "heading" ? "## " : "- ");
  insertText(body, prefix + text + (kind === "bold" ? "**" : ""), start, end);
  body.setSelectionRange(
    start + prefix.length,
    start + prefix.length + text.length,
  );
}
async function selectImage() {
  const x = current();
  try {
    if (!(await record(x.id)) && !(await record("root"))) {
      await pickFolder();
      await saveDocument(x);
      if (x === current()) toast("已建立稿件文件夹，请再次点击插入图片");
      return;
    }
    $("#mdImages").click();
  } catch (e) {
    reportFailure(x, e);
  }
}
function addImages(files) {
  const x = current(),
    body = $(".writing textarea"),
    start = body.selectionStart,
    end = body.selectionEnd;
  const initial = body.value;
  const images = Array.from(files).filter((f) =>
    /^image\/(png|jpeg|gif|webp|avif)$/.test(f.type),
  );
  if (!images.length) return toast("请选择 PNG、JPEG、GIF、WebP 或 AVIF 图片");
  enqueue(x, async () => {
    const entry = await ensureEntry(x, true);
    const folder = await entry.folder.getDirectoryHandle("images", {
      create: true,
    });
    const lines = [];
    for (const file of images) {
      const name = uid() + "." + file.type.slice(6);
      await writeFile(await folder.getFileHandle(name, { create: true }), file);
      const alt =
        file.name.replace(/\.[^.]+$/, "").replace(/[\[\]\\\r\n]/g, "") ||
        "图片";
      lines.push("![" + alt + "](images/" + name + ")");
    }
    const text = lines.join("\n");
    if (body.isConnected) {
      const unchanged = body.value === initial;
      insertText(
        body,
        text,
        unchanged ? start : body.selectionEnd,
        unchanged ? end : body.selectionEnd,
      );
      clearTimeout(timers.get(x.id));
      timers.delete(x.id);
    } else if (db.post.includes(x)) {
      snapshot(x, true);
      x.body += "\n" + text;
      save();
      if (current() === x) render();
    }
    await writeDocument(x, false);
  });
}
function mountMarkdown(form, x) {
  switchMarkdown(previewMode);
  const status = $("#diskStatus");
  if (statuses.has(x.id)) status.textContent = statuses.get(x.id);
  else
    record(x.id)
      .then(async (entry) => {
        if (!entry || statuses.has(x.id)) return;
        const allowed =
          (await entry.folder.queryPermission(permission)) === "granted";
        if (!statuses.has(x.id))
          status.textContent = allowed
            ? pathLabel(entry)
            : "点击保存重新授权 · " + pathLabel(entry);
      })
      .catch((e) => reportFailure(x, e));
  $("#mdImages").onchange = (e) => {
    if (e.target.files.length) addImages(e.target.files);
    e.target.value = "";
  };
  const panel = form.querySelector(".writing");
  panel.onpaste = (e) => {
    if (e.clipboardData.files.length) {
      e.preventDefault();
      addImages(e.clipboardData.files);
    }
  };
  panel.ondragover = (e) => {
    if (e.dataTransfer.types.includes("Files")) e.preventDefault();
  };
  panel.ondrop = (e) => {
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      addImages(e.dataTransfer.files);
    }
  };
}
document.addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "s" &&
    $(".writing") &&
    !modal.open
  ) {
    e.preventDefault();
    saveDocument();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden)
    for (const id of timers.keys()) {
      const x = find("post", id);
      if (x) saveDocument(x, false);
    }
});
