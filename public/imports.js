const dependencies = {
  PDFLib:["https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js","sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI"],
  mammoth: [
    "https://cdn.jsdelivr.net/npm/mammoth@1.9.0/mammoth.browser.min.js",
    "sha384-F9c4WGfCRfzaY1ngABA8Z7qHFDuWabKbcwCb2Tk3Qf4njoUVhOChtw0UrXJmSp1y",
  ],
  JSZip: [
    "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
    "sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG",
  ],
};
async function requireParser(name) {
  if (window[name]) return;
  await new Promise((resolve, reject) => {
    const s = document.createElement("script");
    [s.src, s.integrity] = dependencies[name];
    s.crossOrigin = "anonymous";
    s.onload = () => (window[name] ? resolve() : s.onerror());
    s.onerror = () => {
      s.remove();
      reject(Error("导入组件加载失败，请重试"));
    };
    document.head.append(s);
  });
}
function imagePath(dir, ref) {
  const parts = [];
  for (const part of (dir + decodeURIComponent(ref)).split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw Error("图片路径超出压缩包");
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}
function wordMarkdown(html,layout) {
  const d = document.createElement("template");
  d.innerHTML = html;
  applyWordLayout(d.content,layout);
  function convert(el) {
    if (el.nodeType === 3)
      return el.textContent.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const tag = el.tagName;
    if (el.localName==="math" || (tag==="P"&&el.hasAttribute("align"))) return DOMPurify.sanitize(el.outerHTML);
    if (tag === "IMG") return "![](" + el.getAttribute("src") + ")";
    if (tag === "BR") return "  \n";
    if (tag === "TABLE" || tag==="OL" || tag==="UL") return DOMPurify.sanitize(el.outerHTML);
    const body = [...el.childNodes].map(convert).join("");
    if (/^H[1-6]$/.test(tag)) return "#".repeat(+tag[1]) + " " + body;
    if (["SUP","SUB","S","U","DEL"].includes(tag)) return "<"+el.localName+">"+body+"</"+el.localName+">";
    if (tag === "LI")
      return (
        (el.parentElement.tagName === "OL" ? "1. " : "- ") + body.trim() + "\n"
      );
    if (tag === "STRONG")
      return body.trim() === "·"
        ? "- "
        : body.replace(/^(\s*)([\s\S]*?\S)(\s*)$/, "$1**$2**$3");
    if (tag === "EM") return "*" + body + "*";
    if (tag === "A" && /^https?:/i.test(el.getAttribute("href")))
      return "[" + body + "](" + el.getAttribute("href") + ")";
    return body;
  }
  const nodes = [...d.content.children];
  // Word exports often encode hierarchy with bold, numbered paragraphs only.
  if (nodes.some((el) => /^H[1-3]$/.test(el.tagName)))
    return nodes.map(convert).join("\n\n");
  const labels = nodes.map((el) => {
    const t = el.textContent.trim();
    if (
      el.tagName !== "P" ||
      t.length > 90 ||
      !t ||
      el.querySelector("img") ||
      /[。；！？]$/.test(t)
    )
      return null;
    const bold =
      [...el.querySelectorAll("strong")]
        .map((n) => n.textContent)
        .join("")
        .trim() === t;
    const chapter = t.match(
      /^(?:第\s*[零〇一二三四五六七八九十百两\d]+\s*章[、.．：:]?|[一二三四五六七八九十百]+、)\s*(.+)$/,
    );
    if (chapter) return { level: 2, title: chapter[1], bold };
    const sub = t.match(/^(\d+(?:[.．]\d+){1,2})[ \t　]+(.+)$/);
    if (sub && bold)
      return {
        level: sub[1].split(/[.．]/).length + 1,
        title: sub[2],
        full: t,
      };
    return null;
  });
  const chapters = labels.filter((x) => x?.level === 2);
  if (!chapters.length || (chapters.length === 1 && !chapters[0].bold))
    return nodes.map(convert).join("\n\n");
  const first = labels.findIndex((x) => x?.level === 2);
  const lines = nodes.map((el, i) => {
    const h = labels[i];
    if (!h || i < first) return convert(el);
    return "#".repeat(h.level) + " " + (h.level === 4 ? h.full : h.title);
  });
  // Preserve introductory paragraphs without adding a fictitious chapter.
  if (first > 0) lines.unshift(...lines.splice(first, 1));
  return lines.join("\n\n");
}
function openCourseImport() {
  let importFiles = [];
  let r = $("#modal-root");
  r.innerHTML =
    '<div class="modalback"><div class="modal"><h2>导入课程</h2><p class="small muted">支持 DOCX、MD、ZIP（MD+图片），可多选批量导入。</p><input id="ifiles" type="file" multiple accept=".docx,.md,.zip"><div id="iprev"></div><div class="actions"><button class="btn" id="iparse">解析预览</button><button class="btn soft" id="iclose">取消</button></div></div></div>';
  $("#iclose").onclick = () => (r.innerHTML = "");
  $("#ifiles").onchange = (e) => (importFiles = [...e.target.files]);
  $("#iparse").onclick = async () => {
    const btn = $("#iparse");
    btn.disabled = true;
    $("#ifiles").disabled=true;
    try {
      if (!importFiles.length) throw Error("请先选择文件");
      let ds = [], issues=[];
      for (let f of importFiles) {
        const start=ds.length;
        try {
        if(!btn.isConnected)return;
        if(!f.size)throw Error("空文件");
        if(f.size>52428800)throw Error("超过 50 MiB");
        let ext = f.name.split(".").pop().toLowerCase(),
          raw;
        if (ext === "md") raw = await f.text();
        else if (ext === "docx") {
          await requireParser("mammoth");
          const word=await prepareWord(f);
          let x = await mammoth.convertToHtml(
            { arrayBuffer: word.buffer },
            {
              styleMap:[...word.styles,"u => u","strike => s"],
              convertImage: mammoth.images.inline(async (im) => ({
                src:
                  "data:" +
                  im.contentType +
                  ";base64," +
                  (await im.read("base64")),
              })),
            },
          );
          raw = wordMarkdown(x.value,word.layout);
          if(x.messages.length)issues.push(f.name+"："+x.messages.map(m=>m.message).slice(0,3).join("；"));
        } else if (ext === "zip") {
          await requireParser("JSZip");
          let z = await checkedZip(f);
          for (let q of Object.values(z.files).filter(
            (x) => /\.md$/i.test(x.name) && !x.dir,
          )) {
            try {
            raw = await q.async("string");
            if(!raw.trim())throw Error("空文件");
            let dir = q.name.includes("/")
              ? q.name.slice(0, q.name.lastIndexOf("/") + 1)
              : "";
            for (let m of [...raw.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)]) {
              if (/^(https?:|data:)/i.test(m[2])) continue;
              let im = z.file(imagePath(dir, m[2].replace(/^<|>$/g,"").replaceAll("\\","/")));
              if (!im) throw Error("压缩包缺少图片：" + m[2]);
              if (im) {
                if(!/\.(png|gif|webp|jpe?g)$/i.test(im.name))throw Error("不支持的图片格式："+im.name);
                let b = await im.async("base64"),
                  ex = im.name.split(".").pop().toLowerCase(),
                  mime =
                    ex === "png"
                      ? "image/png"
                      : ex === "gif"
                        ? "image/gif"
                        : ex === "webp"
                          ? "image/webp"
                          : "image/jpeg";
                raw = raw.replace(
                  m[0],
                  "![" + m[1] + "](data:" + mime + ";base64," + b + ")",
                );
              }
            }
            ds.push({
              title: q.name.split("/").pop().replace(/\.md$/i, ""),
              source: f.name, file:f,
              blocks: importBlocks(
                raw,
                "",
                q.name.split("/").pop().replace(/\.md$/i, ""),
              ),
            });
            }catch(e){issues.push(f.name+" / "+q.name+"："+e.message)}
          }
          if(ds.length===start)throw Error("没有可导入的 Markdown");
          continue;
        } else throw Error("不支持：" + ext);
        if(!raw.trim())throw Error("没有可识别的内容");
        ds.push({
          title: f.name.replace(/\.(docx|md)$/i, ""),
          source: f.name, file:f,
          blocks: importBlocks(raw, "", f.name.replace(/\.(docx|md)$/i, "")),
        });
        }catch(e){issues.push(f.name+"："+e.message)}
      }
      if(!btn.isConnected)return;
      if(ds.length)renderImportPreview(ds,issues);
      else $("#iprev").textContent=issues.join("\n");
    } catch (e) {
      toast("解析失败：" + e.message);
    } finally {
      btn.disabled = false;
      if(btn.isConnected)$("#ifiles").disabled=false;
    }
  };
}

