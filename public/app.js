function label() {
  return (
    {
      home: "学习总览",
      library: "全部课程",
      article: "课程阅读",
      editor: "课程编辑",
      sections: "课程目录",
      archives: "归档课程",
      versions: "历史版本",
      assets: "图纸中心",
      annotations: "我的标注",
    }[S.view] || "知识库"
  );
}
function nav(v, t) {
  return (
    '<button data-view="' +
    v +
    '" class="' +
    (S.view === v ? "active" : "") +
    '">' +
    navIcon(v) + t +
    "</button>"
  );
}
function shell() {
  return (
    '<div class="app"><aside class="side"><div class="brand"><div class="brandmark">水</div><div><b>水口工程知识库</b><small>SHUIKOU ENGINEERING</small></div></div><div class="navlabel">LEARN</div><div class="nav">' +
    nav("home", "学习总览") +
    nav("library", "全部课程") +
    nav("sections", "课程目录") +
    nav("archives", "归档课程") +
    '</div><div class="navlabel">MANAGE</div><div class="nav">' +
    nav("versions", "历史版本") +
    nav("annotations", "我的标注") +
    nav("assets", "图纸中心") +
    '</div><div class="sidefoot"><div class="small muted">个人专业账户 · 东京节点</div><button class="btn soft" id="logout">退出登录</button></div></aside><main class="main"><header class="topbar"><div class="crumb">SHUIKOU KNOWLEDGE / <b>' +
    label() +
    '</b></div><span class="workspace-label">个人知识库</span></header><div id="learning-dock" class="learning-dock" hidden></div><section class="content" id="page"></section></main></div><nav class="mobile">' +
    [
      ["home", "总览"],
      ["library", "课程"],
      ["sections", "目录"],
      ["assets", "图纸"],
      ["annotations", "标注"],
      ["versions", "版本"],
      ["archives", "归档"],
    ]
      .map(
        (x) =>
          '<button data-view="' +
          x[0] +
          '" class="' +
          (S.view === x[0] ? "active" : "") +
          '">' +
          navIcon(x[0]) + x[1] +
          "</button>",
      )
      .join("") +
    '<button id="mobile-logout">' + navIcon('logout') + '退出</button></nav>'
  );
}
async function go(v, articleId, options={}) {
  if (saving) return;
  if (dirty && !confirm("还有未保存的修改，确定离开？")) return;
  const ticket = ++navigation;
  if (v === "annotations") {
    try {
      const rows = await fetchAnnotations(articleId);
      if (ticket !== navigation) return;
      S.annotations = rows;
      S.annotationFilter = articleId;
    } catch (e) {
      toast(e.message);
      return;
    }
  }
  dirty = false;
  hideSelectionTools();
  if(!options.restore) rememberRoute();
  S.view = v;
  if(!options.restore) commitRoute(options.replace);
  renderApp();
  window.scrollTo(0, options.scroll || 0);
}
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
document.addEventListener("input", (e) => {
  if (S.view === "editor" && e.target.closest("#page")) dirty = true;
});

