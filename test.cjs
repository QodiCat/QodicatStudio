const { chromium } = require("playwright-core");
(async () => {
  const assert = require("node:assert/strict");
  let errors = [];
  let b = await chromium.launch({ channel: "msedge", headless: true }),
    p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  try {
    p.setDefaultTimeout(2500);
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(
      require("url").pathToFileURL(process.cwd() + "/index.html").href,
    );
    await p.screenshot({ path: "home.png" });
    let run = (f) => p.evaluate(f),
      click = (s) => p.getByText(s, { exact: true }).first().click();
    await click("新建");
    await click("新建选题");
    await p.fill("dialog input[name=title]", "测试");
    await click("保存");
    await click("选题管理");
    await click("看板");
    await p.locator("[title=开始创作]").first().click();
    await p.fill("[name=body]", "测试正文");
    await p.reload();
    await click("内容创作");
    await click("测试");
    assert.equal(await p.inputValue("[name=body]"), "测试正文");
    // Use Edge's temporary filesystem with the same FileSystemDirectoryHandle API.
    const localFile = p.url();
    const draft = await run(() => JSON.stringify(db));
    await p.route("http://localhost:9991/**", (r) => {
      const name = new URL(r.request().url()).pathname.slice(1);
      return /^[\w.-]+\.(html|js|css|svg)$/.test(name)
        ? r.fulfill({ path: name })
        : r.abort();
    });
    await p.goto("http://localhost:9991/index.html");
    await p.evaluate((data) => {
      db = JSON.parse(data);
      save();
      openPost(db.post[0].id);
    }, draft);
    await run(() => {
      window.showDirectoryPicker = () => navigator.storage.getDirectory();
    });
    await click("编辑");
    await p.locator('[title="选择本地文件夹"]').click();
    await run(() => writeChain);
    await p.waitForFunction(() =>
      document.querySelector("#diskStatus").textContent.startsWith("已保存"),
    );
    await p.fill(".writing textarea", "## 二级标题\n\n**测试正文**\n\n");
    await p.setInputFiles("#mdImages", "home.png");
    await p.waitForFunction(() => current().body.includes("images/"));
    await run(() => writeChain);
    const disk = await run(async () => {
      const { folder } = await record(active);
      const file = await folder.getFileHandle("正文.md");
      return (await file.getFile()).text();
    });
    assert.match(disk, /^# 测试\n\n## 二级标题/);
    assert.match(disk, /!\[home\]\(images\/.*\.png\)/);
    await p.reload();
    await click("内容创作");
    await click("测试");
    await click("预览");
    await p.waitForFunction(
      () => document.querySelector("#preview img")?.naturalWidth > 0,
    );
    assert.equal(await p.textContent("#preview strong"), "测试正文");
    await click("编辑");
    await run(async () => {
      const { folder } = await record(active);
      await writeFile(await folder.getFileHandle("正文.md"), "外部修改");
      await saveDocument(current(), false);
    });
    assert.match(await p.textContent("#diskStatus"), /已暂停写入/);
    await run(async () => {
      const { folder, last } = await record(active);
      await writeFile(await folder.getFileHandle("正文.md"), last);
    });
    await p.fill(".writing textarea", "测试正文");
    await p.keyboard.press("Control+s");
    await run(() => writeChain);
    await p.goto(localFile);
    await click("内容创作");
    await click("测试");
    await click("发布排期");
    await p.fill("dialog [name=platform]", "X");
    await click("保存");
    await click("发布日历");
    await click("周视图");
    await click("列表");
    await click("测试");
    await click("确认已发布");
    assert.equal(await run(() => db.plan[0].status), "已发布");
    await run(() => {
      go(1);
      go(1, 1);
      if (document.querySelectorAll(".tabs button").length !== 2)
        throw Error("信息源标签数量错误");
      go(0);
      actions(db.news[0].id);
    });
    await click("直接评论");
    await p.route("https://mock.test/**", (r) =>
      r.fulfill({ json: { choices: [{ message: { content: "成功" } }] } }),
    );
    assert.equal(
      await run(async () => {
        db.endpoint = "https://mock.test/api";
        await generate();
        return current().body;
      }),
      "成功",
    );
    await p.route("https://feed.test/**", (r) =>
      r.fulfill({
        body: "<rss><item><title>test</title><link>https://demo.test</link></item></rss>",
      }),
    );
    assert.equal(
      await run(async () => {
        db.source[0].feed = "https://feed.test/rss";
        await syncFeeds();
        return db.news[0].title;
      }),
      "test",
    );
    await click("历史");
    await p.locator("dialog .wide").first().click();
    assert.equal(await p.inputValue("[name=body]"), "");
    await click("一稿多发");
    await p.locator("[name=channel]").first().check();
    await p.locator("[name=channel]").nth(1).check();
    await click("AI 适配并排期");

    await p.waitForFunction(() => page === 4);
    assert.equal(
      await run(() => db.plan.filter((x) => x.body === "成功").length),
      2,
    );
    await click("工作台");
    await click("待发布内容");
    assert.equal(await run(() => filter), "待发布");
    await click("系统设置");
    let download = p.waitForEvent("download");
    await click("导出 JSON 备份");
    let path = await (await download).path();
    p.on("dialog", (d) => d.accept());
    await p.locator("dialog input[type=file]").setInputFiles(path);
    await p.waitForFunction(() => page === 0);
    assert.equal(await run(() => db.plan.length), 6);
    await click("选题管理");
    const topics = p.locator("#results .item input[type=checkbox]");
    const total = await topics.count();
    await topics.first().check();
    await topics.nth(1).check();
    assert.equal(await p.textContent(".topic-selection span"), "已选 2 / " + total);
    p.removeAllListeners("dialog");
    p.once("dialog", (d) => d.dismiss());
    await click("批量删除");
    assert.equal(await topics.count(), total);
    await p.fill(".tools input", "测试");
    assert.equal(await topics.count(), 1);
    assert.ok(await p.getByText("批量删除").isDisabled());
    await p.locator(".topic-selection input").check();
    p.on("dialog", (d) => d.accept());
    await click("批量删除");
    assert.equal(await run(() => db.topic.length), total - 1);
    assert.equal(await run(() => db.post.find(x=>x.title==="测试").topic), "");
    await click("看板");
    await topics.first().check();
    await topics.nth(1).check();
    await click("批量删除");
    await p.reload();
    assert.equal(await run(() => db.topic.length), total - 3);
    assert.equal(await run(() => db.plan.length), 6);
    assert.deepEqual(errors, []);
    await p.setViewportSize({ width: 390, height: 850 });
    assert.deepEqual(
      await run(() =>
        [0, 1, 2, 3, 4].map((i) => {
          go(i);
          return document.body.scrollWidth;
        }),
      ),
      Array(5).fill(390),
    );
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
