/* Animacoes por atributo, sem bibliotecas: fade-up, counter, bar, draw, stagger, flip.
   Disparam uma vez com ~30% visivel. data-delay (ms) atrasa o disparo. */
(function () {
  var reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fmt = function (n, dec) {
    return n.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };

  function contar(el) {
    var alvo = parseFloat(el.dataset.to), dec = parseInt(el.dataset.decimals || "0", 10);
    var ini = parseFloat(el.dataset.from || "0"), pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    var dur = parseInt(el.dataset.duration || "1300", 10);
    if (reduz) { el.textContent = pre + fmt(alvo, dec) + suf; return; }
    var t0 = null;
    function passo(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + fmt(ini + (alvo - ini) * e, dec) + suf;
      if (p < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }

  function preparar(el) {
    var tipo = el.dataset.anim;
    if (tipo === "stagger") {
      var passoMs = parseInt(el.dataset.step || "100", 10);
      Array.prototype.forEach.call(el.children, function (c, i) { c.style.setProperty("--d", i * passoMs + "ms"); });
    }
    if (tipo === "counter") {
      var dec = parseInt(el.dataset.decimals || "0", 10);
      el.textContent = (el.dataset.prefix || "") + fmt(parseFloat(el.dataset.from || "0"), dec) + (el.dataset.suffix || "");
    }
  }

  function ativar(el) {
    var go = function () {
      el.classList.add("is-in");
      if (el.dataset.anim === "counter") contar(el);
    };
    var d = reduz ? 0 : parseInt(el.dataset.delay || "0", 10);
    d ? setTimeout(go, d) : go();
  }

  function iniciar(raiz) {
    var els = (raiz || document).querySelectorAll("[data-anim]:not([data-anim-ok])");
    els.forEach(function (el) { el.setAttribute("data-anim-ok", ""); preparar(el); });
    if (reduz || !("IntersectionObserver" in window)) { els.forEach(ativar); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        // ~30% visivel; elementos mais altos que a tela disparam quando o topo passa de 60% da altura
        var ok = en.isIntersecting && (en.intersectionRatio >= 0.3 || en.boundingClientRect.top < window.innerHeight * 0.6);
        if (ok) { io.unobserve(en.target); ativar(en.target); }
      });
    }, { threshold: [0, 0.1, 0.2, 0.3] });
    els.forEach(function (el) { io.observe(el); });
  }

  window.Anim = { iniciar: iniciar, reduz: reduz };
  document.addEventListener("DOMContentLoaded", function () { iniciar(); });

  // nav ganha fundo ao rolar
  document.addEventListener("DOMContentLoaded", function () {
    var nav = document.querySelector(".nav");
    if (!nav) return;
    var f = function () { nav.classList.toggle("scrolled", window.scrollY > 30); };
    window.addEventListener("scroll", f, { passive: true }); f();
  });
})();