function card(a) {
  const c = S.categories.find(x=>x.id===a.category_id);
  return '<article class="article-card" data-open="'+esc(a.id)+'"><div class="cardtop"><span class="pill green">'+esc(c?.name||"专业课程")+'</span><span class="card-duration">'+(a.estimated_minutes||15)+' 分钟</span></div>'+
    '<h3><button class="card-title" data-open-course="'+esc(a.id)+'">'+esc(a.title)+'</button></h3>'+
    '<p>'+esc(a.summary||"暂无课程摘要")+'</p>'+
    '<div class="card-meta">'+esc(a.difficulty||"基础")+(a.tags?.length?' · '+a.tags.slice(0,3).map(esc).join(" / "):'')+'</div>'+
    '<div class="cardbottom card-tools">'+ratingStars(a)+(S.view==='library'?'<div class="card-commands">'+
    '<button class="card-icon" data-action="share" data-id="'+esc(a.id)+'" title="分享 / 导出课程" aria-label="分享 / 导出课程">'+courseIcon('share')+'<span>分享</span></button>'+
    '<button class="card-icon danger-text" data-action="trash" data-id="'+esc(a.id)+'" title="删除（可恢复）" aria-label="删除课程">'+courseIcon('trash')+'<span>删除</span></button></div>':'')+'</div></article>';
}
function home() {
  let p = S.articles.filter((a) => a.status === "published");
  return (
    '<div class="head home-hero"><div><h1>水电检修知识库</h1><p>围绕设备结构、工作原理、故障机理与检修实践，持续积累专业知识。</p></div></div><div class="stats"><div class="stat"><span>已发布课程</span><strong>' +
    p.length +
    '</strong></div><div class="stat"><span>知识分类</span><strong>' +
    S.categories.length +
    '</strong></div><div class="stat"><span>图纸资料</span><strong>' +
    S.assets.length +
    '</strong></div></div><div class="head"><h2>最近学习课程</h2><button class="btn soft" data-view="library">查看全部</button></div><div class="article-grid">' +
    (p.slice(0, 4).map(card).join("") ||
      '<div class="empty">课程尚未发布。</div>') +
    '</div><div class="head" style="margin-top:25px"><h2>按专业方向浏览</h2></div><div class="chips">' +
    S.categories
      .map(
        (c) =>
          '<button class="chip" data-category="' +
          c.id +
          '">' +
          esc(c.name) +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function library() {
  let l = S.articles.filter((a) => a.status !== "archived");
  if (S.category !== "all") l = l.filter((a) => a.category_id === S.category);
  if (S.status !== "all") l = l.filter((a) => a.status === S.status);
  if (S.search) {
    let q = S.search.toLowerCase();
    l = l.filter((a) =>
      (
        a.title +
        " " +
        a.summary +
        " " +
        a.core_summary +
        " " +
        (a.tags || []).join(" ")
      )
        .toLowerCase()
        .includes(q),
    );
  }
  return (
    '<div class="head"><div><h1>全部课程</h1></div><div class="head-actions"><button class="btn soft" data-action="import">导入课程</button><button class="btn" data-action="new">＋ 新建课程</button></div></div><div class="toolbar"><input id="search" placeholder="搜索设备、原理、故障或检修工艺…" value="' +
    esc(S.search) +
    '"><select id="status"><option value="published">已发布</option><option value="draft">草稿</option><option value="all">全部状态</option></select></div><div class="chips"><button class="chip ' +
    (S.category === "all" ? "active" : "") +
    '" data-category="all">全部分类</button>' +
    S.categories
      .map(
        (c) =>
          '<button class="chip ' +
          (S.category === c.id ? "active" : "") +
          '" data-category="' +
          c.id +
          '">' +
          esc(c.name) +
          "</button>",
      )
      .join("") +
    '</div><div class="small muted">共 ' +
    l.length +
    ' 篇课程</div><div class="article-grid">' +
    (l.map(card).join("") || '<div class="empty">没有匹配的课程。</div>') +
    "</div>"
  );
}
function sections() {
  return (
    '<div class="head"><div><div class="eyebrow">CURRICULUM</div><h1>课程目录</h1><p>此处是专业知识分类，不是每日课程正文里的章节。</p></div></div><div class="panel">' +
    S.sections
      .map(
        (s) =>
          '<div class="row"><div><b>' +
          esc(s.title) +
          '</b><div class="small">' +
          esc(s.description || "") +
          '</div></div><span class="pill">' +
          S.articles.filter(
            (a) => a.section_id === s.id && a.status === "published",
          ).length +
          " 篇课程</span></div>",
      )
      .join("") +
    "</div>"
  );
}
function archives() {
  let l = S.articles.filter((a) => a.status === "archived" && !a.deleted_at);
  return (
    '<div class="head"><div><div class="eyebrow">ARCHIVE</div><h1>归档课程</h1><p>归档不会物理删除内容，历史版本保留。</p></div></div><div class="panel">' +
    (l
      .map(
        (a) =>
          '<div class="row"><div><b>' +
          esc(a.title) +
          '</b><div class="small">' +
          esc(a.summary || "") +
          '</div></div><button class="btn soft" data-action="restore" data-id="' +
          a.id +
          '">恢复发布</button></div>',
      )
      .join("") || '<div class="empty">暂无归档课程。</div>') +
    "</div>"+trashPanel()
  );
}
function versions() {
  return (
    '<div class="head"><div><div class="eyebrow">VERSION HISTORY</div><h1>历史版本</h1><p>历史快照包含课程正文结构；恢复时章节、小节、编号和核心概括一并恢复。</p></div></div><div class="panel"><div class="field"><label>选择课程</label><select id="varticle"><option value="">选择课程</option>' +
    S.articles
      .map((a) => '<option value="' + a.id + '">' + esc(a.title) + "</option>")
      .join("") +
    '</select></div><div id="vlist" class="small muted">选择课程后显示历史版本。</div></div>'
  );
}
function assets() {
  return (
    '<div class="head"><div><div class="eyebrow">DRAWINGS & REFERENCES</div><h1>图纸中心</h1><p>私有存储，仅登录账号可访问；可上传原始图纸。</p></div></div><div class="assetgrid">' +
    S.assets
      .map(
        (a) =>
          '<div class="asset"><span class="pill">' +
          esc(a.asset_type || "document") +
          "</span><h3>" +
          esc(a.title) +
          '</h3><p class="small">' +
          esc(a.description || "") +
          '</p><div class="actions"><button class="btn soft" data-action="viewasset" data-id="' +
          a.id +
          '">查看</button><button class="btn soft" data-action="uploadasset" data-id="' +
          a.id +
          '">上传 / 替换</button></div></div>',
      )
      .join("") +
    "</div>"
  );
}
function annotations() {
  return (
    '<div class="head"><div><div class="eyebrow">PERSONAL ANNOTATIONS</div><h1>' +
    (S.annotationFilter ? "本课标注" : "我的标注") +
    '</h1><p>集中查看课程高亮与批注，点击即可回到原文。</p></div></div><div class="panel">' +
    (S.annotations.length
      ? S.annotations
          .map((x) => {
            let a = S.articles.find((y) => y.id === x.article_id);
            return (
              '<div class="annotation-row"><div><b>' +
              esc(a?.title || "已归档课程") +
              '</b><div><span class="mark mark-' +
              esc(x.color) +
              '">' +
              esc(x.quote) +
              "</span></div>" +
              (x.note ? "<p>" + esc(x.note) + "</p>" : "") +
              '</div><button class="btn soft" data-annotation-open="' +
              x.id +
              '">查看原文</button></div>'
            );
          })
          .join("")
      : '<div class="empty">还没有高亮或批注。</div>') +
    "</div>"
  );
}
function renderView() {
  let f =
    {
      home,
      library,
      article,
      editor,
      sections,
      archives,
      versions,
      assets,
      annotations,
    }[S.view] || home;
  $("#page").dataset.page=S.view;
  $("#page").innerHTML = f();
  if(S.view==="article") {prepareReading(); resolvePrivateImages($("#read-markdown"));}
  if(S.view==="editor")resolvePrivateImages($("#editor-preview"));
  renderLearningDock();
  wire();
}
function renderApp() {
  if (!$("#root .app")) $("#root").innerHTML = shell();
  else {
    $$(".nav button,.mobile button").forEach((b) =>
      b.classList.toggle("active", b.dataset.view === (["article","editor"].includes(S.view)?"library":S.view)),
    );
    $(".crumb").innerHTML = "SHUIKOU KNOWLEDGE / <b>" + label() + "</b>";
  }
  renderView();
  $("#mobile-logout").onclick = $("#logout").onclick = async () => {
    if (saving || (dirty && !confirm("放弃修改并退出？"))) return;
    let { error } = await db.auth.signOut();
    if (error) return toast(error.message);
    dirty = false;
    location.reload();
  };
}
function wire() {
  $$("[data-view]").forEach((b) => (b.onclick = () => (S.view==="editor"&&b.closest("#page")?returnPage():go(b.dataset.view))));
  $$("[data-back]").forEach(b=>b.onclick=()=>returnPage());
  $$('[data-action="new"]').forEach(
    (b) =>
      (b.onclick = () => {
        if (saving || (dirty && !confirm("放弃修改并新建课程？"))) return;
        dirty = false;
        S.editing = null;
        editorBlocks = [];
        go("editor");
      }),
  );
  $$('[data-action="import"]').forEach(
    (b) =>
      (b.onclick = () =>
        S.view === "editor" ? toast("请先保存或退出编辑") : openCourseImport()),
  );
  $$(".article-card").forEach((c) => {
    let open = () => openArticle(c.dataset.open);
    c.onclick = (e) => {
      if (e.target.closest("button,a,input,select,textarea")) return;
      open();
    };

  });
  wireCourseFeatures();
  $$("[data-category]").forEach(
    (b) =>
      (b.onclick = () => {
        S.category = b.dataset.category;
        go("library");
      }),
  );
  if ($("#search"))
    $("#search").oninput = (e) => {
      if (e.isComposing) return;
      S.search = e.target.value;rememberRoute();
      let p = e.target.selectionStart;
      renderView();
      $("#search").focus();
      $("#search").setSelectionRange(p, p);
    };
  if ($("#status")) {
    $("#status").value = S.status;
    $("#status").onchange = (e) => {
      S.status = e.target.value;
      rememberRoute();renderView();
    };
  }
  $$('[data-action="edit"]').forEach(
    (b) =>
      (b.onclick = () => {
        S.editing = S.activeArticle;
        editorBlocks = blocks(S.editing);
        go("editor");
      }),
  );
  $$('[data-action="versions"]').forEach(
    (b) =>
      (b.onclick = () => {
        S.versionArticle = b.dataset.id;
        go("versions");
        $("#varticle").value = b.dataset.id;
        loadVersions(b.dataset.id);
      }),
  );
  $$('[data-action="bookmark"]').forEach(
    (b) => (b.onclick = () => bookmark(b.dataset.id)),
  );
  $$('[data-action="publish"]').forEach(
    (b) => (b.onclick = () => publishDraft(b)),
  );
  $$('[data-action="archive"]').forEach(
    (b) => (b.onclick = () => archive(b.dataset.id)),
  );
  $$('[data-action="restore"]').forEach(
    (b) => (b.onclick = () => restoreArticle(b.dataset.id)),
  );
  $$('[data-action="addc"]').forEach(
    (b) =>
      (b.onclick = () => {
        dirty = true;
        syncEditor();
        editorBlocks.push({
          id: uid(),
          title: "新章节",
          sections: [{ id: uid(), title: "", content: "" }],
        });
        $("#chapters").innerHTML = editorChapters();
        $("#editor-preview").innerHTML = preview(); resolvePrivateImages($("#editor-preview"));
        wireChapterActions();
      }),
  );
  if ($("#chapters")) {
    wireChapterActions();
    let timer;
    $("#chapters").oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if ($("#chapters")) syncEditor();
      }, 160);
    };
  }
  if ($("#varticle"))
    $("#varticle").onchange = (e) => loadVersions(e.target.value);
  $$('[data-action="viewasset"]').forEach(
    (b) => (b.onclick = () => viewAsset(b.dataset.id)),
  );
  $$('[data-action="uploadasset"]').forEach(
    (b) => (b.onclick = () => uploadAsset(b.dataset.id)),
  );
  $$('[data-action="save"]').forEach(
    (b) => (b.onclick = () => saveOnce(b.dataset.status)),
  );
  $$("[data-annotation-list]").forEach(
    (b) => (b.onclick = () => go("annotations", S.activeArticle.id)),
  );
  $$("[data-annotation-open]").forEach(
    (b) =>
      (b.onclick = () => {
        const x = S.annotations.find((y) => y.id === b.dataset.annotationOpen);
        if (x) openArticle(x.article_id, x.id);
      }),
  );
  if ($("#read-markdown")) applyAnnotations();
}
function wireChapterActions() {
  $$('[data-action="adds"]').forEach(
    (b) =>
      (b.onclick = () => {
        dirty = true;
        syncEditor();
        let c = editorBlocks.find((x) => x.id === b.dataset.id);
        if (c) c.sections.push({ id: uid(), title: "", content: "" });
        $("#chapters").innerHTML = editorChapters();
        wireChapterActions();
        $("#editor-preview").innerHTML = preview(); resolvePrivateImages($("#editor-preview"));
      }),
  );
  $$('[data-action="delc"]').forEach(
    (b) =>
      (b.onclick = () => {
        dirty = true;
        syncEditor();
        editorBlocks = editorBlocks.filter((x) => x.id !== b.dataset.id);
        $("#chapters").innerHTML = editorChapters();
        wireChapterActions();
        $("#editor-preview").innerHTML = preview(); resolvePrivateImages($("#editor-preview"));
      }),
  );
  $$('[data-action="dels"]').forEach(
    (b) =>
      (b.onclick = () => {
        dirty = true;
        syncEditor();
        let c = editorBlocks.find((x) => x.id === b.dataset.ch);
        if (c) c.sections = c.sections.filter((x) => x.id !== b.dataset.id);
        $("#chapters").innerHTML = editorChapters();
        wireChapterActions();
        $("#editor-preview").innerHTML = preview(); resolvePrivateImages($("#editor-preview"));
      }),
  );
  $$('[data-action="up"],[data-action="down"]').forEach(
    (b) =>
      (b.onclick = () => {
        dirty = true;
        syncEditor();
        let i = editorBlocks.findIndex((x) => x.id === b.dataset.id),
          j = i + (b.dataset.action === "up" ? -1 : 1);
        if (j < 0 || j >= editorBlocks.length) return;
        [editorBlocks[i], editorBlocks[j]] = [editorBlocks[j], editorBlocks[i]];
        $("#chapters").innerHTML = editorChapters();
        wireChapterActions();
        $("#editor-preview").innerHTML = preview(); resolvePrivateImages($("#editor-preview"));
      }),
  );
}
async function saveArticle(status) {
  syncEditor();
  let title = $("#etitle").value.trim(),
    core = $("#ecore").value.trim();
  if (!title) {
    toast("请填写课程标题");
    return;
  }
  if (!editorBlocks.length || editorBlocks.some((c) => !c.title.trim())) {
    toast("请添加章节并填写章节标题");
    return;
  }
  let body = serializeBlocks(editorBlocks);
  let a = S.editing,
    p = {
      owner_id: user.id,
      title,
      slug: a?.slug || "lesson-" + Date.now(),
      category_id: $("#ecat").value || null,
      section_id: $("#esec").value || null,
      summary: $("#esummary").value,
      core_summary: core,
      body_md: body,
      content_blocks: editorBlocks,
      status,
      difficulty: $("#ediff").value,
      estimated_minutes: Math.max(1, Number($("#emin").value) || 20),
      tags: $("#etags")
        .value.split(/[,，]/)
        .map((x) => x.trim())
        .filter(Boolean),
      source_type: a?.source_type || "专题课程",
      source_label: a?.source_label || "",
      published_at:
        status === "published"
          ? a?.published_at || new Date().toISOString()
          : null,
    };
  await externalizeImages(p,a?.content_blocks?.length?a.content_blocks:a?.body_md);
  let r = a?.id
    ? await db
        .from("kb_articles")
        .update(p)
        .eq("id", a.id)
        .eq("updated_at", a.updated_at)
        .select()
        .maybeSingle()
    : await db.from("kb_articles").insert(p).select().single();
  if (r.error) {
    toast("保存失败：" + r.error.message);
    return;
  }
  if (!r.data) {
    toast("其他页面已修改课程，请保留当前内容并重新打开核对");
    return;
  }
  dirty = false;
  saving = false;
  S.activeArticle = r.data;
  trackCourseTab(r.data);
  S.articles = [r.data, ...S.articles.filter((x) => x.id !== r.data.id)];
  if (!a) S.annotations = [];
  S.editing = null;
  toast(status === "published" ? "课程已发布" : "草稿已保存");
  go("article",null,{replace:true});
}
async function saveOnce(status) {
  if (saving) return;
  saving = true;
  const page = $("#page");
  page.inert = true;
  try {
    await saveArticle(status);
  } catch (e) {
    toast("请核对保存结果：" + e.message);
  } finally {
    saving = false;
    page.inert = false;
  }
}

