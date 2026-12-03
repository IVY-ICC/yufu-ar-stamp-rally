/* 謎の部屋(ARマーカー → 謎①〜⑤)
 *  room.html?n=1〜5  で、その部屋の謎が始まります。
 *  ?debug=1 を付けると、カメラ・ARなしでも画面の流れを確認できます(PCでの確認用)。
 *    右上の赤い点線ボタンで、謎の とちゅうの画面へ とべます。
 *    ?debug=1&step=mask のように step を付けると、その画面から始まります。
 *  画面は iPad 横向き用。どの画面も スクロールせず、下の「戻る」「次へ」で進みます。
 */
(() => {
  const $ = id => document.getElementById(id);
  const pane = $("pane"), hint = $("hint"), hintText = $("hintText");
  const params = new URLSearchParams(location.search);
  const n = Number(params.get("n"));
  const DEBUG = App.DEBUG;
  const WRONG = "ざんねん！ もういちど えらんでみよう";
  const room = App.ROOMS[n];
  const HOME = "index.html" + (DEBUG ? "?debug=1" : "");

  /* ---------- 画面を出すための小さな道具 ---------- */
  // 画面を切りかえるときに、カメラを止めるなどの「あとかたづけ」をする
  let cleanup = null;
  function leave() { if (cleanup) { const c = cleanup; cleanup = null; c(); } }
  function goHome() { leave(); location.href = HOME; }

  // body: 画面の中身  nav: { back, next, nextLabel, backLabel, nextDisabled }
  //   back に "home" を入れると スタート画面へ もどる
  function setPane(body, nav) {
    leave();
    nav = nav || {};
    pane.hidden = false;
    pane.innerHTML =
      '<div class="pbody">' + body + '</div>' +
      '<div class="nav">' +
        (nav.back ? '<button class="btn back" id="bk">' + (nav.backLabel || "戻る") + '</button>' : '<span class="back"></span>') +
        (nav.next ? '<button class="btn" id="nx"' + (nav.nextDisabled ? " disabled" : "") + '>' + (nav.nextLabel || "次へ") + '</button>' : '<span></span>') +
      '</div>';
    if (nav.back) $("bk").addEventListener("click", nav.back === "home" ? goHome : nav.back);
    if (nav.next) $("nx").addEventListener("click", nav.next);
  }
  function hidePane() { leave(); pane.hidden = true; pane.innerHTML = ""; }
  function enableNext() { const b = $("nx"); if (b) { b.disabled = false; b.classList.add("ready"); } }
  function setHint(t) { hint.hidden = !t; hintText.textContent = t || ""; }
  function on(sel, fn) { const e = pane.querySelector(sel); if (e) e.addEventListener("click", fn); return e; }
  // 左に絵・右に文 の画面
  const cols = (vis, side) => '<div class="cols"><div class="vis">' + vis + '</div><div class="side">' + side + '</div></div>';

  // 画面の外に うかぶ「スタート画面へ」ボタン(カメラの画面で使う)
  function floatBack(label, fn) {
    const b = document.createElement("button");
    b.className = "floatBack"; b.textContent = label || "← スタート画面へ";
    b.addEventListener("click", fn || goHome);
    document.body.appendChild(b);
    return b;
  }

  // 3択クイズ。正解すると「次へ」が おせるようになる
  function quiz({ title, lead, choices, back, onOk }) {
    setPane(
      '<h3>' + title + '</h3>' + (lead ? '<p class="lead">' + lead + '</p>' : '') +
      '<div class="choices">' + choices.map((c, i) =>
        '<button class="choice" data-i="' + i + '">' + c.t + '</button>').join("") + '</div>' +
      '<div class="msg" id="msg"></div>',
      { back, next: onOk, nextDisabled: true });
    pane.querySelectorAll(".choice").forEach(b => b.addEventListener("click", () => {
      const c = choices[Number(b.dataset.i)];
      if (c.ok) {
        pane.querySelectorAll(".choice").forEach(x => x.style.pointerEvents = "none");
        b.classList.add("ok"); $("msg").className = "msg good"; $("msg").textContent = "せいかい！「次へ」を おしてね";
        enableNext();
      } else {
        b.classList.add("bad"); $("msg").className = "msg"; $("msg").textContent = WRONG;
      }
    }));
  }

  // 解説画面。ここに来たら「クリア」(スタンプと文字をもらえる)
  function explain({ title, photo, html }) {
    App.clear(n);
    const vis = photo ? '<img class="fit" src="' + photo + '" alt="">' : '<div class="stamp">' + App.esc(App.LETTERS[n]) + '</div>';
    setPane(cols(vis,
      '<div class="big">' + title + '</div>' +
      '<div class="expl">' + html + '</div>' +
      '<p class="get">⭐ スタンプと文字『' + App.esc(App.LETTERS[n]) + '』を ゲット！</p>'),
      { next: goHome, nextLabel: "スタート画面へ もどる" });
    enableNext();
  }

  /* ---------- 部屋ごとの謎 ---------- */
  const PUZZLES = {
    /* 謎① 湯布院:霧をこする → 問題 → 解説 */
    1() {
      setPane(cols(
        '<div id="fogBox"><img src="assets/img/kinrin.jpg" alt=""><canvas id="fog"></canvas></div>',
        '<h3>霧を晴らすと 何がある？</h3><p class="lead">写真を 指で こすってみよう。<br>何か わかるかも…</p><p class="note" id="fogNote" style="text-align:left">霧が はれたら「次へ」を おそう</p>'),
        { back: "home", next: () => PUZZLES.q1(), nextDisabled: true });
      const box = $("fogBox"), cv = $("fog"), ctx = cv.getContext("2d");
      const W = cv.width = box.clientWidth, H = cv.height = box.clientHeight;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#f4f6f8"); g.addColorStop(1, "#cfd6dd");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "destination-out";
      let drawing = false, last = null, ready = false;
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
      function stroke(p) {
        ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = Math.max(36, W / 7);
        ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p;
      }
      cv.addEventListener("pointerdown", e => { drawing = true; last = pos(e); stroke(last); cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", e => { if (drawing) stroke(pos(e)); });
      ["pointerup", "pointercancel"].forEach(t => cv.addEventListener(t, () => { drawing = false; check(); }));
      function check() {
        if (ready) return;
        const d = ctx.getImageData(0, 0, W, H).data; let clear = 0, tot = 0;
        for (let i = 3; i < d.length; i += 4 * 40) { tot++; if (d[i] < 40) clear++; }
        if (clear / tot > 0.4) {
          ready = true; cv.style.transition = "opacity .8s"; cv.style.opacity = 0;
          $("fogNote").textContent = "霧が はれたよ！「次へ」を おそう"; enableNext();
        }
      }
    },
    q1() {
      quiz({
        title: "霧で有名な湖は どれ？",
        back: () => PUZZLES[1](),
        choices: [{ t: "① 志高湖" }, { t: "② 神楽女湖" }, { t: "③ 金鱗湖", ok: true }],
        onOk: () => explain({
          title: "正解は 金鱗湖！", photo: "assets/img/kinrin.jpg",
          html: "<p>金鱗湖の底では、温泉がわき出ています。寒いとおふろのゆぶねからゆげが立ちのぼるのと同じ仕組みで、湖面から霧が発生して広がります。</p><p>よく晴れて冷え込んだ秋〜冬の早朝だけに見られる特別な景色です。</p>"
        })
      });
    },

    /* 謎② 塚原:ガイド → リトマス紙 → 色の変化 → 3択 → 解説 */
    2() {
      setPane(
        '<h3>つかはらおんせんの ふしぎ</h3><p class="lead">リトマス紙を 指で うごかして、<br>温泉に 入れてみよう！</p>',
        { back: "home", next: () => PUZZLES.litmus(), nextLabel: "はじめる" });
    },
    litmus(already) {
      setPane(cols(
        '<div id="litBox"><img src="assets/img/tsukahara.jpg" alt=""><div id="ring"></div><div id="strip"></div></div>',
        '<h3 id="litT">リトマス紙を 塚原 伽藍岳火口の わっかに 入れてみよう！</h3><p class="lead" id="litN">青い リトマス紙を 指で うごかそう</p>'),
        { back: () => PUZZLES[2](), next: () => PUZZLES.q2(), nextDisabled: true });
      const box = $("litBox"), strip = $("strip"), ring = $("ring");
      let drag = false, ox = 0, oy = 0, done = false;
      function finish(anim) {
        done = true; drag = false;
        const b = box.getBoundingClientRect(), r = ring.getBoundingClientRect();
        strip.style.left = (r.left - b.left + r.width / 2 - strip.offsetWidth / 2) + "px";
        strip.style.top = (r.top - b.top + r.height / 2 - strip.offsetHeight / 2) + "px";
        if (!anim) strip.style.transition = "none";
        strip.classList.add("red"); ring.style.animation = "none";
        setTimeout(() => {
          $("litT").textContent = "青色リトマス紙が 赤色に 変化したよ！";
          $("litN").textContent = "「次へ」を おして、問題に こたえよう";
          enableNext();
        }, anim ? 900 : 0);
      }
      strip.addEventListener("pointerdown", e => {
        if (done) return;
        drag = true; const r = strip.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
        strip.setPointerCapture(e.pointerId);
      });
      strip.addEventListener("pointermove", e => {
        if (!drag || done) return;
        const b = box.getBoundingClientRect();
        let x = e.clientX - b.left - ox, y = e.clientY - b.top - oy;
        x = Math.max(0, Math.min(b.width - strip.offsetWidth, x)); y = Math.max(0, Math.min(b.height - strip.offsetHeight, y));
        strip.style.left = x + "px"; strip.style.top = y + "px";
        const s = strip.getBoundingClientRect(), r = ring.getBoundingClientRect();
        const dx = (s.left + s.width / 2) - (r.left + r.width / 2), dy = (s.top + s.height / 2) - (r.top + r.height / 2);
        if (Math.hypot(dx, dy) < r.width * 0.4) finish(true);
      });
      ["pointerup", "pointercancel"].forEach(t => strip.addEventListener(t, () => { drag = false; }));
      if (already) requestAnimationFrame(() => finish(false));
    },
    litmusDone() { PUZZLES.litmus(true); },
    q2() {
      quiz({
        title: "塚原温泉(つかはらおんせん)の水は、口に含むと どんな味が するでしょう？",
        back: () => PUZZLES.litmusDone(),
        choices: [{ t: "あまい" }, { t: "すっぱい", ok: true }, { t: "しょっぱい" }],
        onOk: () => explain({
          title: "正解！", photo: "assets/img/tsukahara.jpg",
          html: "<p>青色リトマス紙が赤くなるのは、酸性のしるし。</p><p>塚原(つかはら)温泉は、鉄イオンの多さ 全国1位、酸性度の強さ 全国2位、アルミニウムイオンの多さ 全国2位。</p><p>日本3大薬湯の1つで、全国的にも珍しい泉質を持つ、とても強い酸性の温泉だよ。</p>"
        })
      });
    },

    /* 謎③ 挾間:野鳥の説明(1羽ずつ) → 並べ替え → 解説 */
    3() { PUZZLES.bird(0); },
    bird(i) {
      i = Number(i) || 0;
      const B = BIRDS[i];
      setPane(cols(
        '<img class="bird-pic" src="' + B.img + '" alt="' + B.name + '"><div class="credit">' + B.credit + '</div>',
        '<p class="eyebrow">野鳥のしょうかい ' + (i + 1) + ' / 3</p><div class="bird-name">' + B.name + '</div><p>' + B.text + '</p>'),
        { back: i === 0 ? "home" : () => PUZZLES.bird(i - 1),
          next: () => (i < 2 ? PUZZLES.bird(i + 1) : PUZZLES.sort()),
          nextLabel: i < 2 ? "次へ" : "問題へ" });
    },
    sort() {
      setPane(
        '<div class="cols">' +
          '<div class="side" style="flex:0 0 36%">' +
            '<h3>3羽の鳥を、ヒントを読んで 左から ならべよう！</h3>' +
            '<div class="hints"><div>① 水にもぐって 小魚をとる鳥は、一番<b>左</b>だよ。</div><div>② おなかが黄色い鳥は、一番<b>右</b>だよ。</div><div>③ 青い鳥は、<b>まん中</b>だよ。</div></div>' +
            '<div class="msg" id="msg"></div>' +
          '</div>' +
          '<div class="vis"><div id="pk"></div></div>' +
        '</div>',
        { back: () => PUZZLES.bird(2), next: check, nextLabel: "できた！", nextDisabled: true });
      // はじめは、まちがった並び(オオルリ・キセキレイ・カワガラス)で下に置く
      const pk = App.picker($("pk"), {
        kind: "birds",
        labels: ["ひだり", "まんなか", "みぎ"],
        items: ["o", "s", "k"].map(k => ({ id: k, html: '<img src="' + BIRD_BY[k].img + '" alt=""><b>' + BIRD_BY[k].name + '</b>' })),
        onChange: full => {
          const b = $("nx"); if (!b) return;
          b.disabled = !full; b.classList.toggle("ready", full);
          const m = $("msg"); if (m) m.textContent = "";
        }
      });
      function check() {
        if (pk.value().join("") === "kos") {
          explain({
            title: "せいかい！", photo: "assets/img/kawagarasu.jpg",
            html: "<p>左から、カワガラス・オオルリ・キセキレイ。</p><p>挾間町にある由布川峡谷は、高さ数十メートルの断崖絶壁と清流が続く独特の環境で、渓流に生息する野鳥や、断崖を好む野鳥が多く観察できます。</p>"
          });
        } else {
          $("msg").textContent = "ちがうみたい…。上の鳥を タップすると もどせるよ";
          pk.shake();
        }
      }
    },

    /* 謎④ 庄内:問題 → お面で撮影 → 解説 */
    4() {
      quiz({
        title: "庄内神楽で使われるお面のうち、真っ赤な顔で長い鼻を持つ妖怪・神様はなんでしょう？",
        back: "home",
        choices: [{ t: "👺 てんぐ(荒神)", ok: true }, { t: "🥒 かっぱ" }, { t: "👹 おに" }],
        onOk: () => PUZZLES.mask()
      });
    },
    mask() {
      setPane(cols(
        '<div id="camBox"><video id="camV" muted playsinline autoplay></video><img id="mask" src="assets/img/tengu-mask.png" alt="てんぐのお面"><div id="camMsg"></div></div>',
        '<p class="eyebrow">ミッション</p><h3>お面に 顔を 当てはめて 写真を 撮ろう！</h3>' +
        '<p>お面は 指で うごかせるよ。</p>' +
        '<div class="row2"><button class="btn sub small" id="sm">小さく</button><button class="btn sub small" id="bg">大きく</button></div>' +
        '<button class="btn sub small" id="flip">🔄 カメラを 切りかえる</button>'),
        { back: () => PUZZLES[4](), next: shot, nextLabel: "📸 写真を とる" });
      enableNext();
      const box = $("camBox"), mask = $("mask"), vid = $("camV");

      // カメラ:顔を写すので、まずは前(インカメラ)。ボタンで うしろに切りかえられる
      stopAR();
      let alive = true;
      startCam(vid);
      on("#flip", () => { facing = facing === "user" ? "environment" : "user"; startCam(vid); });
      cleanup = () => { alive = false; stopCam(); };

      let drag = false, ox = 0, oy = 0, w = 38;
      mask.addEventListener("pointerdown", e => { drag = true; const r = mask.getBoundingClientRect(); ox = e.clientX - (r.left + r.width / 2); oy = e.clientY - (r.top + r.height / 2); mask.setPointerCapture(e.pointerId); });
      mask.addEventListener("pointermove", e => {
        if (!drag) return; const b = box.getBoundingClientRect();
        mask.style.left = (e.clientX - b.left - ox) + "px"; mask.style.top = (e.clientY - b.top - oy) + "px";
      });
      ["pointerup", "pointercancel"].forEach(t => mask.addEventListener(t, () => { drag = false; }));
      on("#sm", () => { w = Math.max(15, w - 6); mask.style.width = w + "%"; });
      on("#bg", () => { w = Math.min(90, w + 6); mask.style.width = w + "%"; });

      function shot() {
        if (!alive) return;
        // 写真をとって、見せる(保存はしない)
        const b = box.getBoundingClientRect();
        const cv = document.createElement("canvas"); cv.width = Math.round(b.width * 2); cv.height = Math.round(b.height * 2);
        const c = cv.getContext("2d"); c.scale(2, 2);
        c.fillStyle = "#3a3f4b"; c.fillRect(0, 0, b.width, b.height);
        if (vid.videoWidth) {
          const s = Math.max(b.width / vid.videoWidth, b.height / vid.videoHeight);
          const dw = vid.videoWidth * s, dh = vid.videoHeight * s;
          c.save();
          if (vid.classList.contains("mirror")) { c.translate(b.width, 0); c.scale(-1, 1); }
          c.drawImage(vid, (b.width - dw) / 2, (b.height - dh) / 2, dw, dh);
          c.restore();
        }
        const m = mask.getBoundingClientRect();
        c.drawImage(mask, m.left - b.left, m.top - b.top, m.width, m.height);
        PUZZLES.maskDone(cv.toDataURL("image/jpeg", 0.85));
      }
    },
    maskDone(url) {
      const vis = url ? '<img class="fit" src="' + url + '" alt="" style="object-fit:contain">'
                      : '<div class="stamp" style="font-size:8vh">📸</div>';
      setPane(cols(vis, '<div class="big">いい写真が とれたね！</div><p>てんぐに なりきれたかな？</p>'),
        { back: () => PUZZLES.mask(), backLabel: "とりなおす",
          next: () => explain({
            title: "せいかい！",
            html: "<p>庄内神楽は、庄内町に昔から伝わる伝統芸能です。</p><ul><li>神話や昔話をもとにした演目がある</li><li>鬼や大蛇などが登場する迫力ある舞が魅力</li><li>地域の人たちが伝統を守り、受け継いでいる</li></ul>"
          }) });
      enableNext();
    },

    /* 謎⑤ 湯平:石畳のイラストにカメラを向けると、ハートが出てくる → タップで集める → 解説 */
    5() { PUZZLES.hearts(); }
  };

  const BIRDS = [
    { k: "k", name: "カワガラス", img: "assets/img/kawagarasu.jpg", credit: "写真:Raman Kumar / CC BY-SA 4.0 (Wikimedia Commons)",
      text: "全身が濃い茶色の鳥。泳ぐのが得意で、水に潜って昆虫や小魚を捕まえる。渓流の岩の上で見られることがある。" },
    { k: "o", name: "オオルリ", img: "assets/img/oruri.jpg", credit: "写真:Stephen Matthews / CC0 1.0 (Wikimedia Commons)",
      text: "オスは頭や背中が鮮やかな青色。お腹は白く、のどの部分は黒い。「日本三鳴鳥」の一つで、鳴き声が美しい。" },
    { k: "s", name: "キセキレイ", img: "assets/img/kisekirei.jpg", credit: "写真:Lennart Lennuk / CC BY 4.0 (Wikimedia Commons)",
      text: "背中は灰色、お腹は黄色。長い尾を上下に振る仕草がかわいい。水辺を歩き回り、うす暗い場所でも見つけやすい。" }
  ];
  const BIRD_BY = Object.fromEntries(BIRDS.map(b => [b.k, b]));

  /* ---------- カメラ(謎④) ---------- */
  let stream = null, facing = "user", camToken = 0;
  function stopAR() {
    // ARマーカー用のカメラ(うしろ)を止めてから、お面用のカメラを使う(iPadは同時に2つ使えない)
    try {
      const sc = document.querySelector("a-scene");
      const sys = sc && sc.systems && sc.systems["mindar-image-system"];
      if (sys && !sys.__stopped) { sys.__stopped = true; sys.stop(); }
    } catch (e) { /* 止められなくても先に進む */ }
    $("arc").style.display = "none";
  }
  function stopCam() {
    camToken++;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }
  function camMsg(t) { const m = $("camMsg"); if (m) m.textContent = t; }
  async function startCam(v) {
    stopCam();
    const my = camToken;
    camMsg("カメラを じゅんびちゅう…");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no camera api");
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      if (my !== camToken) { s.getTracks().forEach(t => t.stop()); return; }   // もう別の画面に行っていたら止める
      stream = s; v.srcObject = s;
      v.classList.toggle("mirror", facing === "user");
      await v.play().catch(() => {});
      camMsg("");
    } catch (e) {
      if (my !== camToken) return;
      camMsg(location.protocol === "file:"
        ? "カメラが使えないよ(テストは http://localhost か https で ひらいてね)"
        : "カメラが使えないよ(カメラを 許可してね)。灰色のまま 写真もとれるよ");
    }
  }

  /* ---------- ハート探し(謎⑤) ---------- */
  // ハートの石の場所(画像の左上を0、右下を1とした割合)。
  // 由布高校の石畳の画像で見つけた3か所。場所を変えるときは、ここの数字だけ直せばOK。
  const HEARTS = [[0.733, 0.615], [0.396, 0.815], [0.859, 0.808]];
  const IMG_ASPECT = 900 / 1200;        // 画像の 高さ/幅(heihei.jpg)
  const HINT_LOOK = "石畳の イラストに カメラを 向けてね";
  const HINT_TAP = "ハートが 出てきたよ！ タップして 3つ あつめよう";

  PUZZLES.hearts = function () {
    hidePane();
    document.body.classList.toggle("dbgmode", DEBUG);
    const layer = $("hearts"); layer.innerHTML = "";
    const cnt = document.createElement("div"); cnt.className = "counter"; cnt.textContent = "ハート 0 / 3";
    document.body.appendChild(cnt);
    const back = floatBack();
    let found = 0, tick = null, timers = [], shown = false;

    const els = HEARTS.map(() => {
      const b = document.createElement("button"); b.className = "hs"; b.setAttribute("aria-label", "ハート");
      b.innerHTML = '<span class="h">♥</span>';
      b.addEventListener("click", () => {
        if (!b.classList.contains("show") || b.classList.contains("found")) return;
        b.classList.add("found"); found++; cnt.textContent = "ハート " + found + " / 3";
        if (found === HEARTS.length) timers.push(setTimeout(done, 1000));
      });
      layer.appendChild(b); return b;
    });

    // イラストが見えたら、ハートを1つずつ ポンッと出す
    function appear() {
      if (shown) return; shown = true;
      els.forEach((e, i) => timers.push(setTimeout(() => e.classList.add("show"), 250 + i * 450)));
    }

    let onResize = null;
    cleanup = () => {
      cancelAnimationFrame(tick); timers.forEach(clearTimeout);
      if (onResize) removeEventListener("resize", onResize);
      layer.innerHTML = ""; cnt.remove(); back.remove(); setHint("");
      if (DEBUG || !window.AFRAME) $("stage").innerHTML = "";
    };

    function done() {
      setPane('<div class="big">ハートを 3つ<br>見つけたよ！</div><p class="lead">石畳には、本当に ハートの形の石が あるんだね。</p>',
        { back: () => PUZZLES.hearts(), backLabel: "もういちど", next: () => explain({
          title: "湯平温泉",
          photo: "assets/img/heihei.jpg",
          html: "<p>湯平温泉は、約800年前に開かれた歴史のある温泉地です。</p><ul><li>赤い提灯が並ぶ、風情ある温泉街</li><li>石畳の坂道が有名</li><li>石畳には、本当に❤マークに見える石もあるよ</li></ul>"
        }) });
      enableNext();
    }

    if (DEBUG || !window.AFRAME) {
      // 確認用:イラストをそのまま見せて、カメラを向けたことにする
      $("stage").innerHTML = '<img class="bg" src="assets/img/heihei.jpg" alt="">';
      onResize = () => {
        const W = innerWidth, H = innerHeight, iw = Math.min(W, H / IMG_ASPECT), ih = iw * IMG_ASPECT;
        const x0 = (W - iw) / 2, y0 = (H - ih) / 2;
        els.forEach((e, i) => { e.style.left = (x0 + HEARTS[i][0] * iw) + "px"; e.style.top = (y0 + HEARTS[i][1] * ih) + "px"; });
      };
      onResize(); addEventListener("resize", onResize);
      setHint(HINT_LOOK);
      timers.push(setTimeout(() => { setHint(HINT_TAP); appear(); }, 900));
      return;
    }
    // AR:イラスト(マーカー)が カメラに うつっている間、ハートを石の上に かさねて出す
    const target = document.querySelector("#target"), scene = document.querySelector("a-scene");
    const T = AFRAME.THREE;
    const loop = () => {
      tick = requestAnimationFrame(loop);
      const vis = target.object3D.visible;
      if (vis) appear();
      els.forEach((e, i) => {
        if (!vis) { e.style.display = "none"; return; }
        const v = new T.Vector3(HEARTS[i][0] - 0.5, (0.5 - HEARTS[i][1]) * IMG_ASPECT, 0);
        target.object3D.updateWorldMatrix(true, false);
        target.object3D.localToWorld(v); v.project(scene.camera);
        e.style.display = ""; e.style.left = ((v.x + 1) / 2 * innerWidth) + "px"; e.style.top = ((1 - v.y) / 2 * innerHeight) + "px";
      });
      setHint(vis ? HINT_TAP : HINT_LOOK);
    };
    loop();
  };

  /* ---------- テスト用(debug=1) ---------- */
  // 謎の とちゅうの画面へ とぶボタン。"bird:1" のように「:」のあとは 画面にわたす数字
  const STEPS = {
    1: ["1", "q1"],
    2: ["2", "litmus", "litmusDone", "q2"],
    3: ["bird:0", "bird:1", "bird:2", "sort"],
    4: ["4", "mask", "maskDone"],
    5: ["hearts"]
  };
  function runStep(s) {
    const [name, arg] = String(s).split(":");
    if (!PUZZLES[name]) return false;
    hidePane(); setHint(""); PUZZLES[name](arg); return true;
  }
  function debugBar() {
    const box = document.createElement("div"); box.className = "dbgbox";
    const add = (t, fn) => { const b = document.createElement("button"); b.className = "dbg"; b.textContent = t; b.addEventListener("click", fn); box.appendChild(b); };
    (STEPS[n] || []).forEach(s => add("▶ " + s, () => runStep(s)));
    add("クリアを消す", () => { App.uncleared(n); alert("謎" + n + " のクリアを消しました"); });
    document.body.appendChild(box);
  }

  /* ---------- スタート:ARマーカーを読み取る(C-05) ---------- */
  function begin() { setHint(""); hidePane(); PUZZLES[n](); }

  function scanScreen() {
    hidePane();
    setHint(n === 5 ? "石畳の イラストに カメラを 向けてね" : "ARマーカーを カメラで よみとろう！");
    const back = floatBack();
    cleanup = () => back.remove();
    if (DEBUG) {
      const d = document.createElement("button"); d.className = "dbg"; d.textContent = "テスト用:マーカーを読んだことにする";
      d.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;font-size:18px;padding:14px 20px";
      d.addEventListener("click", () => { d.remove(); begin(); }); document.body.appendChild(d);
      return;
    }
    const need = [
      "https://cdnjs.cloudflare.com/ajax/libs/aframe/1.4.2/aframe.min.js",
      "https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js"
    ];
    const loadJs = src => new Promise((ok, ng) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
    need.reduce((p, src) => p.then(() => loadJs(src)), Promise.resolve()).then(() => {
      const arc = $("arc");
      arc.innerHTML =
        '<a-scene mindar-image="imageTargetSrc: ' + room.marker + '; autoStart: true; uiScanning: no; uiLoading: no;" embedded color-space="sRGB" ' +
        'renderer="colorManagement: true, physicallyCorrectLights" vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">' +
        '<a-camera position="0 0 0" look-controls="enabled: false"></a-camera>' +
        '<a-entity id="target" mindar-image-target="targetIndex: 0"></a-entity></a-scene>';
      let started = false;
      const t = arc.querySelector("#target");
      // 謎⑤は、マーカー(石畳のイラスト)を読んだあとも カメラを動かし続けて、ハートを出す
      t.addEventListener("targetFound", () => { if (!started) { started = true; begin(); } });
    }).catch(() => {
      setPane('<h3>つながらなかったよ</h3><p>ネットワークを たしかめて、もういちど ひらいてね。</p>', { back: "home", backLabel: "スタート画面へ" });
    });
  }

  /* ---------- 入口 ---------- */
  function gate() {
    if (!room) { setPane('<h3>この ARマーカーは、まだ つかえないよ</h3>', { back: "home", backLabel: "スタート画面へ" }); return; }
    if (!App.state.grade) {
      if (DEBUG) App.setGrade(5);
      else { setPane('<h3>さいしょに、QRコードを よみとってね</h3><p>スタート地点の QRコードから はじめよう。</p>', { back: "home", backLabel: "スタート画面へ" }); return; }
    }
    if (DEBUG) debugBar();
    // テスト用は、クリアずみでも 何回でも ためせる
    if (App.isCleared(n) && !DEBUG) {
      setPane('<div class="big">クリアずみ！</div><p>この謎は、もう解けているよ。<br>つぎの場所へ 進もう。</p>', { back: "home", backLabel: "スタート画面へ" });
      return;
    }
    if (!DEBUG && App.nextRoom() !== n) {
      setPane('<h3>この ARマーカーは、まだ 順番じゃないよ</h3><p>紙の問題を 解いて、つぎの場所を さがそう。</p>', { back: "home", backLabel: "スタート画面へ" });
      return;
    }
    if (DEBUG && params.get("step") && runStep(params.get("step"))) return;
    scanScreen();
  }
  gate();
})();
