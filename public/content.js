function core(a) {
  return a.core_summary
    ? '<div class="core"><b>核心概括</b><p>' +
        esc(a.core_summary) +
        "</p></div>"
    : "";
}
function cleanNum(t) {
  return (
    String(t || "")
      .replace(
        /^(?:第\s*[一二三四五六七八九十百\d]+\s*[章节]\s*|[一二三四五六七八九十百\d]+[、．)）]\s*|\d+(?:\.\d+)*\.?\s+(?!(?:kV|V|kA|A|MPa|Hz|MW|mm|kW|℃)\b))/,
        "",
      )
      .trim() || t
  );
}
// Ignore headings inside fenced code. Keep deeper headings in section Markdown.
function importBlocks(raw, core = "", rawTitle = "") {
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  let fence = "",
    top = 0;
  const heads = lines.map((line) => {
    if (fence) {
      if (line.trim().startsWith(fence) && /^(?:`+|~+)$/.test(line.trim()))
        fence = "";
      return null;
    }
    const start = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (start) {
      fence = start[1];
      return null;
    }
    const m = line.match(/^ {0,3}(#{1,3})\s+(.+?)\s*$/);
    if (m?.[1] === "#") top++;
    return m;
  });
  const level =
    top > 1 ? 1 : heads.some((m) => m?.[1] === "##") ? 2 : top ? 1 : 3;
  const chapters = [];
  let chapter,
    section,
    buf = [];
  function add(title) {
    chapter = { id: uid(), title, sections: [] };
    chapters.push(chapter);
    section = null;
  }
  function flush() {
    const content = buf.join("\n").replace(/^\n+|\n+$/g, "");
    buf = [];
    if (!content.trim()) return;
    if (!chapter) add("课程内容");
    if (!section) {
      section = { id: uid(), title: "", content: "" };
      chapter.sections.push(section);
    }
    section.content += (section.content ? "\n\n" : "") + content;
  }
  for (let i = 0; i < lines.length; i++) {
    const m = heads[i];
    if (!m || m[1].length > level + 1) {
      buf.push(lines[i]);
      continue;
    }
    flush();
    if (core && /^本课核心概括$|^核心概括$/.test(m[2])) {
      let j = i + 1;
      while (j < lines.length && !heads[j]) j++;
      if (
        lines
          .slice(i + 1, j)
          .join("\n")
          .trim() === core.trim()
      ) {
        i = j - 1;
        continue;
      }
    }
    // A single document heading immediately above chapter headings is the title.
    if (m[1] === "#" && level === 2 && i === 0) {
      let next = i + 1;
      while (next < lines.length && !lines[next].trim()) next++;
      if (heads[next]?.[1] === "##" && rawTitle === m[2]) continue;
    }
    if (m[1].length <= level) add(cleanNum(m[2]));
    else {
      if (!chapter) add("课程内容");
      section = { id: uid(), title: cleanNum(m[2]), content: "" };
      chapter.sections.push(section);
    }
  }
  flush();
  return chapters;
}
function sectionLabel(c, i, j) {
  if (!c.sections[j].title) return "";
  const number = c.sections.slice(0, j + 1).filter((x) => x.title).length;
  return i + 1 + "." + number;
}
function serializeBlocks(chapters) {
  return chapters
    .map(
      (c, i) =>
        "## 第" +
        (i + 1) +
        "章 " +
        c.title +
        "\n\n" +
        c.sections
          .map(
            (s, j) =>
              (s.title
                ? "### " + sectionLabel(c, i, j) + " " + s.title + "\n\n"
                : "") + s.content,
          )
          .join("\n\n"),
    )
    .join("\n\n");
}

function blocks(a) {
  return Array.isArray(a?.content_blocks) && a.content_blocks.length
    ? JSON.parse(JSON.stringify(a.content_blocks))
    : importBlocks(a?.body_md || "", a?.core_summary, a?.title);
}
function structured(a) {
  return renderChapters(a.content_blocks);
}
function renderChapters(chapters) {
  return chapters
    .map(
      (c, i) =>
        "<h2>第" +
        (i + 1) +
        "章　" +
        esc(c.title || "未命名章节") +
        "</h2>" +
        (c.sections || [])
          .map(
            (s, j) =>
              (s.title
                ? "<h3>" + sectionLabel(c, i, j) + "　" + esc(s.title) + "</h3>"
                : "") + md(s.content || ""),
          )
          .join(""),
    )
    .join("");
}
function article() {
  let a = S.activeArticle;
  if (!a) return '<div class="empty">课程不存在。</div>';
  return (
    '<header class="article-head"><div class="eyebrow">'+
    esc(S.categories.find(c=>c.id===a.category_id)?.name||"专业课程")+' · '+esc(a.difficulty||"基础")+
    '</div><h1>'+esc(a.title)+'</h1><div class="muted small">'+esc(a.summary||"")+'</div>'+
    '<div class="reading-meta"><span class="muted small">'+(a.estimated_minutes||15)+' 分钟</span>'+ratingStars(a)+'</div></header><article class="article-body">'+
    core(a) +
    '<div class="markdown" id="read-markdown">' +
    (Array.isArray(a.content_blocks) && a.content_blocks.length
      ? structured(a)
      : md(a.body_md)) +
    "</div></article>"
  );
}
function editorChapters() {
  return (
    editorBlocks
      .map(
        (c, i) =>
          '<div class="chapter"><div class="chapterhead"><span class="num">第' +
          (i + 1) +
          '章</span><input data-f="ct" data-id="' +
          esc(c.id) +
          '" value="' +
          esc(c.title) +
          '" placeholder="章节标题"><button class="mini" data-action="up" data-id="' +
          esc(c.id) +
          '">↑</button><button class="mini" data-action="down" data-id="' +
          esc(c.id) +
          '">↓</button><button class="mini red" data-action="delc" data-id="' +
          esc(c.id) +
          '">删除</button></div>' +
          (c.sections || [])
            .map(
              (s, j) =>
                '<div class="section"><div class="sectionrow"><span class="small">' +
                sectionLabel(c, i, j) +
                '</span><input data-f="st" data-ch="' +
                esc(c.id) +
                '" data-id="' +
                esc(s.id) +
                '" value="' +
                esc(s.title) +
                '" placeholder="小节标题（可留空）"><button class="mini red" data-action="dels" data-ch="' +
                esc(c.id) +
                '" data-id="' +
                esc(s.id) +
                '">删除小节</button></div><textarea data-f="sc" data-ch="' +
                esc(c.id) +
                '" data-id="' +
                esc(s.id) +
                '" placeholder="填写本小节内容，支持 Markdown">' +
                esc(s.content || "") +
                "</textarea></div>",
            )
            .join("") +
          '<button class="mini" data-action="adds" data-id="' +
          esc(c.id) +
          '">＋ 添加小节</button></div>',
      )
      .join("") || '<div class="empty">请添加第一章。</div>'
  );
}
function preview() {
  return renderChapters(editorBlocks);
}
function syncEditor() {
  $$("[data-f]").forEach((e) => {
    let c = editorBlocks.find(
        (x) => x.id === e.dataset.ch || x.id === e.dataset.id,
      ),
      s = c?.sections?.find((x) => x.id === e.dataset.id);
    if (e.dataset.f === "ct" && c) c.title = e.value;
    if (e.dataset.f === "st" && s) s.title = e.value;
    if (e.dataset.f === "sc" && s) s.content = e.value;
  });
  if ($("#editor-preview")) $("#editor-preview").innerHTML = preview();
}
function editor() {
  let a = S.editing || {};
  return (
    '<div class="head"><div><div class="eyebrow">COURSE EDITOR</div><h1>' +
    (a.id ? "编辑课程" : "新建课程") +
    '</h1><p>核心概括独立保存；正文章节可增删、排序，小节编号随结构自动更新。</p></div><button class="btn soft" data-view="' +
    (a.id ? "article" : "library") +
    '">取消</button></div><div class="field"><label>课程标题</label><input id="etitle" value="' +
    esc(a.title || "") +
    '" placeholder="输入课程标题"></div><div class="field"><label>核心概括（选填）</label><textarea id="ecore" style="min-height:85px" placeholder="用一段话概括本课最重要的结论">' +
    esc(a.core_summary || "") +
    '</textarea></div><div class="field"><label>课程摘要</label><input id="esummary" value="' +
    esc(a.summary || "") +
    '"></div><div class="toolbar"><select id="ecat"><option value="">选择知识分类</option>' +
    S.categories
      .map(
        (c) =>
          '<option value="' +
          c.id +
          '" ' +
          (a.category_id === c.id ? "selected" : "") +
          ">" +
          esc(c.name) +
          "</option>",
      )
      .join("") +
    '</select><select id="esec"><option value="">选择课程目录</option>' +
    S.sections
      .map(
        (s) =>
          '<option value="' +
          s.id +
          '" ' +
          (a.section_id === s.id ? "selected" : "") +
          ">" +
          esc(s.title) +
          "</option>",
      )
      .join("") +
    '</select><select id="ediff">' +
    ["入门", "基础", "进阶", "专家"]
      .map(
        (x) =>
          "<option " +
          ((a.difficulty || "基础") === x ? "selected" : "") +
          ">" +
          x +
          "</option>",
      )
      .join("") +
    '</select><input id="emin" type="number" min="1" value="' +
    (a.estimated_minutes || 20) +
    '" style="width:90px"><input id="etags" value="' +
    esc((a.tags || []).join(", ")) +
    '" placeholder="关键词，逗号分隔" style="flex:1;min-width:170px"></div><div class="head"><h2>正文章节</h2><button class="btn" data-action="addc">＋ 添加章节</button></div><div class="editorgrid"><div id="chapters">' +
    editorChapters() +
    '</div><div class="panel preview"><b>结构预览 · 自动编号</b><div class="markdown" id="editor-preview">' +
    preview() +
    '</div></div></div><div class="actions"><button class="btn soft" data-action="save" data-status="draft">保存草稿</button><button class="btn" data-action="save" data-status="published">保存并发布</button></div>'
  );
}
