(() => {
  const $ = id => document.getElementById(id);
  const show = id => ["pick", "story", "howto", "start"].forEach(s => $(s).hidden = s !== id);
  const S = () => App.state;

  function renderStart() {
    const route = App.route();
    $("gradeLabel").textContent = S().grade + "年生";
    const c = App.count();
    $("count").textContent = c + " / 5";
    $("fill").style.width = (c / 5 * 100) + "%";

    // 集めた文字(あつめた順)
    const letters = App.letters();
    const just = S().justCleared;
    $("slots").innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const d = document.createElement("div");
      d.className = "slot" + (letters[i] ? " on" : "");
      d.textContent = letters[i] || "？";
      if (just && letters[i] && i === letters.length - 1) d.classList.add("pop");
      $("slots").appendChild(d);
    }

    // 探検スポット(5年生と6年生で順番がちがう)
    const next = App.nextRoom();
    $("spots").innerHTML = "";
    route.forEach((n, i) => {
      const done = App.isCleared(n), now = n === next;
      const row = document.createElement("div");
      row.className = "spot" + (done ? " done" : "") + (now ? " now" : "");
      let sub;
      if (done) sub = "クリア！ スタンプゲット";
      else if (now) sub = i === 0 ? "QRコードの隣にある問題を解こう" : "紙の問題を解いて、場所を見つけよう";
      else sub = "まだ進めないよ";
      // 場所の名前は「問題の答え」になるので、いくところまで出さない
      const title = done || (i < route.indexOf(next)) ? "→『" + App.ROOMS[n].name + "』のなぞ" : "→ ？？？のなぞ";
      row.innerHTML = '<span class="n">スポット' + (i + 1) + '</span>' +
        '<span class="t">' + App.esc(title) + '<small>' + App.esc(sub) + '</small></span>' +
        '<span class="st">' + (done ? App.esc(App.LETTERS[n]) : (now ? "▶" : "🔒")) + '</span>';
      if (now) {   // いま進める謎は、タップすると 謎の部屋(ARマーカーを読む画面)がひらく
        row.style.cursor = "pointer";
        row.addEventListener("click", () => { location.href = "room.html?n=" + n + (App.DEBUG ? "&debug=1" : ""); });
      }
      $("spots").appendChild(row);
    });

    const ok = c >= 5;
    $("openBox").disabled = !ok;
    $("openBox").textContent = ok ? "箱をあける" : "5つ 集めたら 箱を あけられるよ";
    $("openBox").classList.toggle("ready", ok);
    $("next").textContent = ok
      ? "5つの文字が集まったよ！ 「箱をあける」を おそう。"
      : "謎を解く場所に着いたら、ARマーカーをカメラで読み取ろう！";
    if (just) { S().justCleared = null; App.save(); }
  }

  document.querySelectorAll("#pick [data-g]").forEach(b => b.addEventListener("click", () => {
    App.setGrade(b.dataset.g); init();
  }));
  $("toHowto").addEventListener("click", () => show("howto"));
  $("backStory").addEventListener("click", () => show("story"));
  $("toStart").addEventListener("click", () => { S().seen = true; App.save(); renderStart(); show("start"); });
  $("backHowto").addEventListener("click", () => show("howto"));
  $("openBox").addEventListener("click", () => { location.href = "goal.html" + (App.DEBUG ? "?debug=1" : ""); });

  function init() {
    if (!S().grade) { show("pick"); return; }
    $("gradeLabel").textContent = S().grade + "年生";
    if (S().seen || App.count() > 0) { renderStart(); show("start"); }
    else show("story");
  }
  init();
})();
