/* ARの れんしゅう(デモ)。本番の進みぐあいとは かんけいなく、なにも保存しません。 */
(() => {
  const $ = id => document.getElementById(id);
  const secs = [...document.querySelectorAll("section[data-s]")];
  let cur = 1;
  function go(n) {
    cur = n;
    secs.forEach(s => s.hidden = Number(s.dataset.s) !== n);
    $("pg").textContent = "";
    if (n === 5) { const h = $("hanko"); h.classList.remove("push"); void h.offsetWidth; setTimeout(() => h.classList.add("push"), 350); }
  }
  document.querySelectorAll("[data-next]").forEach(b => b.addEventListener("click", () => go(cur + 1)));
  document.querySelectorAll("[data-prev]").forEach(b => b.addEventListener("click", () => go(cur - 1)));
  $("again").addEventListener("click", () => go(4));
  go(4);

  /* ---------- AR ---------- */
  const view = $("arView"), arc = $("arc"), gl = $("gl");
  let stopAR = () => {};
  function openView() { view.hidden = false; }
  function closeView(to) {
    stopAR(); stopAR = () => {};
    arc.innerHTML = ""; gl.hidden = true; $("qbox").hidden = true; $("choices").classList.remove("show");
    $("armsg").hidden = true; view.hidden = true; resetGame(); go(to);
  }
  $("arBack").addEventListener("click", () => closeView(4));

  function msg(html) { $("armsgBox").innerHTML = html; $("armsg").hidden = false; }

  function startAR() {
    openView(); $("arhint").hidden = false; $("arhintText").textContent = "れんしゅうの イラストに カメラを むけてね";
    const loadJs = src => new Promise((ok, ng) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
    const libs = window.AFRAME && window.AFRAME.components && window.AFRAME.components["mindar-image"]
      ? Promise.resolve()
      : ["lib/aframe.min.js", "lib/mindar-image-aframe.prod.js"].reduce((p, s) => p.then(() => loadJs(s)), Promise.resolve());
    libs.then(() => {
      arc.innerHTML =
        '<a-scene mindar-image="imageTargetSrc: assets/markers/hourensou.mind; autoStart: true; uiScanning: no; uiLoading: no;" embedded color-space="sRGB" ' +
        'renderer="colorManagement: true, physicallyCorrectLights" vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">' +
        '<a-camera position="0 0 0" look-controls="enabled: false"></a-camera>' +
        '<a-entity id="target" mindar-image-target="targetIndex: 0"></a-entity></a-scene>';
      const sc = arc.querySelector("a-scene");
      stopAR = () => { try { const sys = sc.systems && sc.systems["mindar-image-system"]; sys && sys.stop && sys.stop(); } catch (e) {} };
      let started = false;
      arc.querySelector("#target").addEventListener("targetFound", () => { if (!started) { started = true; $("arhint").hidden = true; beginGame(); } });
    }).catch(() => {
      msg('<h3>つながらなかったよ</h3><p>ネットワークを たしかめて、もういちど ひらいてね。</p><button class="btn" id="mErr">戻る</button>');
      $("mErr").addEventListener("click", () => closeView(4));
    });
  }
  $("startAR").addEventListener("click", startAR);
  // QRで ひらいたら、すぐ カメラを 起動する(つかえない ときは ボタンで)
  setTimeout(startAR, 300);
  // カメラが使えないとき:ARを使わずに、なぞだけ 体験する
  $("skipAR").addEventListener("click", () => { openView(); $("arhint").hidden = true; arc.style.background = "linear-gradient(160deg,#3a5a45,#1c2f26)"; beginGame(); });

  /* ---------- なぞ(ほうれんそうを3たば ぬく) ---------- */
  const ctx = gl.getContext("2d");
  let W = 0, H = 0, plants = [], pulled = 0, phase = "idle", answered = false, running = false;
  const TARGET = 3;
  function resetGame() { $("qt").innerHTML = "ほうれんそうを 3たば ぬいてみよう!<br>ゆびで タップしてね"; $("cnt").hidden = false; plants = []; pulled = 0; phase = "idle"; answered = false; running = false; $("cnt").textContent = "ぬいた数：0 / " + TARGET; document.querySelectorAll("#choices .choice").forEach(b => b.className = "choice"); }
  function layout() {
    W = gl.width = window.innerWidth; H = gl.height = window.innerHeight; plants = [];
    const top = H * 0.30, bottom = H * 0.88, left = W * 0.2, right = W * 0.8, cw = (right - left) / 3, rh = (bottom - top) / 3, r = Math.min(cw, rh) * 0.34;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++)
      plants.push({ x: left + cw * x + cw / 2 + (Math.random() - .5) * cw * .2, y: top + rh * y + rh / 2 + (Math.random() - .5) * rh * .2, r, pulled: false });
  }
  function beginGame() {
    resetGame(); phase = "pull"; gl.hidden = false; $("qbox").hidden = false; layout();
    running = true; requestAnimationFrame(loop);
  }
  window.addEventListener("resize", () => { if (running) layout(); });
  gl.addEventListener("pointerdown", e => {
    if (phase !== "pull") return;
    for (const p of plants) {
      if (p.pulled) continue;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < p.r * 1.6) {
        p.pulled = true; pulled++;
        $("cnt").textContent = "ぬいた数：" + pulled + " / " + TARGET;
        if (pulled >= TARGET) {
          phase = "quiz";
          $("qt").textContent = "ぬいた あとの あなは、いくつ かな?"; $("cnt").hidden = true;
          setTimeout(() => $("choices").classList.add("show"), 400);
        }
        return;
      }
    }
  });
  $("choices").addEventListener("click", e => {
    const b = e.target.closest(".choice"); if (!b || answered) return;
    if (Number(b.dataset.v) === 3) {
      answered = true; b.classList.add("ok"); $("qt").textContent = "せいかい!";
      setTimeout(() => {
        $("choices").classList.remove("show"); phase = "done";
        msg('<div class="stamp">🥬</div><h3>せいかい!</h3>' +
          '<p>ぬいた あとの あなは、ちゃんと <b>3つ</b> のこっているね。<br>由布市の 湯布院は、すずしい ところなので、ほうれんそうを たくさん そだてているよ。</p>' +
          '<button class="btn" id="mNext">次へ</button>');
        $("mNext").addEventListener("click", () => closeView(5));
      }, 600);
    } else {
      b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 700);
      $("qt").textContent = "ざんねん! もういちど えらんでみよう";
    }
  });
  function loop() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of plants) {
      ctx.save(); ctx.translate(p.x, p.y);
      if (p.pulled) { ctx.fillStyle = "rgba(40,26,14,.8)"; ctx.beginPath(); ctx.ellipse(0, p.r * .3, p.r * .9, p.r * .45, 0, 0, Math.PI * 2); ctx.fill(); }
      else {
        if (phase === "pull") { ctx.beginPath(); ctx.arc(0, 0, p.r * 1.5, 0, Math.PI * 2); ctx.strokeStyle = "rgba(120,255,150," + (.5 + .3 * Math.sin(Date.now() / 300)) + ")"; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.stroke(); ctx.setLineDash([]); }
        ctx.font = (p.r * 2.1) + "px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 10; ctx.fillText("🥬", 0, 0);
      }
      ctx.restore();
    }
    requestAnimationFrame(loop);
  }
})();
