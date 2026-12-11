/* Le data/cases.json (fonte unica), monta os cards e abre o player (Bunny Stream ou Drive) num modal.
   Preview no card (so pecas no Bunny): MP4 360p mudo em loop, toca com o mouse em cima (desktop)
   ou quando o card esta quase todo na tela (celular). Nada baixa antes disso (preload="none").
   O clique abre o player completo, com som. */
(function () {
  var BASE = document.documentElement.dataset.base || "./";
  // Bunny Stream: ID da biblioteca (painel Bunny > Stream > biblioteca > API).
  // Vazio = tudo continua tocando pelo Google Drive.
  var BUNNY_LIBRARY = "821081";
  // Host da CDN da biblioteca (aba API > "nome do host da CDN"): de onde saem os previews em MP4.
  var BUNNY_CDN = "vz-9ee6cf07-17f.b-cdn.net";
  var PREVIEW = "play_360p.mp4";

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
    var bunny = c.stream && BUNNY_LIBRARY && BUNNY_CDN ? "https://" + BUNNY_CDN + "/" + encodeURIComponent(c.stream) + "/" : "";
    var reserva = bunny ? bunny + "thumbnail.jpg" : "";
    b.innerHTML =
      '<div class="card-thumb"><img src="' + esc(src(c.thumb)) + '" alt="" loading="lazy" decoding="async" ' +
      (reserva ? 'data-reserva="' + esc(reserva) + '" onerror="if(this.dataset.reserva){this.src=this.dataset.reserva;this.removeAttribute(\'data-reserva\')}else{this.style.visibility=\'hidden\'}">'
               : 'onerror="this.style.visibility=\'hidden\'">') +
      (bunny ? '<video class="card-video" muted loop playsinline preload="none" disablepictureinpicture aria-hidden="true" tabindex="-1" data-src="' +
               esc(bunny + PREVIEW) + '"></video>' : "") +
      (c.imagem ? "" : '<span class="card-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>') + "</div>" +
      '<div class="card-meta">' +
      (linha1 ? '<div class="card-title">' + esc(linha1) + "</div>" : "") +
      (linha2 ? '<div class="card-sub">' + esc(linha2) + "</div>" : "") +
      '<span class="card-tag">' + esc(tags) + "</span></div>";
    b.addEventListener("click", function () { abrir(c); });
    if (bunny) ligarPreview(b);
    return b;
  }

  /* ── Preview ao passar o mouse / ao rolar ── */
  var temHover = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var semMovimento = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var economia = navigator.connection && navigator.connection.saveData;
  var visiveis = null;

  function tocar(b) {
    var v = b.querySelector(".card-video");
    if (!v || (modal && modal.classList.contains("open"))) return;
    if (!v.getAttribute("src")) {
      v.src = v.dataset.src;
      v.addEventListener("playing", function () { b.classList.add("tocando"); });
    }
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  function parar(b) {
    var v = b.querySelector(".card-video");
    if (!v) return;
    v.pause();
    b.classList.remove("tocando");
  }
  function pararTodos() {
    document.querySelectorAll(".card.tocando, .card .card-video[src]").forEach(function (el) {
      parar(el.closest ? el.closest(".card") || el : el);
    });
  }

  function ligarPreview(b) {
    if (semMovimento) return;
    if (temHover) {
      b.addEventListener("mouseenter", function () { tocar(b); });
      b.addEventListener("mouseleave", function () { parar(b); });
      b.addEventListener("focus", function () { tocar(b); });
      b.addEventListener("blur", function () { parar(b); });
      return;
    }
    // celular/tablet: sem mouse, toca quando 75% do card esta na tela (fora do modo economia de dados)
    if (economia || !("IntersectionObserver" in window)) return;
    if (!visiveis) {
      visiveis = new IntersectionObserver(function (itens) {
        itens.forEach(function (it) { it.intersectionRatio >= 0.75 ? tocar(it.target) : parar(it.target); });
      }, { threshold: [0, 0.75] });
    }
    visiveis.observe(b);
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
    pararTodos();
    ultimoFoco = document.activeElement;
    box.className = "modal-box " + c.orientacao;
    box.innerHTML = c.imagem
      ? '<img src="' + esc(src(c.imagem)) + '" alt="' + esc(c.titulo || "") + '">'
      : c.video
      ? '<video src="' + esc(src(c.video)) + '" controls autoplay playsinline preload="metadata"></video>'
      : c.stream && BUNNY_LIBRARY
      ? '<iframe src="https://iframe.mediadelivery.net/embed/' + encodeURIComponent(BUNNY_LIBRARY) + "/" +
        encodeURIComponent(c.stream) + '?autoplay=true&preload=true" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Vídeo"></iframe>'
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
