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
    assert.equal(await p.locator("dialog [name=status]").count(),0);
    await p.fill("dialog [name=category]", "开发笔记");
    await p.fill("dialog input[name=title]", "测试");
    await click("保存");
    await click("选题管理");
    await click("开发笔记");
    assert.equal(await p.locator("#results .item").count(),1);
    await click("全部");
    await click("看板");
    assert.equal(await p.locator(".board [data-category=开发笔记] .item").count(),1);
    const destination = p.locator(".board > div").nth(1);
    const targetCategory = await destination.getAttribute("data-category");
    await p.locator(".board [data-category=开发笔记] .item").dragTo(destination);
    await p.reload();
    assert.equal(await run(()=>db.topic[0].category),targetCategory);
    await click("选题管理");
    await click("看板");
    await p.locator("[title=开始创作]").first().click();
    const enterBody = async text=>{
      await p.locator(".cm-content").click();
      await p.keyboard.press("Control+a");
      await p.keyboard.insertText(text);
      await p.locator(".title").click();
    };
    await enterBody("测试正文");
    await p.reload();
    await click("内容创作");
    await click("测试");
    assert.equal(await p.inputValue("[name=body]"), "测试正文");
    assert.equal(await p.locator(".cm-content").count(),1);
    const shelfAction=async (locator,label)=>{
      await locator.click({button:"right"});
      await p.locator("#shelfMenu").getByText(label,{exact:true}).click();
    };
    const nameItem=async name=>{
      await p.fill("dialog input",name);
      await p.locator('dialog button[type="submit"]').click();
    };
    const articleRow=name=>p.locator(".shelf-list").getByText(name,{exact:true});
    await shelfAction(articleRow("测试"),"新建文件夹");
    await nameItem("项目笔记");
    await shelfAction(articleRow("项目笔记"),"新增文章");
    await shelfAction(articleRow("未命名内容"),"重命名文章");
    await nameItem("工作记录");
    await articleRow("测试").click();
    await shelfAction(articleRow("工作记录"),"添加到作品集");
    assert.equal(await p.inputValue(".writing .title"),"测试");
    assert.equal(await run(()=>db.post[0].status),"草稿");
    await p.reload();
    await click("内容创作");
    await click("作品集 1");
    assert.equal(await p.locator("details [data-post]").textContent(),"工作记录");
    await shelfAction(articleRow("工作记录"),"从作品集移除");
    await p.locator(".shelf-tabs button").first().click();
    await articleRow("测试").click();
    p.once("dialog",d=>d.accept());
    await shelfAction(articleRow("工作记录"),"删除文章");
    assert.equal(await p.inputValue(".writing .title"),"测试");
    await shelfAction(articleRow("测试"),"移动到文件夹");
    await p.selectOption("dialog select",{label:"项目笔记"});
    await p.locator('dialog button[type="submit"]').click();
    assert.equal(await p.locator("details [data-post]").textContent(),"测试");
    p.once("dialog",d=>d.accept());
    await shelfAction(articleRow("项目笔记"),"删除文件夹");
    assert.equal(await p.locator(".shelf-list > [data-post].on").textContent(),"测试");
    assert.equal(await p.inputValue(".writing [name=body]"),"测试正文");
    await p.locator('[title="展开或收起稿件列表"]').click();
    assert.equal(await p.isVisible("#shelf"),false);
    await p.locator('[title="展开或收起稿件列表"]').click();
    await p.selectOption(".writing [name=status]","已发布");
    assert.match(await p.textContent(".shelf-tabs .on"),/作品集/);
    await p.selectOption(".writing [name=status]","草稿");
    await p.locator(".shelf-list button").nth(1).click();
    await click("测试");
    assert.equal(await p.inputValue(".writing [name=body]"),"测试正文");
    await enterBody("## 中文标题\n\n- 第一项\n- 第二项\n\n正文");
    await p.locator(".md-fragment li").first().click();
    await p.waitForSelector(".cm-content .md-fragment li",{state:"hidden"});
    await p.keyboard.insertText("新增");
    assert.match(await p.inputValue(".writing [name=body]"),/新增/);
    await enterBody("测试正文");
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

    await p.locator('[title="选择本地文件夹"]').click();
    await run(() => writeChain);
    await p.waitForFunction(() =>
      document.querySelector("#diskStatus").textContent.startsWith("已保存"),
    );
    await enterBody("## 二级标题\n\n**测试正文**\n\n");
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

    await p.waitForFunction(
      () => document.querySelector("#preview img[data-local]")?.naturalWidth > 0,
    );
    assert.equal(await p.textContent("#preview strong"), "测试正文");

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
    await enterBody("测试正文");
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
    await run(() => {
      db.account = ["甲","乙","丙"].map((title,i) => ({id:uid(), title, category:i===1?"AI出海":"AI", platform:"X", url:"https://links.test/account"}));
      db.source[0].url = "https://links.test/source";
      db.source[1].status = "停用";
      db.source.forEach((x,i) => x.category = i === 1 ? "" : "AI 资讯");
      save();
      go(1);
    });
    const grips = p.locator("#results .sort-grip");
    await p.context().route("https://links.test/**", r => r.fulfill({body:"ok"}));
    async function checkNameLink(kind) {
      const first = p.locator("#results .item").first();
      const popup = p.waitForEvent("popup");
      await first.locator("h3").click();
      const site = await popup;
      await site.waitForURL("https://links.test/" + kind);
      await site.close();
      assert.equal(await p.locator("dialog[open]").count(), 0);
      await first.locator('[title="编辑"]').click();
      assert.equal(await p.locator("dialog[open]").count(), 1);
      await p.keyboard.press("Escape");
    }
    const ids = await run(() => db.source.map(x=>x.id));
    assert.equal(await p.locator(".source-order").inputValue(), "time");
    assert.equal(await p.locator('#results [title="添加热点"], #results [title="打开链接"]').count(),0);
    assert.equal(await p.locator(".source-visit").first().textContent(),"从未点击");
    await run(()=>{db.source[1].lastClicked = Date.now()-86400000;show()});
    await checkNameLink("source");
    const visibleIds = () => p.locator("#results .item").evaluateAll(rows=>rows.map(row=>row.dataset.id));
    assert.deepEqual(await visibleIds(),[...ids.slice(2),ids[1],ids[0]]);
    assert.equal(await p.locator(".source-visit time").count(),2);
    assert.equal(await p.locator(".read-today").allTextContents().then(a=>a.join("")),"今日已读");
    await run(()=>updateVisitColors(new Date(db.source[0].lastClicked).setHours(24,0,0,0)));
    assert.equal(await p.locator(".read-today").count(),0);
    await run(()=>updateVisitColors(db.source[1].lastClicked + 24*3600000));
    assert.equal(await p.locator("time.overdue").count(),0);
    await run(()=>updateVisitColors(db.source[1].lastClicked + 24*3600000 + 1));
    assert.equal(await p.locator("time.overdue").count(),1);
    await p.reload();
    await click("信息源");
    assert.deepEqual(await visibleIds(),[...ids.slice(2),ids[1],ids[0]]);
    assert.equal(await p.locator(".read-today").count(),1);
    await p.selectOption(".source-order", "manual");
    const categories = p.locator(".source-categories button");
    assert.deepEqual(await categories.allTextContents(), ["全部","AI 资讯","未分类"]);
    assert.equal(await p.locator(".tools input, [name=filter]").count(), 0);
    await categories.nth(2).click();
    assert.equal(await p.locator("#results .item").count(), 1);
    await categories.first().click();
    assert.equal(await grips.count(), ids.length);
    await categories.nth(1).click();
    assert.equal(await grips.count(), ids.length - 1);
    await grips.first().dragTo(grips.nth(2));
    const expected = [ids[2],ids[1],ids[3],ids[0],...ids.slice(4)];
    assert.deepEqual(await run(() => db.source.map(x=>x.id)),expected);
    await click("对标账号");
    assert.equal(await p.locator(".tools input").count(), 0);
    assert.deepEqual(await categories.allTextContents(), ["全部","AI","AI出海"]);
    await categories.nth(2).click();
    assert.deepEqual(await p.locator("#results h3").allTextContents(), ["乙"]);
    await categories.first().click();
    assert.equal(await p.locator(".source-order").inputValue(), "time");
    assert.equal(await p.locator(".source-visit").count(),3);
    assert.equal(await p.locator('#results [title="打开链接"]').count(),0);
    await categories.nth(1).click();
    assert.deepEqual(await p.locator("#results h3").allTextContents(), ["甲","丙"]);
    await run(()=>{db.account[0].lastClicked = Date.now()-25*3600000;show()});
    assert.equal(await p.locator("time.overdue").evaluate(el=>getComputedStyle(el).color),"rgb(209, 45, 64)");
    await run(()=>{db.account[2].lastClicked = Date.now()-3600000;show()});
    await checkNameLink("account");
    assert.equal(await p.locator("time.overdue").count(),0);
    await run(()=>{delete db.account[2].lastClicked;save();show()});
    assert.deepEqual(await p.locator("#results h3").allTextContents(), ["丙","甲"]);
    await p.reload();
    await run(()=>go(1,1));
    assert.deepEqual(await p.locator("#results h3").allTextContents(), ["乙","丙","甲"]);
    assert.equal(await p.locator(".source-visit time").count(),1);
    assert.equal(await p.locator(".read-today").textContent(),"今日已读");
    assert.equal(await run(()=>db.sourceOrder),"manual");
    await p.selectOption(".source-order", "manual");
    await categories.nth(1).click();
    await grips.last().dragTo(grips.first());
    await p.reload();
    assert.deepEqual(await run(() => db.account.map(x=>x.title)),["丙","乙","甲"]);
    assert.deepEqual(await run(() => db.source.map(x=>x.id)),expected);
    await click("优秀产品");
    await click("记录产品");
    await p.fill("dialog [name=title]","产品示例");
    await p.fill("dialog [name=url]","https://links.test/product");
    await p.fill("dialog [name=category]","文档工具");
    await p.fill("dialog [name=reason]","实时协作");
    await p.fill("dialog [name=note]","快捷录入");
    await click("保存");
    await p.reload();
    await click("优秀产品");
    await p.locator(".source-categories button").last().click();
    await p.fill(".tools input","实时协作");
    assert.equal(await p.locator(".product-grid h2 a").getAttribute("href"),"https://links.test/product");
    await click("转为选题");
    assert.equal(await p.inputValue("dialog [name=idea]"),"快捷录入");
    await click("保存");
    assert.equal(await run(()=>db.topic[0].links),"https://links.test/product");
    await p.locator('[title="编辑产品"]').click();
    await p.fill("dialog [name=title]","改名后的产品");
    await click("保存");
    assert.equal(await p.textContent(".product-grid h2"),"改名后的产品");
    await p.setViewportSize({ width: 390, height: 850 });
    assert.deepEqual(
      await run(() =>
        [0, 1, 2, 3, 4, 5].map((i) => {
          go(i);
          return document.body.scrollWidth;
        }),
      ),
      Array(6).fill(390),
    );
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
