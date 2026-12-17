/* ============================================================
   Zona Paneli – app.js
   ------------------------------------------------------------
   KONFİQURASİYA: IT əməkdaşı yalnız bu bloku dəyişir.

   MODE "json" : məlumat data/*.json fayllarından oxunur (indiki hal, nümunə).
   MODE "api"  : məlumat billing API-dən oxunur. API_BASE-i yazın.
   ============================================================ */
var CONFIG = {
  MODE: "json",                         // "json" və ya "api"
  API_BASE: "https://bill.example.az/api/zona-panel",   // MODE "api" olanda
  ENDPOINTS: {
    stats: "/stats",                    // GET -> stats.json formatı
    zones: "/zones",                    // GET -> zones.json formatı
    subscribers: "/subscribers"         // GET ?zone_id=&status=&limit=10 -> subscribers.json formatı
  },
  JSON_FILES: {
    stats: "data/stats.json",
    zones: "data/zones.json",
    subscribers: "data/subscribers.json"
  },
  LIST_LIMIT: 10,                       // pəncərədə neçə abunəçi göstərilsin
  REFRESH_SECONDS: 0,                   // 0 = avtomatik yenilənmə yoxdur; məs. 300 = 5 dəqiqə
  FETCH_OPTIONS: { credentials: "include" }   // sessiya cookie-si ilə; lazım olsa token başlığı əlavə edin
};
/* ================= konfiqurasiyanın sonu ================= */

