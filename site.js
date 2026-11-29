/* Site de estudos da P3 — interacoes: pop-up de variavel, caminho algebrico,
   passos do testinho, sequencias de figuras e lightbox. Sem dependencias
   alem do MathJax 3 (carregado pela pagina). */
(function () {
  'use strict';

  var VERBETES = window.VERBETES || {};
  var popup, ativos = [];

  function idDaVariavel(el) {
    var m = /(?:^|\s)vx-(\d+)(?:\s|$)/.exec(el.getAttribute('class') || '');
    return m ? m[1] : null;
  }

  function acharVariavel(alvo) {
    var el = alvo;
    while (el && el !== document.body) {
      if (el.getAttribute && idDaVariavel(el) !== null) return el;
      el = el.parentNode;
    }
    return null;
  }

  function texto(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function fecharPopup() {
    if (!popup) return;
    popup.hidden = true;
    ativos.forEach(function (e) { e.classList.remove('ativo'); });
    ativos = [];
  }

  function abrirPopup(el) {
    var id = idDaVariavel(el);
    var v = VERBETES[id];
    if (!v) return;
    fecharPopup();
    // destaca todas as ocorrencias do mesmo simbolo na pagina
    document.querySelectorAll('.vx-' + id).forEach(function (e) {
      e.classList.add('ativo');
      ativos.push(e);
    });
    var origem = v.local ? 'variável auxiliar desta página' :
      'NOTACAO.md · contexto: ' + v.contexto;
    popup.innerHTML =
      '<button type="button" class="pv-fechar" aria-label="Fechar">×</button>' +
      '<div class="pv-simb">$' + texto(v.simbolo) + '$</div>' +
      '<div class="pv-signif">' + texto(v.significado) + '</div>' +
      '<div class="pv-meta"><b>Unidade:</b> ' + texto(v.unidade) +
      ' &nbsp;·&nbsp; <b>Origem:</b> ' + texto(v.definido) + '</div>' +
      (v.sinonimos && v.sinonimos !== '—' ?
        '<div class="pv-meta"><b>Também escrito (não usado aqui):</b> ' +
        texto(v.sinonimos) + '</div>' : '') +
      '<div class="pv-local">' + texto(origem) + '</div>';
    popup.hidden = false;
    if (window.MathJax && MathJax.typesetPromise) {
      MathJax.typesetPromise([popup]).catch(function () {});
    }
    popup.querySelector('.pv-fechar').addEventListener('click', fecharPopup);
  }

  function prepararVariaveis() {
    var els = document.querySelectorAll('mjx-container [class*="vx-"]');
    els.forEach(function (el) {
      var id = idDaVariavel(el);
      if (id === null) return;
      el.classList.add('vx-marca');
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      var v = VERBETES[id];
      if (v) el.setAttribute('aria-label', v.simbolo + ': ' + v.significado);
    });
  }

  // Formula inline mais larga que a coluna: vira linha propria, rolavel.
  // So da para medir o que esta visivel; por isso roda de novo a cada
  // passo aberto, quadro trocado ou mudanca de largura da tela.
  function marcarLargas(raiz) {
    (raiz || document).querySelectorAll(
      'mjx-container:not([display="true"])').forEach(function (c) {
      if (c.offsetParent === null && !c.getClientRects().length) return;
      c.classList.remove('larga');
      var p = c.parentElement;
      var lp = p.getBoundingClientRect().width;
      if (c.getBoundingClientRect().width > lp - 2) c.classList.add('larga');
    });
  }

  // ---------------------------------------------------------------- cliques
  function alternar(btn, corpo, abrir) {
    var aberto = abrir === undefined ? corpo.hidden : abrir;
    corpo.hidden = !aberto;
    btn.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    if (aberto) marcarLargas(corpo);
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    // 1. variavel dentro de formula
    var v = acharVariavel(t);
    if (v) {
      ev.preventDefault();
      ev.stopPropagation();
      abrirPopup(v);
      return;
    }
    if (popup && !popup.hidden && !popup.contains(t)) fecharPopup();

    // 2. equacao final -> caminho algebrico
    var fe = t.closest && t.closest('.final-eq');
    if (fe) {
      alternar(fe, document.getElementById(fe.getAttribute('aria-controls')));
      return;
    }
    // 3. botoes de passo / revela
    var pb = t.closest && t.closest('.passo-btn');
    if (pb) {
      alternar(pb, document.getElementById(pb.getAttribute('aria-controls')));
      return;
    }
    var todos = t.closest && t.closest('.passos-todos, .passos-nenhum');
    if (todos) {
      var abrir = todos.classList.contains('passos-todos');
      todos.closest('.passos').querySelectorAll('.passo-btn').forEach(
        function (b) {
          alternar(b, document.getElementById(b.getAttribute('aria-controls')),
                   abrir);
        });
      return;
    }
    // 4. sequencia de figuras
    var sc = t.closest && t.closest('.seq-ant, .seq-prox, .seq-ponto');
    if (sc) {
      var seq = sc.closest('.seq');
      var k = Number(seq.dataset.k || 0);
      if (sc.classList.contains('seq-ant')) k -= 1;
      else if (sc.classList.contains('seq-prox')) k += 1;
      else k = Number(sc.dataset.k);
      irPara(seq, k);
      return;
    }
    // 5. figura -> lightbox
    if (t.matches && t.matches('img.zoom')) {
      abrirLightbox(t.src, t.alt);
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { fecharPopup(); fecharLightbox(); return; }
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var t = ev.target;
    var v = t.classList && t.classList.contains('vx-marca') ? t : null;
    if (v) { ev.preventDefault(); abrirPopup(v); return; }
    if (t.classList && t.classList.contains('final-eq')) {
      ev.preventDefault();
      alternar(t, document.getElementById(t.getAttribute('aria-controls')));
    }
  });

  // ------------------------------------------------------------ sequencias
  function irPara(seq, k) {
    var quadros = seq.querySelectorAll('.quadro');
    var n = quadros.length;
    k = Math.max(0, Math.min(n - 1, k));
    seq.dataset.k = k;
    quadros.forEach(function (q, i) { q.hidden = i !== k; });
    seq.querySelectorAll('.seq-ponto').forEach(function (p, i) {
      p.classList.toggle('ativo', i === k);
      p.setAttribute('aria-current', i === k ? 'step' : 'false');
    });
    seq.querySelector('.seq-ant').disabled = k === 0;
    seq.querySelector('.seq-prox').disabled = k === n - 1;
    marcarLargas(quadros[k]);
  }

  function prepararSequencias() {
    document.querySelectorAll('.seq').forEach(function (seq) {
      irPara(seq, 0);
      var x0 = null;
      seq.addEventListener('touchstart', function (e) {
        x0 = e.touches[0].clientX;
      }, {passive: true});
      seq.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 50) {
          irPara(seq, Number(seq.dataset.k || 0) + (dx < 0 ? 1 : -1));
        }
      });
    });
  }

  // -------------------------------------------------------------- lightbox
  var lb;
  function abrirLightbox(src, alt) {
    lb.classList.remove('ampliado');
    var img = lb.querySelector('img');
    img.src = src;
    img.alt = alt || '';
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function fecharLightbox() {
    if (!lb || lb.hidden) return;
    lb.hidden = true;
    document.body.style.overflow = '';
  }

  function prepararLightbox() {
    lb = document.getElementById('lightbox');
    if (!lb) return;
    lb.querySelector('.lb-fechar').addEventListener('click', function (e) {
      e.stopPropagation();
      fecharLightbox();
    });
    lb.querySelector('img').addEventListener('click', function (e) {
      e.stopPropagation();
      lb.classList.toggle('ampliado');
    });
    lb.addEventListener('click', function (e) {
      if (e.target === lb || e.target.classList.contains('lb-area')) {
        fecharLightbox();
      }
    });
  }

  // ------------------------------------------------------------ inicio
  function depoisDoMathJax() {
    prepararVariaveis();
    marcarLargas();
  }
  window.P3 = {depoisDoMathJax: depoisDoMathJax};
  var tReajuste;
  window.addEventListener('resize', function () {
    clearTimeout(tReajuste);
    tReajuste = setTimeout(function () { marcarLargas(); }, 200);
  });

  document.addEventListener('DOMContentLoaded', function () {
    popup = document.getElementById('popup-var');
    prepararSequencias();
    prepararLightbox();
    // o MathJax pode ter terminado antes deste script (cache)
    if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
      MathJax.startup.promise.then(depoisDoMathJax);
    }
  });
})();
