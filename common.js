/* 由布高校 ARスタンプラリー 共通部分
 * - 学年ごとの順番、集める文字、進み具合の保存をここで決めています。
 * - 部屋のマーカー画像を差し替えるときは、ROOMS の marker だけ直せばOKです。
 * - App.picker(...) は「タップした順に左から入る」並べかえ部品です(謎③の鳥、ゴールの文字で使用)。
 */
(() => {
  // 謎の番号(1〜5)と、もらえる文字
  const LETTERS = { 1: "ス", 2: "マ", 3: "リ", 4: "ス", 5: "ク" };

  // 学年ごとの部屋の順番(謎の番号)
  //  5年生: ①②③④⑤  →  ス・マ・リ・ス・ク
  //  6年生: ③④①②⑤  →  リ・ス・ス・マ・ク
  const ROUTES = { 5: [1, 2, 3, 4, 5], 6: [3, 4, 1, 2, 5] };

  // ゴールの答え
  const FINAL_ANSWER = "クリスマス";

  // 部屋の情報
  //  marker: 部屋のARマーカー(MindARの .mind ファイル)
  //  ※ 3(挾間)の marker は仮です。本番の画像で作り直したら差し替えてください。
  const ROOMS = {
    1: { name: "湯布院", place: "家庭科教室", marker: "assets/markers/yufushi.mind" },
    2: { name: "塚原",   place: "図書館",     marker: "assets/markers/tukahara.mind" },
    3: { name: "挾間",   place: "図工教室",   marker: "assets/markers/oike.mind" },
    4: { name: "庄内",   place: "音楽教室",   marker: "assets/markers/park.mind" },
    5: { name: "湯平",   place: "体育館",     marker: "assets/markers/heihei.mind" }
  };

  const KEY = "yufuAR_v1";
  const params = new URLSearchParams(location.search);
  // テスト用の機能(?debug=1)を使えるようにするスイッチ。
//   本番: false(児童の画面には、テスト用のボタンは出ません)
//   チームで確認するとき: true に変えてアップロードすると、?debug=1 が使えます
  const DEBUG_ENABLED = false;
  const DEBUG = DEBUG_ENABLED && params.get("debug") === "1";

  function fresh() { return { grade: null, cleared: [], final: false, justCleared: null }; }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && typeof d === "object") return Object.assign(fresh(), d);
    } catch (e) { /* 保存できない端末では毎回さいしょから */ }
    return fresh();
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 無視 */ }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- 並べかえ部品 ----------
   *  下にならんだ カードを ドラッグして、上の わくに入れる(わく どうしで入れかえもできる)。
   *  タップでも うごく:下のカードをタップ → 左から じゅんばんに入る / わくのカードをタップ → 下にもどる。
   *  わくの外に ドラッグして はなすと、下にもどる。
   *  root : 入れる場所(div)
   *  items: [{ id, html }]   html はカードの中身
   *  labels: わくの上に出す文字(なくてもよい)
   *  onChange(full): わくが ぜんぶ うまったか(true/false)
   */
  function picker(root, { items, labels, onChange, kind }) {
    const n = items.length;
    const placed = Array(n).fill(null);         // わく i に入っている items の番号
    root.classList.add("pk");
    if (kind) root.classList.add(kind);

    function draw() {
      const used = new Set(placed.filter(v => v !== null));
      const nextEmpty = placed.indexOf(null);
      root.innerHTML =
        '<div class="pk-slots">' + placed.map((v, i) =>
          '<button type="button" class="pk-slot' + (v !== null ? " on" : "") + (i === nextEmpty ? " next" : "") + '" data-s="' + i + '">' +
            (labels ? '<span class="pk-lab">' + esc(labels[i]) + '</span>' : "") +
            '<span class="pk-in">' + (v !== null ? items[v].html : '<span class="pk-q">？</span>') + '</span>' +
          '</button>').join("") + '</div>' +
        '<div class="pk-guide">' + (nextEmpty < 0
          ? "ぜんぶ 入ったよ。入れかえたいときは、カードを ドラッグしてね"
          : "下の カードを ドラッグして、上の わくに 入れよう(タップでも 入るよ)") + '</div>' +
        '<div class="pk-pool">' + items.map((it, i) =>
          '<button type="button" class="pk-item' + (used.has(i) ? " used" : "") + '" data-i="' + i + '"' + (used.has(i) ? " disabled" : "") + '>' +
            it.html + '</button>').join("") + '</div>';

      root.querySelectorAll(".pk-item:not(.used)").forEach(el => bindDrag(el, { from: "pool", idx: Number(el.dataset.i) }));
      root.querySelectorAll(".pk-slot.on").forEach(el => bindDrag(el, { from: "slot", idx: Number(el.dataset.s) }));
      if (onChange) onChange(placed.every(v => v !== null));
    }

    // 「タップ」と「ドラッグ」を見分ける(8px以上うごいたら ドラッグ)
    function bindDrag(el, src) {
      el.addEventListener("pointerdown", e => {
        if (e.button !== undefined && e.button !== 0) return;
        const r = el.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY, ox = sx - r.left, oy = sy - r.top;
        let ghost = null, over = null, moved = false;
        try { el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }

        const slotAt = (x, y) => {
          if (ghost) ghost.style.display = "none";
          const t = document.elementFromPoint(x, y);
          if (ghost) ghost.style.display = "";
          const sl = t && t.closest ? t.closest(".pk-slot") : null;
          return sl && root.contains(sl) ? sl : null;
        };
        const move = ev => {
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
          if (!moved) {
            moved = true;
            ghost = el.cloneNode(true);
            ghost.classList.add("pk-ghost"); ghost.classList.remove("used");
            ghost.style.width = r.width + "px"; ghost.style.height = r.height + "px";
            root.appendChild(ghost);   // root の中に置く(カードの大きさの指定が効くように)
            el.classList.add("dragging");
          }
          ghost.style.left = (ev.clientX - ox) + "px"; ghost.style.top = (ev.clientY - oy) + "px";
          const sl = slotAt(ev.clientX, ev.clientY);
          if (sl !== over) { if (over) over.classList.remove("over"); over = sl; if (over) over.classList.add("over"); }
        };
        const end = ev => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", end);
          el.removeEventListener("pointercancel", end);
          if (ghost) ghost.remove();
          if (over) over.classList.remove("over");
          if (!moved) {                               // タップ
            if (ev.type === "pointercancel") return;
            if (src.from === "pool") { const em = placed.indexOf(null); if (em >= 0) { placed[em] = src.idx; draw(); } }
            else { placed[src.idx] = null; draw(); }
            return;
          }
          const sl = ev.type === "pointercancel" ? null : slotAt(ev.clientX, ev.clientY);
          if (src.from === "pool") {
            if (sl) {                                 // 下 → わく(入っていたカードは 下にもどる)
              placed[Number(sl.dataset.s)] = src.idx;
            }
          } else {
            if (sl) {                                 // わく → わく(入れかえ)
              const t = Number(sl.dataset.s), tmp = placed[t];
              placed[t] = placed[src.idx]; placed[src.idx] = tmp;
            } else {                                  // わく → 外(下にもどす)
              placed[src.idx] = null;
            }
          }
          draw();
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", end);
        el.addEventListener("pointercancel", end);
      });
    }
    draw();
    return {
      value: () => placed.map(v => (v === null ? null : items[v].id)),
      reset() { placed.fill(null); draw(); },
      shake() { root.classList.remove("shake"); void root.offsetWidth; root.classList.add("shake"); }
    };
  }

  const App = {
    LETTERS, ROUTES, ROOMS, FINAL_ANSWER, DEBUG,
    state: load(),
    save() { save(this.state); },
    reset() { this.state = fresh(); this.save(); },

    setGrade(g) {
      g = Number(g);
      if (!ROUTES[g]) return false;
      if (this.state.grade !== g) { this.state = fresh(); this.state.grade = g; this.save(); }
      return true;
    },
    route() { return ROUTES[this.state.grade] || null; },
    isCleared(n) { return this.state.cleared.includes(n); },
    count() { return this.state.cleared.length; },
    nextRoom() {
      const r = this.route();
      if (!r) return null;
      return r.find(n => !this.isCleared(n)) || null;
    },
    clear(n) {
      if (this.isCleared(n)) return;
      this.state.cleared.push(n);
      this.state.justCleared = n;
      this.save();
    },
    uncleared(n) {   // テスト用:その謎のクリアを消す
      this.state.cleared = this.state.cleared.filter(x => x !== n);
      this.state.final = false; this.save();
    },
    // 集めた文字(部屋をクリアした順)
    letters() {
      const r = this.route() || [];
      return r.filter(n => this.isCleared(n)).map(n => LETTERS[n]);
    },
    // ひらがな・カタカナどちらでも
    normalize(s) {
      return String(s).normalize("NFKC").trim().replace(/\s/g, "")
        .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
    },
    esc, picker
  };

  // URLの ?reset=1 で進み具合を消す(先生・開発用)
  if (params.get("reset") === "1") { App.reset(); }
  // URLの ?g=5 / ?g=6 で学年をきめる(QRコードに入れる)
  if (params.get("g")) { App.setGrade(params.get("g")); }

  window.App = App;
})();