function renderImportPreview(ds,issues=[]) {
  if (!ds.length) throw Error("没有找到 Markdown 文件");
  let r = $("#modal-root");
  r.innerHTML =
    '<div class="modalback"><div class="modal import-preview" style="width:min(900px,94vw);max-height:90vh;overflow:auto;padding:30px 34px"><div style="display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:24px"><div><div class="eyebrow">IMPORT PREVIEW</div><h2 style="margin:6px 0 8px">导入预览</h2><p class="small muted" style="margin:0">共 ' +
    ds.length +
    ' 篇课程。确认标题和章节结构即可导入，核心概括可以留空。</p></div><span class="pill">' +
    ds.length +
    " 篇</span></div>" +
    (issues.length?'<div class="import-issues" role="alert">未导入或需核对\n'+esc(issues.join("\n"))+'</div>':"") +
    ds
      .map(
        (d, i) =>
          '<section class="panel" style="padding:24px;margin:0 0 18px;border-radius:16px;background:var(--surface,rgba(128,128,128,.06))"><div style="display:flex;align-items:center;gap:10px;margin-bottom:16px"><span class="pill">' +
          (i + 1) +
          '</span><b style="font-size:15px">课程信息</b><span class="small muted" style="margin-left:auto">' +
          esc(d.source || "导入文件") +
          '</span></div><div class="field" style="margin-bottom:18px"><label style="display:block;margin-bottom:8px">课程名称</label><input data-title="' +
          i +
          '" value="' +
          esc(d.title) +
          '" style="width:100%;box-sizing:border-box;min-height:46px;padding:10px 14px"></div><details style="margin:0 0 18px"><summary style="cursor:pointer;color:var(--muted);font-size:13px;user-select:none">核心概括（选填，可跳过）</summary><div style="padding-top:12px"><textarea data-core="' +
          i +
          '" rows="3" placeholder="不填写也可以，导入后随时能在课程编辑器中补充。" style="width:100%;box-sizing:border-box;min-height:84px;padding:12px 14px;resize:vertical"></textarea></div></details><div style="border-top:1px solid var(--line,rgba(128,128,128,.18));padding-top:16px"><div style="font-size:13px;font-weight:600;margin-bottom:10px">识别到的章节结构 <span class="small muted" style="font-weight:400">· ' +
          d.blocks.length +
          ' 章</span></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px">' +
          d.blocks
            .map(
              (c, j) =>
                '<div style="display:flex;align-items:flex-start;gap:10px;padding:11px 13px;border-radius:10px;background:var(--bg,rgba(128,128,128,.06));min-width:0"><span class="small muted" style="flex:none">' +
                (j + 1).toString().padStart(2, "0") +
                '</span><span style="font-size:13px;line-height:1.55;overflow-wrap:anywhere">' +
                esc(c.title) +
                '</span><span class="small muted" style="margin-left:auto;white-space:nowrap;flex:none">' +
                (c.sections || []).filter((x) => x.title).length +
                " 节</span></div>",
            )
            .join("") +
          '</div></div><details><summary>核对正文</summary><div class="markdown">'+renderChapters(d.blocks)+'</div></details><label class="keep-original"><input type="checkbox" data-keep="'+i+'"> 保留原件（私有，'+Math.ceil(d.file.size/1024)+' KiB）</label></section>',
      )
      .join("") +
    '<div class="actions" style="position:sticky;bottom:-30px;background:var(--panel, #fff);padding:16px 0 4px;display:flex;justify-content:flex-end;gap:10px;border-top:1px solid var(--line,rgba(128,128,128,.18))"><button class="btn soft" id="icancel">取消</button><button class="btn" id="isave">确认导入 ' +
    ds.length +
    " 篇</button></div></div></div>";
  $("#icancel").onclick = () => (r.innerHTML = "");
  const batch = crypto.randomUUID();
  const ids=ds.map(()=>crypto.randomUUID());
  $("#isave").onclick = async () => {
    const btn = $("#isave"),
      cancel = $("#icancel");
    try {
      const titles = new Set(S.articles.map((a) => a.title.trim()));
      const duplicates = new Set();
      const rows = ds.map((d, i) => {
        const title = $('[data-title="' + i + '"]').value.trim(),
          core = $('[data-core="' + i + '"]').value.trim();
        if (!title) throw Error("第 " + (i + 1) + " 篇课程名称不能为空");
        if (!d.blocks.length) throw Error("空白文件：" + title);
        if (titles.has(title)) duplicates.add(title);
        titles.add(title);
        d.keep=$('[data-keep="'+i+'"]').checked;
        return {
          id:ids[i],owner_id: user.id,
          title,
          slug: "import-" + batch + "-" + i,
          summary: "",
          core_summary: core,
          body_md: serializeBlocks(d.blocks),
          content_blocks: d.blocks,
          status: "draft",
          difficulty: "基础",
          estimated_minutes: 20,
          tags: [],
          source_type: "导入课程",
          source_label: d.source,
        };
      });
      if (
        duplicates.size &&
        !confirm(
          "存在同名课程：" +
            [...duplicates].join("、") +
            "。仍要另存为新草稿吗？",
        )
      )
        return;
      btn.disabled = cancel.disabled = true;
      btn.textContent="正在保存…";
      const failed=await commitImport(rows,ds);
      r.innerHTML = "";
      Object.assign(S, { search: "", category: "all", status: "draft" });
      try {
        await loadData();
        go("library");
        if(failed.length)showModal("<h2>已保存 "+rows.length+" 篇草稿</h2><p>以下原件未确认保存，请在课程原件中核对，不要重新导入。</p><p>"+esc(failed.join("；"))+"</p>");
        else toast("已导入 " + rows.length + " 篇草稿");
      } catch {
        toast("草稿已保存，请刷新列表，勿重复导入");
      }
    } catch (e) {
      if(btn.disabled){showModal("<h2>请核对导入结果</h2><p>"+esc(e.message)+"</p><p>刷新课程列表后再决定是否重试。</p>")}else toast("导入未完成：" + e.message);
    } finally {
      btn.disabled = cancel.disabled = false;
    }
  };
}