(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ZONES = [], STATS = null, SORT = "aktiv", subCache = null;

  function get(url) {
    return fetch(url, CONFIG.FETCH_OPTIONS).then(function (r) {
      if (!r.ok) throw new Error(url + " → HTTP " + r.status);
      return r.json();
    });
  }
  function src(name) { return CONFIG.MODE === "api" ? CONFIG.API_BASE + CONFIG.ENDPOINTS[name] : CONFIG.JSON_FILES[name]; }

  /* status: "aktiv" | "deaktiv" | "online" | "d60"; zoneId: rəqəm və ya null */
  function loadSubscribers(status, zoneId) {
    if (CONFIG.MODE === "api") {
      var q = "?limit=" + CONFIG.LIST_LIMIT + (status ? "&status=" + status : "") + (zoneId != null ? "&zone_id=" + zoneId : "");
      return get(src("subscribers") + q).then(function (d) { return d; });
    }
    var p = subCache ? Promise.resolve(subCache) : get(src("subscribers")).then(function (d) { subCache = d; return d; });
    return p.then(function (d) {
      var rows = d.abuneciler.filter(function (x) {
        if (zoneId != null && x.zona_id !== zoneId) return false;
        if (status === "aktiv") return x.status === "aktiv";
        if (status === "deaktiv") return x.status === "deaktiv";
        if (status === "online") return x.online === true;
        if (status === "d60") return x.status === "deaktiv" && x.deaktiv_gun > 60;
        return true;
      });
      return { numune: d.numune, abuneciler: rows.slice(0, CONFIG.LIST_LIMIT) };
    });
  }

  function showError(e) { var b = $("err"); b.style.display = "block"; b.textContent = "Məlumat yüklənmədi: " + e.message; }

  function renderStats() {
    var s = STATS, t = new Date(s.yenilenme);
    var b = new Date(t.getTime() + 4 * 3600 * 1000); // Bakı vaxtı (UTC+4)
    var AY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
    var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
    $("tarix").textContent = "Məlumat tarixi: " + b.getUTCDate() + " " + AY[b.getUTCMonth()] + " " + b.getUTCFullYear() + ", " + p2(b.getUTCHours()) + ":" + p2(b.getUTCMinutes()) + " (Bakı)";
    $("s-aktiv").textContent = fmt(s.aktiv);
    $("s-deaktiv").textContent = fmt(s.deaktiv);
    $("s-online").textContent = fmt(s.online);
    $("s-d60").textContent = fmt(s.deaktiv_60_gun);
    $("basliq").innerHTML = ZONES.length + " zona, <span>" + fmt(s.cemi) + "</span> abunəçi";
    $("alt").textContent = "Zona Paneli · məlumat: " + $("tarix").textContent.replace("Məlumat tarixi: ", "");
  }

  function renderZones() {
    var q = ($("q").value || "").toLowerCase();
    var list = ZONES.slice().sort(function (a, b) {
      if (SORT === "ad") return a.ad.localeCompare(b.ad, "az");
      return SORT === "aktiv" ? b.aktiv - a.aktiv : b.deaktiv - a.deaktiv;
    }).filter(function (z) { return z.ad.toLowerCase().indexOf(q) > -1; });
    $("zones").innerHTML = list.map(function (z) {
      var c = z.aktiv + z.deaktiv, pa = c ? (100 * z.aktiv / c) : 0;
      return '<div class="z" tabindex="0" data-id="' + z.id + '"><div class="zl"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M29 11H15a4 4 0 0 0-4 4v2a4 4 0 0 0 4 4h10a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H11" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div class="n">' + esc(z.ad) + '</div><div class="t">cəmi ' + c + '</div>' +
        '<div class="nums"><div class="a"><b>' + z.aktiv + '</b><span>aktiv</span></div><div class="d"><b>' + z.deaktiv + '</b><span>deaktiv</span></div></div>' +
        '<div class="track"><div class="ta" style="width:' + pa.toFixed(1) + '%"></div><div class="td" style="width:' + (100 - pa).toFixed(1) + '%"></div></div>' +
        '<div class="pct">' + Math.round(pa) + '% aktiv</div><div class="open">Abunəçilərə bax →</div></div>';
    }).join("");
  }

  function renderTable() {
    var ta = 0, td = 0;
    var rows = ZONES.slice().sort(function (a, b) { return (b.aktiv + b.deaktiv) - (a.aktiv + a.deaktiv); }).map(function (z) {
      ta += z.aktiv; td += z.deaktiv;
      return "<tr><td>" + esc(z.ad) + '</td><td class="r">' + z.aktiv + '</td><td class="r">' + z.deaktiv + '</td><td class="r">' + (z.aktiv + z.deaktiv) + "</td></tr>";
    });
    rows.push('<tr><td>Zonalar üzrə cəmi</td><td class="r">' + ta + '</td><td class="r">' + td + '</td><td class="r">' + (ta + td) + "</td></tr>");
    $("tb").innerHTML = rows.join("");
    var diff = STATS.aktiv - ta;
    $("qeyd").textContent = diff > 0 ? "Ümumi aktiv sayı " + STATS.aktiv + "-dur, zonaların cəmi ondan " + diff + " azdır: bu abunəçilər heç bir zonaya bağlanmayıb." : "";
  }

  var TITLES = { aktiv: "Aktiv abunəçilər", deaktiv: "Deaktiv abunəçilər", online: "Online abunəçilər", d60: "60 gündən çox deaktiv" };
  function openList(title, status, zoneId) {
    $("mt").textContent = title; $("mb").innerHTML = '<tr><td colspan="8">Yüklənir…</td></tr>'; $("ov").classList.add("on");
    loadSubscribers(status, zoneId).then(function (d) {
      var fake = d.numune !== false;
      $("mtag").style.display = fake ? "" : "none";
      $("mft").textContent = fake ? "Bu siyahı nümunədir, real abunəçilərlə əlaqəsi yoxdur." : "";
      if (!d.abuneciler.length) { $("mb").innerHTML = '<tr><td colspan="8">Abunəçi tapılmadı.</td></tr>'; return; }
      $("mb").innerHTML = d.abuneciler.map(function (x, i) {
        var cls = status === "online" && x.online ? "o" : x.status === "aktiv" ? "a" : "d";
        var lab = cls === "o" ? "Online" : cls === "a" ? "Aktiv" : "Deaktiv" + (x.deaktiv_gun ? " · " + x.deaktiv_gun + " gün" : "");
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(x.ad_soyad) + "</td><td>" + esc(x.fin) + "</td><td>" + esc(x.unvan) + "</td><td>" + esc(x.telefon) +
          "</td><td>" + esc(x.paket) + "</td><td>" + Number(x.balans).toFixed(2) + ' ₼</td><td><span class="st ' + cls + '">' + lab + "</span></td></tr>";
      }).join("");
    }).catch(function (e) { $("mb").innerHTML = '<tr><td colspan="8">Xəta: ' + esc(e.message) + "</td></tr>"; });
  }
  function subscriberCode(x) {
    var keys = ["abonent_kodu", "abune_kodu", "abunə_kodu", "abone_kodu", "subscriber_code", "customer_code", "code", "kod", "id"];
    for (var i = 0; i < keys.length; i++) {
      if (x && x[keys[i]] != null && String(x[keys[i]]).trim()) return String(x[keys[i]]).trim();
    }
    return "";
  }

  function searchSubscriberByCode() {
    var code = $("subCode").value.trim();
    $("mt").textContent = "Abunə kodu: " + code;
    $("mb").innerHTML = '<tr><td colspan="8">Axtarılır…</td></tr>';
    $("ov").classList.add("on");

    if (!/^\d{7}$/.test(code)) {
      $("mb").innerHTML = '<tr><td colspan="8">Axtarış üçün 7 rəqəmli abunə kodu yazın.</td></tr>';
      $("mft").textContent = "";
      return;
    }

    var request;
    if (CONFIG.MODE === "api") {
      request = get(src("subscribers") + "?abonent_kodu=" + encodeURIComponent(code) + "&limit=1");
    } else {
      request = subCache ? Promise.resolve(subCache) : get(src("subscribers")).then(function (d) { subCache = d; return d; });
    }
    request.then(function (d) {
      var records = Array.isArray(d) ? d : (d.abuneciler || []);
      var matches = records.filter(function (x) { return subscriberCode(x) === code; });
      var demo = d.numune !== false;
      $("mtag").style.display = demo ? "" : "none";
      $("mft").textContent = demo ? "Bu siyahı nümunə məlumatıdır." : "";
      if (!matches.length) {
        var hasCodes = records.some(function (x) { return !!subscriberCode(x); });
        var msg = !hasCodes && CONFIG.MODE === "json"
          ? "Nümunə siyahısında abunə kodları yoxdur. Real axtarış üçün billing məlumatı/API bağlantısı lazımdır."
          : "Bu kodla abunəçi tapılmadı.";
        $("mb").innerHTML = '<tr><td colspan="8">' + esc(msg) + "</td></tr>";
        return;
      }
      $("mb").innerHTML = matches.map(function (x, i) {
        var cls = x.online ? "o" : x.status === "aktiv" ? "a" : "d";
        var lab = cls === "o" ? "Online" : cls === "a" ? "Aktiv" : "Deaktiv" + (x.deaktiv_gun ? " · " + x.deaktiv_gun + " gün" : "");
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(x.ad_soyad) + "</td><td>" + esc(x.fin) + "</td><td>" + esc(x.unvan) + "</td><td>" + esc(x.telefon) +
          "</td><td>" + esc(x.paket) + "</td><td>" + Number(x.balans).toFixed(2) + ' ₼</td><td><span class="st ' + cls + '">' + lab + "</span></td></tr>";
      }).join("");
    }).catch(function (e) {
      $("mb").innerHTML = '<tr><td colspan="8">Xəta: ' + esc(e.message) + "</td></tr>";
      $("mft").textContent = "";
    });
  }

  function closeList() { $("ov").classList.remove("on"); }

  function bind() {
    [].forEach.call(document.querySelectorAll(".chip"), function (b) {
      b.onclick = function () { [].forEach.call(document.querySelectorAll(".chip"), function (x) { x.classList.remove("on"); }); b.classList.add("on"); SORT = b.dataset.s; renderZones(); };
    });
    $("q").oninput = renderZones;
    $("codeSearch").addEventListener("submit", function (e) { e.preventDefault(); searchSubscriberByCode(); });
    $("subCode").addEventListener("input", function () {
      $("subCode").value = $("subCode").value.replace(/\D/g, "").slice(0, 7);
    });
    function zoneOpen(e) {
      var c = e.target.closest(".z"); if (!c) return;
      if (e.type === "keydown" && e.key !== "Enter") return;
      var z = ZONES.filter(function (x) { return x.id === +c.dataset.id; })[0];
      openList(z.ad + ": abunəçilər", null, z.id);
    }
    $("zones").addEventListener("click", zoneOpen); $("zones").addEventListener("keydown", zoneOpen);
    [].forEach.call(document.querySelectorAll(".tile"), function (t) {
      function go(e) { if (e.type === "keydown" && e.key !== "Enter") return; var k = t.dataset.k; openList(TITLES[k] + ": cəmi " + t.querySelector(".v").textContent, k, null); }
      t.addEventListener("click", go); t.addEventListener("keydown", go);
    });
    $("mx").onclick = closeList;
    $("ov").onclick = function (e) { if (e.target === $("ov")) closeList(); };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeList(); });
    var sb = $("sb");
    $("mbtn").onclick = function () { sb.classList.toggle("open"); };
    [].forEach.call(sb.querySelectorAll("a.it"), function (a) {
      a.addEventListener("click", function () { [].forEach.call(sb.querySelectorAll("a.it"), function (x) { x.classList.remove("on"); }); a.classList.add("on"); sb.classList.remove("open"); });
    });
  }

  function load() {
    $("err").style.display = "none"; subCache = null;
    return Promise.all([get(src("stats")), get(src("zones"))]).then(function (r) {
      STATS = r[0]; ZONES = r[1];
      renderStats(); renderZones(); renderTable();
    }).catch(showError);
  }

  bind(); load();
  if (CONFIG.REFRESH_SECONDS > 0) setInterval(load, CONFIG.REFRESH_SECONDS * 1000);
})();
