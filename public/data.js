const URL_DB = "__DB_URL__",
  KEY_DB = "__DB_KEY__",
  BUCKET = "kb-private-assets";
let db,
  user,
  editorBlocks = [],
  navigation = 0,
  dirty = false,
  saving = false;
const S = {
  view: "home",
  articles: [],
  categories: [],
  sections: [],
  assets: [],
  bookmarks: [],
  search: "",
  category: "all",
  status: "published",
  versions: [],
  annotations: [],
  editing: null,
  pendingAnchor: null,
};
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  uid = () => Math.random().toString(36).slice(2, 10);
const renderMarkdown = (s) =>
  window.marked && window.DOMPurify
    ? privateMarkup(DOMPurify.sanitize(marked.parse(s || ""), {
        USE_PROFILES: { html: true, mathMl: true },
        ALLOW_DATA_ATTR: false,
        FORBID_TAGS: [
          "style",
          "form",
          "input",
          "button",
          "select",
          "textarea",
          "video",
          "audio",
          "iframe",
          "object",
          "embed", "annotation-xml", "maction", "mglyph",
        ],
        FORBID_ATTR: ["style", "id", "name", "class", "srcset"],
      }))
    : "<pre>" + esc(s) + "</pre>";
let toastTimer;
function toast(t) {
  $("#toast-root").innerHTML = '<div class="toast">' + esc(t) + "</div>";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast-root").innerHTML = ""), 2300);
}
async function loadData() {
  let [a, c, s, x, b] = await Promise.all([
    db
      .from("kb_articles")
      .select(
        "id,title,category_id,section_id,summary,core_summary,status,difficulty,estimated_minutes,tags,published_at,updated_at,rating,deleted_at,deleted_from_status",
      )
      .order("updated_at", { ascending: false }),
    db.from("kb_categories").select("*").order("sort_order"),
    db
      .from("kb_curriculum_sections")
      .select("*")
      .eq("status", "active")
      .order("sort_order"),
    db
      .from("kb_assets")
      .select("id,title,slug,description,asset_type,mime_type,metadata")
      .order("created_at", { ascending: false }),
    db.from("kb_bookmarks").select("id,article_id"),
  ]);
  for (let r of [a, c, s, x, b]) if (r.error) throw r.error;
  Object.assign(S, {
    articles: a.data || [],
    categories: c.data || [],
    sections: s.data || [],
    assets: x.data || [],
    bookmarks: b.data || [],
  });
}
async function openArticle(id, anchor, options={}) {
  if(saving||dirty)return;
  const ticket = ++navigation;
  const hint=setTimeout(()=>{if(ticket===navigation)toast("正在打开课程…")},450);
  try {
    const [a, marks] = await Promise.all([
      readCourse(id),
      fetchAnnotations(id),
    ]);
    clearTimeout(hint);
    if (ticket !== navigation) return;
    if (a.error) throw a.error;
    if (a.data.deleted_at) { toast("课程已移入回收站，请先恢复"); return go("archives",null,{replace:true}); }
    const scroll = options.restore ? options.scroll : (options.scroll ?? savedCourseScroll(id));
    if (!options.restore && route?.view==="article") rememberRoute();
    S.annotations = marks;
    S.activeArticle = a.data;
    trackCourseTab(a.data);
    if(a.data.status==="published") recordVisit(id);
    await go("article",null,{...options,scroll:anchor?0:scroll});
    if (anchor)
      requestAnimationFrame(() => {
        if (S.view !== "article" || S.activeArticle?.id !== id) return;
        const mark = document.querySelector(
          '[data-annotation-id="' + CSS.escape(anchor) + '"]',
        );
        if (mark) mark.scrollIntoView({ behavior: "smooth", block: "center" });
        else toast("原文已变化，未能唯一定位标注");
      });
  } catch (e) {
    clearTimeout(hint);
    if (ticket === navigation) toast("课程加载失败：" + e.message);
  }
}
async function fetchAnnotations(id) {
  let query = db.from("kb_annotations").select("*");
  if (id) query = query.eq("article_id", id);
  const r = await query.order("created_at", { ascending: false });
  if (r.error) throw r.error;
  return r.data || [];
}

// Keep large embedded image payloads out of the Markdown tokenizer and sanitizer.
function md(s){
 if(!s||s.length<8192||!s.includes("data:image/"))return renderMarkdown(s)
 const saved=[],prefix="KB"+crypto.randomUUID()+"-"
 const compact=s.replace(/data:image\/(?:png|jpe?g|gif|webp);base64,[A-Za-z0-9+/]{1024,}={0,2}/gi,src=>prefix+(saved.push(src)-1)+"X")
 return renderMarkdown(compact).replace(new RegExp(prefix+"([0-9]+)X","g"),(_,i)=>saved[i])
}
