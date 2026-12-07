/* Painel Gestão à Vista: desenha a página a partir de window.DADOS (dados.js).
   Sem bibliotecas externas e sem innerHTML com dados: tudo via textContent. */
(function () {
  "use strict";
  /* Impede que outro site mostre este painel dentro de um iframe (o GitHub Pages não envia X-Frame-Options). */
  if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.style.display = "none"; return; } }
  var D = window.DADOS || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "texto") n.textContent = attrs[k];
      else if (k === "classe") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function linkSeguro(url, texto) {
    if (!/^https:\/\//i.test(url || "")) return el("span", { texto: texto || url || "" });
    return el("a", { href: url, target: "_blank", rel: "noopener noreferrer nofollow", texto: texto || url });
  }
  var NOME_STATUS = { confirmado: "Confirmado", noticiado: "Noticiado", indicio: "Indício a apurar", nao: "Não encontrado" };
  function tag(status) { return el("span", { classe: "tag " + (status || "neutro"), texto: NOME_STATUS[status] || status }); }
  function fontes(lista) {
    if (!lista || !lista.length) return el("span");
    var f = el("span", { classe: "fonte" }, ["Fonte: "]);
    (lista || []).forEach(function (x, i) {
      if (i) f.appendChild(document.createTextNode(" · "));
      f.appendChild(linkSeguro(x.url, x.nome));
      if (x.data) f.appendChild(document.createTextNode(" (" + x.data + ")"));
    });
    return f;
  }
  var brl = function (v) { return typeof v === "number" ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : (v || "-"); };

  /* KPIs */
  function kpis(alvo, lista) {
    var box = $(alvo); if (!box) return;
    (lista || []).forEach(function (k) {
      var c = el("div", { classe: "cartao kpi " + (k.classe || "") }, [
        el("div", { classe: "rotulo", texto: k.rotulo }),
        el("div", { classe: "valor", texto: k.valor }),
        el("div", { classe: "sub", texto: k.sub || "" })
      ]);
      if (k.limite != null && k.atual != null) c.appendChild(medidor(k.atual, k.limite, k.unidade || "%"));
      if (k.status) c.appendChild(el("div", { classe: "kpi-tag" }, [tag(k.status)]));
      c.appendChild(fontes(k.fontes));
      box.appendChild(c);
    });
  }
  function medidor(atual, limite, un) {
    var pct = Math.max(0, Math.min(100, (atual / limite) * 80)); // limite fica em 80% do trilho
    var p = el("div", { classe: "ponteiro" }); p.style.left = "calc(" + pct + "% - 2px)";
    return el("div", { classe: "medidor", role: "img", "aria-label": "Atual " + atual + un + " de limite " + limite + un }, [
      el("div", { classe: "trilho" }, [p]),
      el("div", { classe: "escala" }, [el("span", { texto: "0" }), el("span", { texto: "limite " + limite + un })])
    ]);
  }

  /* Gráfico de barras em SVG (série no tempo + linha de limite) */
  var NS = "http://www.w3.org/2000/svg";
  function s(tag, a) { var n = document.createElementNS(NS, tag); for (var k in a) n.setAttribute(k, a[k]); return n; }
  function barras(alvo, cfg) {
    var box = $(alvo); if (!box || !cfg || !cfg.serie || !cfg.serie.length) { if (box) box.appendChild(el("p", { classe: "vazio", texto: "Dado ainda não obtido." })); return; }
    var W = 640, H = 260, m = { t: 20, r: 92, b: 34, l: 44 };
    var vals = cfg.serie.map(function (d) { return d.v; });
    var refs = [cfg.limite, cfg.minimo, cfg.alerta].filter(function (x) { return x != null; });
    var max = Math.max.apply(null, vals.concat(refs).concat([0])), min = Math.min.apply(null, vals.concat([0]));
    if (cfg.base != null) min = Math.min(min, cfg.base);
    var pad = (max - min) * 0.15 || 1; max += pad; if (min < 0) min -= pad;
    var svg = s("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": cfg.titulo || "gráfico" });
    var iw = W - m.l - m.r, ih = H - m.t - m.b, bw = iw / cfg.serie.length;
    var Y = function (v) { return m.t + ((max - v) / (max - min)) * ih; };
    for (var g = 0; g <= 4; g++) {
      var gv = min + ((max - min) * g) / 4, y = Y(gv);
      svg.appendChild(s("line", { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: "#E6EAEF" }));
      var tx = s("text", { x: m.l - 6, y: y + 4, "text-anchor": "end" }); tx.textContent = Math.round(gv); svg.appendChild(tx);
    }
    svg.appendChild(s("line", { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), stroke: "#8A95A3" }));
    cfg.serie.forEach(function (d, i) {
      var x = m.l + i * bw + bw * 0.18, w = bw * 0.64, y0 = Y(Math.max(d.v, 0)), h = Math.abs(Y(d.v) - Y(0));
      var cor = d.v < 0 ? "#B85C5C" : (cfg.limite != null && d.v > cfg.limite ? "#B85C5C" : (cfg.alerta != null && d.v >= cfg.alerta ? "#C9A44A" : "#5E84AD"));
      if (cfg.minimo != null) cor = d.v < cfg.minimo ? "#B85C5C" : "#6F9A80";
      if (d.cor) cor = d.cor;
      var r = s("rect", { x: x, y: y0, width: w, height: Math.max(h, 1), rx: 3, fill: cor });
      var ti = s("title", {}); ti.textContent = d.r + ": " + d.v.toLocaleString("pt-BR") + (cfg.un || ""); r.appendChild(ti); svg.appendChild(r);
      var vy = d.v < 0 ? Y(d.v) + 14 : Y(d.v) - 5;
      var vt = s("text", { x: x + w / 2, y: vy, "text-anchor": "middle", "class": "rot" }); vt.textContent = d.v.toLocaleString("pt-BR") + (cfg.un || ""); svg.appendChild(vt);
      var lt = s("text", { x: x + w / 2, y: H - 12, "text-anchor": "middle" }); lt.textContent = d.r; svg.appendChild(lt);
    });
    [["limite", "#A32626", "limite legal"], ["minimo", "#2E5E45", "mínimo legal"], ["alerta", "#8A6A12", "alerta"]].forEach(function (L) {
      if (cfg[L[0]] == null) return;
      var y = Y(cfg[L[0]]);
      svg.appendChild(s("line", { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: L[1], "stroke-dasharray": "6 4", "stroke-width": 2 }));
      var t = s("text", { x: W - m.r + 6, y: y + 4, "text-anchor": "start", fill: L[1] }); t.style.fill = L[1]; t.textContent = L[2].split(" ")[0] + " " + String(cfg[L[0]]).replace(".", ",") + (cfg.un || ""); svg.appendChild(t);
    });
    box.appendChild(svg);
    if (cfg.fontes) box.appendChild(fontes(cfg.fontes));
  }

  /* Fichas de achados por seção: cartão enxuto, detalhes num "ver mais" */
  function fonteCurta(lista) {
    if (!lista || !lista.length) return null;
    var f = el("span", { classe: "fonte" }, ["Fonte: ", linkSeguro(lista[0].url, lista[0].nome)]);
    if (lista.length > 1) f.appendChild(document.createTextNode(" + " + (lista.length - 1) + (lista.length > 2 ? " fontes" : " fonte")));
    return f;
  }
  function placar(box, lista) {
    var sec = box.closest("section"); if (!sec || !lista.length) return;
    var h = sec.querySelector("h2"); if (!h) return;
    var cont = {}; lista.forEach(function (a) { cont[a.status] = (cont[a.status] || 0) + 1; });
    var p = el("div", { classe: "placar", "aria-label": "Quantos itens por etiqueta" });
    ["confirmado", "noticiado", "indicio"].forEach(function (k) {
      if (cont[k]) p.appendChild(el("span", { classe: "ponto " + k }, [el("b", { texto: String(cont[k]) }), " " + (NOME_STATUS[k] || k).toLowerCase()]));
    });
    h.insertAdjacentElement("afterend", p);
  }
  function fichas(alvo, secao) {
    var box = $(alvo); if (!box) return;
    var lista = (D.achados || []).filter(function (a) { return a.secao === secao; });
    if (!lista.length) { box.appendChild(el("p", { classe: "vazio", texto: "Nenhum achado documentado nesta área até a data da consulta." })); return; }
    box.classList.add("fichas");
    placar(box, lista);
    lista.forEach(function (a) {
      var f = el("article", { classe: "ficha " + a.status, id: a.id || null });
      f.appendChild(el("div", { classe: "meta" }, [tag(a.status), a.data ? el("span", { classe: "quando", texto: a.data }) : null]));
      f.appendChild(el("h3", { texto: a.titulo }));
      if (a.valor) f.appendChild(el("div", { classe: "valor-ficha", texto: a.valor }));
      var paras = (Array.isArray(a.resumo) ? a.resumo : [a.resumo]).filter(Boolean);
      if (paras[0]) f.appendChild(el("p", { texto: paras[0] }));
      f.appendChild(fonteCurta(a.fontes));
      var temMais = paras.length > 1 || a.lei || a.fase || (a.consequencias && a.consequencias.length) || (a.fontes && a.fontes.length > 1);
      if (temMais) {
        var d = el("details", { classe: "mais" }, [el("summary", { texto: "Ver detalhes e todas as fontes" })]);
        if (a.fase) d.appendChild(el("p", {}, [el("strong", { texto: "Fase: " }), a.fase]));
        paras.slice(1).forEach(function (p) { d.appendChild(el("p", { texto: p })); });
        if (a.lei) d.appendChild(el("div", { classe: "lei" }, [el("strong", { texto: "O que a lei diz: " }), a.lei]));
        if (a.consequencias && a.consequencias.length) {
          var c = el("div", { classe: "consequencia" });
          a.consequencias.forEach(function (x) { c.appendChild(el("span", { classe: "tag neutro", texto: "Se comprovado: " + x })); });
          d.appendChild(c);
        }
        d.appendChild(fontes(a.fontes));
        f.appendChild(d);
      }
      box.appendChild(f);
    });
  }


  /* Contador: valor oficial até o último RREO + estimativa pela média diária do ano */
  function contador() {
    var C = D.contador, box = $("#contador"); if (!C || !box) return;
    var t0 = Date.parse(C.inicio), t1 = Date.parse(C.ate), tf = Date.parse(C.fim);
    var dias = (t1 - t0) / 864e5;
    var vr = C.receita / (t1 - t0), vd = C.despesa / (t1 - t0);
    var nr = $("#cont-receita"), nd = $("#cont-despesa"), ns = $("#cont-saldo");
    var fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
    function tick() {
      var agora = Math.min(Date.now(), tf), dt = Math.max(0, agora - t1);
      var r = C.receita + vr * dt, d = C.despesa + vd * dt;
      nr.textContent = fmt.format(r); nd.textContent = fmt.format(d);
      ns.textContent = (r >= d ? "Sobra estimada: " : "Falta estimada: ") + fmt.format(Math.abs(r - d));
    }
    tick();
    var lento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setInterval(tick, lento ? 1000 : 80);
    $("#cont-dia-r").textContent = fmt.format(C.receita / dias).replace(/,\d\d$/, "");
    $("#cont-dia-d").textContent = fmt.format(C.despesa / dias).replace(/,\d\d$/, "");
    var f = $("#cont-fonte"); f.appendChild(linkSeguro(C.fonte.url, C.fonte.nome));
  }


  /* Mapa estático de obras paradas: imagem do OpenStreetMap + marcadores clicáveis */
  function mapaObras() {
    var M = D.mapaObras, box = $("#mapa-obras"); if (!M || !box) return;
    var area = el("div", { classe: "mapa-area" });
    area.style.aspectRatio = M.largura + " / " + M.altura;
    area.appendChild(el("img", { src: M.imagem, alt: "Mapa da área urbana de Campo Grande com as obras paradas marcadas", loading: "lazy", width: String(M.largura), height: String(M.altura) }));
    var painel = el("div", { classe: "mapa-painel", "aria-live": "polite" }, [el("p", { classe: "vazio", texto: "Toque num ponto do mapa para ver a obra." })]);
    var ativo = null;
    M.pontos.forEach(function (p) {
      var tipos = p.itens.map(function (i) { return i.tipo; });
      var cls = tipos.indexOf("par") > -1 ? "par" : (tipos.indexOf("res") > -1 ? "res" : "fed");
      var b = el("button", { type: "button", classe: "marcador " + cls, "aria-label": p.itens.length + " obra(s): " + p.itens[0].obra, texto: p.itens.length > 1 ? String(p.itens.length) : "" });
      b.style.left = p.x + "%"; b.style.top = p.y + "%";
      b.addEventListener("click", function () {
        if (ativo) ativo.classList.remove("ativo"); ativo = b; b.classList.add("ativo");
        painel.textContent = "";
        p.itens.forEach(function (i) {
          painel.appendChild(el("div", { classe: "mapa-item " + i.tipo }, [
            el("strong", { texto: i.obra }),
            el("div", { classe: "mapa-meta", texto: i.situacao + (i.valor ? " · " + brl(i.valor) : "") }),
            el("div", { classe: "mapa-meta", texto: i.prazo || "" })
          ]));
        });
      });
      area.appendChild(b);
    });
    box.appendChild(area);
    box.appendChild(painel);
    var leg = $("#mapa-legenda"); if (leg) leg.textContent = M.fora + " obras ficaram fora do mapa: pontes e campo em área rural, endereço não informado ou bairro não localizado. Elas estão na lista abaixo.";
  }

  /* Tabela com busca */
  function tabela(alvo, linhas, colunas, buscaSel) {
    var box = $(alvo); if (!box) return;
    if (!linhas || !linhas.length) { box.appendChild(el("p", { classe: "vazio", texto: "Dado ainda não obtido." })); return; }
    var tb = el("tbody");
    var t = el("table", {}, [el("thead", {}, [el("tr", {}, colunas.map(function (c) { return el("th", { texto: c.t, scope: "col" }); }))]), tb]);
    box.appendChild(el("div", { classe: "tabela-wrap" }, [t]));
    function desenha(filtro) {
      tb.textContent = "";
      linhas.filter(function (l) { return !filtro || JSON.stringify(l).toLowerCase().indexOf(filtro) > -1; }).forEach(function (l) {
        tb.appendChild(el("tr", {}, colunas.map(function (c) {
          var v = l[c.k];
          var td;
          if (c.tipo === "brl") td = el("td", { classe: "num", texto: brl(v) });
          else if (c.tipo === "status") td = el("td", {}, [tag(v)]);
          else if (c.tipo === "link") td = el("td", {}, [linkSeguro(v, "abrir")]);
          else if (c.tipo === "pessoa") {
            var av = (l.foto && /^imagens\/perfis\/[a-z0-9-]+\.jpg$/.test(l.foto))
              ? el("img", { src: l.foto, alt: "", width: "44", height: "44", loading: "lazy", classe: "avatar" })
              : el("span", { classe: "avatar iniciais", "aria-hidden": "true", texto: String(v || "").split(" ").filter(function (w) { return w.length > 2; }).map(function (w) { return w[0]; }).slice(0, 2).join("") });
            td = el("td", {}, [el("span", { classe: "pessoa" }, [av, el("span", { texto: String(v || "") })])]);
          }
          else td = el("td", { texto: v == null ? "-" : String(v) });
          td.setAttribute("data-label", c.t);
          return td;
        })));
      });
    }
    desenha("");
    var b = buscaSel && $(buscaSel);
    if (b) b.addEventListener("input", function () { desenha(b.value.trim().toLowerCase()); });
  }

  /* Linha do tempo: os 8 primeiros à vista, o resto num "ver toda" */
  function tempo(alvo) {
    var box = $(alvo); if (!box) return;
    var resto = null;
    (D.tempo || []).forEach(function (t, i) {
      var item = el("div", { classe: "item " + (t.status || "") }, [
        el("div", { classe: "data", texto: t.data }),
        el("div", { classe: "fato" }, [el("strong", { texto: t.fato }), " ", tag(t.status)]),
        t.detalhe ? el("p", { texto: t.detalhe }) : null,
        fontes(t.fontes)
      ]);
      if (i < 8) { box.appendChild(item); return; }
      if (!resto) { resto = el("details", { classe: "mais tempo-resto" }, [el("summary", { texto: "Ver a linha do tempo inteira (" + D.tempo.length + " fatos)" })]); }
      resto.appendChild(item);
    });
    if (resto) box.appendChild(resto);
  }

  /* Quadro da lei: conduta e pena à vista, resto no "ver mais" */
  function leis(alvo) {
    var box = $(alvo); if (!box) return;
    (D.leis || []).forEach(function (l) {
      box.appendChild(el("article", { classe: "ficha lei-card " + (l.prisao ? "indicio" : l.inelegivel ? "noticiado" : "confirmado") }, [
        el("div", { classe: "meta" }, [
          l.prisao ? el("span", { classe: "tag indicio", texto: "Prisão" }) : null,
          l.inelegivel ? el("span", { classe: "tag noticiado", texto: "Inelegibilidade" }) : null,
          el("span", { classe: "quando", texto: l.tipo })
        ]),
        el("h3", { texto: l.conduta }),
        el("p", { classe: "pena" }, [l.pena]),
        el("details", { classe: "mais" }, [
          el("summary", { texto: "Lei, quem julga e inelegibilidade" }),
          el("p", {}, [el("strong", { texto: "Lei: " }), l.norma]),
          el("p", {}, [el("strong", { texto: "Quem julga: " }), l.quem_julga]),
          el("p", {}, [el("strong", { texto: "Inelegibilidade: " }), l.inelegibilidade]),
          fontes([{ nome: "texto da lei", url: l.link }])
        ])
      ]));
    });
  }

  /* Menu: destaca a seção visível */
  function menu() {
    var links = [].slice.call(document.querySelectorAll("nav.menu a"));
    var bt = $(".abre-menu"), nav = $("#menu");
    if (bt && nav) {
      var fecha = function () { nav.classList.remove("aberto"); bt.setAttribute("aria-expanded", "false"); };
      bt.addEventListener("click", function () { var ab = nav.classList.toggle("aberto"); bt.setAttribute("aria-expanded", ab ? "true" : "false"); });
      links.forEach(function (a) { a.addEventListener("click", fecha); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") fecha(); });
      document.addEventListener("click", function (e) { if (!nav.contains(e.target) && !bt.contains(e.target)) fecha(); });
    }
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("ativo", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { io.observe(s); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-atualizado]").forEach(function (n) { n.textContent = D.atualizado || ""; });
    kpis("#kpis-resumo", D.kpisResumo);
    kpis("#kpis-contas", D.kpisContas);
    (D.graficos || []).forEach(function (g) { barras("#" + g.alvo, g); });
    ["contas", "pedaladas", "divida", "tce", "licitacoes", "obras", "folha", "nepotismo", "processos", "outrolado"].forEach(function (s) { fichas("#fichas-" + s, s); });
    var la = $("#links-agir");
    if (la) (D.linksAgir || []).forEach(function (l) {
      la.appendChild(el("div", { classe: "cartao" }, [el("h3", { texto: l.nome }), el("p", { texto: l.para }), linkSeguro(l.url, "Abrir canal oficial")]));
    });
    var pd = $("#pendencias");
    if (pd) (D.pendencias || []).forEach(function (p) { pd.appendChild(el("li", { texto: p })); });
    tabela("#tabela-capag", D.capag, [{ k: "ano", t: "Ano-base" }, { k: "nota", t: "Nota CAPAG" }, { k: "endividamento", t: "Endividamento" }, { k: "poupanca", t: "Poupança corrente" }, { k: "liquidez", t: "Liquidez" }, { k: "fonte", t: "Fonte", tipo: "link" }]);
    tabela("#tabela-salarios", D.salarios, [{ k: "nome", t: "Nome", tipo: "pessoa" }, { k: "p2025", t: "Pago em 2025", tipo: "brl" }, { k: "p2026", t: "Pago em 2026", tipo: "brl" }, { k: "empenhado", t: "Reservado (empenhado)", tipo: "brl" }, { k: "fonte", t: "Fonte", tipo: "link" }], "#busca-salarios");
    contador();
    mapaObras();
    kpis("#kpis-obras", D.kpisObras);
    tabela("#tabela-obras", D.obras, [{ k: "obra", t: "Obra" }, { k: "area", t: "Área" }, { k: "situacao", t: "Situação no portal" }, { k: "prazo", t: "Contrato (início → fim)" }, { k: "valor", t: "Valor do contrato", tipo: "brl" }, { k: "status", t: "Origem", tipo: "status" }, { k: "fonte", t: "Fonte", tipo: "link" }], "#busca-obras");
    tabela("#tabela-contratos", D.contratos, [{ k: "objeto", t: "Objeto" }, { k: "empresa", t: "Empresa" }, { k: "valor", t: "Valor", tipo: "brl" }, { k: "data", t: "Data" }, { k: "problema", t: "Ponto de atenção" }, { k: "status", t: "Situação", tipo: "status" }, { k: "fonte", t: "Fonte", tipo: "link" }], "#busca-contratos");
    var A = D.acoes || [];
    var neg = A.filter(function (a) { return /^Negada/.test(a.liminar); }).length;
    var con = A.filter(function (a) { return /^Concedida/.test(a.liminar); }).length;
    var fonteTJ = [{ nome: "Consulta pública do e-SAJ, TJMS", url: "https://esaj.tjms.jus.br/cpopg5/open.do", data: "06/12/2026" }];
    kpis("#kpis-acoes", [
      { rotulo: "Ações populares", valor: String(A.length), sub: A.filter(function (a) { return a.status === "confirmado"; }).length + " conferidas no sistema do TJMS e " + A.filter(function (a) { return a.status !== "confirmado"; }).length + " noticiadas pela imprensa", classe: "ouro", fontes: fonteTJ },
      { rotulo: "Liminares concedidas", valor: String(con), sub: "suspensão do aumento do salário (2023) e intervenção no Consórcio Guaicurus (2025)", classe: "medio", fontes: fonteTJ },
      { rotulo: "Liminares negadas", valor: String(neg), sub: "o juiz não viu urgência para suspender o ato", classe: "bom", fontes: fonteTJ },
      { rotulo: "Condenações da prefeita", valor: "0", sub: "nenhuma ação popular terminou com condenação até 06/12/2026", classe: "bom", fontes: fonteTJ }
    ]);
    tabela("#tabela-acoes", A, [{ k: "data", t: "Entrada" }, { k: "tema", t: "Do que trata" }, { k: "autor", t: "Quem entrou" }, { k: "liminar", t: "Liminar" }, { k: "situacao", t: "Situação hoje" }, { k: "processo", t: "Processo" }, { k: "status", t: "Origem", tipo: "status" }, { k: "fonte", t: "Fonte", tipo: "link" }], "#busca-acoes");
    var P = D.acps || [];
    var fonteImp = [{ nome: "Campo Grande News, Correio do Estado, A Crítica, O Jacaré", url: "https://www.campograndenews.com.br/cidades/capital/consorcio-e-prefeitura-travam-ao-menos-13-brigas-judiciais-sobre-transporte", data: "2023-2026" }];
    kpis("#kpis-acps", [
      { rotulo: "Ações civis públicas", valor: String(P.length), sub: "contra a prefeitura, quase todas do Ministério Público", classe: "ouro", fontes: fonteImp },
      { rotulo: "Na área da saúde", valor: String(P.filter(function (a) { return a.area === "Saúde"; }).length), sub: "filas, postos de saúde e remédios", classe: "ruim", fontes: fonteImp },
      { rotulo: "Condenação mantida no TJMS", valor: "1", sub: "11 postos de saúde: 180 dias para regularizar, com multa", classe: "ruim", fontes: [{ nome: "A Crítica, 04/11/2026", url: "https://acritica.net/saude/justica-mantem-condenacao-da-prefeitura-por-falhas-em-11-unidades-de-saude-de-campo-grande/" }] },
      { rotulo: "Improbidade contra a prefeita", valor: "0", sub: "nenhuma ação encontrada; há um inquérito civil sob sigilo", classe: "bom", fontes: [{ nome: "Correio do Estado, 17/10/2026", url: "https://correiodoestado.com.br/cidades/mpms-inquerito-civil-adriane-lopes-iptu/474946/" }] }
    ]);
    tabela("#tabela-acps", P, [{ k: "area", t: "Área" }, { k: "tema", t: "Do que trata" }, { k: "autor", t: "Quem entrou" }, { k: "data", t: "Entrada" }, { k: "decisao", t: "Última decisão divulgada" }, { k: "status", t: "Origem", tipo: "status" }, { k: "fonte", t: "Fonte", tipo: "link" }], "#busca-acps");
    var na = $("#nota-acoes"); if (na && D.acoesNota) na.textContent = D.acoesNota;
    tempo("#linha-tempo");
    leis("#quadro-leis");
    menu();
  });
})();