async function publishDraft(button) {
  const id = button.dataset.id, a = S.activeArticle;
  if (button.disabled || a?.id !== id || a.status !== "draft") return;
  button.disabled = true;
  try {
    const {data, error} = await db.from("kb_articles")
      .update({status:"published", published_at:a.published_at || new Date().toISOString()})
      .eq("id",id).eq("status","draft").eq("updated_at",a.updated_at)
      .select().maybeSingle();
    if (error) throw error;
    if (!data) return toast("课程已在其他页面修改，请重新打开核对");
    S.articles = S.articles.map(x => x.id === id ? data : x);
    if (S.activeArticle?.id === id && S.view === "article") {
      S.activeArticle = data;
      renderApp();
    }
    toast("课程已发布");
  } catch (e) {
    toast("发布结果未确认，请重新打开核对：" + e.message);
  } finally {
    button.disabled = false;
  }
}

async function archive(id) {
  if (!confirm("归档这篇课程？内容和历史版本都会保留。")) return;
  let { error } = await db
    .from("kb_articles")
    .update({ status: "archived" })
    .eq("id", id).is("deleted_at",null);
  if (error) {
    toast(error.message);
    return;
  }
  forgetCourseTab(id);
  await loadData();
  go("archives");
  toast("已归档");
}
async function restoreArticle(id) {
  let { error } = await db
    .from("kb_articles")
    .update({ status: "published" })
    .eq("id", id).is("deleted_at",null);
  if (error) {
    toast(error.message);
    return;
  }
  await loadData();
  Object.assign(S, { status: "published", category: "all", search: "" });
  go("library");
  toast("已恢复发布");
}
async function bookmark(id) {
  let x = S.bookmarks.find((b) => b.article_id === id),
    r = x
      ? await db.from("kb_bookmarks").delete().eq("id", x.id)
      : await db
          .from("kb_bookmarks")
          .insert({ owner_id: user.id, article_id: id });
  if (r.error) {
    toast(r.error.message);
    return;
  }
  const list = await db.from("kb_bookmarks").select("id,article_id");
  if (list.error) return toast(list.error.message);
  S.bookmarks = list.data;
  if (S.view === "article" && S.activeArticle?.id === id) renderApp();
  toast(x ? "已取消收藏" : "已收藏");
}
async function loadVersions(id) {
  const list = $("#vlist");
  list.textContent = id ? "正在加载…" : "请选择课程";
  if (!id) return;
  let { data, error } = await db
    .from("kb_content_versions")
    .select("id,version_number,action,changed_at,title:snapshot->>title")
    .eq("entity_type", "article")
    .eq("entity_id", id)
    .order("version_number", { ascending: false });
  if (list !== $("#vlist") || $("#varticle").value !== id) return;
  if (error) {
    $("#vlist").textContent = "读取失败：" + error.message;
    return;
  }
  S.versions = data || [];
  $("#vlist").innerHTML =
    S.versions
      .map(
        (v) =>
          '<div class="row"><div><b>版本 ' +
          v.version_number +
          " · " +
          esc(v.action) +
          '</b><div class="small">' +
          new Date(v.changed_at).toLocaleString() +
          '</div><div class="small">' +
          esc(v.title || "") +
          '</div></div><div class="actions"><button class="btn soft" data-vprev="' +
          v.id +
          '">预览</button><button class="btn" data-vrestore="' +
          v.id +
          '">恢复</button></div></div>',
      )
      .join("") || '<div class="empty">暂无历史版本。</div>';
  $$("[data-vprev]").forEach(
    (b) =>
      (b.onclick = async () => {
        const a = await fetchSnapshot(b.dataset.vprev, id);
        if (!a || !b.isConnected) return;
        showModal(
          "<h2>" +
            esc(a.title) +
            "</h2>" +
            core(a) +
            '<div class="markdown">' +
            (a.content_blocks?.length ? structured(a) : md(a.body_md)) +
            "</div>",
        );
      }),
  );
  $$("[data-vrestore]").forEach(
    (b) => (b.onclick = () => restoreVersion(b.dataset.vrestore, id)),
  );
}
async function fetchSnapshot(vid, id) {
  const { data, error } = await db
    .from("kb_content_versions")
    .select("snapshot")
    .eq("id", vid)
    .eq("entity_type", "article")
    .eq("entity_id", id)
    .single();
  if (error) {
    toast(error.message);
    return;
  }
  return data.snapshot;
}
async function restoreVersion(vid, id) {
  if (S.articles.find(a=>a.id===id)?.deleted_at) return toast("请先从回收站恢复课程");
  if (!confirm("恢复此版本？当前内容会自动保留为新的历史版本。")) return;
  const current = S.articles.find((a) => a.id === id);
  const s = await fetchSnapshot(vid, id);
  if (!s || !current || $("#varticle")?.value !== id) return;
  let keys = [
      "title",
      "slug",
      "lesson_order",
      "is_featured",
      "category_id",
      "section_id",
      "summary",
      "core_summary",
      "body_md",
      "content_blocks",
      "status",
      "difficulty",
      "estimated_minutes",
      "tags",
      "source_label",
      "source_type",
      "published_at",
    ],
    p = {};
  keys.forEach((k) => {
    if (k in s) p[k] = s[k];
  });
  if (!("content_blocks" in s)) p.content_blocks = [];
  const { data, error } = await db
    .from("kb_articles")
    .update(p)
    .eq("id", id)
    .eq("updated_at", current.updated_at)
    .select("id")
    .maybeSingle();
  if (!error && !data) return toast("课程已变更，请刷新后核对再恢复");
  if (error) {
    toast(error.message);
    return;
  }
  await loadData();
  if ($("#varticle")?.value === id) await openArticle(id);
  toast("已恢复历史版本");
}
function showModal(s) {
  $("#modal-root").innerHTML =
    '<div class="modalback" id="mb"><div class="modal">' +
    s +
    '<div class="actions" style="justify-content:flex-end"><button class="btn soft" id="mc">关闭</button></div></div></div>';
  resolvePrivateImages($("#mb"));
  $("#mc").onclick = () => ($("#modal-root").innerHTML = "");
  $("#mb").onclick = (e) => {
    if (e.target.id === "mb") $("#modal-root").innerHTML = "";
  };
}
async function viewAsset(id) {
  let a = S.assets.find((x) => x.id === id),
    path = a?.metadata?.storage_path;
  if (!path) {
    toast("尚未上传原始图纸");
    return;
  }
  let { data, error } = await db.storage
    .from(BUCKET)
    .createSignedUrl(path, 300);
  if (error) {
    toast(error.message);
    return;
  }
  showModal(
    "<h3>" +
      esc(a.title) +
      "</h3>" +
      (a.mime_type === "application/pdf"
        ? '<a href="' +
          data.signedUrl +
          '" target="_blank" rel="noopener">在新窗口打开 PDF</a>'
        : '<img src="' +
          data.signedUrl +
          '" style="width:100%;height:auto;border-radius:12px">'),
  );
}
async function uploadAsset(id) {
  let a = S.assets.find((x) => x.id === id),
    input = document.createElement("input");
  input.type = "file";
  input.accept = ".pdf,.png,.jpg,.jpeg,.webp";
  input.onchange = async () => {
    let f = input.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      toast("文件不能超过 10 MiB");
      return;
    }
    let path =
      user.id +
      "/" +
      a.slug +
      "-" +
      Date.now() +
      "." +
      (f.name.split(".").pop() || "bin");
    let u = await db.storage
      .from(BUCKET)
      .upload(path, f, { contentType: f.type, upsert: false });
    if (u.error) {
      toast(u.error.message);
      return;
    }
    let meta = {
      ...(a.metadata || {}),
      storage_path: path,
      uploaded_name: f.name,
      uploaded_at: new Date().toISOString(),
    };
    let { error } = await db
      .from("kb_assets")
      .update({ metadata: meta, mime_type: f.type, source_name: f.name })
      .eq("id", id);
    if (error) {
      toast(error.message);
      return;
    }
    await loadData();
    if (S.view === "assets") renderApp();
    toast("图纸上传成功");
  };
  input.click();
}
$("#login-form").onsubmit = async (e) => {
  e.preventDefault();
  $("#login-msg").textContent = "正在登录…";
  let { data, error } = await db.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#password").value,
  });
  if (error) {
    $("#login-msg").textContent = "登录失败：" + error.message;
    return;
  }
  user = data.user;
  startApp();
};
async function startApp() {
  try {
    await loadData();
    restoreCourseTabs();
    $("#login").style.display = "none";
    $("#root").style.display = "block";
    $("#password").value = "";
    renderApp();initRoutes();
  } catch (e) {
    $("#login").style.display = "";
    $("#root").style.display = "none";
    $("#login-msg").textContent = "加载失败：" + e.message;
  }
}
(async () => {
  if (!window.supabase) throw Error("登录组件加载失败，请检查网络后刷新");
  db = window.supabase.createClient(URL_DB, KEY_DB);
  let {
    data: { session },
  } = await db.auth.getSession();
  if (session) {
    user = session.user;
    await startApp();
  }
})().catch((e) => ($("#login-msg").textContent = e.message));
