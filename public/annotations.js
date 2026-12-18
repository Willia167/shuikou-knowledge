function captureSelection() {
  let q = getSelection(),
    root = $("#read-markdown");
  if (
    !q ||
    q.isCollapsed ||
    !root ||
    !root.contains(q.anchorNode) ||
    !root.contains(q.focusNode)
  )
    return null;
  let r = q.getRangeAt(0),
    quote = r.toString().trim();
  if (!quote) return null;
  let p = r.cloneRange();
  p.selectNodeContents(root);
  p.setEnd(r.startContainer, r.startOffset);
  let start =
      p.toString().length +
      r.toString().length -
      r.toString().trimStart().length,
    t = root.textContent || "";
  return {
    quote,
    start_offset: start,
    end_offset: start + quote.length,
    prefix: t.slice(Math.max(0, start - 48), start),
    suffix: t.slice(start + quote.length, start + quote.length + 48),
  };
}
let pendingSelection = null,
  selectionHideTimer = null;
function hideSelectionTools() {
  let el = $("#selection-tools");
  if (el) el.style.display = "none";
  pendingSelection = null;
}
function showSelectionTools() {
  let a = captureSelection(),
    el = $("#selection-tools");
  if (!a || !el) {
    hideSelectionTools();
    return;
  }
  clearTimeout(selectionHideTimer);
  pendingSelection = a;
  let r = getSelection().getRangeAt(0).getBoundingClientRect();
  if (!r.width && !r.height) return;
  el.style.display = "flex";
  let x = Math.min(
    window.innerWidth - el.offsetWidth / 2 - 10,
    Math.max(el.offsetWidth / 2 + 10, r.left + r.width / 2),
  );
  let y = r.top - el.offsetHeight - 10;
  if (y < 8)
    y = Math.min(window.innerHeight - el.offsetHeight - 8, r.bottom + 10);
  el.style.left = x + "px";
  el.style.top = Math.max(8, y) + "px";
}
document.addEventListener("mouseup", (e) => {
  if (e.target.closest("#selection-tools")) return;
  clearTimeout(selectionHideTimer);
  setTimeout(showSelectionTools, 25);
});
document.addEventListener(
  "touchend",
  () => {
    clearTimeout(selectionHideTimer);
    setTimeout(showSelectionTools, 90);
  },
  { passive: true },
);
document.addEventListener("keyup", (e) => {
  if (
    ["Shift", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
  )
    showSelectionTools();
});
document.addEventListener("selectionchange", () => {
  clearTimeout(selectionHideTimer);
  let q = getSelection();
  if (!q || q.isCollapsed)
    selectionHideTimer = setTimeout(() => {
      if (!captureSelection() && !$("#selection-tools")?.matches(":hover")) hideSelectionTools();
    }, 400);
});
$("#selection-tools").addEventListener("pointerdown", (e) =>
  e.preventDefault(),
);
$("#selection-tools").addEventListener("click", async (e) => {
  let c = e.target.closest("[data-select-color]"),
    n = e.target.closest("[data-select-note]");
  if (!c && !n) return;
  let a = pendingSelection || captureSelection();
  if (!a) {
    hideSelectionTools();
    return;
  }
  hideSelectionTools();
  if (c) await saveAnnotation(c.dataset.selectColor, "", a);
  else showNoteEditor(a);
});
function showNoteEditor(a) {
  showModal(
    '<h3>添加课程批注</h3><div class="quote-preview">' +
      esc(a.quote) +
      '</div><div class="field"><label>批注内容</label><textarea id="annotation-note" placeholder="写下理解、疑问或检修经验…"></textarea></div><div class="field"><label>高亮颜色</label><select id="annotation-color"><option value="yellow">黄色</option><option value="blue">蓝色</option><option value="green">绿色</option><option value="pink">粉色</option></select></div><button class="btn" id="annotation-save">保存批注</button>',
  );
  $("#annotation-save").onclick = async () => {
    let note = $("#annotation-note").value.trim();
    if (!note) {
      toast("请填写批注内容");
      return;
    }
    let color = $("#annotation-color").value;
    $("#modal-root").innerHTML = "";
    await saveAnnotation(color, note, a);
  };
}
async function saveAnnotation(color, note, a) {
  a = a || captureSelection();
  if (!a) {
    toast("请先选中正文文字");
    return;
  }
  let r = await db
    .from("kb_annotations")
    .insert({
      owner_id: user.id,
      article_id: S.activeArticle.id,
      quote: a.quote,
      prefix: a.prefix,
      suffix: a.suffix,
      start_offset: a.start_offset,
      end_offset: a.end_offset,
      color,
      note,
    })
    .select()
    .single();
  if (r.error) {
    toast(r.error.message);
    return;
  }
  S.annotations.unshift(r.data);
  applyAnnotations();
  getSelection()?.removeAllRanges();
  toast(note ? "批注已保存" : "高亮已保存");
}
// Use context when the document changes. Never guess between equal matches.
function locate(t, x) {
  const q = x.quote;
  if (!q) return -1;
  let best = -1,
    score = -1;
  for (let i = t.indexOf(q); i !== -1; i = t.indexOf(q, i + 1)) {
    let left = 0,
      right = 0,
      p = x.prefix || "",
      s = x.suffix || "";
    while (left < p.length && p[p.length - left - 1] === t[i - left - 1])
      left++;
    while (right < s.length && s[right] === t[i + q.length + right]) right++;
    const rank = 2 * (left + right) + Number(i === x.start_offset);
    if (rank > score) {
      score = rank;
      best = i;
    } else if (rank === score) best = -1;
  }
  return best;
}
function applyAnnotations() {
  const root = $("#read-markdown");
  if (!root) return;
  root
    .querySelectorAll("[data-annotation-id]")
    .forEach((n) => n.replaceWith(...n.childNodes));
  root.normalize();
  const text = root.textContent;
  const ranges = S.annotations
    .filter((x) => x.article_id === S.activeArticle?.id)
    .map((x) => {
      const start = locate(text, x);
      return { start, end: start + x.quote.length, x };
    })
    .filter((r) => r.start >= 0);
  if (!ranges.length) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let offset = 0;
  for (const n of nodes) {
    const begin = offset;
    offset += n.length;
    const hits = ranges.filter((r) => r.start < offset && r.end > begin);
    if (!hits.length) continue;
    const cuts = [
      ...new Set([
        begin,
        offset,
        ...hits.flatMap((r) => [
          Math.max(begin, r.start),
          Math.min(offset, r.end),
        ]),
      ]),
    ].sort((a, b) => a - b);
    const frag = document.createDocumentFragment();
    for (let i = 1; i < cuts.length; i++) {
      const pos = cuts[i - 1],
        hit = hits.find((r) => r.start <= pos && r.end > pos);
      const piece = text.slice(pos, cuts[i]);
      if (!hit) {
        frag.append(piece);
        continue;
      }
      const m = document.createElement("span"),
        x = hit.x;
      m.className = "mark mark-" + x.color;
      m.dataset.annotationId = x.id;
      m.title = x.note || "高亮";
      m.textContent = piece;
      m.onclick = (e) => {
        e.preventDefault();
        if (getSelection().isCollapsed) showAnnotationDetail(x);
      };
      frag.append(m);
    }
    n.replaceWith(frag);
  }
}

function showAnnotationDetail(x) {
  showModal(
    '<h3>课程标注</h3><div class="quote-preview">' +
      esc(x.quote) +
      "</div>" +
      (x.note
        ? "<p>" + esc(x.note) + "</p>"
        : '<p class="muted">仅高亮，暂无批注。</p>') +
      '<div class="actions"><button class="btn soft" id="annotation-edit">编辑</button><button class="btn danger" id="annotation-delete">删除</button></div>',
  );
  $("#annotation-edit").onclick = () => {
    showNoteEditor({
      quote: x.quote,
      prefix: x.prefix,
      suffix: x.suffix,
      start_offset: x.start_offset,
      end_offset: x.end_offset,
    });
    $("#annotation-color").value = x.color;
    $("#annotation-note").value = x.note;
    $("#annotation-save").onclick = async () => {
      let note = $("#annotation-note").value.trim(),
        color = $("#annotation-color").value,
        r = await db
          .from("kb_annotations")
          .update({ note, color, updated_at: new Date().toISOString() })
          .eq("id", x.id)
          .select()
          .single();
      if (r.error) {
        toast(r.error.message);
        return;
      }
      S.annotations = S.annotations.map((y) => (y.id === x.id ? r.data : y));
      $("#modal-root").innerHTML = "";
      applyAnnotations();
      toast("标注已更新");
    };
  };
  $("#annotation-delete").onclick = async () => {
    let r = await db.from("kb_annotations").delete().eq("id", x.id);
    if (r.error) {
      toast(r.error.message);
      return;
    }
    S.annotations = S.annotations.filter((y) => y.id !== x.id);
    $("#modal-root").innerHTML = "";
    applyAnnotations();
    toast("标注已删除");
  };
}
