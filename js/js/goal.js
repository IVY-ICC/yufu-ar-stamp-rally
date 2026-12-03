(() => {
  const $ = id => document.getElementById(id);
  const show = id => ["dial", "opened", "lock"].forEach(s => $(s).hidden = s !== id);
  if (App.DEBUG && !App.state.grade) App.setGrade(5);
  if (App.state.grade) $("gradeLabel").textContent = App.state.grade + "年生";
  if (App.DEBUG) $("back").href = "index.html?debug=1";

  if (!App.state.grade || (App.count() < 5 && !App.DEBUG)) { show("lock"); return; }
  if (App.state.final && !App.DEBUG) { show("opened"); return; }

  // 集めた5文字(集めた順)。テスト用で5つそろっていないときは、ルートの文字を使う
  let pool = App.letters();
  if (pool.length < 5) pool = (App.route() || [1, 2, 3, 4, 5]).map(n => App.LETTERS[n]);

  // 文字を タップすると、左から じゅんばんに ダイヤルに入る
  const pk = App.picker($("pk"), {
    kind: "letters",
    items: pool.map(t => ({ id: t, html: '<span class="lt">' + App.esc(t) + '</span>' })),
    onChange: full => {
      $("open").disabled = !full;
      $("open").classList.toggle("ready", full);
      $("msg").textContent = "";
    }
  });
  show("dial");

  $("open").addEventListener("click", () => {
    const word = pk.value().join("");
    if (App.normalize(word) === App.normalize(App.FINAL_ANSWER)) {
      App.state.final = true; App.save(); show("opened");
    } else {
      $("msg").textContent = "ひらかない…。上の文字を タップして、ならべなおしてみよう";
      pk.shake();
    }
  });
})();
