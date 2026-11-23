/* Le data/cases.json (fonte unica), monta os cards e abre o player do Drive num modal.
   O iframe so e criado no clique: nenhum video carrega antes. */
(function () {
  var BASE = document.documentElement.dataset.base || "./";

  function src(path) { return /^https?:/.test(path) ? path : BASE + path; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function carregar() {
    return fetch(BASE + "data/cases.json?v=" + Date.now().toString().slice(0, -5)).then(function (r) { return r.json(); });
  }

  function card(c) {
    var linha1 = c.cliente || c.titulo, linha2 = c.cliente && c.titulo ? c.titulo : "";
    var tags = [c.categoria].concat(c.nicho && c.nicho !== c.categoria ? [c.nicho] : []).join(" · ");
    var b = document.createElement("button");
    b.type = "button";
    b.className = "card " + c.orientacao;
    b.dataset.id = c.id;
    b.setAttribute("aria-label", (c.imagem ? "Ver " : "Assistir ") + (linha1 ? linha1 + (linha2 ? " — " + linha2 : "") : tags));
    b.innerHTML =
      '<div class="card-thumb"><img src="' + esc(src(c.thumb)) + '" alt="" loading="lazy" decoding="async" onerror="this.style.visibility=\'hidden\'">' +
      (c.imagem ? "" : '<span class="card-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>') + "</div>" +
      '<div class="card-meta">' +
      (linha1 ? '<div class="card-title">' + esc(linha1) + "</div>" : "") +
      (linha2 ? '<div class="card-sub">' + esc(linha2) + "</div>" : "") +
      '<span class="card-tag">' + esc(tags) + "</span></div>";
    b.addEventListener("click", function () { abrir(c); });
    return b;
  }

  var modal, box, titulo, ultimoFoco;
  function montarModal() {
    modal = document.createElement("div");
    modal.className = "modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = '<div class="modal-title"></div><button class="modal-close" type="button" aria-label="Fechar">✕</button><div class="modal-box"></div>';
    document.body.appendChild(modal);
    box = modal.querySelector(".modal-box");
    titulo = modal.querySelector(".modal-title");
    modal.querySelector(".modal-close").addEventListener("click", fechar);
    modal.addEventListener("click", function (e) { if (e.target === modal) fechar(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal.classList.contains("open")) fechar(); });
  }
  function abrir(c) {
    if (!modal) montarModal();
    ultimoFoco = document.activeElement;
    box.className = "modal-box " + c.orientacao;
    box.innerHTML = c.imagem
      ? '<img src="' + esc(src(c.imagem)) + '" alt="' + esc(c.titulo || "") + '">'
      : c.video
      ? '<video src="' + esc(src(c.video)) + '" controls autoplay playsinline preload="metadata"></video>'
      : '<iframe src="https://drive.google.com/file/d/' + encodeURIComponent(c.drive_id) +
        '/preview" allow="autoplay; fullscreen" allowfullscreen title="Vídeo"></iframe>';
    titulo.textContent = [c.cliente, c.titulo].filter(Boolean).join(" — ") || c.categoria;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    modal.querySelector(".modal-close").focus();
  }
  function fechar() {
    modal.classList.remove("open");
    box.innerHTML = "";
    document.body.style.overflow = "";
    if (ultimoFoco) ultimoFoco.focus();
  }

  window.Cases = { carregar: carregar, card: card, abrir: abrir, src: src };
})();
