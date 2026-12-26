(() => {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>
    :host{all:initial}
    *{box-sizing:border-box;font:14px/1.4 system-ui,sans-serif;color:#17202a}
    #open{position:fixed;right:16px;bottom:16px;z-index:99999}
    #box{position:fixed;right:16px;top:16px;bottom:16px;width:380px;max-width:calc(100vw - 32px);z-index:100000;background:#fff;border:2px solid #17202a;border-radius:8px;padding:14px;display:flex;flex-direction:column;gap:8px}
    [hidden]{display:none!important}
    button{padding:7px 12px;border:1px solid #17202a;border-radius:5px;background:#eef1f4;cursor:pointer}
    button:disabled{opacity:.4;cursor:default}
    #del{background:#b3261e;color:#fff}
    input[type=number]{width:80px}
    #list{flex:1;overflow:auto;border-block:1px solid #ccd}
    .c{padding:6px 0;border-bottom:1px solid #eee;overflow-wrap:anywhere}
    nav{display:flex;gap:4px}
    nav button{flex:1}
    nav button.on{background:#17202a;color:#fff}
    .tab{display:flex;flex-direction:column;gap:8px}
    #t-temizle{flex:1;min-height:0}
    #box{width:400px;border:0;border-radius:16px;box-shadow:0 8px 32px #0006;gap:10px}
    @media (max-width:600px){#box{inset:0;width:auto;max-width:none;border-radius:0}}
    button{padding:11px 12px;border:0;border-radius:10px;font-weight:600}
    #open,#scan{background:#d93a00;color:#fff}
    label{display:block;padding:8px 10px;background:#f4f6f8;border-radius:10px}
    progress{width:100%;accent-color:#d93a00}
  </style>
  <button id="open">Yorum Temizleyici</button>
  <div id="box" hidden>
    <b style="font-size:19px">🧹 Yorum Temizleyici</b>
    <nav><button data-tab="temizle">Temizle</button><button data-tab="filtre">Filtreler</button><button data-tab="yardim">Yardım</button><button id="close">Kapat</button></nav>
    <div class="tab" id="t-temizle">
    <div><button id="scan">Tara</button> <button id="save" disabled>Yedek indir</button> </div>
    <div id="msg">Önce Reddit'e giriş yap, sonra Tara'ya bas.</div>
    <progress id="bar" value="0" max="1" hidden></progress>
    <button id="all">Tümünü seç / bırak</button>
    <div id="list"></div>
    <div><button id="del" disabled>Seçilenleri sil</button> <button id="stop" disabled>Durdur</button></div>
    </div>
    <div class="tab" id="t-filtre">
    <label><input type="checkbox" id="posts"> Gönderileri de sil</label>
    <label><input type="number" id="days" value="365" min="0"> günden eski olanlar</label>
    <label>Puanı <input type="number" id="score" placeholder="yok"> ve üstü kalsın</label>
    <label><input type="checkbox" id="over"> Silmeden önce üzerine "." yaz</label>
    </div>
    <div class="tab" id="t-yardim">
      <div>1. Reddit'e giriş yap.</div>
      <div>2. Filtreler sekmesinden yaş ve puanı seç.</div>
      <div>3. Temizle sekmesinde Tara'ya bas, kalacakların işaretini kaldır.</div>
      <div>4. Sil'e iki kez bas. Silme geri alınamaz; önce yedek al.</div>
    </div>
  </div>`;
  document.body.append(host);

  const $ = id => root.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const say = t => { $("msg").textContent = t; };
  const req = window.content && content.fetch ? content.fetch.bind(content) : fetch;
  let user, found = [], stop = false, armed = false;

  async function call(path, body) {
    for (let i = 0; i < 4; i++) {
      const r = await req(location.origin + path, {
        credentials: "include",
        ...(body && { method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams(body).toString() })
      });
      if (r.status === 429) {
        say("Reddit hız sınırı: 60 sn bekleniyor…");
        await sleep(60000);
        if (stop) throw new Error("Durduruldu");
        continue;
      }
      const left = parseFloat(r.headers.get("x-ratelimit-remaining"));
      const wait = parseFloat(r.headers.get("x-ratelimit-reset"));
      if (left < 3 && wait > 0) {
        say(`Reddit sınırına yaklaşıldı: ${Math.ceil(wait)} sn bekleniyor…`);
        await sleep(wait * 1000);
      }
      if (!r.ok) throw new Error("Reddit hatası " + r.status);
      const j = await r.json();
      if (j.json?.errors?.length) throw new Error(j.json.errors[0].join(" "));
      return j;
    }
    throw new Error("Hız sınırı aşılamadı, sonra tekrar dene");
  }

  async function me() {
    const d = (await call("/api/me.json")).data;
    if (!d?.name || !d.modhash) throw new Error("Giriş yapılmamış. Reddit'e giriş yapıp tekrar dene.");
    return d;
  }

  function busy(on) {
    ["scan", "days", "score", "over", "posts", "all"].forEach(i => $(i).disabled = on);
    $("del").disabled = $("save").disabled = on || !found.length;
    $("stop").disabled = !on;
  }

  function disarm() { armed = false; $("del").textContent = "Seçilenleri sil"; }

  function reset() {
    found = []; $("list").textContent = ""; disarm(); busy(false);
  }
  $("posts").onchange = $("days").oninput = $("score").oninput = () => { reset(); say("Filtre değişti, tekrar tara."); };

  $("scan").onclick = async () => {
    reset(); stop = false;
    const days = $("days").valueAsNumber;
    if (!(days >= 0)) return say("Geçerli bir gün sayısı gir.");
    const limit = Date.now() / 1000 - days * 86400;
    const keep = $("score").value === "" ? Infinity : Number($("score").value);
    busy(true);
    try {
      user = (await me()).name;
      let after = "";
      do {
        const d = (await call(`/user/${user}/${$("posts").checked ? "overview" : "comments"}.json?limit=100&sort=new&raw_json=1&after=${after}`)).data;
        for (const { data: c } of d.children)
          if (c.title !== undefined) c.body = `[Gönderi] ${c.title}\n${c.selftext || ""}`;
        for (const { data: c } of d.children)
          if (c.created_utc < limit && c.score < keep) found.push(c);
        after = d.after;
        say(`Taranıyor… ${found.length} öğe bulundu`);
        await sleep(100);
      } while (after && !stop);
      for (const c of found) {
        const row = document.createElement("label");
        row.className = "c"; row.style.display = "block";
        const box = document.createElement("input");
        box.type = "checkbox"; box.checked = true; box.onchange = disarm;
        c.box = box; c.row = row;
        row.append(box, ` r/${c.subreddit}, ${new Date(c.created_utc * 1000).toLocaleDateString("tr")}, ${c.score} puan: ${c.body.slice(0, 140)}`);
        $("list").append(row);
      }
      say(`u/${user}: ${found.length} öğe eşleşti${stop ? " (tarama yarıda kesildi)" : ""}.`);
    } catch (e) { say(e.message); }
    busy(false);
  };

  $("del").onclick = async () => {
    const chosen = found.filter(c => c.box.checked);
    if (!chosen.length) return say("Seçili öğe yok.");
    if (!armed) {
      armed = true;
      $("del").textContent = `Eminim, ${chosen.length} öğeyi sil`;
      return say("Bu işlem geri alınamaz. İstersen önce yedek indir.");
    }
    disarm(); stop = false; busy(true);
    let n = 0;
    try {
      const d = await me();
      if (d.name !== user) throw new Error("Hesap değişmiş, tekrar tara.");
      const uh = d.modhash;
      for (const c of chosen) {
        if (stop) break;
        if ($("over").checked && (c.name.startsWith("t1_") || c.is_self)) {
          await call("/api/editusertext", { api_type: "json", thing_id: c.name, text: ".", uh });
          await sleep(100);
        }
        await call("/api/del", { id: c.name, uh });
        c.row.remove();
        found = found.filter(x => x !== c);
        say(`${++n}/${chosen.length} silindi`);
        $("bar").hidden = false; $("bar").max = chosen.length; $("bar").value = n;
        await sleep(100);
      }
      say(`${n} öğe silindi. Daha eskiler için tekrar tara.`);
    } catch (e) { say(`${n} öğe silindikten sonra durdu: ${e.message}`); }
    busy(false);
  };

  $("save").onclick = () => {
    const data = found.map(c => ({ subreddit: c.subreddit, tarih: new Date(c.created_utc * 1000).toISOString(), puan: c.score, yorum: c.body, link: "https://reddit.com" + c.permalink }));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "reddit-yorum-yedegi.json";
    a.click();
  };
  $("all").onclick = () => {
    const on = found.some(c => !c.box.checked);
    found.forEach(c => c.box.checked = on);
    disarm();
  };
  $("stop").onclick = () => { stop = true; };
  const tab = name => {
    for (const t of ["temizle", "filtre", "yardim"]) $("t-" + t).hidden = t !== name;
    root.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("on", x.dataset.tab === name));
  };
  root.querySelectorAll("[data-tab]").forEach(x => x.onclick = () => tab(x.dataset.tab));
  const show = on => {
    if (on && /Android/.test(navigator.userAgent) && !document.querySelector('meta[name="viewport"]')) {
      const v = document.createElement("meta");
      v.name = "viewport"; v.content = "width=device-width, initial-scale=1";
      document.head.append(v);
    }
    $("box").hidden = !on; $("open").hidden = on; };
  $("open").onclick = () => show(true);
  $("close").onclick = () => show(false);
  const start = location.hash.slice(1);
  const known = ["temizle", "filtre", "yardim"].includes(start);
  tab(known ? start : "temizle");
  if (known) show(true);
})();
