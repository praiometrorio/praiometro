// Praiômetro Rio — lógica do site (versão 2: cartões, selos, caminho do sol e sombra)
(function () {
  "use strict";

  const PRAIAS = window.PRAIAS;
  const REGIOES = window.REGIOES;
  const SOL = window.SOL;
  const FUSO = "America/Sao_Paulo";
  const OFFSET = "-03:00";                     // o Brasil não tem mais horário de verão
  const HORA_INI = 6, HORA_FIM = 20;           // janela de praia considerada (6h às 20h)
  const CACHE_CHAVE = "pm-previsao-v16";
  const CACHE_MIN = 10;                        // minutos que a previsão fica guardada (atualiza no máximo de 10 em 10)
  const RAIO_SOL = 1.3;                        // km: raio do arco do sol desenhado no mapa

  // ---------- utilidades ----------
  const $ = (s) => document.querySelector(s);
  const fmt = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  const media = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const pad = (n) => String(n).padStart(2, "0");
  const guarda = {
    ler(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
    gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const SEMANA_LONGA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const relogio = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false });
  const hm = (data) => relogio.format(data).replace(":", "h");
  const minutosDe = (txt) => (+txt.slice(0, 2)) * 60 + (+txt.slice(3, 5));
  const quando = (data, min) => new Date(`${data}T${pad(Math.floor(min / 60))}:${pad(min % 60)}:00${OFFSET}`);
  const textoMin = (min) => `${Math.floor(min / 60)}h${pad(min % 60)}`;

  // ---------- ícones ----------
  const svg = (corpo) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;
  const IC = {
    sol: svg('<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    // sol com nuvens (nov/2026): o sol inteiro e duas nuvens brancas embaixo = tem nuvem, mas o sol chega firme
    poucas: svg('<circle cx="11" cy="9.5" r="4"/><path d="M11 1.5v1.8M3 9.5h1.8M17.2 9.5H19M5.3 3.8l1.3 1.3M16.7 3.8l-1.3 1.3"/><path class="nv-branca" fill="#FFFFFF" stroke="#AEB9C4" d="M14 22h6.2a2.8 2.8 0 0 0 .3-5.6 4 4 0 0 0-7.6 1.2 2.2 2.2 0 0 0 1.1 4.4z"/><path class="nv-branca" fill="#FFFFFF" stroke="#AEB9C4" d="M2.6 21.2h5.2a2.1 2.1 0 0 0 .2-4.2 3 3 0 0 0-5.7.9 1.7 1.7 0 0 0 .3 3.3z"/>'),
    parcial: svg('<path d="M8 2.5v1.5M2.5 8H4M4.1 4.1l1 1M11.9 4.1l-1 1"/><path d="M5.2 10.5A3.5 3.5 0 0 1 11.3 6.6"/><path class="nv-cinza" fill="#D3DAE1" stroke="#7E8B98" d="M8 20h10a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 8 20z"/>'),
    noite: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
    nublado: svg('<path d="M7 19h11a4.5 4.5 0 0 0 .3-9A6 6 0 0 0 6.6 11.6 3.8 3.8 0 0 0 7 19z"/>'),
    chuva: svg('<path d="M7 15h11a4.5 4.5 0 0 0 .3-9A6 6 0 0 0 6.6 7.6 3.8 3.8 0 0 0 7 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>'),
    // tempestade (radar vê chuva forte em cima da praia agora): nuvem escura + raio amarelo
    raio: svg('<path class="nv-cinza" fill="#5F6B76" stroke="#3E4952" d="M7 14h11a4.5 4.5 0 0 0 .3-9A6 6 0 0 0 6.6 6.6 3.8 3.8 0 0 0 7 14z"/><path fill="#FFC21A" stroke="#C98A00" stroke-linejoin="round" d="M12.5 12.5l-3 5h3l-2 5.5 5.5-7h-3.2l2-3.5z"/>'),
    gota: svg('<path d="M12 3s5 5.5 5 9.5a5 5 0 0 1-10 0C7 8.5 12 3 12 3z"/><path d="M10 14a2 2 0 0 0 2 2"/>'),
    calmo: svg('<path d="M2 12h20M2 17h20"/>'),
    onda: svg('<path d="M2 12c2.5 0 2.5-3 5-3s2.5 3 5 3 2.5-3 5-3 2.5 3 5 3M2 18c2.5 0 2.5-3 5-3s2.5 3 5 3 2.5-3 5-3 2.5 3 5 3"/>'),
    termo: svg('<path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z"/>'),
    vento: svg('<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8"/>'),
    escudoOk: svg('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'),
    escudoX: svg('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M10 10l4 4M14 10l-4 4"/>'),
    escudo: svg('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M12 15h.01M12 8v4"/>'),
    prancha: svg('<path d="M18.5 3.5c2 2-1 9-5 13s-9 5.5-11 3.5 1.5-7 5.5-11 8.5-7.5 10.5-5.5z"/><path d="M6 18l12-12"/>'),
    porDoSol: svg('<path d="M17 18a5 5 0 0 0-10 0M2 18h20M12 4v5M4.2 10.2l1.4 1.4M19.8 10.2l-1.4 1.4"/>'),
    sombra: svg('<path d="M2 20l6-9 4 5 3-3 7 7z"/><path d="M16 4.5a2.5 2.5 0 1 0 0 .01"/>'),
    estrela: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    estrelaCheia: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
    compartilhar: svg('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
    metro: svg('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l-2-4M15 21l2-4"/><circle cx="9" cy="14" r=".6"/><circle cx="15" cy="14" r=".6"/>'),
    camera: svg('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
    relogio: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')
  };

  // ---------- leitura do tempo ----------
  // Cada hora vira um "estado": sol, parcial (entre nuvens), nublado ou chuva
  // horário de pico do UV: se o maior valor (como é mostrado, inteiro) dura várias horas seguidas, "das 10h às 13h"; se é uma hora só, "às 12h"
  function picoUvTxt(horas) {
    const c = horas.filter((y) => y.uv != null && y.uv > 0);
    if (!c.length) return null;
    const top = c.reduce((m, y) => (y.uv > m.uv ? y : m)), M = Math.round(top.uv);
    let ini = top.h, fim = top.h;
    const igual = (h) => { const y = horas.find((q) => q.h === h); return y && y.uv != null && Math.round(y.uv) === M; };
    while (igual(ini - 1)) ini--;
    while (igual(fim + 1)) fim++;
    return ini === fim ? `às ${ini}h` : `das ${ini}h às ${fim}h`;
  }
  const SOL_ATE = 40;   // nov/2026: padrão da meteorologia ("predominantemente ensolarado" até ~40% de céu coberto). 20–40% = ícone de poucas nuvens
  const NUBLADO_DE = 70; // 70% ou mais de céu coberto = nublado
  // ícone da hora: sol limpo, sol com poucas nuvens (nuvenzinha) ou sol entre nuvens (nuvem grande)
  const icHora = (y) => y.raio ? IC.raio : y.est === "sol" && (y.tot ?? 0) >= LIMPO_ATE ? IC.poucas : IC[y.est];
  // ícone do dia/praia (mapa, abas, listas): sol com nuvenzinha quando o sol é firme mas o céu não está limpo
  const icDia = (a) => a.ceu === "sol" && a.poucas ? IC.poucas : IC[a.ceu];
  // HOJE, de dia: o céu de AGORA (hora atual, com radar: chuva/tempestade na hora). Outros dias (ou de noite): o resumo do dia.
  const ceuAgora = (x, a) => {
    if (estado.dia === 0) { const hA = +relogio.format(new Date()).slice(0, 2), y = (x.horas || []).find((q) => q.h === hA);
      if (y && y.est !== "noite") return { ceu: y.est, ic: icHora(y), raio: !!y.raio, poucas: y.est === "sol" && (y.tot ?? 0) >= LIMPO_ATE }; }
    return { ceu: a.ceu, ic: icDia(a), raio: false, poucas: !!a.poucas };
  };
  const icAgora = (x, a) => { const c = ceuAgora(x, a); return `<span class="ic ${c.ceu}">${c.ic}</span>`; };
  // vento "de praia" (vento médio, km/h): calmo · ventinho · brisa · ventando · ventando muito · ventania
  const FAIXAS_VENTO = [
    { ate: 5, n: "Calmo", c: "#A8DDBE", frase: "sem vento, abafado no sol" },
    { ate: 10, n: "Ventinho", c: "#7CC99A", frase: "refresca sem atrapalhar" },
    { ate: 15, n: "Brisa", c: "#F2C12E", frase: "dá pra sentir, refresca bem" },
    { ate: 22, n: "Ventando", c: "#F08A3C", frase: "canga levanta, areia fina voando" },
    { ate: 30, n: "Ventando muito", c: "#D9534F", frase: "areia batendo na perna" },
    { ate: 999, n: "Ventania", c: "#8E3B8E", frase: "melhor não abrir guarda-sol" }];
  const faixaVento = (v) => FAIXAS_VENTO.find((f) => (v ?? 0) <= f.ate);
  // nov/2026: o que importa na areia é QUANTO SOL CHEGA, não só quanta nuvem tem. "sol" (fração do sol de céu limpo que chega,
  // mediana dos modelos, pela radiação direta): ≥ 70% = sol (com nuvens), 30–70% = sol vai e vem, < 30% = nublado.
  // Céu com menos de 20% de nuvem é sempre sol. Sem a radiação (hora observada, sol baixo), vale a regra antiga da nuvem.
  const SOL_FIRME = 70, SOL_FRACO = 30;
  // radiação direta de céu limpo (W/m², fórmula de Meinel) no meio da hora anterior (a radiação da Open-Meteo é a média da hora que passou).
  // Sol muito baixo (menos de 12°) dá conta instável: aí não usa.
  // altura do sol (graus) num instante
  const alturaSol = (lat, lon, d) => {
    const ano0 = Date.UTC(d.getUTCFullYear(), 0, 0), n = Math.floor((d - ano0) / 864e5), hUtc = d.getUTCHours() + d.getUTCMinutes() / 60, rad = Math.PI / 180;
    const dec = 23.44 * Math.sin(2 * Math.PI / 365 * (n - 81)) * rad, ha = 15 * (hUtc + lon / 15 - 12) * rad, la = lat * rad;
    return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / rad;
  };
  const dniLimpo = (lat, lon, ts) => {
    const d = new Date(Date.parse(ts + ":00-03:00") - 30 * 60000), ano0 = Date.UTC(d.getUTCFullYear(), 0, 0);
    const n = Math.floor((d - ano0) / 864e5), hUtc = d.getUTCHours() + d.getUTCMinutes() / 60, rad = Math.PI / 180;
    const dec = 23.44 * Math.sin(2 * Math.PI / 365 * (n - 81)) * rad, ha = 15 * (hUtc + lon / 15 - 12) * rad, la = lat * rad;
    const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / rad;
    if (el < 12) return null;
    return 1361 * Math.pow(0.7, Math.pow(1 / Math.sin(el * rad), 0.678));
  };
  const estadoHora = (chuva, nuvens, sol) => chuva >= 50 ? "chuva" : nuvens < LIMPO_ATE ? "sol"
    : sol != null ? (sol >= SOL_FIRME ? "sol" : sol >= SOL_FRACO ? "parcial" : "nublado")
    : nuvens >= NUBLADO_DE ? "nublado" : nuvens >= SOL_ATE ? "parcial" : "sol";

  // Maior sequência de horas seguidas (entre 6h e 20h) que satisfazem a condição
  // ponte (opcional): deixa passar UMA hora isolada que não satisfaz a condição, se a hora seguinte satisfaz
  // (ex.: 12h sol, 13h "vai e vem", 14h sol → não corta a faixa de sol no meio)
  function maiorSequencia(horas, cond, ponte) {
    let melhor = null, ini = null, usouPonte = false;
    const fim = (h) => { if (ini != null && (!melhor || h - ini > melhor.fim - melhor.ini)) melhor = { ini, fim: h }; ini = null; usouPonte = false; };
    for (let h = HORA_INI; h <= HORA_FIM; h++) {
      const x = horas.find((y) => y.h === h);
      if (x && cond(x)) { if (ini == null) ini = h; }
      else if (ponte && ini != null && !usouPonte && x && ponte(x)) {
        const prox = horas.find((y) => y.h === h + 1);
        if (prox && cond(prox) && h + 1 <= HORA_FIM) usouPonte = true; else fim(h);
      } else fim(h);
    }
    fim(HORA_FIM + 1);
    return melhor;
  }

  function analisar(x, p) {
    const dia = x.horas.filter((y) => y.h >= HORA_INI && y.h <= HORA_FIM);
    const conta = (e) => dia.filter((y) => y.est === e).length;
    const horasSol = conta("sol"), horasParcial = conta("parcial"), horasChuva = conta("chuva");
    const hAg = x.data === diaHoje() ? +relogio.format(new Date()).slice(0, 2) : -1;
    // a faixa de sol olha o dia todo (como antes); só não corta por 1 hora isolada de "vai e vem"
    const horasJan = x.horas;
    const janela = maiorSequencia(horasJan, (y) => y.est === "sol", (y) => y.est === "parcial" && !y.raio && (y.chuva || 0) < 50);
    // a faixa já começou (é agora) → "até as Xh"; senão "das Xh às Yh"
    const faixa = (j) => `das ${j.ini}h às ${j.fim}h`;
    // "céu limpo" só se o céu inteiro (até a nuvem alta, fininha) estiver quase sem nuvem; senão é "sol com poucas nuvens"
    const limpo = !!janela && x.horas.filter((y) => y.h >= janela.ini && y.h <= janela.fim).every((y) => (y.tot ?? y.nuvens) < LIMPO_ATE);
    const janelaParcial = maiorSequencia(horasJan, (y) => y.est === "sol" || y.est === "parcial");
    // v19.4: hoje, a pancada que já passou não entra mais na frase (às 11h o app ainda dizia "chance de pancada às 6h")
    const pancada = dia.find((y) => y.chuva >= 50 && y.h >= hAg);
    const nucleo = x.horas.filter((y) => y.h >= 9 && y.h <= 16);
    const n = (e) => nucleo.filter((y) => y.est === e).length;
    // chuva só à tarde depois de uma manhã de sol: não é "dia de chuva", é sol entre nuvens com chuva depois (o meio-termo)
    const manha = nucleo.filter((y) => y.h <= 12), chuvaNuc = nucleo.find((y) => y.est === "chuva");
    const chuvaTarde = n("chuva") >= 2 && chuvaNuc && chuvaNuc.h >= 13 && manha.filter((y) => y.est === "sol" || y.est === "parcial").length >= 3;
    const ceu = chuvaTarde ? "parcial" : n("chuva") >= 2 ? "chuva" : n("sol") >= 5 ? "sol" : n("sol") + n("parcial") >= 4 ? "parcial" : "nublado";
    const tam = (j) => j ? j.fim - j.ini : 0;
    // ondas: hoje, só das horas que ainda vêm (a manhã que já passou não conta)
    const horaO = +relogio.format(new Date()).slice(0, 2);
    const marFrente = x.hoje ? (x.marH || []).filter((y) => y.h >= horaO && y.o != null) : [];
    const o = marFrente.length ? Math.round(Math.max(...marFrente.map((y) => y.o)) * 10) / 10 : x.ondas;

    // mormaço no dia: 3+ horas do miolo (9h–16h) em que o satélite viu véu fino e liso
    const mormDia = nucleo.filter((y) => y.mormaco).length >= 3;
    // --- selos ---
    const selos = [];
    if (chuvaTarde) selos.push({ cls: "sol", ic: IC.parcial, t: "Sol de manhã", s: `Chuva a partir das ${chuvaNuc.h}h` });
    else if (ceu === "chuva") selos.push({ cls: "neutro", ic: IC.chuva, t: "Dia de chuva", s: pancada ? `Chuva a partir das ${pancada.h}h` : "Chuva em boa parte do dia" });
    else if (tam(janela) >= 2) selos.push({ cls: "sol", ic: limpo ? IC.sol : IC.poucas, t: tam(janela) >= 5 && limpo ? "Solzão" : "Sol", s: limpo ? `Céu limpo ${faixa(janela)}` : `Sol com nuvens ${faixa(janela)}` });
    else if (tam(janelaParcial) >= 2) selos.push({ cls: "sol", ic: IC.parcial, t: "Sol vai e vem", s: `Das ${janelaParcial.ini}h às ${janelaParcial.fim}h` });
    else if (mormDia) selos.push({ cls: "neutro", ic: IC.nublado, t: "Mormaço", s: "Nublado, mas queima: use protetor" });
    else selos.push({ cls: "neutro", ic: IC.nublado, t: "Céu fechado", s: "Sem sol firme hoje" });

    // UV: pico do dia (com o horário) e, se for hoje, o de agora
    const comUv = x.horas.filter((y) => y.uv != null);
    const pico = comUv.length ? comUv.reduce((m, y) => (y.uv > m.uv ? y : m)) : null;
    const uv = pico ? Math.round(pico.uv) : x.uv;
    const horaJa = +relogio.format(new Date()).slice(0, 2);
    const agoraUv = x.hoje ? comUv.find((y) => y.h === horaJa) : null;
    const uvTxt = (pico ? `Pico ${picoUvTxt(x.horas)}` : `UV ${uv}`) + (agoraUv ? ` · agora UV ${Math.round(agoraUv.uv)}` : "");
    // v18.6: textos curtos, que cabem inteiros no selo (o conselho completo está no relatório do selo e no gráfico do UV)
    const uvS = (dica) => agoraUv ? uvTxt : `${uvTxt} · ${dica}`;
    if (uv >= 11) selos.push({ cls: "bronze", ic: IC.gota, t: "UV extremo", s: uvS("evite o meio-dia") });
    else if (uv >= 8) selos.push({ cls: "bronze", ic: IC.gota, t: "Dia de bronze", s: uvS("use protetor") });
    else if (uv >= 3 && horasSol >= 3) selos.push({ cls: "bronze", ic: IC.gota, t: "Sol gostoso", s: uvS("use protetor") });
    else if (uv >= 3) selos.push({ cls: "bronze", ic: IC.gota, t: "UV moderado", s: uvS("queima mesmo nublado") });
    else selos.push({ cls: "neutro", ic: IC.gota, t: "UV baixo", s: "Pouco risco de queimar" });

    // ondas a partir do 4º dia: avisa que a previsão do mar ainda pode mudar bastante
    const longe = datas.indexOf(x.data) >= 3, incerta = longe ? " · pode mudar" : "";
    if (p.baia) selos.push({ cls: "mar", ic: IC.calmo, t: "Mar de baía", s: o != null ? `Calminho, ondas de até ${fmt(o)} m` : "Calminho" });
    else if (o == null) selos.push({ cls: "neutro", ic: IC.onda, t: "Mar", s: "Sem dado do mar agora" });
    else if (o < 0.6) selos.push({ cls: "mar", ic: IC.calmo, t: "Piscininha", s: `Mar liso, ondas de ${fmt(o)} m` + incerta });
    else if (o < 1.2) selos.push({ cls: "mar", ic: IC.onda, t: "Marolinha", s: longe ? `Ondas de ${fmt(o)} m · pode mudar` : `Ondas de ${fmt(o)} m, dá pra nadar` });
    else if (o < 2) selos.push({ cls: "mexido", ic: IC.onda, t: "Mar mexido", s: `Ondas de ${fmt(o)} m` + incerta });
    else selos.push({ cls: "ruim", ic: IC.onda, t: "Mar pesado", s: longe ? `Ondas de ${fmt(o)} m · pode mudar` : `Ondas de ${fmt(o)} m · correnteza` });

    if (x.agua == null) selos.push({ cls: "neutro", ic: IC.termo, t: "Água", s: "Sem dado da temperatura" });
    else if (x.agua < 19) selos.push({ cls: "frio", ic: IC.termo, t: "Água gelada", s: `~${fmt(x.agua)}°C` });
    else if (x.agua < 22) selos.push({ cls: "frio", ic: IC.termo, t: "Água fresquinha", s: `~${fmt(x.agua)}°C` });
    else if (x.agua < 24.5) selos.push({ cls: "quente", ic: IC.termo, t: "Água agradável", s: `~${fmt(x.agua)}°C` });
    else selos.push({ cls: "quente", ic: IC.termo, t: "Água quentinha", s: `~${fmt(x.agua)}°C, dá pra ficar de molho` });

    // No teste, os modelos previram vento ~3 km/h mais fraco que o real e quase nunca a ventania da tarde.
    // Por isso os limites aqui são mais baixos do que o vento "de verdade" que eles representam.
    // vento: hoje mostra o de agora e o mais forte que ainda vem; outros dias, o pico e a hora
    const horaV = +relogio.format(new Date()).slice(0, 2);
    const comV = x.horas.filter((y) => y.v != null && y.h >= 9 && y.h <= 17);
    const agoraV = x.hoje ? x.horas.find((y) => y.h === horaV && y.v != null) : null;
    const frente = x.hoje ? comV.filter((y) => y.h >= horaV) : comV;
    const picoV = (frente.length ? frente : comV).reduce((m, y) => (!m || y.v > m.v ? y : m), null);
    const ventoRef = picoV ? Math.max(picoV.v, agoraV ? agoraV.v : 0) : x.vento;
    const depois = picoV && agoraV && picoV.h > horaV + 1 && picoV.v - agoraV.v >= 5;
    const quandoV = depois ? ` às ${picoV.h}h` : "";
    const subV = agoraV ? (depois ? `${agoraV.v} agora, ${picoV.v} km/h às ${picoV.h}h` : `Agora ${agoraV.v} km/h`)
      : picoV ? `Até ${picoV.v} km/h${picoV.h ? ` (${picoV.h}h)` : ""}` : `${x.vento} km/h`;
    // faixas de vento "de praia" (nov/2026): na areia, 16 km/h já é "ventando"; a rajada vira aviso à parte
    const fv = faixaVento(ventoRef);
    const rajRef = Math.max(0, ...(frente.length ? frente : comV).map((y) => y.raj || 0));
    const avisoRaj = rajRef >= 35 ? `rajada forte ${rajRef}` : rajRef >= 25 ? `rajada ${rajRef}` : depois ? "" : fv.frase;
    selos.push({ cls: ventoRef <= 15 ? "neutro" : ventoRef <= 22 ? "mexido" : "ruim", ic: IC.vento, t: depois && ventoRef > 15 ? `${fv.n}${quandoV}` : fv.n, s: avisoRaj ? `${subV} · ${avisoRaj}` : subV });

    // água: o último boletim do INEA como ele é (própria ou imprópria), com a data
    const dataBol = x.aguaData ? x.aguaData.slice(8, 10) + "/" + x.aguaData.slice(5, 7) : null;
    const bol = dataBol ? `Último boletim INEA · ${dataBol}` : "Boletim do INEA";
    if (x.propria === true) selos.push({ cls: "ok", ic: IC.escudoOk, t: "Água própria", s: bol });
    else if (x.propria === false) selos.push({ cls: "ruim", ic: IC.escudoX, t: "Água imprópria", s: bol });
    else if (x.aguaTotal) selos.push({ cls: "sol", ic: IC.escudo, t: `Própria em ${x.aguaOk} de ${x.aguaTotal} pontos`, s: bol });
    else if (x.aguaVelha) { const v = x.aguaVelha, dv = v.data.slice(8, 10) + "/" + v.data.slice(5, 7);
      selos.push({ cls: "neutro", ic: IC.escudo, t: "Aguardando boletim do INEA", s: `Último: ${v.propria === true ? "própria" : v.propria === false ? "imprópria" : "parcial"} em ${dv}` }); }
    else selos.push({ cls: "neutro", ic: IC.escudo, t: "Água", s: "Sem boletim do INEA" });

    // (o quadradinho "Onda pra surfar" saiu: o cartão fica com 6, e o surfe tem a tela própria)

    // --- frase do dia ---
    let ceuTxt;
    if (chuvaTarde) ceuTxt = `Sol de manhã, chuva a partir das ${chuvaNuc.h}h`;
    else if (ceu === "chuva") ceuTxt = pancada ? `Dia de chuva, a partir das ${pancada.h}h` : "Dia de chuva";
    else if (tam(janela) >= 5 && limpo) ceuTxt = `Solzão ${faixa(janela)}`;
    // sol firme de manhã e depois sol vai e vem (2h ou mais) → "Sol com nuvens até as Xh, depois vai e vem"
    else if (tam(janela) >= 2 && !limpo && x.horas.filter((y) => y.h > janela.fim && y.h <= HORA_FIM && y.est === "parcial").length >= 2) ceuTxt = `Sol com nuvens até as ${janela.fim}h, depois vai e vem`;
    else if (tam(janela) >= 2 && !limpo) ceuTxt = `Sol com nuvens ${faixa(janela)}`;
    else if (tam(janela) >= 2) ceuTxt = `Sol ${faixa(janela)}`;
    else if (tam(janelaParcial) >= 2) ceuTxt = tam(janelaParcial) <= 3 && ceu === "nublado"
      ? `Sol só ${faixa(janelaParcial)}, depois fecha` : "Sol vai e vem";
    else ceuTxt = mormDia ? "Mormaço: nublado, mas queima" : "Céu fechado o dia todo";

    const resto = [];
    const marTxt = p.baia ? "mar calminho" : o == null ? null : o < 0.6 ? "mar piscininha" : o < 1.2 ? "mar tranquilo" : o < 2 ? "mar mexido" : "mar pesado";
    if (marTxt) resto.push(marTxt);
    if (ventoRef > 20) resto.push(depois ? `ventania a partir das ${picoV.h}h` : "ventania");
    else if (ventoRef > 15) resto.push(depois ? `vento aumentando lá pelas ${picoV.h}h` : "vento moderado");
    if (x.propria === true) resto.push("água própria");
    if (x.propria === false) resto.push("água imprópria");

    const tom = (horasSol >= 5 && x.vento <= 15 && (p.baia || o == null || o < 1.6) && x.chuvaMax < 40 && x.propria !== false) ? "bom"
      : ((horasSol <= 1 && (ceu === "nublado" || ceu === "chuva")) || (ceu === "chuva" && x.chuvaMax >= 70)) ? "ruim" : "medio";
    // frase curta: o céu, a chuva e só o que for muito importante (o resto está nos selos)
    const fecho = tom === "bom" ? " Dia de praia raiz!" : "";
    const chuvaTxt = ceu !== "chuva" && !chuvaTarde && pancada ? `, com chance de pancada de chuva às ${pancada.h}h` : "";
    // v19.10: a água imprópria não entra mais na frase do dia (em Ipanema e outras é quase sempre, e o pessoal vai mesmo assim);
    // ela continua no selo do INEA logo abaixo
    const alerta = ventoRef > 30 ? (depois ? ` Ventania a partir das ${picoV.h}h.` : " Ventania.") : ventoRef > 22 ? (depois ? ` Ventando muito a partir das ${picoV.h}h.` : " Ventando muito.") : "";
    const veredito = ceuTxt + chuvaTxt + "." + alerta + fecho;

    const resumo = [chuvaTarde ? "Sol de manhã, chuva à tarde" : ceu === "chuva" ? "Chuva" : tam(janela) >= 2 ? `Sol ${janela.ini}h–${janela.fim}h` : tam(janelaParcial) >= 2 ? "Sol vai e vem" : "Nublado", marTxt ? marTxt.replace("mar ", "") : null,
      ventoRef > 20 ? "ventania" : ventoRef > 15 ? "ventando" : null, x.propria === false ? "imprópria" : null].filter(Boolean).join(" · ");

    // ---- nota de 0 a 10 (ordena a lista "Praias hoje") ----
    // Céu (até 4): hora a hora com peso pelo horário de praia (9h–15h = 1; 8h e 16h = 0,6; 7h e 17h = 0,3);
    //   sol = 1, entre nuvens = 0,5, nublado = 0, chuva = -0,5.
    // Mar (até 2): onda na praia. Vento (até 1,5): o mais forte das 9h às 17h. Água INEA (até 2). Bônus: água do mar ≥ 22° (+0,5).
    const PESO_H = { 7: 0.3, 8: 0.6, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 0.6, 17: 0.3 }, VAL_EST = { sol: 1, parcial: 0.5, nublado: 0, chuva: -0.5, noite: 0 };
    const somaPeso = Object.values(PESO_H).reduce((a, b) => a + b, 0);
    const ptCeu = Math.max(0, 4 * x.horas.reduce((s, y) => s + (PESO_H[y.h] || 0) * (VAL_EST[y.est] ?? 0), 0) / somaPeso);
    const ptMar = p.baia ? 2 : o == null ? 1 : o <= 0.6 ? 2 : o <= 1.2 ? 1.5 : o <= 1.6 ? 1 : o <= 2 ? 0.5 : 0;
    const vRef = ventoRef ?? x.vento;
    const ptVento = vRef <= 10 ? 1.5 : vRef <= 15 ? 1 : vRef <= 20 ? 0.5 : 0;
    const ptAgua = x.propria === true ? 2 : x.propria === false ? 0 : x.aguaTotal ? 2 * x.aguaOk / x.aguaTotal : 1;
    const ptBonus = x.agua != null && x.agua >= 22 ? 0.5 : 0;
    const nota = Math.min(10, Math.round((ptCeu + ptMar + ptVento + ptAgua + ptBonus) * 10) / 10);
    const score = nota;
    selos.forEach((s, i) => { s.k = ["ceu", "uv", "mar", "agua", "vento", "inea", "surfe"][i]; });
    return { horasSol, janela, ceu, poucas: ceu === "sol" && !limpo, tom, selos, veredito, resumo, score, nota };
  }

  // ---------- cena desenhada (muda com o tempo do dia) ----------
  function cena(a, x, p) {
    // Só fica escuro quando é dia de chuva. Nublado sem chuva é cinza claro, calmo.
    const escura = a.ceu === "chuva";
    const cinza = a.ceu === "nublado";
    const ceuCor = { sol: "#BFE6F7", parcial: "#D4E6EF", nublado: "#B4BEC6", chuva: "#4B5862" }[a.ceu];
    const morro = escura ? "#33423A" : cinza ? "#566B5D" : "#2E6B4F", morro2 = escura ? "#2B3A33" : cinza ? "#4A5E51" : "#245A42";
    const mar = escura ? "#34505E" : cinza ? "#6C8C99" : p.baia ? "#3DA9C9" : "#1C9AC4";
    const espuma = escura ? "#A9BCC6" : cinza ? "#B5C7CF" : "#8FD6EC";
    const areia = escura ? "#A89C86" : cinza ? "#D8CDB7" : "#F3DFB8";
    const o = p.baia ? 0.3 : x.ondas == null ? 0.8 : x.ondas;
    let s = `<svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="230" fill="${ceuCor}"/>`;
    if (a.ceu === "sol") s += `<circle cx="330" cy="44" r="26" fill="#FFB627"/><g stroke="#FFB627" stroke-width="5" stroke-linecap="round"><path d="M330 8v-6M330 80v6M294 44h-6M366 44h6M305 19l-4-4M355 69l4 4M305 69l-4 4M355 19l4-4"/></g>`;
    // v19.27 sol com nuvens (opção E escolhida pelo Antônio): sol inteiro sozinho + 4 nuvens pequenas espalhadas
    if (a.ceu === "sol" && a.poucas) s += `<path transform="translate(14 22) scale(0.45)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.95"/><path transform="translate(120 54) scale(0.34)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.9"/><path transform="translate(196 14) scale(0.4)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.92"/><path transform="translate(250 70) scale(0.3)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.86"/>`;
    // v19.27 sol vai e vem (opção C): sol grande brilhando, nuvem passando na frente de um pedaço
    if (a.ceu === "parcial") s += `<circle cx="300" cy="50" r="32" fill="#FFB627"/><g stroke="#FFB627" stroke-width="5" stroke-linecap="round"><path d="M342 50L348 50M330 80L334 84M300 92L300 98M270 80L266 84M258 50L252 50M270 20L266 16M300 8L300 2M330 20L334 16"/></g><path transform="translate(230 58) scale(0.95)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.93"/><path transform="translate(330 34) scale(0.6)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.9"/><path transform="translate(36 40) scale(0.75)" d="M0 56h120a26 26 0 0 0 2-52 34 34 0 0 0-64-4 24 24 0 0 0-58 56z" fill="#FFFFFF" opacity="0.88"/>`;
    if (cinza) {
      s += `<path d="M-20 64h150a30 30 0 0 0 2-60 40 40 0 0 0-76-6 28 28 0 0 0-76 66z" fill="#D3DAE0"/><path d="M200 90h170a28 28 0 0 0 2-56 38 38 0 0 0-72-8 26 26 0 0 0-100 64z" fill="#C7CFD6"/><path d="M100 114h110a22 22 0 0 0 1-44 30 30 0 0 0-56-5 20 20 0 0 0-55 49z" fill="#DDE3E8"/>`;
    }
    if (escura) {
      const c = ["#45525B", "#3F4B54", "#38434B"];
      if (!a.raio) s += `<path d="M-20 64h150a30 30 0 0 0 2-60 40 40 0 0 0-76-6 28 28 0 0 0-76 66z" fill="${c[0]}"/><path d="M200 90h170a28 28 0 0 0 2-56 38 38 0 0 0-72-8 26 26 0 0 0-100 64z" fill="${c[1]}"/><path d="M100 114h110a22 22 0 0 0 1-44 30 30 0 0 0-56-5 20 20 0 0 0-55 49z" fill="${c[2]}"/>`;
    }
    // paisagem da praia: silhueta real dos morros vista da areia (calculada com o relevo por satélite)
    const longeCor = escura ? "#3D4A45" : cinza ? "#7D8E86" : "#6F9C8C";
    const perfil = (window.PAISAGENS || {})[p.id];
    const desenho = (window.SILHUETAS || {})[p.id];
    if (desenho) {
      const pedraCor = escura ? "#4A4744" : cinza ? "#8C8781" : "#A39282";
      desenho.camadas.forEach((c) => {
        const cor = c.pedra ? pedraCor : c.longe ? longeCor : morro;
        s += `<path d="M${c.pts.map((q) => q[0] + " " + q[1]).join(" L")} Z" fill="${cor}" stroke="${cor}" stroke-width="1.5" stroke-linejoin="round"${c.opac ? ` opacity="${c.opac}"` : ""}/>`;
      });
    } else if (perfil) {
      const pxGrau = 400 / perfil.fov;
      const maior = Math.max(...perfil.perto, ...perfil.longe, 0.1);
      const k = Math.min(Math.max(pxGrau * 2, 55 / maior), 80 / maior);
      const linha = (arr) => {
        const n = arr.length - 1;
        const suave = arr.map((v, i) => (arr[Math.max(0, i - 1)] + 2 * v + arr[Math.min(n, i + 1)]) / 4);
        return "M-2 142 " + suave.map((v, i) => `L${(i * 404 / n - 2).toFixed(1)} ${(142 - v * k).toFixed(1)}`).join(" ") + " L402 142 Z";
      };
      s += `<path d="${linha(perfil.longe)}" fill="${longeCor}"/><path d="${linha(perfil.perto)}" fill="${morro}"/>`;
    } else {
      s += `<path d="M0 142 C 26 122, 50 108, 74 114 C 92 118, 102 102, 124 98 C 146 95, 164 124, 192 142 Z" fill="${morro}"/>`;
    }
    // tempestade agora: raio saindo da nuvem, desenhado DEPOIS dos morros (sempre no céu, nunca atrás da montanha)
    if (a.raio) {
      // tempestade agora: nuvens carregadas no topo + dois raios (arte pronta em icons/tempestade-*.webp, 783x247)
      // animado: os raios piscam (cada um no seu ritmo) e o céu dá um clarão junto (css .tp-*)
      s += `<image class="tp-raio1" href="icons/tempestade-raio1.webp" x="0" y="0" width="400" height="126.2" preserveAspectRatio="none"/>` +
        `<image class="tp-raio2" href="icons/tempestade-raio2.webp" x="0" y="0" width="400" height="126.2" preserveAspectRatio="none"/>` +
        `<image href="icons/tempestade-nuvens.webp" x="0" y="0" width="400" height="126.2" preserveAspectRatio="none"/>` +
        `<rect class="tp-clarao" width="400" height="230" fill="#DCEBFF" opacity="0"/>`;
    }
    if (x.vento > 15) s += `<g stroke="${escura ? "#C9D3DA" : cinza ? "#9AAAB5" : "#FFFFFF"}" stroke-width="3.6" stroke-linecap="round" fill="none" opacity="0.75" transform="translate(292 98) scale(0.55) translate(-226 -80)"><path d="M236 100h70a10 10 0 1 0-10-10M256 116h90a10 10 0 1 1-10 10M226 132h50"/></g>`;   // v16.9: vento menor e mais discreto
    s += `<rect x="0" y="140" width="400" height="56" fill="${mar}"/>`;
    if (o < 0.6) s += `<path d="M0 154H400M30 170H130M210 176H330" stroke="${espuma}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
    else {
      const amp = o < 1.2 ? 5 : o < 2 ? 9 : 12, w = o < 1.2 ? 20 : 28;
      const onda = (y) => { let d = `M0 ${y}`; for (let xx = 0; xx < 400; xx += w) d += ` q ${w / 2} ${-amp} ${w} 0`; return d; };
      s += `<path d="${onda(156)}" stroke="${espuma}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="${onda(178)}" stroke="${espuma}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`;
    }
    s += `<rect x="0" y="192" width="400" height="38" fill="${areia}"/>`;
    if (desenho && desenho.barcos) {
      const casco = escura ? "#8A949B" : "#FFFFFF", vela = escura ? "#AEB7BD" : "#F6F3EC", mastro = escura ? "#6E7C85" : "#5A6B78";
      desenho.barcos.forEach(([bx, t]) => {
        const by = 152 + t * 4;
        s += `<g transform="translate(${bx},${by}) scale(${t})"><path d="M-12 0 L12 0 L8 5 L-8 5 Z" fill="${casco}"/><path d="M0 0 V-26" stroke="${mastro}" stroke-width="1.5"/><path d="M1 -24 L1 -2 L13 -2 Z" fill="${vela}"/><path d="M-1 -20 L-1 -2 L-9 -2 Z" fill="${vela}" opacity="0.85"/></g>`;
      });
    }
    if (desenho && desenho.calcadao) {
      // calçadão de Copacabana: ondas pretas sobre pedra portuguesa branca
      const claro = escura ? "#BDB8AE" : cinza ? "#E4E1DA" : "#F4F1EA", preto = escura ? "#2A2D30" : cinza ? "#3E4144" : "#23262A";
      s += `<rect x="0" y="198" width="400" height="32" fill="${claro}"/>`;
      let ondas = "";
      for (let k = 0; k < 3; k++) {
        const y = 204 + k * 11;
        let d = `M-20 ${y}`;
        for (let xx = -20; xx < 420; xx += 40) d += ` q 10 -6 20 0 t 20 0`;
        ondas += `<path d="${d}" stroke="${preto}" stroke-width="5" fill="none"/>`;
      }
      s += ondas;
    }
    if (desenho && desenho.palmeiras) {
      const tronco = escura ? "#3B3530" : cinza ? "#6E6458" : "#8A6A45", folha = escura ? "#2B3A33" : cinza ? "#4A5E51" : "#2F7A4A";
      desenho.palmeiras.forEach(([px, alt, inc, base = 214]) => {
        const topoX = px + inc, topoY = base - alt;
        s += `<path d="M${px} ${base} Q ${px + inc * 2} ${base - alt / 2} ${topoX} ${topoY}" stroke="${tronco}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
        s += `<g stroke="${folha}" stroke-width="6" fill="none" stroke-linecap="round">` +
          [[-34, 14], [-26, 26], [-8, 30], [12, 28], [30, 22], [36, 8], [-38, 2]].map(([dx, dy]) =>
            `<path d="M${topoX} ${topoY} q ${dx / 2} ${-12 + dy / 4} ${dx} ${dy}"/>`).join("") + `</g>`;
      });
    }
    // v19.27 chuva animada: 46 gotas, cada uma com velocidade, atraso e lugar próprios (sorteio fixo), então o conjunto
    // nunca se repete igual e não parece um ciclo. Desenhada por cima da paisagem. Sem animação (prefers-reduced-motion): riscos parados.
    if (escura) {
      let r = 7; const sorte = () => (r = (r * 16807) % 2147483647) / 2147483647;
      s += `<g class="chuva" stroke="#C3D0D8" stroke-width="1.8" stroke-linecap="round">`;
      for (let i = 0; i < 46; i++) {
        const gx = Math.round(sorte() * 440 - 10), gy = Math.round(50 + sorte() * 60), dur = (0.62 + sorte() * 0.55).toFixed(2), atraso = (-sorte() * 3).toFixed(2);
        s += `<path transform="translate(${gx} ${gy})" d="M0 0l-4 11"><animateTransform attributeName="transform" type="translate" additive="sum" from="0 -20" to="-26 ${150 + Math.round(sorte() * 30)}" dur="${dur}s" begin="${atraso}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.9;.9;0" keyTimes="0;.15;.8;1" dur="${dur}s" begin="${atraso}s" repeatCount="indefinite"/></path>`;
      }
      s += `</g>`;
    }
    if (!escura && !cinza) s += `<path d="M0 194 C 70 188, 130 198, 200 192 C 270 186, 330 196, 400 191 V200 H0 Z" fill="#FFFFFF" opacity="0.6"/>`;
    return { svg: s + "</svg>", escura };
  }

  // ---------- estado ----------
  const estado = {
    dia: 0,
    // praia aberta: a do link (praiometrorio.com.br/ipanema chega aqui como ?praia=ipanema) ou, sem link, o Arpoador
    sel: (() => { try { const q = new URLSearchParams(location.search).get("praia"); return q && PRAIAS.some((p) => p.id === q) ? q : "arpoador"; } catch (e) { return "arpoador"; } })(),   // Arpoador é a praia que abre primeiro (19.25 testou Ipanema; Antônio voltou pro Arpoador)
    modoFav: false,            // true = aberta pela tela de favoritas (arrastar passa só entre as favoritas)
    regiao: matchMedia("(max-width:640px)").matches ? "zs" : "todas",
    minuto: null               // horário escolhido no controle do sol (minutos desde 0h)
  };

  let previsao = null;     // previsao[idPraia][indiceDia]
  let datas = [];
  let linhas = [];         // praias do dia selecionado, já analisadas
  let balneab = { praias: {} };
  // céu observado de verdade (aeroportos, robô observado.yml): corrige as horas de hoje que já passaram
  let observado = { estacoes: {} };
  // medições das estações do INMET perto das praias (robô inmet.py): temperatura, umidade e vento de verdade
  let inmet = { praias: {}, estacoes: {} };
  // RADAR de chuva (RainViewer, atualiza a cada 10 min): o "agora" passa a ver a chuva na hora, igual ao iPhone.
  // Para cada praia: aqui = chuva no pixel da praia (~1,5 km), perto = chuva num raio de ~9 km. 0 nada, 1 fraquinha, 2 chuva, 3 forte.
  let radar = { t: 0, praias: {} };
  // minutos (a partir de AGORA) até a chuva chegar / parar, descontando a idade da imagem do radar. null = não dá pra dizer.
  window.pmRadar = () => radar; window.pmSatel = () => satel;      // para conferência (console)
  // v17.7 PLUVIÔMETROS do Alerta Rio (Prefeitura): chuva medida no chão, leitura a cada 5 min. Para cada praia, a estação
  // mais próxima a até 3 km. Tenta ler direto da Prefeitura (mais fresco); se o navegador não deixar, usa o arquivo do robô.
  let pluv = { t: 0, praias: {}, horas: {} };
  async function carregarChuva() {
    try {
      // o site da Prefeitura não deixa o navegador ler direto: vem do robô (computador do Praiômetro, a cada 15 min)
      const r = await buscarJSON("data/chuva.json?t=" + Math.floor(Date.now() / 3e5), 8000); const est = r && r.agora;
      if (!est) return;
      const novo = {};
      for (const p of PRAIAS) {
        let melhor = null;
        for (const [nome, e] of Object.entries(est)) {
          if (!isFinite(e.m15)) continue;
          const km = Math.hypot((p.lat - e.lat) * 111, (p.lon - e.lon) * 111 * Math.cos(p.lat * Math.PI / 180));
          if (km <= 3 && (!melhor || km < melhor.km)) melhor = { km, nome, m15: e.m15, h01: e.h01, t: Date.parse(e.em + ":00-03:00") };
        }
        if (melhor) novo[p.id] = melhor;
      }
      pluv = { t: Date.now(), praias: novo, horas: r.horas || {} };
    } catch (e) { console.warn("Pluviômetros indisponíveis agora", e); }
  }
  // leitura do pluviômetro da praia, se for recente (até 25 min). null = sem estação perto ou leitura velha.
  const pluvEm = (p) => { const g = pluv.praias[p.id]; return g && Date.now() - g.t <= 25 * 60000 ? g : null; };
  window.pmPluv = () => pluv;
  window.pmFonte = () => { const c = guarda.ler(CACHE_CHAVE) || {}; return c.robo ? "robô, gerado às " + hm(new Date(c.robo)) : "direto do Open-Meteo"; };
  // v18.3: chuva MEDIDA numa hora que já fechou (mm), no pluviômetro da praia (até 3 km). null = sem dado.
  // É o que manda nas horas que já passaram: aeroporto marcando chuva (às vezes garoa só lá) não vale se o pluviômetro ficou seco.
  const pluvHora = (p, data, hr) => { const g = pluv.praias[p.id], H = pluv.horas[`${data}T${pad(hr)}`];
    return g && H && isFinite(H[g.nome]) ? H[g.nome] : null; };
  const chuvaMedida = (p, data, hr, chuva, ob) => {
    const mm = pluvHora(p, data, hr);
    if (mm != null) return mm >= 0.2 ? Math.max(chuva, 85) : Math.min(chuva, 10);
    if (ob) return ob.chuva ? Math.max(chuva, 80) : Math.min(chuva, 20);
    return chuva;
  };
  const movRadar = (r) => {
    if (!r || !r.mov || Date.now() - radar.t > 40 * 60000) return null;
    const idade = (Date.now() - radar.t) / 60000, aj = (v) => v == null ? null : Math.max(0, Math.round((v - idade) / 5) * 5);
    return { chega: aj(r.chega), para: aj(r.para) };
  };
  async function carregarRadar() {
    try {
      const m = await buscarJSON("https://api.rainviewer.com/public/weather-maps.json");
      const q = m.radar && m.radar.past && m.radar.past[m.radar.past.length - 1]; if (!q) return;
      if (Date.now() - q.time * 1000 > 40 * 60000) return;          // imagem velha demais: não usa
      if (satelEmCurso) await satelEmCurso.catch(() => {});        // v19.11: confere a chuva com a nuvem do satélite
      if (radar.t === q.time * 1000 && radar.sat === satel.t) return;   // já é essa (e com o mesmo satélite)
      const Z = 7, n = 2 ** Z, tiles = {}, novo = {};
      const pos = (p) => { const xf = (p.lon + 180) / 360 * n, lr = p.lat * Math.PI / 180, yf = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n;
        return { x: Math.floor(xf), y: Math.floor(yf), px: Math.floor((xf - Math.floor(xf)) * 256), py: Math.floor((yf - Math.floor(yf)) * 256) }; };
      // v17.3: também a imagem ANTERIOR (10 min antes), para saber se a chuva em cima da praia é nova ou já vinha
      const q0 = m.radar.past.length > 1 ? m.radar.past[m.radar.past.length - 2] : null;
      const tile = (x, y, qq = q) => tiles[qq.path + x + "/" + y] || (tiles[qq.path + x + "/" + y] = new Promise((ok, erro) => {
        const img = new Image(); img.crossOrigin = "anonymous";
        img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0); ok(g.getImageData(0, 0, 256, 256).data); };
        img.onerror = erro; setTimeout(() => erro(new Error("imagem demorou")), 8000); img.src = `${m.host}${qq.path}/256/${Z}/${x}/${y}/2/0_0.png`;
      }));
      // força da chuva pela cor: transparente = nada; meio transparente = garoa; azul = chuva; amarelo/laranja/vermelho = forte
      // v16.6: eco fraco (meio transparente) NÃO conta — perto dos morros (Pão de Açúcar, Tijuca) é quase sempre eco do próprio morro
      // ("clutter") ou chuva que evapora no ar. Só conta chuva de verdade (azul) e forte (amarelo/laranja/vermelho).
      const forca0 = (d, i) => { const a = d[i + 3]; if (a < 200) return 0; return d[i] >= 200 ? 3 : 2; };
      // v19.11: eco onde o satélite vê céu limpo (num raio de ~7 km) não é chuva. A máscara é do quadrado da praia (mesmo recorte
      // do radar e do satélite: zoom 7, 256×256); todas as praias caem no mesmo quadrado.
      const masc = mascaraSat(pos(PRAIAS[0]).x, pos(PRAIAS[0]).y);
      const forca = (d, i) => masc && !masc[i >> 2] ? 0 : forca0(d, i);
      // v17.6 MOVIMENTO DA CHUVA (extrapolação do radar, o método dos serviços de "chuva na próxima hora"):
      // compara as 3 últimas imagens e acha o deslocamento (em pixels por 10 min) que melhor encaixa uma na seguinte.
      // Teste com o radar real de 16/11 (10h20–10h50): acerto (CSI) de 0,30 em +10 min e 0,25 em +20 min, contra 0,12 e 0,01
      // de "fica tudo parado". Só vale se há chuva suficiente na imagem (30+ pixels) e o encaixe é razoável (20%+).
      let mov = null;
      try {
        const o0 = pos(PRAIAS[0]), qs = m.radar.past.slice(-3);
        const ds = await Promise.all(qs.map((qq) => tile(o0.x, o0.y, qq)));
        const pts = ds.map((d) => { const a = []; for (let i = 0; i < 65536; i++) if (forca(d, i * 4)) a.push(i);
          if (a.length <= 1500) return a; const passo = a.length / 1500; return Array.from({ length: 1500 }, (_, k) => a[Math.floor(k * passo)]); });
        const desloc = (A, dB, nB) => {
          let melhor = null;
          for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
            let inter = 0;
            for (let k = 0; k < A.length; k++) { const X = (A[k] & 255) + dx, Y = (A[k] >> 8) + dy; if (X >= 0 && Y >= 0 && X < 256 && Y < 256 && forca(dB, (Y * 256 + X) * 4)) inter++; }
            const nota = inter / (A.length + Math.min(nB, A.length) - inter);
            if (!melhor || nota > melhor.nota) melhor = { nota, dx, dy };
          }
          return melhor;
        };
        const vs = [];
        for (let k = 0; k + 1 < ds.length; k++) {
          if (pts[k].length < 30 || pts[k + 1].length < 30) continue;
          const passos = Math.max(1, Math.round((qs[k + 1].time - qs[k].time) / 600));
          const r = desloc(pts[k], ds[k + 1], pts[k + 1].length);
          if (r && r.nota >= 0.2) vs.push({ dx: r.dx / passos, dy: r.dy / passos });
        }
        if (vs.length) mov = { dx: vs.reduce((a, v) => a + v.dx, 0) / vs.length, dy: vs.reduce((a, v) => a + v.dy, 0) / vs.length };
      } catch (e) { mov = null; }
      await Promise.all(PRAIAS.map(async (p) => {
        const o = pos(p); const d = await tile(o.x, o.y);
        let aqui = 0, perto = 0, nAqui = 0, nPerto = 0, fAqui = 0, fPerto = 0;
        for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
          const X = o.px + dx, Y = o.py + dy; if (X < 0 || Y < 0 || X > 255 || Y > 255 || dx * dx + dy * dy > 64) continue;
          const f = forca(d, (Y * 256 + X) * 4);
          if (!f) continue;
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) { nAqui++; fAqui = Math.max(fAqui, f); } else { nPerto++; fPerto = Math.max(fPerto, f); }
        }
        // um pixel sozinho pode ser ruído: "aqui" pede chuva em 2+ dos 9 pixels (~3 km); "perto" pede 4+ pixels (~5 km²)
        if (nAqui >= 2) aqui = fAqui; if (nPerto >= 4) perto = fPerto;
        // v17.3: manchinha NOVA e PEQUENA não crava chuva. 15/11 13h10: eco de 1–2 km em cima de Ipanema/Arpoador que não
        // existia às 13h — lá estava só mormaço, sem chuva (relato de quem estava na praia). Chuva "aqui" só vale se a mancha
        // é grande (15+ pixels ≈ 18 km² num raio de ~9 km) ou se já aparecia na imagem anterior a até ~3 km. Senão vira "perto".
        if (aqui && aqui < 3 && nAqui + nPerto < 15 && q0) {
          let antes = 0;
          try {
            const d0 = await tile(o.x, o.y, q0);
            for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = o.px + dx, Y = o.py + dy; if (X < 0 || Y < 0 || X > 255 || Y > 255) continue; if (forca(d0, (Y * 256 + X) * 4)) antes++; }
          } catch (e) { antes = 2; }   // sem a imagem anterior: fica como estava
          if (antes < 2) { aqui = 0; perto = Math.max(perto, 2); }
        }
        // v17.5: chuva num raio de ~28 km (25 pixels). Se não tem NADA nesse raio, não tem chuva para chegar na próxima hora
        // (as pancadas daqui andam uns 20–30 km/h). 16/11 10h50: a chuva da manhã já tinha ido embora (radar limpo em volta),
        // mas os modelos, rodados de madrugada, ainda davam chuva às 11h em Botafogo/Flamengo.
        let longe = 0;
        for (let dy = -25; dy <= 25; dy++) for (let dx = -25; dx <= 25; dx++) {
          const X = o.px + dx, Y = o.py + dy; if (X < 0 || Y < 0 || X > 255 || Y > 255 || dx * dx + dy * dy > 625) continue;
          if (forca(d, (Y * 256 + X) * 4)) longe++;
        }
        // projeção: daqui a L minutos, a chuva que estará em cima da praia é a que hoje está "rio acima" (praia − movimento × L)
        let chega = null, para = null;
        if (mov) {
          for (let L = 10; L <= 90; L += 10) {
            const cx = Math.round(o.px - mov.dx * L / 10), cy = Math.round(o.py - mov.dy * L / 10);
            if (cx < 1 || cy < 1 || cx > 254 || cy > 254) break;      // saiu da imagem: não dá pra saber
            let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (forca(d, ((cy + dy) * 256 + cx + dx) * 4)) c++;
            if (c >= 2 && chega == null) chega = L;
            if (c < 2 && para == null) para = L;
          }
        }
        novo[p.id] = { aqui, perto, longe, mov: !!mov, chega: aqui ? null : chega, para: aqui ? para : null };
      }));
      radar = { t: q.time * 1000, praias: novo, mov, sat: satel.t, filtrado: !!masc };
    } catch (e) { console.warn("Radar indisponível agora", e); }
  }
  // SATÉLITE (v16.7): imagem visível do GOES-19 (NASA GIBS, ~1 km, nova a cada 10 min, chega com ~35 min de atraso).
  // Brilho do pixel da praia (média 3×3) dividido por √(seno da altura do sol) = brilho "como se o sol estivesse a pino".
  // Calibrado com as fotos de 11–13/nov + 7 dias de aeroporto: até 105 = sol firme (céu limpo, cirro fino, nuvem fina);
  // 115–160 = nuvem grossa passando (sol vai e vem); 160+ = fechado. Entre 105 e 115 fica a previsão.
  let satel = { t: 0, praias: {} };
  const SAT_SOL = 105, SAT_GROSSA = 115, SAT_FECHADO = 160;
  // v17.6 MORMAÇO: brilho médio pode ser "nuvens soltas passando" (imagem manchada) ou "véu fino cobrindo tudo" (imagem lisa).
  // Medido: mormaço em Ipanema 15/11 13h20 = textura 14; sol vai e vem em Botafogo/Flamengo 14 e 15/11 = 25 a 32. Corte em 20.
  // (5 casos conferidos com foto/relato; o robô passa a anotar a textura para confirmar.)
  const SAT_LISO = 20;
  // v19.4: NUVENS SOLTAS (cúmulos espalhados com muito azul entre elas). O brilho médio fica no meio (115–160), igual a um céu
  // fechado de nuvem fina, mas a imagem é manchada e a maior parte do quadrado de ~9 km é azul. Fotos que separaram:
  // 17/11 ~11h Leme e Copacabana, "mais céu aberto que nuvem": textura 49–60 e 42–49% do quadrado com nuvem;
  // 14/11 à tarde Botafogo, "sol vai e vem": textura 31–36 e 59–79%; 11 e 12/11 Botafogo, fechado: textura 6–14 e 72–100%.
  const SAT_SOLTAS_TEX = 40, SAT_SOLTAS_FRAC = 50;
  // v19.4: BURACOS NA NUVEM. Brilho acima de 160 era sempre "Nublado", mas nuvem grossa com buracos de azul (o sol aparece e some)
  // fica manchada e não cobre tudo. Fotos: 17/11 13h Leme, sol aparecendo entre nuvens = brilho 178–189, textura 34–38, 70–77%;
  // 14/11 tarde Botafogo, vai e vem = textura 31–36, 59–79%. Fechado de verdade: textura 6–14 (11 e 12/11) ou 93–100% coberto (17/11 12h20–12h40).
  const SAT_BURACOS_TEX = 30, SAT_BURACOS_FRAC = 80;
  const nuvemComBuracos = (v, tex, frac) => v >= SAT_FECHADO && tex != null && frac != null && tex >= SAT_BURACOS_TEX && frac <= SAT_BURACOS_FRAC;
  // v19.30: POUCA NUVEM NO QUADRADO. Brilho médio (115–160) com imagem lisa virava "mormaço" e depois "vai e vem", mesmo com
  // menos da metade do quadrado de ~9 km com nuvem. 19/11 13h–14h50 Botafogo: sol com nuvens na janela; satélite 13h = brilho 136,
  // textura 14, só 38% com nuvem → app dava vai e vem. Fechado/véu de verdade nas fotos: 72–100% coberto. Até 40% coberto = sol com nuvens.
  const SAT_POUCA_FRAC = 40;
  const poucaNuvem = (v, frac) => v < SAT_FECHADO && frac != null && frac <= SAT_POUCA_FRAC;
  const nuvensSoltas = (v, tex, frac) => v >= SAT_GROSSA && v < SAT_FECHADO && tex != null && frac != null && tex >= SAT_SOLTAS_TEX && frac <= SAT_SOLTAS_FRAC;
  // v17.2: histórico do robô do satélite (data/satelite.json, uma leitura a cada 10 min) para as horas que JÁ PASSARAM hoje.
  // Antes, essas horas vinham só do aeroporto, que marca "BKN" (nuvens de 5 a 7 oitavos) como céu fechado mesmo com o sol
  // passando entre os cúmulos (14/11, Botafogo à tarde: aeroporto 90%, satélite e foto = sol vai e vem).
  let satHist = { leituras: {} };
  const satPassado = (p, data, hr) => {
    const vs = [], ts = [], fs = [];
    for (let m = 0; m < 60; m += 10) {
      const k = `${data}T${pad(hr)}:${pad(m)}`, r = satHist.leituras && satHist.leituras[k]; if (!r || !r[p.id]) continue;
      const el = alturaSol(p.lat, p.lon, new Date(Date.parse(k + ":00-03:00"))); if (el < 15) continue;
      const f = Math.sqrt(Math.sin(el * Math.PI / 180));
      vs.push(r[p.id][4] != null ? r[p.id][4] : r[p.id][0] / f); if (r[p.id][2] != null) ts.push(r[p.id][2] / f); if (r[p.id][3] != null) fs.push(r[p.id][3]);   // v19.10: [4] já vem corrigido, no caminho do sol
    }
    if (vs.length < 2) return null;
    vs.sort((x, y) => x - y); ts.sort((x, y) => x - y); fs.sort((x, y) => x - y);
    return { b: vs[Math.floor(vs.length / 2)], tex: ts.length >= 2 ? ts[Math.floor(ts.length / 2)] : null, frac: fs.length >= 2 ? fs[Math.floor(fs.length / 2)] : null };   // medianas da hora
  };
  // o radar espera o satélite terminar (para conferir a nuvem); os dois são pedidos juntos
  let satelEmCurso = null;
  function carregarSatelite() { return (satelEmCurso = carregarSatelite0()); }
  // v19.11 RADAR x SATÉLITE: chuva de verdade precisa de nuvem grossa em cima. 18/11 12h30, Flamengo: o radar mostrava
  // "chuva" a ~8 km a oeste (morros do Sumaré/Tijuca) e a conta do movimento trazia ela pra praia em 20 min → app marcou
  // chuva 70% agora e 60% às 13h. As fotos mostraram céu azul com fiapos de cirro, e o satélite nesses pontos dava 72–90
  // (corrigido), brilho de céu limpo. Era eco do morro ("clutter"). Regra: um eco do radar só conta se, num raio de ~7 km,
  // o satélite (imagem de até 60 min) vê algo mais que céu limpo (brilho corrigido acima de 105). Sem satélite (noite,
  // sol baixo, imagem velha), o radar segue como antes.
  const RAIO_MASC = 6;
  function mascaraSat(tx, ty) {
    if (!satel.grade || Date.now() - satel.t > 60 * 60000 || !(satel.el >= 15)) return null;
    const k = tx + "/" + ty; if (satel.mascara[k] !== undefined) return satel.mascara[k];
    const d = satel.grade[k]; if (!d) return (satel.mascara[k] = null);
    const f = Math.sqrt(Math.sin(satel.el * Math.PI / 180)), nuvem = new Uint8Array(65536), m = new Uint8Array(65536);
    // nuvem = média de 3×3 pixels acima de 105 (um pixel brilhante sozinho é reflexo de areia, prédio ou pedra, não nuvem)
    for (let Y = 1; Y < 255; Y++) for (let X = 1; X < 255; X++) {
      let sm = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sm += d[((Y + dy) * 256 + X + dx) * 4];
      nuvem[Y * 256 + X] = sm / 9 / f > SAT_SOL ? 1 : 0; }
    for (let Y = 0; Y < 256; Y++) for (let X = 0; X < 256; X++) {
      if (!nuvem[Y * 256 + X]) continue;
      for (let dy = -RAIO_MASC; dy <= RAIO_MASC; dy++) for (let dx = -RAIO_MASC; dx <= RAIO_MASC; dx++) {
        const X2 = X + dx, Y2 = Y + dy; if (X2 < 0 || Y2 < 0 || X2 > 255 || Y2 > 255 || dx * dx + dy * dy > RAIO_MASC * RAIO_MASC) continue; m[Y2 * 256 + X2] = 1; }
    }
    return (satel.mascara[k] = m);
  }
  window.pmMascara = mascaraSat;
  async function carregarSatelite0() {
    try {
      const agora = Date.now(), Z = 7, n = 2 ** Z;
      // lê uma imagem do satélite (horário t0) e devolve o brilho de cada praia; dá erro se a imagem ainda não saiu
      const lerImagem = async (t0) => {
        const ts = t0.toISOString().slice(0, 19) + "Z", tiles = {}, novo = {}, tex = {}, frac = {}, raio = {};
        const tile = (x, y) => tiles[x + "/" + y] || (tiles[x + "/" + y] = new Promise((ok, erro) => {
          const img = new Image(); img.crossOrigin = "anonymous";
          img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0); ok(g.getImageData(0, 0, 256, 256).data); };
          img.onerror = erro; setTimeout(() => erro(new Error("imagem demorou")), 8000);
          img.src = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_Band2_Red_Visible_1km/default/${ts}/GoogleMapsCompatible_Level7/${Z}/${y}/${x}.png`;
        }));
        for (const p of PRAIAS) {
          const el = alturaSol(p.lat, p.lon, t0); if (el < 15) return null;   // sol baixo: a imagem fica escura demais
          const xf = (p.lon + 180) / 360 * n, lr = p.lat * Math.PI / 180, yf = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n;
          const d = await tile(Math.floor(xf), Math.floor(yf)), px = Math.floor((xf % 1) * 256), py = Math.floor((yf % 1) * 256);
          let soma = 0, q = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = px + dx, Y = py + dy; if (X < 0 || Y < 0 || X > 255 || Y > 255) continue; soma += d[(Y * 256 + X) * 4]; q++; }
          const b = soma / q; if (b < 5) throw new Error("imagem vazia");   // ainda não chegou
          novo[p.id] = Math.round(b / Math.sqrt(Math.sin(el * Math.PI / 180)));
          // textura: quanto o brilho varia num quadrado de ~9 km (desvio-padrão de 9×9 pixels)
          let s1 = 0, s2 = 0, qt = 0;
          for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const X = px + dx, Y = py + dy; if (X < 0 || Y < 0 || X > 255 || Y > 255) continue; const v = d[(Y * 256 + X) * 4]; s1 += v; s2 += v * v; qt++; }
          tex[p.id] = Math.round(Math.sqrt(Math.max(0, s2 / qt - (s1 / qt) ** 2)) / Math.sqrt(Math.sin(el * Math.PI / 180)));
          let nv = 0;
          for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const X = Math.min(255, Math.max(0, px + dx)), Y = Math.min(255, Math.max(0, py + dy)); if (d[(Y * 256 + X) * 4] / Math.sqrt(Math.sin(el * Math.PI / 180)) > 130) nv++; }
          frac[p.id] = Math.round(100 * nv / 81);
          // v19.10: brilho no caminho até o sol (onde estaria uma nuvem a 1, 2 e 3 km de altura). Com o sol baixo,
          // quem tapa o sol é a nuvem desse caminho, não a de cima da praia (17/11 16h30, Botafogo: em cima 129, no caminho 174,
          // e a foto mostrou o sol escondido atrás da nuvem do Corcovado). Com o sol alto, os dois dão quase igual.
          const sp = SOL.posicao(t0, p.lat, p.lon); let sr = 0, qr = 0;
          for (const H of [1, 2, 3]) { const km = H / Math.tan(el * Math.PI / 180), [lo2, la2] = SOL.destino(p.lat, p.lon, sp.az, km);
            const xf2 = (lo2 + 180) / 360 * n, lr2 = la2 * Math.PI / 180, yf2 = (1 - Math.log(Math.tan(lr2) + 1 / Math.cos(lr2)) / Math.PI) / 2 * n;
            const d2 = await tile(Math.floor(xf2), Math.floor(yf2)), px2 = Math.floor((xf2 % 1) * 256), py2 = Math.floor((yf2 % 1) * 256);
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = px2 + dx, Y = py2 + dy; if (X < 0 || Y < 0 || X > 255 || Y > 255) continue; sr += d2[(Y * 256 + X) * 4]; qr++; } }
          if (qr) raio[p.id] = Math.round(sr / qr / Math.sqrt(Math.sin(el * Math.PI / 180)));
        }
        // v19.11: guarda a imagem inteira (cada quadrado de 256×256) para o radar conferir se tem nuvem onde ele vê "chuva"
        const grade = {}; for (const [k, pr] of Object.entries(tiles)) { try { grade[k] = await pr; } catch (e) {} }
        const el0 = alturaSol(PRAIAS[0].lat, PRAIAS[0].lon, t0);
        return { praias: novo, tex, frac, raio, grade, el: el0 };
      };
      for (let atras = 20; atras <= 90; atras += 10) {
        const t0 = new Date(Math.floor((agora - atras * 60000) / 600000) * 600000);
        if (t0.getTime() <= satel.t) return;                          // já temos essa (ou mais nova)
        let r; try { r = await lerImagem(t0); } catch (e) { continue; }   // essa imagem ainda não está pronta: tenta 10 min antes
        if (!r) return;
        // v19.4: pega a imagem mais nova que já saiu (começa 20 min atrás). Teste com 14 dias de satélite: a imagem de 30 min
        // atrás acerta o céu de agora 78% das vezes, a de 40 min 75%. Prever a "tendência" com as imagens anteriores PIOROU
        // (75% ou menos em todas as versões testadas): a nuvem do Rio não segue o mesmo ritmo por meia hora. Por isso não tem projeção.
        // v19.23: lê também a imagem de 10 min antes. "Nublado" só se as DUAS imagens seguidas concordarem (ver ceuSatelite)
        let ant = null; try { const ra = await lerImagem(new Date(t0.getTime() - 600000)); if (ra) ant = { praias: ra.praias, tex: ra.tex, frac: ra.frac, raio: ra.raio }; } catch (e) {}
        satel = { t: t0.getTime(), praias: r.praias, tex: r.tex, frac: r.frac, raio: r.raio, grade: r.grade, el: r.el, mascara: {}, ant };
        return;
      }
    } catch (e) { console.warn("Satélite indisponível agora", e); }
  }
  // decisões do robô do praião (data/alertas.json): "hoje tem praião" só se a previsão da VÉSPERA cravou
  let alertas = {};
  // regras: temperatura e umidade valem até 7 km (baía e mar aberto variam pouco, 0 a 2°);
  // o VENTO só até 3 km e nunca em praia de baía (vento muda muito de uma praia pra outra)
  // v19.12 VENTO MEDIDO: o vento de AGORA (e das horas que já passaram) vem da estação que mede vento a até 2,5 km da praia.
  // Vento muda muito de um ponto pro outro (morro, prédio, baía), por isso só vale bem perto. Hoje: aeroporto Santos Dumont
  // (METAR) → Flamengo (2,5 km do ponto da praia; a metade norte da praia fica a menos de 2 km); INMET Forte de Copacabana →
  // Copacabana, Arpoador, Diabo e Ipanema (quando o INMET libera os dados). As outras praias e as próximas horas: previsão.
  const VENTO_KM = 2.6;
  const NOME_ESTACAO = { SBRJ: "no Santos Dumont", SBGL: "no Galeão", SBJR: "em Jacarepaguá", INMET: "no Forte de Copacabana" };
  const AEROPORTOS_VENTO = { SBRJ: [-22.9105, -43.1631], SBGL: [-22.8090, -43.2506], SBJR: [-22.9875, -43.3700] };
  const aeroportoVento = (p) => {
    let melhor = null;
    for (const [e, [la, lo]] of Object.entries(AEROPORTOS_VENTO)) {
      const km = Math.hypot((p.lat - la) * 111.32, (p.lon - lo) * 111.32 * Math.cos(p.lat * Math.PI / 180));
      if (km <= VENTO_KM && (!melhor || km < melhor.km)) melhor = { e, km };
    }
    return melhor;
  };
  // vento medido no aeroporto perto da praia: na hora de agora, a observação mais nova (até 100 min: METAR de hora em hora + robô a cada 30 min, que às vezes atrasa); nas horas que já passaram, a daquela hora
  const ventoAeroporto = (p, data, hr, agora) => {
    const a = aeroportoVento(p); if (!a) return null;
    if (hr === agora) {
      const u = observado.ultimo && observado.ultimo[a.e];
      return u && u.v != null && Date.now() - u.ts * 1000 <= 100 * 60000 ? { ...u, fonte: a.e } : null;
    }
    const o = (observado.estacoes[a.e] || {})[`${data}T${pad(hr)}`];
    return o && o.v != null ? { ...o, fonte: a.e } : null;
  };
  const inmetEm = (p, data, hr, oque) => {
    const c = inmet.praias && inmet.praias[p.id]; if (!c) return null;
    const cod = c.e || c, km = c.km ?? 99; if (oque === "vento" && km > VENTO_KM) return null;   // v19.12: vento só da estação a até ~2,5 km
    const e = inmet.estacoes[cod]; return (e && e.horas[`${data}T${pad(hr)}`]) || null;
  };
  const ESTACAO = (p) => p.regiao === "zo" ? ["SBJR", "SBRJ", "SBGL"] : ["SBRJ", "SBGL", "SBJR"];
  // o aeroporto só corrige quando é DECISIVO: céu fechado (≥ 75%, BKN/OVC), céu limpo (≤ 20%) ou chuva.
  // "Poucas" ou "algumas nuvens" (FEW/SCT) no aeroporto costumam ser nuvem presa nos morros, que não chega na praia:
  // nesses casos fica a previsão (ex.: 07/11, Leme com sol e Santos Dumont marcando nuvens espalhadas)
  const obsEm = (p, data, hr) => { if (p.pedra) return null; for (const e of ESTACAO(p)) { const o = (observado.estacoes[e] || {})[`${data}T${pad(hr)}`]; if (o) { if (o.nuvens == null) return o.chuva ? { ...o, nuvens: 90, total: 90 } : null;   // CAVOK: céu desconhecido (v16.6)
        return o.chuva || o.nuvens >= 75 || o.nuvens <= 20 ? o : null; } } return null; };
  const horizontes = {};   // ângulo do relevo por praia (36 direções) ou "carregando" / "erro"

  // ---------- busca da previsão ----------
  const listaLat = () => PRAIAS.map((p) => p.lat).join(","), listaLon = () => PRAIAS.map((p) => p.lon).join(",");
  const urlPrevisao = () => "https://api.open-meteo.com/v1/forecast?latitude=" + listaLat() + "&longitude=" + listaLon() +
    "&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,wind_speed_80m,uv_index,uv_index_clear_sky" +
    "&daily=sunrise,sunset,uv_index_max&timezone=" + encodeURIComponent(FUSO) + "&forecast_days=7";
  // Nuvens: média de 9 modelos. No teste de set-out/2026 (Santos Dumont e Jacarepaguá)
  // a média acertou mais se ia ter sol do que qualquer modelo sozinho.
  const PESO_NUVEM = { baixa: 1, media: 0.9, alta: 0.55 };
  const DUVIDA_NUVEM = 60;   // nuvem que um modelo precisa prever pra contar como "esse modelo acha que fecha"
  const LIMPO_ATE = 10;      // céu (todas as nuvens, até a alta) abaixo disso = "céu limpo" de verdade
  // ---------- onda que chega na praia ----------
  // O modelo de ondas é de mar aberto (ponto a vários km da costa), igual para praias vizinhas.
  // Cada parte do mar (ondulação principal, secundária e marola do vento) só chega inteira se vier de frente pra praia;
  // vindo de lado, a praia fica atrás de pedras/pontas e a onda chega menor. ondaDe = para onde a praia está virada pras ondas.
  const expoOnda = (p, d) => {
    const f = p.ondaDe ?? p.mar;
    if (d == null || f == null) return 1;
    const dd = Math.abs((((d - f) % 360) + 540) % 360 - 180), x = Math.max(0, dd - 20);
    return x >= 85 ? 0.15 : Math.max(0.15, Math.cos(x * Math.PI / 180));
  };
  // altura do mar na praia: a altura total do modelo, reduzida pela parte que vem de lado
  const ondaPraia = (p, mh, k) => {
    const g = (n) => (mh[n] ? mh[n][k] : null), tot = g("wave_height");
    if (tot == null) return null;
    let o;
    const partes = [["swell_wave_height", "swell_wave_direction"], ["secondary_swell_wave_height", "secondary_swell_wave_direction"], ["wind_wave_height", "wind_wave_direction"]]
      .map(([a, d]) => [g(a), g(d)]).filter(([a]) => a != null && a > 0);
    if (partes.length) {
      const e0 = partes.reduce((s, [a]) => s + a * a, 0), e1 = partes.reduce((s, [a, d]) => s + (a * expoOnda(p, d)) ** 2, 0);
      o = tot * Math.sqrt(e1 / e0);
    } else o = tot * expoOnda(p, g("wave_direction"));
    return p.baia ? Math.min(o, 0.5) : o;
  };
  const CHUVA_MM = 0.3;   // mm numa hora para um modelo "contar" como chuva
  // ---------- onda que o surfista pega (na arrebentação) ----------
  // 1) ondaPraia: altura do mar em frente à praia (alto-mar corrigido pela direção e pelo abrigo);
  // 2) a onda cresce ao chegar no raso, mais quanto maior o período (fórmula de Komar & Gaughan para a altura de quebra);
  // 3) e é falada na medida do surfista (bem menor que a face inteira): fator calibrado com quem estava na água
  //    (Arpoador, nov/2026: o modelo dava 1,5 m e na água tinha "no máximo 1 m").
  const MEDIDA_SURFISTA = 0.6;
  // Água: o modelo mede a superfície do mar numa grade de vários km, longe da areia, e no Rio não enxerga a água fria
  // que sobe do fundo junto à costa (ressurgência). Na beira costuma estar ~1,5 °C mais fria que o número do modelo
  // (Ipanema, nov/2026: modelo ~23,5 °C, na água "fresca, aquele gelado"). Na baía a diferença é menor.
  const aguaPraia = (p, v) => v == null ? null : v - (p.baia ? 0.5 : 1.5);
  const periodoEm = (mh, k) => {
    const g = (n) => (mh[n] ? mh[n][k] : null), sw = g("swell_wave_height"), tot = g("wave_height");
    return sw != null && tot != null && sw >= 0.5 * tot && g("swell_wave_period") != null ? g("swell_wave_period") : g("wave_period");
  };
  const ondaSurfista = (p, mh, k) => {
    const h = ondaPraia(p, mh, k);
    if (h == null) return null;
    if (p.baia) return h;                                     // baía: já limitada a 0,5 m, não quebra como mar aberto
    const T = periodoEm(mh, k) || 8;
    const hb = 0.39 * Math.pow(9.81, 0.2) * Math.pow(T * h * h, 0.4);
    return Math.max(0, hb * MEDIDA_SURFISTA);
  };
  const MODELOS_NUVEM = ["ecmwf_ifs025", "ecmwf_aifs025_single", "gfs_seamless", "icon_seamless", "meteofrance_seamless", "ukmo_seamless", "jma_seamless", "gem_seamless", "cma_grapes_global"];
  const urlNuvens = () => "https://api.open-meteo.com/v1/forecast?latitude=" + listaLat() + "&longitude=" + listaLon() +
    "&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,precipitation,temperature_2m,direct_normal_irradiance&models=" + MODELOS_NUVEM.join(",") + "&timezone=" + encodeURIComponent(FUSO) + "&forecast_days=7";
  const urlMar = () => "https://marine-api.open-meteo.com/v1/marine?latitude=" + listaLat() + "&longitude=" + listaLon() +
    "&hourly=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,secondary_swell_wave_height,secondary_swell_wave_direction,secondary_swell_wave_period,wind_wave_height,wind_wave_direction,sea_surface_temperature,sea_level_height_msl&timezone=" + encodeURIComponent(FUSO) + "&forecast_days=7";

  async function buscarJSON(url, ms = 20000) {
    // v17.9: limite de tempo — um site lento (Prefeitura, satélite, GitHub) não pode deixar o app "carregando" para sempre
    const c = typeof AbortController !== "undefined" ? new AbortController() : null, t = c && setTimeout(() => c.abort(), ms);
    let r;
    try { r = await fetch(url, c ? { signal: c.signal } : undefined); } finally { if (t) clearTimeout(t); }
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }
  // v18.8: a previsão dos modelos vem de UM arquivo que o robô (scripts/previsao.py) baixa do Open-Meteo e publica a cada 30 min,
  // em vez de cada celular pedir ao Open-Meteo (que limita os pedidos por endereço de internet). O arquivo só vale se:
  // tem menos de 3 h, é do dia de hoje e foi pedido com os MESMOS endereços que este app pediria (mesmas praias e variáveis).
  // Se não valer (robô parado, app mais novo que o robô, sem o arquivo), busca direto no Open-Meteo, como sempre foi.
  const ARQ_PREV = window.PM_PREVISAO_URL || "https://raw.githubusercontent.com/praiometrorio/praiometro/dados/previsao.json";
  const PREV_MAX_H = 3;
  async function previsaoDoRobo() {
    const r = await buscarJSON(ARQ_PREV + "?t=" + Math.floor(Date.now() / 3e5), 12000);
    if (!r || !r.urls || !Array.isArray(r.tempo) || !Array.isArray(r.nuvens)) throw new Error("arquivo incompleto");
    if (!(Date.now() - r.geradoEm < PREV_MAX_H * 3600000)) throw new Error("arquivo velho");
    if (r.urls.tempo !== urlPrevisao() || r.urls.nuvens !== urlNuvens()) throw new Error("arquivo de outra versão do app");
    if (!r.tempo[0] || !r.tempo[0].daily || r.tempo[0].daily.time[0] !== diaHoje()) throw new Error("arquivo de outro dia");
    const mar = Array.isArray(r.mar) && r.urls.mar === urlMar() ? r.mar : await buscarJSON(urlMar(), 15000).catch(() => null);
    return { tempo: r.tempo, mar, nuvens: r.nuvens, robo: r.geradoEm };
  }
  async function carregar(forcar) {
    const cache = guarda.ler(CACHE_CHAVE);
    if (!forcar && cache && Date.now() - cache.t < CACHE_MIN * 60000) return cache;
    try {
      let lido = null;
      try { lido = await previsaoDoRobo(); } catch (e) { console.info("Previsão do robô indisponível (" + e.message + "); buscando direto no Open-Meteo"); }
      if (!lido) { const [tempo, mar, nuvens] = await Promise.all([buscarJSON(urlPrevisao(), 15000), buscarJSON(urlMar(), 15000).catch(() => null), buscarJSON(urlNuvens(), 15000).catch(() => null)]); lido = { tempo, mar, nuvens }; }
      const novo = { t: Date.now(), ...lido };
      guarda.gravar(CACHE_CHAVE, novo);
      return novo;
    } catch (e) {
      // sem internet: usa a última previsão guardada no celular (até 6 dias), avisando de quando ela é
      if (cache && Date.now() - cache.t < 6 * 86400000) return { ...cache, offline: true };
      throw e;
    }
  }
  const diaHoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  // aviso no topo e no rodapé: previsão de agora ou a guardada (sem internet)
  function avisoPrevisao(dados) {
    const q = new Date(dados.t), dia = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(q);
    const ontem = new Date(Date.now() - 86400000), diaOntem = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(ontem);
    const quando = (dia === diaHoje() ? "hoje" : dia === diaOntem ? "ontem" : dia.slice(8, 10) + "/" + dia.slice(5, 7)) + " às " + hm(q);
    const el = $("#offline");
    if (dados.offline) {
      $("#atualizado").textContent = "Sem internet · mostrando a previsão salva " + quando + ".";
      if (el) { el.hidden = false; el.innerHTML = `<b>Sem internet</b><span>Mostrando a previsão salva ${quando}. Atualiza sozinho quando a conexão voltar.</span>`; }
    } else {
      $("#atualizado").textContent = "Previsão atualizada às " + hm(q) + ".";
      if (el) el.hidden = true;
    }
  }

  // ---------- metrô mais perto ----------
  // Compara a praia e os postos dela com as estações; a pé ~ 80 m por minuto, com 20% a mais pelas ruas.
  const POSTOS_DA_PRAIA = { flamengo: ["Flamengo"], leme: ["Leme"], copacabana: ["Copacabana"], arpoador: ["Arpoador"], ipanema: ["Ipanema"],
    leblon: ["Leblon"], saoconrado: ["São Conrado"], barra: ["Barra", "Quebra-Mar"], recreio: ["Recreio"] };
  function distKm(a1, o1, a2, o2) {
    const k = Math.PI / 180, x = (o2 - o1) * k * Math.cos((a1 + a2) / 2 * k), y = (a2 - a1) * k;
    return Math.hypot(x, y) * 6371;
  }
  // Todas as estações a até ~20 min a pé da praia. Para cada estação, o posto mais perto dela.
  // Praias longas (Copacabana, Ipanema, Barra…) têm várias; a lista vem na ordem da praia.
  function metroPerto(p) {
    const postos = (window.POSTOS || []).map((q, i) => ({ lat: q[1], lon: q[2], posto: q[0], ordem: i }))
      .filter((q, i) => (POSTOS_DA_PRAIA[p.id] || []).includes(window.POSTOS[i][3]));
    // pontos extras de acesso que não são postos (ex.: o Leme começa na Av. Princesa Isabel)
    const EXTRAS = { leme: [{ lat: -22.9653, lon: -43.1724, posto: "Av. Princesa Isabel", ordem: -1 }] };
    const pontos = (EXTRAS[p.id] || []).concat(postos.length ? postos : [{ lat: p.lat, lon: p.lon, posto: null, ordem: 0 }]);
    const lista = [];
    for (const e of window.METRO || []) {
      let melhor = null;
      for (const pt of pontos) { const d = distKm(pt.lat, pt.lon, e[1], e[2]); if (!melhor || d < melhor.d) melhor = { nome: e[0], d, posto: pt.posto, ordem: pt.ordem }; }
      melhor.min = Math.max(2, Math.round(melhor.d * 1200 / 80));
      lista.push(melhor);
    }
    lista.sort((a, b) => a.min - b.min);
    // fica com as que dão até 20 min a pé, uma estação por posto (a mais perto dele);
    // se nenhuma, a mais perto se for até ~27 min
    const usados = new Set();
    let perto = lista.filter((m) => m.min <= 20).filter((m) => { const k = m.posto ?? m.nome; if (usados.has(k)) return false; usados.add(k); return true; });
    if (!perto.length && lista[0] && lista[0].min <= 27) perto = [lista[0]];
    return perto.sort((a, b) => a.ordem - b.ordem || a.min - b.min);
  }
  // enfeite do "Como chegar": bonequinho de palito correndo com a prancha → pontilhado → areia com guarda-sol
  const ANDANDO = `<svg class="como-anda" viewBox="0 0 112 36" aria-hidden="true">
    <svg x="4" y="8" width="31" height="26" viewBox="95 770 560 490" overflow="visible">
      <g fill="none" stroke="#3B2F63" stroke-width="24" stroke-linecap="round" stroke-linejoin="round">
        <path d="M185 917 L310 907 M125 987 L245 970 M107 1058 L178 1047" stroke-width="18" opacity=".55"/>
        <circle cx="520" cy="857" r="78"/>
        <path d="M493 936 L478 990"/>
        <path d="M548 1020 L578 1027 L640 965"/>
        <path d="M445 1104 L368 1200 L265 1170 L235 1213"/>
        <path d="M445 1110 L540 1155 L580 1245 L628 1205"/>
      </g>
      <ellipse cx="375" cy="1045" rx="176" ry="54" transform="rotate(-9 375 1045)" fill="#FFB627" stroke="#3B2F63" stroke-width="22"/>
      <path d="M205 1071 L545 1019" stroke="#E8562A" stroke-width="16" stroke-linecap="round"/>
      <path d="M490 942 L400 985 Q362 1040 362 1108" fill="none" stroke="#3B2F63" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <path d="M40 32 H84" stroke="#6B5BA8" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity=".55"/>
    <path d="M84 33.5 Q97 25 111 33.5 Z" fill="#F2D9A8"/>
    <path d="M98 28.5 L95 13" stroke="#7A5A3A" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M95 7 L84.5 14.5 Q87 13.5 89.5 14.5 Z" fill="#FF5A4E"/><path d="M95 7 L89.5 14.5 Q92.2 13.5 95 14.5 Z" fill="#fff"/><path d="M95 7 L95 14.5 Q97.8 13.5 100.5 14.5 Z" fill="#FF5A4E"/><path d="M95 7 L100.5 14.5 Q103 13.5 105.5 14.5 Z" fill="#fff"/>
    <path d="M84.5 14.5 Q95 3 105.5 14.5" fill="none" stroke="#E04A3E" stroke-width=".7"/>
  </svg>`;
  function htmlMetro(p) {
    const ms = metroPerto(p);
    if (!ms.length) return "";
    const nomePosto = (n) => n === "QM" ? "Quebra-Mar" : /^\d+$/.test(n) ? "Posto " + n : n;
    // "Como chegar": fechado mostra só o título; tocando, abre os detalhes (estação, posto e minutos a pé)
    const corpo = ms.length === 1
      ? `<p><b>Metrô ${ms[0].nome}</b>, uns ${ms[0].min} min a pé${ms[0].posto ? ` até ${/^\d+$|^QM$/.test(ms[0].posto) ? "o " : "a "}${nomePosto(ms[0].posto)}` : ""}.</p>`
      : `<p class="como-sub">De metrô · escolha pelo pedaço da praia</p>
        <ul>${ms.map((m) => `<li><b>${m.nome}</b>${m.posto ? ` → ${nomePosto(m.posto)}` : ""} <span>· ${m.min} min a pé</span></li>`).join("")}</ul>`;
    return `<details class="info metro como"><summary>${IC.metro}<b>Como chegar</b>${ANDANDO}<i class="como-seta" aria-hidden="true">›</i></summary><div class="como-corpo">${corpo}</div></details>`;
  }

  // ---------- maré ----------
  // O modelo do Open-Meteo (nível do mar com maré) adianta uns 45 min em relação à tábua de marés
  // do Rio (comparado em out/2026). Corrigimos aqui.
  const MARE_ATRASO = 45;
  function extremosMare(m) {
    if (!m || !m.hourly || !m.hourly.sea_level_height_msl) return [];
    const t = m.hourly.time, v = m.hourly.sea_level_height_msl, out = [];
    for (let k = 1; k < v.length - 1; k++) {
      const a = v[k - 1], b = v[k], c = v[k + 1];
      if (a == null || b == null || c == null) continue;
      const alta = b > a && b >= c, baixa = b < a && b <= c;
      if (!alta && !baixa) continue;
      const den = a - 2 * b + c, d = den ? 0.5 * (a - c) / den : 0;      // ajuste fino entre as horas
      const ts = t[k], min = (+ts.slice(11, 13)) * 60 + Math.round(d * 60) + MARE_ATRASO;
      const dia = new Date(ts.slice(0, 10) + "T12:00:00Z"); dia.setUTCDate(dia.getUTCDate() + Math.floor(min / 1440));
      out.push({ data: dia.toISOString().slice(0, 10), min: ((min % 1440) + 1440) % 1440, tipo: alta ? "alta" : "baixa", nivel: b });
    }
    return out;
  }
  // Gráfico de barras do UV hora a hora (6h às 20h), cada barra com a cor da faixa de risco (escala da OMS)
  const FAIXAS_UV = [
    { ate: 2, nome: "Leve", cor: "#4CAF50" },
    { ate: 5, nome: "Moderado", cor: "#F2C12E" },
    { ate: 7, nome: "Alto", cor: "#F28C28" },
    { ate: 10, nome: "Muito alto", cor: "#E0412E" },
    { ate: 99, nome: "Extremo", cor: "#8E44AD" }
  ];
  const faixaUv = (v) => FAIXAS_UV.find((f) => v <= f.ate + 0.49);
  // quadradinho colorido "UV 5 · Moderado" (cor da faixa, fonte do título)
  const uvSelo = (v) => { const f = faixaUv(v), escuro = f.nome === "Moderado";
    return `<span class="uv-selo" style="display:inline-flex;align-items:baseline;gap:5px;background:${f.cor};color:${escuro ? "#3D2E00" : "#fff"};border-radius:10px;padding:4px 10px;font-family:var(--f-display);font-weight:700;font-size:16px;line-height:1.1">UV ${Math.round(v)}<small style="font-family:var(--f-body);font-weight:700;font-size:11px;opacity:.9">${f.nome}</small></span>`; };
  // ---------- v19.9: UV e maré minuto a minuto, com régua que anda livre (arrasta nos cartões; os dois andam juntos) ----------
  const hmMin = (m) => { m = Math.round(m); return `${Math.floor(m / 60)}h${pad(((m % 60) + 60) % 60)}`; };
  const hm5 = (m) => { m = Math.round(m / 5) * 5; return m % 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${m / 60}h`; };
  // UV de cada minuto: reta entre os valores de hora em hora (o valor da hora vale na hora cheia)
  const uvMinuto = (pts, min) => {
    if (!pts.length) return null;
    const t = min / 60, i = pts.findIndex((q) => q[0] > t);
    if (i === 0) return Math.max(0, pts[0][1] * (1 - (pts[0][0] - t)));
    if (i < 0) { const u = pts[pts.length - 1]; return Math.max(0, u[1] * (1 - (t - u[0]))); }
    const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  // maré de cada minuto: entre uma baixa e uma alta o mar sobe em curva (devagar perto das pontas, rápido no meio)
  const mareMinuto = (es, mh, min) => {
    for (let i = 0; i < es.length - 1; i++) { const a = es[i][0], la = es[i][1], b = es[i + 1][0], lb = es[i + 1][1];
      if (min >= a && min <= b && b > a) return la + (lb - la) * (1 - Math.cos(Math.PI * (min - a) / (b - a))) / 2; }
    if (!mh.length) return null;
    const t = min / 60, i = mh.findIndex((q) => q[0] > t);
    if (i <= 0) return mh[i < 0 ? mh.length - 1 : 0][1];
    const a = mh[i - 1], b = mh[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  const minAgora = () => { const t = relogio.format(new Date()); return +t.slice(0, 2) * 60 + +t.slice(3, 5); };
  const corTextoUv = (f) => (f.nome === "Moderado" ? "#3D2E00" : "#fff");
  const faltaTxt = (f) => { f = Math.max(0, Math.round(f)); return f >= 60 ? `${Math.floor(f / 60)} h ${f % 60} min` : `${f} min`; };
  const setaMare = (sobe) => `<svg class="arr-seta" viewBox="0 0 16 16" style="width:14px;height:14px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${sobe ? '<path d="M4 12 L12 4 M6 4 H12 V10"/>' : '<path d="M4 4 L12 12 M12 6 V12 H6"/>'}</svg>`;
  // régua: linha tracejada + botãozinho com setas
  const reguaArr = (x, topo, base, cor, extra = "") => `<g class="arr-cur" transform="translate(${x.toFixed(1)} 0)" style="pointer-events:none"><line y1="${topo - 8}" y2="${base}" stroke="${cor}" stroke-width="2" stroke-dasharray="4 3"/>${extra}<circle cy="${base + 3}" r="8" fill="${cor}"/><path d="M-3 ${base} l-2.5 3 l2.5 3 M3 ${base} l2.5 3 l-2.5 3" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/></g>`;
  // Gráfico do UV (6h às 20h): barrinhas de 15 minutos, cada uma com a cor da faixa de risco (escala da OMS)
  function graficoUv(x) {
    const hs = x.horas.filter((y) => y.uv != null && y.h >= HORA_INI && y.h <= HORA_FIM);
    if (hs.length < 6) return "";
    const W = 320, topo = 18, base = 84, H = 102, alto = base - topo, max = 12;
    const INI = hs[0].h * 60 - 30, FIM = hs[hs.length - 1].h * 60 + 30, pts = hs.map((y) => [y.h, y.uv]);
    const X = (m) => (m - INI) / (FIM - INI) * W, hAlt = (v) => Math.max(1.5, Math.min(v, max) / max * alto);
    const pico = hs.reduce((m, y) => (y.uv > m.uv ? y : m));
    const ag0 = Math.max(INI, Math.min(FIM - 1, x.hoje ? minAgora() : pico.h * 60));
    const pw = W * 15 / (FIM - INI);
    let fatias = "";
    for (let m = INI; m < FIM; m += 15) { const v = uvMinuto(pts, m + 7.5), a = hAlt(v);
      fatias += `<rect x="${(X(m) + 0.5).toFixed(1)}" y="${(base - a).toFixed(1)}" width="${(pw - 1).toFixed(1)}" height="${a.toFixed(1)}" rx="1.5" fill="${faixaUv(v).cor}"/>`; }
    const nums = hs.map((y) => { const v = Math.round(y.uv); return v >= 1 ? `<text x="${X(y.h * 60).toFixed(1)}" y="${(base - hAlt(y.uv) - 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#10283A">${v}</text>` : ""; }).join("");
    const eixo = hs.filter((y) => y.h % 2 === 0).map((y) => `<text x="${X(y.h * 60).toFixed(1)}" y="${base + 15}" text-anchor="middle">${y.h}h</text>`).join("");
    const v0 = uvMinuto(pts, ag0), f0 = faixaUv(v0), q0 = x.hoje && Math.abs(ag0 - minAgora()) < 1 ? "AGORA" : hmMin(ag0).toUpperCase();
    const SAUDE = {
      "Leve": "Risco baixo para a pele.",
      "Moderado": "Use protetor solar.",
      "Alto": "Protetor, chapéu e óculos.",
      "Muito alto": "Protetor FPS 50 e reaplique sempre.",
      "Extremo": "Queima rápido: proteção máxima."
    };
    const dica = SAUDE[faixaUv(pico.uv).nome];
    const legenda = FAIXAS_UV.map((f) => `<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:10px;height:10px;border-radius:3px;background:${f.cor};display:inline-block"></i>${f.nome}</span>`).join("");
    return `<div class="info uv" style="display:block;background:#FFF3EC;color:#5A2410"><div style="display:grid;gap:8px">
      <div style="display:flex;justify-content:space-between;align-items:center"><b style="display:flex;align-items:center;gap:8px;font-size:15px">${IC.sol.replace("<svg", '<svg style="width:22px;height:22px"')}Índice UV</b><span class="arr-selo" style="display:flex;align-items:center;gap:8px;background:${f0.cor};color:${corTextoUv(f0)};border-radius:14px;padding:4px 10px 4px 12px"><small style="font-size:11px;font-weight:700;line-height:1.1;text-align:right"><span class="arr-q">${q0}</span><br><span class="arr-n">${f0.nome}</span></small><b class="arr-v" style="font-size:26px;line-height:1">${Math.round(v0)}</b></span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span style="font-weight:700;font-size:14px">Pico do UV ${picoUvTxt(x.horas)}</span></div>
      <svg viewBox="0 0 ${W} ${H + 4}" class="arrasta" data-tipo="uv" data-ini="${INI}" data-fim="${FIM}" data-w="${W}" data-hoje="${x.hoje ? 1 : 0}" data-uv="${pts.map((q) => q[0] + ":" + q[1].toFixed(2)).join(",")}" style="width:100%;height:auto;display:block;touch-action:pan-y;cursor:ew-resize;user-select:none;-webkit-user-select:none" font-size="10" font-weight="600" fill="#6B4A3A" role="img" aria-label="UV de 15 em 15 minutos. Pico do UV ${picoUvTxt(x.horas)}. Arraste para ver cada horário.">${fatias}${nums}${eixo}${reguaArr(X(ag0), topo, base, "#6B3A12")}</svg>
      <div style="display:flex;flex-wrap:wrap;gap:4px 8px;font-size:10.5px;opacity:.85">${legenda}</div>
      <div style="font-size:14px;line-height:1.35">${dica}</div>
    </div></div>`;
  }

  // Gráfico da maré (6h às 20h): cada coluna é um pedaço de praia, areia (bege) por cima e água (azul) subindo por baixo.
  // v19.9:
  // ondinhas na água e grãos na areia; a régua anda livre e mostra se está subindo ou baixando.
  let mareSeq = 0;
  function graficoMare(x) {
    const hs = x.mareHoras || [];
    if (hs.length < 6) return "";
    const W = 320, topo = 16, base = 84, H = 104, alto = base - topo, gap = 4, larg = W / hs.length;
    const INI = hs[0].h * 60 - 30, FIM = hs[hs.length - 1].h * 60 + 30;
    const es = (x.mares || []).filter((e) => e.nivel != null).slice().sort((a, b) => a.min - b.min);
    const esA = es.map((e) => [e.min, e.nivel]), mh = hs.map((q) => [q.h, q.n]);
    const N = (m) => mareMinuto(esA, mh, m);
    const lo = Math.min(...hs.map((q) => q.n)), hi = Math.max(...hs.map((q) => q.n)), amp = hi - lo || 1;
    const X = (m) => (m - INI) / (FIM - INI) * W, Y = (n) => base - alto * (0.18 + 0.72 * (n - lo) / amp);
    const id = "mr" + (++mareSeq);
    let defs = `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FB3D9"/><stop offset="1" stop-color="#1F6F9F"/></linearGradient>`, cols = "";
    // v19.9: colunas no estilo clássico (areia bege por cima, água azul por baixo); só a régua e o resto ficaram novos
    hs.forEach((q, i) => {
      const x0 = i * larg + gap / 2, w = larg - gap, ya = Y(q.n);
      cols += `<rect x="${x0.toFixed(1)}" y="${topo}" width="${w.toFixed(1)}" height="${alto}" rx="5" fill="#F3DFB5"/>
        <rect x="${x0.toFixed(1)}" y="${ya.toFixed(1)}" width="${w.toFixed(1)}" height="${(base - ya).toFixed(1)}" rx="5" fill="url(#${id}a)"/>`;
    });
    const dia = es.filter((e) => e.min >= INI && e.min <= FIM);
    const marcas = dia.map((e) => `<text x="${X(e.min).toFixed(1)}" y="${topo - 4}" text-anchor="middle" class="m-${e.tipo}" font-size="11" fill="${e.tipo === "alta" ? "#1F6F9F" : "#B08A3A"}">${e.tipo === "alta" ? "▲" : "▼"}</text>`).join("");
    const eixo = hs.filter((q) => q.h % 2 === 0).map((q) => `<text x="${X(q.h * 60).toFixed(1)}" y="${base + 15}" text-anchor="middle">${q.h}h</text>`).join("");
    const baixa = es.find((e) => e.tipo === "baixa" && e.min >= 6 * 60 && e.min <= 20 * 60), alta = es.find((e) => e.tipo === "alta" && e.min >= 6 * 60 && e.min <= 20 * 60);
    const muita = hs.filter((q) => q.n - lo <= amp * 0.35).map((q) => q.h);
    let faixa = "";
    if (muita.length) {
      const grupos = []; muita.forEach((h) => { const g = grupos[grupos.length - 1]; if (g && h === g[1] + 1) g[1] = h; else grupos.push([h, h]); });
      faixa = grupos.filter(([a, b]) => b > a).map(([a, b]) => b >= 20 ? `a partir das ${a}h` : a <= 6 ? `até as ${b + 1}h` : `das ${a}h às ${b + 1}h`).join(" e ");
    }
    // v19.9: alta em cima e baixa embaixo, compactas, ao lado do selo de agora (mesma altura dele)
    const chips = [alta ? `<span class="chip alta" style="font-weight:800;font-size:11.5px;line-height:1;border-radius:999px;padding:4px 9px;background:#1F6F9F;color:#fff;white-space:nowrap">▲ Alta ${hm5(alta.min)}</span>` : "", baixa ? `<span class="chip baixa" style="font-weight:800;font-size:11.5px;line-height:1;border-radius:999px;padding:4px 9px;background:#F3DFB5;color:#6B4F12;white-space:nowrap">▼ Baixa ${hm5(baixa.min)}</span>` : ""].join("");
    const ag0 = Math.max(INI, Math.min(FIM - 1, x.hoje ? minAgora() : 12 * 60));
    const n0 = N(ag0), sobe0 = N(ag0 + 1) > n0, q0 = x.hoje && Math.abs(ag0 - minAgora()) < 1 ? "AGORA" : hmMin(ag0).toUpperCase();
    const px0 = es.find((e) => e.min > ag0 && e.tipo === (sobe0 ? "alta" : "baixa"));
    const prox0 = px0 ? `${sobe0 ? "Alta" : "Baixa"} às ${hm5(px0.min)} · falta ${faltaTxt(px0.min - ag0)}` : "";
    return `<div class="info mare" style="display:block"><div class="mare-c" style="display:grid;gap:8px">
      <div class="mare-t" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="display:grid;gap:2px"><b style="display:flex;align-items:center;gap:8px;font-size:15px">${IC.onda.replace("<svg", '<svg style="width:22px;height:22px"')}Maré</b><span class="arr-selo" style="display:flex;align-items:center;gap:4px;font-size:13px;color:#1F6F9F;font-weight:700">${setaMare(sobe0)}<span class="arr-v">${sobe0 ? "Subindo" : "Baixando"}</span><span style="color:#4A6A7A;font-weight:500">· <span class="arr-q">${x.hoje && Math.abs(ag0 - minAgora()) < 1 ? "agora" : hmMin(ag0)}</span></span></span></span>${chips ? `<span class="chips" style="display:flex;flex-direction:column;align-items:stretch;gap:3px">${chips}</span>` : ""}</div>
      <svg viewBox="0 0 ${W} ${H + 4}" class="mare-g arrasta" data-tipo="mare" data-ini="${INI}" data-fim="${FIM}" data-w="${W}" data-hoje="${x.hoje ? 1 : 0}" data-es="${es.map((e) => e.min + ":" + e.nivel.toFixed(3) + ":" + e.tipo).join(",")}" data-mh="${mh.map((q) => q[0] + ":" + q[1].toFixed(3)).join(",")}" data-lo="${lo.toFixed(3)}" data-amp="${amp.toFixed(3)}" data-topo="${topo}" data-base="${base}" style="width:100%;height:auto;display:block;touch-action:pan-y;cursor:ew-resize;user-select:none;-webkit-user-select:none" font-size="10" font-weight="600" fill="#4A6A7A" role="img" aria-label="Maré minuto a minuto.${baixa ? " Baixa às " + hm5(baixa.min) + "." : ""}${alta ? " Alta às " + hm5(alta.min) + "." : ""}${faixa ? " Mais areia " + faixa + "." : ""} Arraste para ver cada horário.">
        <defs>${defs}</defs>${cols}${marcas}${eixo}${reguaArr(X(ag0), topo, base, "#10283A", `<circle class="arr-bola" cy="${Y(hs[Math.max(0, Math.min(hs.length - 1, Math.round(ag0 / 60) - hs[0].h))].n).toFixed(1)}" r="5" fill="#fff" stroke="#10283A" stroke-width="2"/>`)}
      </svg>
      <div class="mare-prox" style="font-size:13px;opacity:.85">${prox0}${prox0 ? " · " : ""}horários aprox.</div>
      ${faixa ? `<div class="mare-dica">🏖️ <b>Mais areia ${faixa}</b></div>` : ""}
    </div></div>`;
  }
  // a régua dos cartões: tocar ou arrastar de lado move; rolar a página (dedo para cima/baixo) não mexe nela
  const arrCache = new WeakMap();
  const arrDados = (svg) => { let d = arrCache.get(svg); if (d) return d;
    const ds = svg.dataset, par = (t) => (t || "").split(",").filter(Boolean).map((z) => z.split(":").map((v, i) => (i < 2 ? +v : v)));
    d = { tipo: ds.tipo, ini: +ds.ini, fim: +ds.fim, w: +ds.w, hoje: ds.hoje === "1", uv: par(ds.uv), es: par(ds.es), mh: par(ds.mh), lo: +ds.lo, amp: +ds.amp, topo: +ds.topo, base: +ds.base };
    arrCache.set(svg, d); return d; };
  function arrPor(svg, min) {
    const d = arrDados(svg); min = Math.max(d.ini, Math.min(d.fim - 1, min));
    const cur = svg.querySelector(".arr-cur"); if (cur) cur.setAttribute("transform", `translate(${((min - d.ini) / (d.fim - d.ini) * d.w).toFixed(1)} 0)`);
    const info = svg.closest(".info"), selo = info && info.querySelector(".arr-selo"); if (!selo) return;
    const ehAgora = d.hoje && Math.abs(min - minAgora()) < 1;
    const quando = d.tipo === "mare" ? (ehAgora ? "agora" : hmMin(min)) : ehAgora ? "AGORA" : hmMin(min).toUpperCase();
    selo.querySelector(".arr-q").textContent = quando;
    if (d.tipo === "uv") {
      const v = uvMinuto(d.uv, min), f = faixaUv(v);
      selo.style.background = f.cor; selo.style.color = corTextoUv(f);
      selo.querySelector(".arr-n").textContent = f.nome; selo.querySelector(".arr-v").textContent = Math.round(v);
    } else {
      const es = d.es.map((e) => [e[0], e[1]]), n = mareMinuto(es, d.mh, min), sobe = mareMinuto(es, d.mh, min + 1) > n;
      const hc = d.mh[Math.max(0, Math.min(d.mh.length - 1, Math.round(min / 60) - d.mh[0][0]))];   // bolinha em cima da coluna da hora
      const bola = svg.querySelector(".arr-bola"); if (bola && hc) bola.setAttribute("cy", (d.base - (d.base - d.topo) * (0.18 + 0.72 * (hc[1] - d.lo) / d.amp)).toFixed(1));
      selo.querySelector(".arr-v").textContent = sobe ? "Subindo" : "Baixando";
      const st = selo.querySelector(".arr-seta"); if (st && st.dataset.s !== String(sobe)) { st.outerHTML = setaMare(sobe).replace('class="arr-seta"', `class="arr-seta" data-s="${sobe}"`); }
      const px = d.es.find((e) => e[0] > min && e[2] === (sobe ? "alta" : "baixa")), pr = info.querySelector(".mare-prox");
      if (pr) pr.textContent = (px ? `${sobe ? "Alta" : "Baixa"} às ${hm5(px[0])} · falta ${faltaTxt(px[0] - min)} · ` : "") + "horários aprox.";
    }
  }
  let arrToque = null;
  const arrMin = (svg, ev) => { const d = arrDados(svg), r = svg.getBoundingClientRect(); return d.ini + (ev.clientX - r.left) / r.width * (d.fim - d.ini); };
  const arrTodos = (svg, min) => { const c = svg.closest(".corpo") || svg.parentElement; c.querySelectorAll("svg.arrasta").forEach((s) => arrPor(s, min)); };
  // v19.10: no dedo (touch), o gesto decide a direção nos primeiros pixels e trava: de lado mexe só a régua (a página não rola
  // nem um pouco); para cima/baixo rola só a página (a régua não se mexe). Antes os dois brigavam e a régua "travava".
  document.addEventListener("touchstart", (ev) => { const svg = ev.target.closest && ev.target.closest("svg.arrasta");
    if (!svg || ev.touches.length !== 1) { arrToque = null; return; }
    arrToque = { svg, x0: ev.touches[0].clientX, y0: ev.touches[0].clientY, modo: null }; }, { passive: true });
  document.addEventListener("touchmove", (ev) => { const t = arrToque; if (!t) return;
    const p = ev.touches[0], dx = p.clientX - t.x0, dy = p.clientY - t.y0;
    if (!t.modo) { if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return; t.modo = Math.abs(dx) >= Math.abs(dy) ? "h" : "v"; }
    if (t.modo !== "h") return;
    if (ev.cancelable) ev.preventDefault();
    arrTodos(t.svg, arrMin(t.svg, p)); }, { passive: false });
  document.addEventListener("touchend", (ev) => { const t = arrToque; arrToque = null;
    if (t && !t.modo && ev.changedTouches[0]) arrTodos(t.svg, arrMin(t.svg, ev.changedTouches[0])); });   // toque rápido: pula para ali
  document.addEventListener("touchcancel", () => { arrToque = null; });
  // no mouse (computador): segurar e arrastar
  let arrMouse = null;
  document.addEventListener("pointerdown", (ev) => { if (ev.pointerType !== "mouse") return; const svg = ev.target.closest && ev.target.closest("svg.arrasta"); if (!svg) return;
    arrMouse = svg; arrTodos(svg, arrMin(svg, ev)); });
  document.addEventListener("pointermove", (ev) => { if (arrMouse && ev.pointerType === "mouse") arrTodos(arrMouse, arrMin(arrMouse, ev)); });
  document.addEventListener("pointerup", () => { arrMouse = null; });

  function textoMare(mares) {
    if (!mares || mares.length < 2) return null;
    const hh = (m) => { m = Math.round(m / 5) * 5; return m % 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${m / 60}h`; };
    const ini = 6 * 60, fim = 20 * 60;
    const dia = mares.filter((e) => e.min >= ini - 120 && e.min <= fim + 120);
    const partes = [];
    const baixa = mares.find((e) => e.tipo === "baixa" && e.min >= ini && e.min <= fim);
    const alta = mares.find((e) => e.tipo === "alta" && e.min >= ini && e.min <= fim);
    // trechos entre um extremo e outro que caem no horário de praia
    const linhas = [];
    for (let i = 0; i < mares.length - 1; i++) {
      const a = mares[i], b = mares[i + 1];
      const de = Math.max(a.min, ini), ate = Math.min(b.min, fim);
      if (ate - de < 45) continue;
      linhas.push(a.tipo === "baixa"
        ? `⬆️ <b>${hh(de)} às ${hh(ate)}</b>: maré sobe, menos areia`
        : `⬇️ <b>${hh(de)} às ${hh(ate)}</b>: maré desce, mais areia`);
    }
    if (baixa) partes.push(`Maré baixa às <b>${hh(baixa.min)}</b>: areia mais larga.`);
    if (alta) partes.push(`Maré alta às <b>${hh(alta.min)}</b>: menos areia.`);
    return { resumo: partes.join(" "), linhas, dia };
  }

  function montar({ tempo, mar, nuvens }) {
    const T = Array.isArray(tempo) ? tempo : [tempo];
    const M = mar ? (Array.isArray(mar) ? mar : [mar]) : [];
    const N = nuvens ? (Array.isArray(nuvens) ? nuvens : [nuvens]) : [];
    datas = T[0].daily.time;
    const out = {};
    PRAIAS.forEach((p, i) => {
      const t = T[i], m = M[i], h = t.hourly;
      // média das nuvens dos vários modelos, hora a hora (se não vier, usa a previsão padrão)
      const ATE_AMANHA = new Date(Date.parse(diaHoje() + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
      const nuvemTotal = {};   // céu inteiro (todas as camadas, sem desconto): pra saber se é "céu limpo" ou "sol com poucas nuvens"
      const nuvemMedia = {}, ventoMeio = {}, dirMeio = {}, chuvaModelos = {}, solChega = {}, nuvemGrossa = {};
      // Nuvem que tapa o sol, por modelo: nuvem baixa tapa quase tudo, média tapa bastante,
      // alta (o véu fino lá em cima) deixa o sol passar. Sem as camadas, usa o total do modelo.
      // "continua o que o aeroporto está vendo": se a última observação de hoje está mais nublada (ou quente/fria)
      // que a previsão, as próximas 4 horas puxam pra perto do que foi observado (cada hora um pouco menos)
      const viesHoje = (data) => {
        const agora = +relogio.format(new Date()).slice(0, 2);
        for (let hr = agora; hr >= agora - 3; hr--) {
          const ob = obsEm(p, data, hr); if (!ob) continue;
          // v19.4: se a imagem do satélite é mais nova que essa observação do aeroporto, quem manda é o satélite
          // (17/11: o aeroporto das 9h dizia 90% e continuava "nublando" as 11h e 12h com o céu já aberto)
          if (satel.t && Date.now() - satel.t <= 100 * 60000 && satel.t >= Date.parse(`${data}T${pad(hr)}:30:00-03:00`)) return null;
          const k = h.time.indexOf(`${data}T${pad(hr)}:00`); if (k < 0) return null;
          const fN = nuvemMedia[h.time[k]] ?? (h.cloud_cover[k] || 0), fT = nuvemTotal[h.time[k]] ?? (h.cloud_cover[k] || 0);
          return { agora, n: ob.nuvens - fN, tot: (ob.total ?? ob.nuvens) - fT, t: 0 };
        }
        return null;
      };
      // temperatura e vento: a última medição do INMET perto da praia "puxa" as próximas 4 horas
      const viesInmet = (data, vEm) => {
        const agora = +relogio.format(new Date()).slice(0, 2);
        for (let hr = agora; hr >= agora - 3; hr--) {
          const io = inmetEm(p, data, hr, vEm ? "vento" : "temp"); if (!io) continue;
          const k = h.time.indexOf(`${data}T${pad(hr)}:00`); if (k < 0) return null;
          return { agora: hr, t: io.t != null && h.temperature_2m[k] != null ? io.t - h.temperature_2m[k] : 0, v: vEm && io.v != null && vEm(k) != null ? io.v - vEm(k) : 0 };
        }
        return null;
      };
      const tempHoje = (d, data, hr, tc) => {
        if (d !== 0) return tc;
        const io = hr <= +relogio.format(new Date()).slice(0, 2) ? inmetEm(p, data, hr) : null;
        if (io && io.t != null) return io.t;
        const v = viesInmet(data, null); if (!v || hr <= v.agora || hr > v.agora + 4) return tc;
        return tc + v.t * (1 - (hr - v.agora) / 5);
      };
      const ventoHoje = (d, data, hr, k, vEm, dEm, rEm) => {
        const base = { v: vEm(k), vd: dEm(k), raj: rEm(k) };
        if (d !== 0) return base;
        const hAg = +relogio.format(new Date()).slice(0, 2);
        const io = hr <= hAg ? (inmetEm(p, data, hr, "vento") || ventoAeroporto(p, data, hr, hAg)) : null;
        // rajada: se a estação não registrou rajada, o vento estava constante (METAR só anota rajada quando ela existe)
        if (io && io.v != null) return { v: Math.round(io.v), vd: io.vd ?? base.vd, raj: io.raj != null ? Math.round(io.raj) : Math.round(io.v), medido: io.fonte || "INMET" };
        const vi = viesInmet(data, vEm); if (!vi || hr <= vi.agora || hr > vi.agora + 4 || base.v == null) return base;
        return { ...base, v: Math.max(0, Math.round(base.v + vi.v * (1 - (hr - vi.agora) / 5))) };
      };
      // radar: só a hora de AGORA (chuva vista agora) e a próxima (chuva chegando de perto)
      const chuvaRadar = (d, hr, c) => {
        const agora = +relogio.format(new Date()).slice(0, 2);
        const r = radar.praias[p.id];
        if (d !== 0) return c;
        if (!r || Date.now() - radar.t > 40 * 60000) { const g0 = pluvEm(p); return hr === agora && g0 && g0.m15 >= 0.2 ? Math.max(c, 90) : c; }
        // v17.6: com o movimento da chuva medido, sabemos em quantos minutos ela chega (ou para)
        const mv = movRadar(r), resta = 60 - (+relogio.format(new Date()).slice(3, 5));
        // pluviômetro (chuva medida no chão, a até 3 km): confirma ou desmente o radar na hora de agora
        const g = pluvEm(p);
        if (hr === agora && g && g.m15 >= 0.2) return Math.max(c, 90);                           // mediu chuva nos últimos 15 min
        if (hr === agora) {
          // radar vê chuva fraca/média em cima, mas o pluviômetro ao lado não mediu nada: é chuva que não chega no chão (ou passa ao lado)
          if (r.aqui === 2 && g && g.m15 === 0 && g.h01 === 0) return Math.max(Math.min(c, 50), 40);
          if (r.aqui >= 2) return Math.max(c, r.aqui === 3 ? 95 : 85);
          if (mv && mv.chega != null && mv.chega <= resta) return Math.max(c, 70);          // chega ainda nesta hora
          return r.aqui === 1 ? Math.max(c, 55) : r.perto >= 2 ? Math.max(Math.min(c, 45), 35) : Math.min(c, 20);
        }
        if (hr === agora + 1) {
          if (mv && mv.chega != null && mv.chega <= resta + 60) return Math.max(c, mv.chega <= resta ? 60 : mv.chega <= 45 ? 70 : 55);   // chega na próxima hora (mais longe = menos certeza)
          if (r.aqui >= 2) return mv && mv.para != null && mv.para <= resta ? Math.min(Math.max(c, 30), 50) : Math.max(c, 70);   // já terá parado?
          if (r.perto >= 2) return mv ? Math.max(c, 30) : Math.max(c, 50);                    // perto, mas o movimento não traz pra cá
          return r.longe != null && r.longe < 3 ? Math.min(c, 30) : c;
        }
        return c;
      };
      // tempestade agora: radar com chuva FORTE (amarelo/laranja/vermelho) em cima da praia
      // v16.8: se a conta da luz dá "vai e vem" mas quase toda a nuvem prevista é ALTA (baixa+média < 20%), é cirro fino:
      // o sol chega firme (fotos de 13/11 em Arpoador, Ipanema e Botafogo). Vira "sol com nuvens".
      const solComCirro = (ts, sol) => sol != null && sol < SOL_FIRME && sol >= SOL_FRACO && nuvemGrossa[ts] != null && nuvemGrossa[ts] < 20 ? SOL_FIRME : sol;
      // satélite manda no céu da hora de agora (e da hora da imagem), só de dia e só se a hora não é de chuva
      const morm = {};      // horas de hoje em que o satélite viu mormaço (véu fino e liso)
      const ceuSatelite = (d, hr, est) => {
        if (d === 0 && est !== "chuva" && est !== "noite" && hr < +relogio.format(new Date()).slice(0, 2)) {
          const sp = satPassado(p, diaHoje(), hr);
          if (sp != null) {
            const vp = sp.b;
            if (poucaNuvem(vp, sp.frac)) return "sol";   // v19.30
            if (vp >= SAT_GROSSA && vp < SAT_FECHADO && sp.tex != null && sp.tex < SAT_LISO) { morm[hr] = true; return "nublado"; }
            if (nuvensSoltas(vp, sp.tex, sp.frac)) return "sol";
            if (nuvemComBuracos(vp, sp.tex, sp.frac)) return "parcial";
            if (vp < SAT_GROSSA && sp.frac != null && sp.frac <= 10) return "sol";   // v19.22: zona cinza sem nuvem grossa = cirro fino
            return vp <= SAT_SOL ? "sol" : vp >= SAT_FECHADO ? "nublado" : vp >= SAT_GROSSA ? "parcial" : est;
          }
        }
        const v = satel.raio && satel.raio[p.id] != null ? satel.raio[p.id] : satel.praias[p.id];   // v19.10: o que está no caminho do sol
        if (d !== 0 || v == null || Date.now() - satel.t > 100 * 60000 || est === "chuva" || est === "noite") return est;
        const hImg = +relogio.format(new Date(satel.t)).slice(0, 2), hAgora = +relogio.format(new Date()).slice(0, 2);
        // v19.8: a hora de agora e as 2 SEGUINTES seguem o que o satélite vê agora, nos dois sentidos (abre e fecha); dali em diante,
        // a previsão dos modelos. Teste de 14 dias (3/11 a 17/11, 21 praias, conferido com o satélite depois):
        // daqui a 1 h o "céu continua igual" acerta 71% e o modelo 60%; daqui a 2 h, 65% contra 62%; a partir de 6 h o modelo ganha.
        // Chuva continua vindo do radar e dos modelos (est === "chuva" já saiu lá em cima).
        if (hr !== hImg && (hr < hAgora || hr > hAgora + 2)) return est;
        // uma imagem → [céu, mormaço?]
        const lerCeu = (im) => {
          const vv = im.raio && im.raio[p.id] != null ? im.raio[p.id] : im.praias[p.id]; if (vv == null) return null;
          const tx = im.tex && im.tex[p.id], fr = im.frac && im.frac[p.id];
          if (poucaNuvem(vv, fr)) return ["sol"];   // v19.30
          if (vv >= SAT_GROSSA && vv < SAT_FECHADO && tx != null && tx < SAT_LISO) return ["nublado", true];   // véu liso = mormaço
          if (nuvensSoltas(vv, tx, fr)) return ["sol"];   // v19.4: nuvens soltas, mais azul que nuvem → sol com nuvens
          if (nuvemComBuracos(vv, tx, fr)) return ["parcial"];   // v19.4: nuvem grossa com buracos → vai e vem
          // v19.22: zona cinza (105–115) SEM nenhum pixel de nuvem grossa no quadrado de 9 km = véu de cirro fino → sol.
          // 19/11 10h44 Botafogo: foto com sol firme e muito cirro; satélite 114, textura 13, 0% com nuvem → o app dava "vai e vem" às 11h.
          if (vv < SAT_GROSSA && fr != null && fr <= 10) return ["sol"];
          return [vv <= SAT_SOL ? "sol" : vv >= SAT_FECHADO ? "nublado" : vv >= SAT_GROSSA ? (est === "nublado" ? "nublado" : "parcial") : est];
        };
        const c1 = lerCeu(satel);
        // v19.23: "nublado" só quando as 2 imagens seguidas (10 min de diferença) dizem nublado; se a anterior não diz, fica "vai e vem".
        // 19/11 10h58 Botafogo: foto com sol e cirros; UMA imagem (10h20, que a NASA depois tirou do ar) virou o app pra nublado.
        // Teste com o histórico (5.664 casos, todas as praias, conferido 30 min depois): acerto igual (76,8%) e
        // erros grosseiros (nublado x sol) 117 → 102. Com 3 ou 4 imagens os grosseiros caíam mais, mas o acerto caía e demorava 20–30 min pra mostrar céu fechado.
        if (c1[0] === "nublado" && satel.ant) { const c0 = lerCeu(satel.ant); if (c0 && c0[0] !== "nublado") return "parcial"; }
        // v19.29: a mesma trava pro "vai e vem": se a imagem anterior via sol com nuvens, UMA imagem só não derruba pra "vai e vem".
        // 19/11 14h43 Botafogo: sol com nuvens na janela; uma imagem nova leu "nuvem com buracos" e virou 14h, 15h e 16h pra vai e vem.
        if (c1[0] === "parcial" && satel.ant) { const c0 = lerCeu(satel.ant); if (c0 && c0[0] === "sol") return "sol"; }
        if (c1[1]) morm[hr] = true;
        return c1[0];
      };
      const raioRadar = (d, hr) => { const r = radar.praias[p.id]; return d === 0 && !!r && r.aqui === 3 && Date.now() - radar.t <= 40 * 60000 && hr === +relogio.format(new Date()).slice(0, 2); };
      const urHoje = (d, data, hr, ur) => { if (d !== 0) return ur; const io = hr <= +relogio.format(new Date()).slice(0, 2) ? inmetEm(p, data, hr) : null; return io && io.ur != null ? io.ur : ur; };
      const ajustaHoje = (d, data, hr, nuv, tot, tc) => {
        if (d !== 0) return [nuv, tot, tc];
        const v = viesHoje(data); if (!v || hr <= v.agora || hr > v.agora + 4) return [nuv, tot, tc];
        const w = 1 - (hr - v.agora) / 5, c = (x) => Math.round(Math.max(0, Math.min(100, x)));
        return [c(nuv + v.n * w), c(tot + v.tot * w), tc + v.t * w];
      };
      // nov/2026: passamos a usar a COBERTURA TOTAL do céu de cada modelo (como o iPhone). O desconto por altura
      // (nuvem alta "deixa o sol passar") errava em dia de mormaço. Sem o total, cai na conta por camadas.
      const nuvemQueTapa = (nh, md, k) => {
        const tt = (nh["cloud_cover_" + md] || [])[k]; if (tt != null) return tt;
        const b = (nh["cloud_cover_low_" + md] || [])[k], m = (nh["cloud_cover_mid_" + md] || [])[k], a = (nh["cloud_cover_high_" + md] || [])[k];
        if (b == null || m == null || a == null) return null;
        return 100 * (1 - (1 - PESO_NUVEM.baixa * b / 100) * (1 - PESO_NUVEM.media * m / 100) * (1 - PESO_NUVEM.alta * a / 100));
      };
      if (N[i] && N[i].hourly) {
        const nh = N[i].hourly;
        // temperatura = mediana dos modelos (um modelo sozinho às vezes erra a hora da frente fria e "despenca" 6° de uma vez)
        const kh = {}; h.time.forEach((ts, j) => (kh[ts] = j));
        nh.time.forEach((ts, k) => {
          const tt = MODELOS_NUVEM.map((md) => (nh["temperature_2m_" + md] || [])[k]).filter((v) => v != null).sort((a, b) => a - b);
          if (tt.length >= 3 && kh[ts] != null) h.temperature_2m[kh[ts]] = tt.length % 2 ? tt[(tt.length - 1) / 2] : (tt[tt.length / 2 - 1] + tt[tt.length / 2]) / 2;
        });
        nh.time.forEach((ts, k) => {
          // v19.34 (24/12, Ipanema céu limpo e app com "sol com nuvens"): se o próprio modelo prevê o sol passando quase inteiro
          // (radiação direta ≥ 80% da de céu limpo), a nuvem dele é cirro fino: conta só o quanto ela tapa de verdade
          const limN = dniLimpo(p.lat, p.lon, ts);
          const xs = MODELOS_NUVEM.map((md) => {
            const v = nuvemQueTapa(nh, md, k); if (v == null || !limN) return v;
            const dn = (nh["direct_normal_irradiance_" + md] || [])[k]; if (dn == null) return v;
            const r = Math.min(1, dn / limN); if (r < 0.8) return v;
            const b = (nh["cloud_cover_low_" + md] || [])[k] || 0, m = (nh["cloud_cover_mid_" + md] || [])[k] || 0;
            return Math.min(v, Math.max(100 * (1 - (1 - b / 100) * (1 - m / 100)), 100 * (1 - r)));
          }).filter((v) => v != null);
          // se pelo menos 1/3 dos modelos acha que fecha (nuvem ≥ 60%), não dá pra prometer solzão: vira "sol com nuvens"
          // v19.35 (26/12, São Conrado sem nenhuma nuvem e app com "sol com nuvens" o dia todo): o "céu limpo" era a MÉDIA dos 9 modelos,
          // e 2 modelos com cirro (que nem tapava o sol) puxavam a média acima de 10%. Agora vale a MEDIANA (o que a maioria dos modelos diz),
          // já com o desconto do cirro fino de cima
          if (xs.length >= 3) { const ord = xs.slice().sort((a, b) => a - b), mi = ord.length >> 1;
            nuvemTotal[ts] = ord.length % 2 ? ord[mi] : (ord[mi - 1] + ord[mi]) / 2; }
          // regra de 1/3 só para hoje e amanhã (dias mais longe, os modelos sempre discordam; a média já mostra)
          if (xs.length >= 3) nuvemMedia[ts] = ts.slice(0, 10) <= ATE_AMANHA && xs.filter((v) => v >= DUVIDA_NUVEM).length >= xs.length / 3 ? Math.max(media(xs), SOL_ATE) : media(xs);
          // chance de chuva: quantos dos 9 modelos põem chuva de verdade (0,3 mm ou mais) naquela hora
          const ps = MODELOS_NUVEM.map((md) => (nh["precipitation_" + md] || [])[k]).filter((v) => v != null);
          if (ps.length >= 3) chuvaModelos[ts] = Math.round(100 * ps.filter((v) => v >= CHUVA_MM).length / ps.length);
          // nuvem que tapa de verdade = baixa + média (gota d'água). Cirro (alta, cristal de gelo fino) deixa o sol passar.
          const gs = MODELOS_NUVEM.map((md) => { const b = (nh["cloud_cover_low_" + md] || [])[k], m = (nh["cloud_cover_mid_" + md] || [])[k];
            return b == null || m == null ? null : 100 * (1 - (1 - b / 100) * (1 - m / 100)); }).filter((v) => v != null);
          if (gs.length >= 3) nuvemGrossa[ts] = media(gs);
          // quanto sol chega: radiação direta de cada modelo ÷ a de céu limpo naquela posição do sol (mediana dos modelos)
          const lim = dniLimpo(p.lat, p.lon, ts); if (lim != null) {
            const fs = MODELOS_NUVEM.map((md) => (nh["direct_normal_irradiance_" + md] || [])[k]).filter((v) => v != null).map((v) => Math.min(100, 100 * v / lim)).sort((a, b) => a - b);
            if (fs.length >= 3) solChega[ts] = Math.round(fs.length % 2 ? fs[(fs.length - 1) / 2] : (fs[fs.length / 2 - 1] + fs[fs.length / 2]) / 2);
          }
          // vento: o 3º mais forte dos modelos (a média "amaciava" o vento; assim, se 1/3 dos modelos vê vento, o app mostra)
          const vs = MODELOS_NUVEM.map((md) => (nh["wind_speed_10m_" + md] || [])[k]).filter((v) => v != null).sort((a, b) => a - b);
          if (vs.length >= 5) ventoMeio[ts] = vs[vs.length - 3]; else if (vs.length >= 3) ventoMeio[ts] = vs[(vs.length - 1) >> 1];
          // direção do vento: média dos modelos (soma dos vetores), a mesma turma que dá a velocidade
          let sx = 0, sy = 0, nd = 0;
          MODELOS_NUVEM.forEach((md) => { const d = (nh["wind_direction_10m_" + md] || [])[k], v = (nh["wind_speed_10m_" + md] || [])[k];
            if (d == null || v == null) return; const r = d * Math.PI / 180; sx += Math.sin(r) * Math.max(v, 1); sy += Math.cos(r) * Math.max(v, 1); nd++; });
          if (nd >= 3 && (sx || sy)) dirMeio[ts] = Math.round((Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360);
        });
      }
      const todasMares = extremosMare(m);
      // nível do mar hora a hora, já com a correção de horário (valor do modelo 45 min antes)
      const nivelEm = (data, h) => {
        if (!m || !m.hourly || !m.hourly.sea_level_height_msl) return null;
        const t = m.hourly.time, v = m.hourly.sea_level_height_msl;
        const k = t.indexOf(`${data}T${pad(h)}:00`); if (k < 1 || v[k] == null || v[k - 1] == null) return null;
        const f = MARE_ATRASO / 60; return v[k] * (1 - f) + v[k - 1] * f;
      };
      out[p.id] = datas.map((data, d) => {
        const idx = [];
        h.time.forEach((ts, k) => {
          const hr = +ts.slice(11, 13);
          if (ts.slice(0, 10) === data && hr >= HORA_INI && hr <= HORA_FIM) idx.push(k);
        });
        const val = (arr) => idx.map((k) => arr[k]).filter((v) => v != null);
        // UV: o de céu limpo (curva lisa do sol) reduzido pelas nuvens MÉDIAS dos 9 modelos (as mesmas do céu do app).
        // Antes vinha direto de um modelo só, que sobe e desce de hora em hora conforme a nuvem que só ele prevê.
        const uvEm = (k, nuv) => {
          const limpo = h.uv_index_clear_sky ? h.uv_index_clear_sky[k] : null;
          if (limpo == null) return h.uv_index ? h.uv_index[k] : null;
          // v19.6: quanto do UV passa pela nuvem = tabela do Serviço Meteorológico dos EUA (NOAA/EPA): céu limpo 100%,
          // nuvens espalhadas 89%, nuvens quebradas 73%, encoberto 31%. A conta antiga deixava passar 50% com céu fechado.
          const c = Math.min(100, Math.max(0, nuv)) / 100;
          const passa = c <= 0.375 ? 1 - 0.11 * c / 0.375 : c <= 0.75 ? 0.89 - 0.16 * (c - 0.375) / 0.375 : 0.73 - 0.42 * (c - 0.75) / 0.25;
          return Math.round(limpo * passa * 10) / 10;
        };
        // v19.6: o UV de cada hora usa a mesma nuvem do céu que o app mostra. Se o satélite, o aeroporto ou o radar
        // mudaram o céu da hora (ex.: modelo com 5% de nuvem, satélite vendo "Nublado"), o UV acompanha.
        const nuvemDoUV = (est, nuv) => est === "chuva" ? 100 : est === "nublado" ? Math.max(nuv, 90)
          : est === "parcial" ? Math.min(80, Math.max(nuv, 50)) : est === "sol" ? Math.min(nuv, 40) : nuv;
        const ventoBase = (k) => { const v = ventoMeio[h.time[k]] ?? h.wind_speed_10m[k]; return v == null ? null : Math.round(v); };
        const dirEm = (k) => dirMeio[h.time[k]] ?? (h.wind_direction_10m ? h.wind_direction_10m[k] : null);
        // ESTIMATIVA DA PEDRA (praias com "pedra" em praias.js, ex.: São Conrado), só com vento do mar (de E a SW, 70°–250°):
        // vento: o funil entre a Pedra da Gávea e o Dois Irmãos traz pra areia o vento de 80 m de altura;
        // nuvem: o ar sobe a encosta; se a base da nuvem (125 m × (temperatura − ponto de orvalho)) fica abaixo do topo
        // da Pedra da Gávea (844 m) e o vento é ≥ 10 km/h, forma nuvem presa no morro: +25% (base 600–844 m) ou +45% (abaixo de 600 m)
        const PEDRA_TOPO = 844;
        const pedraEm = (k) => {
          if (!p.pedra) return null;
          const dir = dirEm(k); if (dir == null || dir < 70 || dir > 250) return null;
          const v10 = ventoBase(k), v80 = h.wind_speed_80m ? h.wind_speed_80m[k] : null;
          // de dia (sol misturando o ar) o vento de cima desce até a areia, a uns 75% da força; de noite o ar perto do chão
          // "descola" do de cima, então o vento de 80 m NÃO é usado (fica o de 10 m)
          const hr = +h.time[k].slice(11, 13), diaClaro = hr >= 8 && hr <= 17;
          const vento = v80 != null && diaClaro ? Math.max(v10 ?? 0, Math.round(0.75 * v80)) : v10;
          const T = h.temperature_2m[k], ur = h.relative_humidity_2m ? h.relative_humidity_2m[k] : null;
          let extra = 0;
          if (T != null && ur) {
            const g = Math.log(ur / 100) + 17.62 * T / (243.12 + T), td = 243.12 * g / (17.62 - g);   // ponto de orvalho (Magnus)
            const base = 125 * (T - td);
            if (base < PEDRA_TOPO && (vento ?? 0) >= 10) extra = base < 600 ? 45 : 25;
          }
          return { vento, extra };
        };
        const ventoEm = (k) => { const pd = pedraEm(k); return pd && pd.vento != null ? pd.vento : ventoBase(k); };
        const nuvemPedra = (k, nuv) => { const pd = pedraEm(k); return pd ? Math.min(100, nuv + pd.extra) : nuv; };
        // rajada: a proporção rajada/vento do modelo padrão aplicada ao vento do meio (nunca menor que o vento)
        const rajEm = (k) => {
          const v = ventoEm(k), g = h.wind_gusts_10m ? h.wind_gusts_10m[k] : null, vb = h.wind_speed_10m[k];
          if (v == null || g == null) return null;
          const f = vb > 3 ? Math.min(2.2, Math.max(1.1, g / vb)) : 1.5;
          return Math.max(v + 1, Math.round(v * f));
        };
        // chance de chuva da hora: a dos 9 modelos; sem eles, a da previsão padrão
        const chuvaEm = (k) => chuvaModelos[h.time[k]] ?? (h.precipitation_probability[k] || 0);
        const temps = val(h.temperature_2m), chuvas = idx.map(chuvaEm), ventos = idx.map(ventoEm).filter((v) => v != null);
        let ondas = null, aguaT = null;
        if (m && m.hourly) {
          const mi = [];
          m.hourly.time.forEach((ts, k) => { const hr = +ts.slice(11, 13); if (ts.slice(0, 10) === data && hr >= HORA_INI && hr <= HORA_FIM) mi.push(k); });
          const w = mi.map((k) => ondaSurfista(p, m.hourly, k)).filter((v) => v != null);
          const s = mi.map((k) => aguaPraia(p, m.hourly.sea_surface_temperature[k])).filter((v) => v != null);
          if (w.length) ondas = Math.max(...w);
          if (s.length) aguaT = media(s);
        }
        if (p.baia && ondas != null) ondas = Math.min(ondas, 0.5);
        // v19.33: o boletim do INEA vale até 4 dias depois da coleta; depois disso o app mostra "aguardando novo boletim"
        const propBruto = balneab.praias[p.id];
        const aguaVencida = !!(propBruto && typeof propBruto === "object" && propBruto.data &&
          (Date.now() - new Date(propBruto.data + "T12:00:00-03:00").getTime()) / 86400000 > 4);
        const prop = aguaVencida ? null : propBruto;
        return {
          data,
          temp: temps.length ? Math.round(Math.max(...temps)) : 0,
          chuvaMax: chuvas.length ? Math.max(...chuvas) : 0,
          // vento do dia: o mais forte no horário de praia (9h às 17h), não o do dia inteiro
          vento: (() => { const vs = idx.filter((k) => { const hr = +h.time[k].slice(11, 13); return hr >= 9 && hr <= 17; }).map(ventoEm).filter((v) => v != null); return vs.length ? Math.round(Math.max(...vs)) : (ventos.length ? Math.round(Math.max(...ventos)) : 0); })(),
          uv: (() => { const us = idx.map((k) => uvEm(k, Math.round(nuvemMedia[h.time[k]] ?? (h.cloud_cover[k] || 0)))).filter((v) => v != null); return us.length ? Math.round(Math.max(...us)) : Math.round(t.daily.uv_index_max[d] || 0); })(),
          hoje: d === 0,
          ondas: ondas == null ? null : Math.round(ondas * 10) / 10,
          agua: aguaT == null ? null : Math.round(aguaT * 10) / 10,
          nascer: (t.daily.sunrise[d] || "").slice(11, 16) || "05:30",
          porDoSol: (t.daily.sunset[d] || "").slice(11, 16) || "18:30",
          propria: prop && typeof prop === "object" ? prop.propria : prop === true ? true : prop === false ? false : null,
          aguaData: prop && typeof prop === "object" ? prop.data : null,
          aguaVelha: aguaVencida ? propBruto : null,
          aguaOk: prop && typeof prop === "object" ? prop.ok : null,
          aguaTotal: prop && typeof prop === "object" ? prop.total : null,
          surfe: p.mar == null ? null : (() => {
            if (!m || !m.hourly) return null;
            const mh = m.hourly, g = (nome, k) => (mh[nome] ? mh[nome][k] : null);
            const res = [];
            for (let hr = HORA_INI; hr <= HORA_FIM; hr++) {
              const ts = `${data}T${pad(hr)}:00`, k = mh.time.indexOf(ts), kt = h.time.indexOf(ts);
              if (k < 0 || g("wave_height", k) == null) continue;
              // praia de baía: o modelo de ondas não enxerga a baía; limita em 0,5 m, igual ao quadradinho "Mar"
              // cada parte também é reduzida quando vem de lado (pedras e pontas abrigam a praia)
              const lim = (v, d) => (v == null ? v : p.baia ? Math.min(v * expoOnda(p, d), 0.5) : v * expoOnda(p, d));
              res.push({ h: hr,
                alt: ondaSurfista(p, mh, k), dir: g("wave_direction", k), per: g("wave_period", k),
                sw: { a: lim(g("swell_wave_height", k), g("swell_wave_direction", k)), d: g("swell_wave_direction", k), p: g("swell_wave_period", k) },
                sw2: { a: lim(g("secondary_swell_wave_height", k), g("secondary_swell_wave_direction", k)), d: g("secondary_swell_wave_direction", k), p: g("secondary_swell_wave_period", k) },
                vg: { a: lim(g("wind_wave_height", k), g("wind_wave_direction", k)), d: g("wind_wave_direction", k) },
                v: kt >= 0 ? ventoEm(kt) : null, vd: kt >= 0 ? dirEm(kt) : null, raj: kt >= 0 ? rajEm(kt) : null });
            }
            return res.length ? res : null;
          })(),
          marH: (() => {
            if (!m || !m.hourly) return [];
            const r = [];
            for (let hr = HORA_INI; hr <= HORA_FIM; hr++) {
              const k = m.hourly.time.indexOf(`${data}T${pad(hr)}:00`);
              if (k < 0) continue;
              const o = ondaSurfista(p, m.hourly, k);
              r.push({ h: hr, o, s: aguaPraia(p, m.hourly.sea_surface_temperature[k]), d: m.hourly.wave_direction ? m.hourly.wave_direction[k] : null, per: m.hourly.wave_period ? m.hourly.wave_period[k] : null });
            }
            return r;
          })(),
          mareDia: Array.from({ length: 24 }, (_, i) => ({ h: i, n: nivelEm(data, i) })).filter((q) => q.n != null),
          // treino cedo: hora a hora das 4h às 11h (inclui antes do sol nascer)
          cedo: Array.from({ length: 8 }, (_, i) => 4 + i).map((hr) => {
            const k = h.time.indexOf(`${data}T${pad(hr)}:00`); if (k < 0) return null;
            const ur = h.relative_humidity_2m ? h.relative_humidity_2m[k] : null;
            const km = m && m.hourly ? m.hourly.time.indexOf(`${data}T${pad(hr)}:00`) : -1;
            const o = km >= 0 ? ondaSurfista(p, m.hourly, km) : null, s = km >= 0 ? aguaPraia(p, m.hourly.sea_surface_temperature[km]) : null;
            return { h: hr, t: h.temperature_2m[k], ur, chuva: chuvaRadar(d, hr, chuvaEm(k)), v: ventoEm(k), raj: rajEm(k),
              uv: uvEm(k, Math.round(nuvemMedia[h.time[k]] ?? (h.cloud_cover[k] || 0))), mare: nivelEm(data, hr),
              o: o == null ? null : Math.round(o * 10) / 10, s, propria: prop && typeof prop === "object" ? prop.propria : prop === true ? true : prop === false ? false : null };
          }).filter(Boolean),
          // as 24 horas do dia (para o "Céu hora a hora" estilo iPhone: madrugada e noite também)
          dia24: Array.from({ length: 24 }, (_, hr) => {
            const k = h.time.indexOf(`${data}T${pad(hr)}:00`); if (k < 0 || h.temperature_2m[k] == null) return null;
            let chuva = chuvaEm(k), nuvens = Math.round(nuvemMedia[h.time[k]] ?? (h.cloud_cover[k] || 0));
            let tot = Math.round(nuvemTotal[h.time[k]] ?? (h.cloud_cover[k] || 0));
            const n0 = nuvens;
            // igual às horas do cartão: hoje, o que já passou vem do aeroporto
            const ob = d === 0 && hr <= +relogio.format(new Date()).slice(0, 2) ? obsEm(p, data, hr) : null;
            if (ob) { nuvens = ob.nuvens; const tOb = Math.max(ob.nuvens, ob.total ?? ob.nuvens); tot = tOb <= 25 ? Math.min(tOb, tot) : tOb; }   // v19.35: só "FEW" no aeroporto (nuvenzinha lá longe) não tira o "céu limpo" se os modelos dizem limpo
            if (d === 0 && hr < +relogio.format(new Date()).slice(0, 2)) chuva = chuvaMedida(p, data, hr, chuva, ob); else if (ob) chuva = ob.chuva ? Math.max(chuva, 80) : Math.min(chuva, 20);
            chuva = chuvaRadar(d, hr, chuva);
            let tC = h.temperature_2m[k];
            if (!ob) [nuvens, tot] = ajustaHoje(d, data, hr, nuvens, tot, tC);
            tC = tempHoje(d, data, hr, tC);
            nuvens = nuvemPedra(k, nuvens); tot = nuvemPedra(k, tot);
            const nas = minutosDe((t.daily.sunrise[d] || "").slice(11, 16) || "05:30"), por = minutosDe((t.daily.sunset[d] || "").slice(11, 16) || "18:30");
            const escuro = hr * 60 + 30 < nas - 10 || hr * 60 + 30 > por + 10;
            return { h: hr, t: tC, ur: urHoje(d, data, hr, h.relative_humidity_2m ? h.relative_humidity_2m[k] : null), chuva, nuvens, tot,
              est: escuro ? (chuva >= 50 ? "chuva" : nuvens >= 70 ? "nublado" : "noite") : ceuSatelite(d, hr, estadoHora(chuva, nuvens, !ob && Math.abs(nuvens - n0) < 10 ? solComCirro(h.time[k], solChega[h.time[k]] ?? null) : null)), raio: raioRadar(d, hr), mormaco: d === 0 && !!morm[hr] };
          }).filter(Boolean),
          mareHoras: Array.from({ length: 15 }, (_, i) => ({ h: 6 + i, n: nivelEm(data, 6 + i) })).filter((q) => q.n != null),
          mares: todasMares.filter((e) => e.data < data).slice(-1).map((e) => ({ ...e, min: e.min - 1440 })).concat(todasMares.filter((e) => e.data === data)).concat(todasMares.filter((e) => e.data > data).slice(0, 1).map((e) => ({ ...e, min: e.min + 1440 }))),
          horas: idx.map((k) => {
            let chuva = chuvaEm(k);
            let nuvens = Math.round(nuvemMedia[h.time[k]] ?? (h.cloud_cover[k] || 0));
            const n0 = nuvens;
            const hr = +h.time[k].slice(11, 13);
            // hoje, horas que já passaram (e a de agora): usa o que foi observado de verdade no aeroporto
            const ob = d === 0 && hr <= +relogio.format(new Date()).slice(0, 2) ? obsEm(p, data, hr) : null;
            let tot = Math.round(nuvemTotal[h.time[k]] ?? (h.cloud_cover[k] || 0));
            if (ob) { nuvens = ob.nuvens; const tOb = Math.max(ob.nuvens, ob.total ?? ob.nuvens); tot = tOb <= 25 ? Math.min(tOb, tot) : tOb; }   // v19.35: só "FEW" no aeroporto (nuvenzinha lá longe) não tira o "céu limpo" se os modelos dizem limpo
            if (d === 0 && hr < +relogio.format(new Date()).slice(0, 2)) chuva = chuvaMedida(p, data, hr, chuva, ob); else if (ob) chuva = ob.chuva ? Math.max(chuva, 80) : Math.min(chuva, 20);
            chuva = chuvaRadar(d, hr, chuva);
            let tC = h.temperature_2m[k];
            if (!ob) [nuvens, tot] = ajustaHoje(d, data, hr, nuvens, tot, tC);
            tC = tempHoje(d, data, hr, tC);
            nuvens = nuvemPedra(k, nuvens); tot = nuvemPedra(k, tot);
            // hora sem sol (antes do nascer ou depois do pôr): mostra noite, a não ser que chova
            const nas = minutosDe((t.daily.sunrise[d] || "").slice(11, 16) || "05:30"), por = minutosDe((t.daily.sunset[d] || "").slice(11, 16) || "18:30");
            const escuro = hr * 60 + 30 < nas - 10 || hr * 60 + 30 > por + 10;
            // quanto sol chega (só quando a nuvem é a dos modelos: se o aeroporto/correção mexeu, vale a regra da nuvem)
            const sol = !ob && Math.abs(nuvens - n0) < 10 ? solComCirro(h.time[k], solChega[h.time[k]] ?? null) : null;
            const est = escuro ? (chuva >= 50 ? "chuva" : "noite") : ceuSatelite(d, hr, estadoHora(chuva, nuvens, sol));
            const vt = ventoHoje(d, data, hr, k, ventoEm, dirEm, rajEm);
            return { h: hr, t: Math.round(tC), chuva, nuvens, tot, sol, est, uv: uvEm(k, nuvemDoUV(est, nuvens)), v: vt.v,
              vd: vt.vd, raj: vt.raj, medido: vt.medido, raio: raioRadar(d, hr), mormaco: d === 0 && !!morm[hr] };
          })
        };
      });
    });
    // previsão guardada de outro dia: começa no dia de hoje
    const k = datas.findIndex((d) => d >= diaHoje());
    if (k > 0) { datas = datas.slice(k); Object.keys(out).forEach((id) => { out[id] = out[id].slice(k).map((x, i) => ({ ...x, hoje: i === 0 })); }); }
    previsao = out;
  }

  // ---------- treino cedo ----------
  // Limites de vento (vento médio da previsão, km/h): [bom até, atrapalha até]; acima disso é ruim.
  // Estimativa a partir do peso/tamanho oficial de cada bola e de quanto o vento desvia a jogada; ajustável com o feedback.
  // (o robô scripts/treino.py usa os MESMOS limites: se mudar aqui, mude lá)
  // ícones desenhados de cada esporte (bola de tênis, vôlei, bola preta e branca no futevôlei, pé + bola na altinha, raquete de frescobol, tênis de corrida)
  const ICONES_ESP = {
  beach: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#D9EA3F" stroke="#B7C928" stroke-width="1"/><path d="M5.2 9.2C11.5 12.6 11.5 19.4 5.2 22.8M26.8 9.2C20.5 12.6 20.5 19.4 26.8 22.8" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg>',
  volei: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><defs><clipPath id="cv"><circle cx="16" cy="16" r="13"/></clipPath></defs><circle cx="16" cy="16" r="13" fill="#fff"/><g clip-path="url(#cv)" fill="none" stroke-linecap="round"><path d="M16 16C15 10 11 5 4 6" stroke="#1F57B8" stroke-width="3.2"/><path d="M16 16C21 13 27 14 30 19" stroke="#F4C21C" stroke-width="3.2"/><path d="M16 16C12 20 12 26 15 31" stroke="#1F57B8" stroke-width="3.2"/><path d="M11 3C10 9 6 12 2 12" stroke="#F4C21C" stroke-width="3.2"/><path d="M29 10C24 9 21 5 21 2" stroke="#1F57B8" stroke-width="3.2"/><path d="M5 25C9 22 14 25 16 30" stroke="#F4C21C" stroke-width="2.6"/></g><circle cx="16" cy="16" r="13" fill="none" stroke="#1F3F7A" stroke-width="1.3"/></svg>',
  futev: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><defs><clipPath id="cf"><circle cx="16" cy="16" r="13"/></clipPath></defs><circle cx="16" cy="16" r="13" fill="#fff"/><g clip-path="url(#cf)"><g fill="#1A1A1A"><polygon points="16.00,11.40 20.37,14.58 18.70,19.72 13.30,19.72 11.63,14.58"/><polygon points="22.17,7.51 20.57,2.59 24.76,-0.45 28.94,2.59 27.34,7.51"/><polygon points="25.99,19.24 30.17,16.20 34.36,19.24 32.76,24.16 27.58,24.16"/><polygon points="16.00,26.50 20.18,29.54 18.59,34.46 13.41,34.46 11.82,29.54"/><polygon points="6.01,19.24 4.42,24.16 -0.76,24.16 -2.36,19.24 1.83,16.20"/><polygon points="9.83,7.51 4.66,7.51 3.06,2.59 7.24,-0.45 11.43,2.59"/></g><path d="M16.00 11.40L16.00 6.70 M16.00 6.70L4.66 7.51 M16.00 6.70L27.34 7.51 M20.37 14.58L24.84 13.13 M24.84 13.13L20.57 2.59 M24.84 13.13L27.58 24.16 M18.70 19.72L21.47 23.52 M21.47 23.52L30.17 16.20 M21.47 23.52L11.82 29.54 M13.30 19.72L10.53 23.52 M10.53 23.52L20.18 29.54 M10.53 23.52L1.83 16.20 M11.63 14.58L7.16 13.13 M7.16 13.13L4.42 24.16 M7.16 13.13L11.43 2.59" stroke="#1A1A1A" stroke-width="0.90" fill="none"/></g><circle cx="16" cy="16" r="13" fill="none" stroke="#1A1A1A" stroke-width="1.2"/></svg>',
  altinha: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><text x="-1" y="29" font-size="23">🦶</text><defs><clipPath id="ca"><circle cx="23.5" cy="8.5" r="6.8"/></clipPath></defs><circle cx="23.5" cy="8.5" r="6.8" fill="#fff"/><g clip-path="url(#ca)"><g fill="#1A1A1A"><polygon points="23.50,6.09 25.79,7.76 24.91,10.45 22.09,10.45 21.21,7.76"/><polygon points="26.73,4.06 25.89,1.48 28.08,-0.11 30.27,1.48 29.43,4.06"/><polygon points="28.72,10.20 30.91,8.61 33.10,10.20 32.27,12.77 29.56,12.77"/><polygon points="23.50,13.99 25.69,15.58 24.85,18.16 22.15,18.16 21.31,15.58"/><polygon points="18.28,10.20 17.44,12.77 14.73,12.77 13.90,10.20 16.09,8.61"/><polygon points="20.27,4.06 17.57,4.06 16.73,1.48 18.92,-0.11 21.11,1.48"/></g><path d="M23.50 6.09L23.50 3.64 M23.50 3.64L17.57 4.06 M23.50 3.64L29.43 4.06 M25.79 7.76L28.13 7.00 M28.13 7.00L25.89 1.48 M28.13 7.00L29.56 12.77 M24.91 10.45L26.36 12.44 M26.36 12.44L30.91 8.61 M26.36 12.44L21.31 15.58 M22.09 10.45L20.64 12.44 M20.64 12.44L25.69 15.58 M20.64 12.44L16.09 8.61 M21.21 7.76L18.87 7.00 M18.87 7.00L17.44 12.77 M18.87 7.00L21.11 1.48" stroke="#1A1A1A" stroke-width="0.47" fill="none"/></g><circle cx="23.5" cy="8.5" r="6.8" fill="none" stroke="#1A1A1A" stroke-width="1"/></svg>',
  fresco: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><g transform="rotate(-35 14 14)"><ellipse cx="14" cy="11" rx="8" ry="9.5" fill="#D99A55" stroke="#9C6127" stroke-width="1.3"/><path d="M10 6c2-1.5 6-1.5 8 0" stroke="#F3C48C" stroke-width="1.4" fill="none" stroke-linecap="round"/><rect x="11.8" y="19.5" width="4.4" height="10" rx="1.6" fill="#2E2E3A"/></g><circle cx="26" cy="7" r="3.8" fill="#FF7A2F" stroke="#D35A15" stroke-width="1"/></svg>',
  natacao: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><circle cx="21" cy="11" r="4.6" fill="#F4C9A0"/><path d="M16.6 10.2a4.6 4.6 0 0 1 8.8-.6c-2.8-1-6-1-8.8.6z" fill="#FF5A4E"/><path d="M15.6 10.6c1 .4 2.1.4 3-.1M21.8 10.4c1 .5 2.2.5 3.2 0" stroke="#10283A" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M4 17.5c3-4.5 7.5-6.5 12-5.5" stroke="#F4C9A0" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M2 20.5c2.3 0 2.3-1.8 4.6-1.8s2.3 1.8 4.6 1.8 2.3-1.8 4.6-1.8 2.3 1.8 4.6 1.8 2.3-1.8 4.6-1.8 2.3 1.8 4.6 1.8" stroke="#1E8FC6" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M2 25.5c2.3 0 2.3-1.8 4.6-1.8s2.3 1.8 4.6 1.8 2.3-1.8 4.6-1.8 2.3 1.8 4.6 1.8 2.3-1.8 4.6-1.8 2.3 1.8 4.6 1.8" stroke="#7FD3F0" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  corrida: '<svg class="ic-esp" aria-hidden="true" viewBox="0 0 32 32"><path d="M3 22.5c0-3 1-6.5 2.5-9.5.5-1 1.8-1.2 2.6-.4 1.6 1.6 3.6 2.2 5.4 1.6l2.6-.9c.9-.3 1.9 0 2.4.8l2 3c.6.9 1.5 1.5 2.6 1.7l4.6.8c1.8.3 3.1 1.9 3.1 3.7v.4H3z" fill="#FF6B3D"/><path d="M3 24.2h26.8v1.6c0 1-.8 1.8-1.8 1.8H4.8c-1 0-1.8-.8-1.8-1.8z" fill="#fff" stroke="#10283A" stroke-width="1"/><path d="M11 15.5l1.6 2.6M14 14.5l1.6 2.6M17 14l1.6 2.6" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>'
  };
  const ESPORTES = {
    beach:  { nome: "Beach tennis", ic: ICONES_ESP.beach, vento: [7, 13] },
    volei:  { nome: "Vôlei", ic: ICONES_ESP.volei, vento: [8, 15] },
    futev:  { nome: "Futevôlei", ic: ICONES_ESP.futev, vento: [12, 20] },   // bom até 12: retorno de quem joga (out/2026)
    altinha:{ nome: "Altinha", ic: ICONES_ESP.altinha, vento: [10, 18] },
    fresco: { nome: "Frescobol", ic: ICONES_ESP.fresco, vento: [12, 20] },
    corrida:{ nome: "Corrida", ic: ICONES_ESP.corrida, vento: [25, 35] },
    // natação no mar: o que manda são as ondas na praia (já com o abrigo da praia); vento só faz marola
    natacao:{ nome: "Natação", ic: ICONES_ESP.natacao, vento: [15, 22], ondas: [0.6, 1.0] }
  };
  const HORAS_TREINO = [5, 6, 7, 8, 9];
  const SEMANA_CURTA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const MAX_TREINOS = 5;
  // meus treinos: [{ id, esp, praia, hora, dias: [1..7 = seg..dom], piso }] e se o aviso da véspera está ligado
  let treinos = guarda.ler("pm-treinos") || [];
  let avisoTreino = !!guarda.ler("pm-treino-aviso");
  let trTela = { modo: null, id: null, rascunho: null };     // modo: escolher | form | notif | lista | detalhe
  // aviso na véspera: uma etiqueta por treino no OneSignal. Nome "tr_esporte_praia_hora", valor = dias da semana
  // somados como bits (seg = 1, ter = 2, qua = 4, ... dom = 64). O robô manda para quem tem o bit do dia seguinte.
  const etiquetasTreino = () => {
    if (!avisoTreino) return {};
    const tags = {};
    treinos.forEach((t) => { const k = `tr_${t.esp}_${t.praia}_${t.hora}`; tags[k] = String((+tags[k] || 0) | t.dias.reduce((s, d) => s | (1 << (d - 1)), 0)); });
    return tags;
  };
  const gravaTreinos = () => {
    guarda.gravar("pm-treinos", treinos);
    guarda.gravar("pm-treino-aviso", avisoTreino);
    if (window.pmPush) window.pmPush.etiquetas(etiquetasTreino());
  };
  // calor + umidade: "temperatura de bulbo úmido de globo" (WBGT) na sombra, que é o que o ACSM usa para corridas.
  // Bulbo úmido pela fórmula de Stull (2011); na sombra, WBGT ≈ 0,7 × bulbo úmido + 0,3 × temperatura.
  const bulbo = (t, ur) => {
    if (t == null) return null;
    if (ur == null) return t - 2.8;
    const tw = t * Math.atan(0.151977 * Math.sqrt(ur + 8.313659)) + Math.atan(t + ur) - Math.atan(ur - 1.676331) + 0.00391838 * Math.pow(ur, 1.5) * Math.atan(0.023101 * ur) - 4.686035;
    return 0.7 * tw + 0.3 * t;
  };
  // 0 bom, 1 atrapalha, 2 ruim, e o porquê
  function notaTreino(q, esp) {
    const E = ESPORTES[esp], motivos = [];
    let n = 0;
    if (esp === "natacao") {
      // nadar na chuva não estraga o treino; o que pesa é o mar
      if (q.chuva >= 50) { n = 1; motivos.push("chuva"); }
      if (q.o != null) { const no = q.o <= E.ondas[0] ? 0 : q.o <= E.ondas[1] ? 1 : 2; if (no) motivos.push(no === 2 ? "ondas grandes" : "mar mexido"); n = Math.max(n, no); }
      if (q.v != null && q.v > E.vento[0]) { const nv = q.v > E.vento[1] ? 2 : 1; motivos.push(nv === 2 ? "vento forte" : "marola do vento"); n = Math.max(n, nv); }
      if (q.propria === false) { n = Math.max(n, 1); motivos.push("água imprópria"); }
      if (q.s != null && q.s < 19) { n = Math.max(n, 1); motivos.push("água gelada"); }
      return { n, motivos };
    }
    if (q.chuva >= 50) { n = 2; motivos.push("chuva"); } else if (q.chuva >= 30) { n = 1; motivos.push("chance de chuva"); }
    if (esp === "corrida") {
      const w = bulbo(q.t, q.ur);
      if (w != null && w >= 28) { n = 2; motivos.push("calor perigoso"); } else if (w != null && w >= 23) { n = Math.max(n, 1); motivos.push("abafado"); }
      if (q.v != null && q.v > E.vento[1]) { n = Math.max(n, 1); motivos.push("vento forte"); }
    } else if (q.v != null) {
      let nv = q.v <= E.vento[0] ? 0 : q.v <= E.vento[1] ? 1 : 2;
      if (q.raj != null && q.raj >= E.vento[1] + 10 && nv < 2) nv++;          // rajada forte piora um nível
      if (nv) motivos.push(nv === 2 ? "vento forte" : "vento");
      n = Math.max(n, nv);
    }
    return { n, motivos };
  }
  const NOTA_TXT = (esp) => { const v = esp === "corrida" ? "correr" : esp === "natacao" ? "nadar" : "jogar"; return [`Ótimo pra ${v}`, "Dá, mas atrapalha", `Ruim pra ${v}`]; };
  const NOTA_CURTA = ["ótimo", "atrapalha", "ruim"];
  function horaAgora() {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).split(":");
    return { h: +p[0], m: +p[1] };
  }
  const diaSemana = (data) => { const w = new Date(data + "T12:00:00Z").getUTCDay(); return w === 0 ? 7 : w; };   // 1 seg ... 7 dom
  const nomeDiaTreino = (d) => d === 0 ? "Hoje" : d === 1 ? "Amanhã" : SEMANA_CURTA[diaSemana(datas[d]) - 1];
  // próxima sessão desse treino dentro da previsão (hoje só se o horário ainda não passou)
  function proximaSessao(t) {
    const agora = horaAgora();
    for (let d = 0; d < datas.length; d++) {
      if (!t.dias.includes(diaSemana(datas[d]))) continue;
      if (d === 0 && agora.h >= t.hora) continue;
      const x = previsao[t.praia] && previsao[t.praia][d], q = x && x.cedo ? x.cedo.find((y) => y.h === t.hora) : null;
      if (q) return { d, x, q, nota: notaTreino(q, t.esp) };
    }
    return null;
  }
  function sessaoDia(t, d) {
    const x = previsao[t.praia] && previsao[t.praia][d], q = x && x.cedo ? x.cedo.find((y) => y.h === t.hora) : null;
    return q ? { d, x, q, nota: notaTreino(q, t.esp) } : null;
  }
  const textoDias = (dias) => dias.length === 7 ? "Todo dia" : dias.slice().sort().map((d) => SEMANA_CURTA[d - 1]).join(", ");
  const nomePraia = (id) => (PRAIAS.find((p) => p.id === id) || {}).nome || id;

  function desenharBotaoTreino() {
    const b = $("#abrirTreino"); if (!b) return;
    const prox = treinos.map((t) => ({ t, s: proximaSessao(t) })).filter((z) => z.s).sort((a, b2) => a.s.d - b2.s.d || a.t.hora - b2.t.hora)[0];
    b.querySelector("small").textContent = prox
      ? `${nomeDiaTreino(prox.s.d)} ${prox.t.hora}h: ${NOTA_CURTA[prox.s.nota.n]}`
      : treinos.length ? "Seus treinos" : "Dá jogo amanhã?";
  }
  function abrirTreino() {
    contar("abriu-treino");
    // v19.10: a lista "Meus treinos" continua na seta de voltar. Se tem treino de hoje esperando a avaliação, abre a lista.
    const agora = horaAgora(), hojeData = datas[0], hojeSem = diaSemana(hojeData);
    // um treino só: abre direto no detalhe; dois ou mais: abre na lista "Meus treinos" (tocando, vai pro detalhe)
    const pendFb = treinos.some((t) => t.dias.includes(hojeSem) && agora.h >= t.hora + 1 && t.criado !== hojeData && !guarda.ler(`pm-fb-${hojeData}-${t.id}`));
    trTela = !treinos.length ? { modo: "escolher", id: null, rascunho: null }
      : treinos.length === 1 && !pendFb ? { modo: "detalhe", id: treinos[0].id, rascunho: null }
      : { modo: "lista", id: null, rascunho: null };
    desenharTreino(); $("#treinoTela").hidden = false;   // v19.31: sem travar a rolagem da página (ver abaixo)
  }
  function fecharTreino() { $("#treinoTela").hidden = true; document.body.style.overflow = ""; desenharBotaoTreino(); }
  const irTreino = (modo, extra) => { trTela = Object.assign({ modo, id: null, rascunho: null }, extra || {}); desenharTreino(); $("#treinoTela").scrollTop = 0; };

  // faixa hora a hora (5h às 10h) de um treino num dia
  function faixaTreino(t, x, mini) {
    const cls = ["bom", "medio", "ruim"], corrida = t.esp === "corrida", nada = t.esp === "natacao";
    return `<div class="tr-faixa${mini ? " mini" : ""}">${(x.cedo || []).filter((y) => y.h >= 5 && y.h <= 10).map((y) => { const nt = notaTreino(y, t.esp);
      const v = corrida ? Math.round(y.t) + "°" : nada ? (y.o != null ? fmt1(y.o) : "–") : (y.v ?? "–");
      const u = corrida ? (y.chuva >= 30 ? y.chuva + "% 🌧" : "") : nada ? "m" : "km/h";
      return `<div class="tr-h ${cls[nt.n]}${y.h === t.hora ? " meu" : ""}"><span class="hr">${y.h}h</span><span class="v">${v}</span>${mini ? (corrida ? "" : `<span class="u">${u}</span>`) : `<span class="u">${u}</span>`}</div>`; }).join("")}</div>`;   // v19.10: a lista também mostra a unidade (km/h, m)
  }
  const CEU_TREINO = '<span class="tr-disco"></span><span class="tr-mar"></span><span class="tr-reflexo"></span>';
  const NOTA_RODAPE = '<p class="tr-nota">* Os limites de vento são estimativas e estão sujeitos a mudanças. Contamos também com o seu feedback para melhorar cada vez mais a nossa precisão.</p>';

  function desenharTreino() {
    const corpo = $("#treinoCorpo"), m = trTela.modo;
    $("#treinoVoltar").hidden = m === "lista" || (m === "escolher" && !treinos.length) || m === "notif";

    if (m === "escolher") {
      const so1 = !!trTela.avulso;
      corpo.innerHTML = `
        <div class="tr-ceu curto">${CEU_TREINO}<div class="tr-veredito"><h3>${so1 ? "Qual esporte?" : treinos.length ? "Mais um esporte" : "Quais esportes você pratica?"}</h3>
          <p>${so1 ? "Escolha o esporte e o dia que você está pensando em ir." : treinos.length ? "Escolha o esporte que você quer adicionar." : "Escolha um para começar. Depois você diz se é toda semana ou só um dia."}</p></div></div>
        <div class="tr-card tr-esportes">${Object.entries(ESPORTES).map(([k, e]) => `<button data-esp="${k}"><span>${e.ic}</span>${e.nome}</button>`).join("")}</div>`;
      corpo.querySelectorAll("[data-esp]").forEach((b) => b.onclick = () =>
        irTreino("form", { rascunho: { id: null, esp: b.dataset.esp, praia: "ipanema", hora: 6, dias: [], piso: "orla", tipo: so1 ? "avulso" : "fixo", d: 1 } }));
      return;
    }

    if (m === "form") {
      const r = trTela.rascunho, E = ESPORTES[r.esp];
      corpo.innerHTML = `
        <div class="tr-card tr-form">
          <p class="tr-form-esp"><span>${E.ic}</span>${E.nome}</p>
          ${r.id ? "" : `<div class="tr-tipo"><button data-tipo="fixo" class="${r.tipo !== "avulso" ? "on" : ""}">Toda semana</button><button data-tipo="avulso" class="${r.tipo === "avulso" ? "on" : ""}">Só um dia</button></div>`}
          ${r.tipo === "avulso"
            ? `<p class="tr-rot">Que dia você está pensando em ir?</p>
               <div class="tr-dias">${datas.map((_, d) => `<button data-diaum="${d}" class="${d === r.d ? "on" : ""}">${nomeDiaTreino(d)}</button>`).join("")}</div>`
            : `<p class="tr-rot">Em que dias?</p>
               <div class="tr-dias">${SEMANA_CURTA.map((nm, i) => `<button data-dia="${i + 1}" class="${r.dias.includes(i + 1) ? "on" : ""}">${nm}</button>`).join("")}</div>`}
          <p class="tr-rot">Que horas?</p>
          <div class="tr-dias">${HORAS_TREINO.map((hh) => `<button data-hora="${hh}" class="${hh === r.hora ? "on" : ""}">${hh}h</button>`).join("")}</div>
          <p class="tr-rot">Em que praia?</p>
          <select class="tr-select" id="trPraia">${PRAIAS.map((z) => `<option value="${z.id}"${z.id === r.praia ? " selected" : ""}>${z.nome}</option>`).join("")}</select>
          ${r.esp === "corrida" ? `<p class="tr-rot">Onde você corre?</p><div class="tr-dias"><button data-piso="orla" class="${r.piso === "orla" ? "on" : ""}">Orla</button><button data-piso="areia" class="${r.piso === "areia" ? "on" : ""}">Areia</button></div>` : ""}
          <button class="tr-ligar" id="trSalvar">${r.tipo === "avulso" ? "Ver a previsão" : "Salvar"}</button>
          <p class="tr-aviso-msg" id="trFormMsg"></p>
          ${r.id ? '<button class="tr-remover" id="trRemover">Remover esse treino</button>' : ""}
        </div>`;
      corpo.querySelectorAll("[data-dia]").forEach((b) => b.onclick = () => { const d = +b.dataset.dia;
        r.dias = r.dias.includes(d) ? r.dias.filter((z) => z !== d) : r.dias.concat(d).sort(); b.classList.toggle("on", r.dias.includes(d)); });
      corpo.querySelectorAll("[data-hora]").forEach((b) => b.onclick = () => { r.hora = +b.dataset.hora; corpo.querySelectorAll("[data-hora]").forEach((z) => z.classList.toggle("on", z === b)); });
      corpo.querySelectorAll("[data-piso]").forEach((b) => b.onclick = () => { r.piso = b.dataset.piso; corpo.querySelectorAll("[data-piso]").forEach((z) => z.classList.toggle("on", z === b)); });
      $("#trPraia").onchange = (e) => { r.praia = e.target.value; };
      corpo.querySelectorAll("[data-tipo]").forEach((b) => b.onclick = () => { r.tipo = b.dataset.tipo; desenharTreino(); });
      corpo.querySelectorAll("[data-diaum]").forEach((b) => b.onclick = () => { r.d = +b.dataset.diaum; corpo.querySelectorAll("[data-diaum]").forEach((z) => z.classList.toggle("on", z === b)); });
      $("#trSalvar").onclick = () => {
        if (r.tipo === "avulso") {             // só um dia: mostra a previsão, sem salvar nada
          (window.pmEventos = window.pmEventos || []).push("treino-avulso-" + r.esp);
          return irTreino("detalhe", { avulso: { ...r } });
        }
        if (!r.dias.length) { $("#trFormMsg").textContent = "Escolha pelo menos um dia."; return; }
        const primeiro = !treinos.length;
        if (r.id) treinos = treinos.map((t) => t.id === r.id ? { ...r } : t);
        else { const { tipo, d, ...fixo } = r; treinos.push({ ...fixo, id: Date.now().toString(36), criado: datas[0] }); }
        gravaTreinos();
        (window.pmEventos = window.pmEventos || []).push("treino-" + r.esp);
        irTreino(primeiro && !avisoTreino ? "notif" : "lista");
      };
      if (r.id) $("#trRemover").onclick = () => { treinos = treinos.filter((t) => t.id !== r.id); gravaTreinos(); irTreino(treinos.length ? "lista" : "escolher"); };
      return;
    }

    if (m === "notif") {
      corpo.innerHTML = `
        <div class="tr-ceu curto">${CEU_TREINO}<div class="tr-veredito"><h3>🔔 Quer um aviso na noite anterior?</h3>
          <p>Às 20h30 da véspera de cada treino, a gente diz como vai estar o vento e a chuva no seu horário.</p></div></div>
        <div class="tr-card">
          <button class="tr-ligar" id="trLigar">Ligar aviso</button>
          <p class="tr-aviso-msg" id="trAvisoMsg"></p>
          <button class="tr-agora-nao" id="trAgoraNao">Agora não</button>
        </div>`;
      $("#trLigar").onclick = () => ligarAvisoTreino(() => irTreino("lista"));
      $("#trAgoraNao").onclick = () => irTreino("lista");
      return;
    }

    if (m === "detalhe") {
      const av = trTela.avulso, t = av || treinos.find((z) => z.id === trTela.id); if (!t) return irTreino("lista");
      const E = ESPORTES[t.esp], s = av ? sessaoDia(t, av.d) : proximaSessao(t), corrida = t.esp === "corrida", nada = t.esp === "natacao";
      if (!s) {
        corpo.innerHTML = `<div class="tr-card"><p>Sem previsão para o próximo ${E.nome.toLowerCase()} (${textoDias(t.dias)} · ${t.hora}h) nos próximos dias.</p></div>`;
        return;
      }
      const { x, q, nota } = s;
      let piora = "";
      const pior = x.cedo.find((y) => y.h > t.hora && notaTreino(y, t.esp).n > nota.n);
      if (pior) piora = corrida || nada ? ` Piora a partir das ${pior.h}h.` : ` O vento aperta a partir das ${pior.h}h.`;
      const frase = nota.n === 0 ? (corrida ? "Temperatura boa e sem chuva." : nada ? "Mar calmo e pouco vento." : "Vento fraco e sem chuva.") + piora : "Por causa de " + nota.motivos.join(" e ") + "." + piora;
      const nivs = (x.mareDia || []).map((z) => z.n), mn = Math.min(...nivs), mx = Math.max(...nivs);
      const mareTxt = (n) => n == null || !nivs.length ? "—" : (n - mn) / ((mx - mn) || 1) < 0.35 ? "baixa · faixa larga" : (n - mn) / ((mx - mn) || 1) > 0.65 ? "alta · faixa estreita" : "média";
      const uvAlto = (x.cedo || []).concat(x.horas || []).find((y) => y.uv != null && y.uv >= 6);
      const sens = bulbo(q.t, q.ur);
      corpo.innerHTML = `
        <div class="tr-ceu">${CEU_TREINO}
          <div class="tr-esc"><span class="tr-chip">${E.ic} ${E.nome}</span><span class="tr-chip">📍 ${nomePraia(t.praia)}</span><span class="tr-chip">⏰ ${t.hora}h</span></div>
          <div class="tr-veredito"><span class="tr-selo n${nota.n}">${NOTA_TXT(t.esp)[nota.n]}</span><h3>${nomeDiaTreino(s.d)}, ${t.hora}h</h3><p>${frase}</p></div>
        </div>
        <div class="tr-card tr-dados">
          ${nada ? `<div><b>${q.o != null ? fmt1(q.o) + " m" : "–"}</b><span>ondas</span></div><div><b>${q.s != null ? fmt1(q.s) + "°" : "–"}</b><span>água</span></div>
          <div><b>${q.v ?? "–"}</b><span>vento km/h</span></div><div><b>${q.propria === true ? "Própria" : q.propria === false ? "Imprópria" : "–"}</b><span>INEA</span></div>`
          : `<div><b>${q.v ?? "–"}</b><span>vento km/h</span></div><div><b>${q.raj ?? "–"}</b><span>rajada km/h</span></div>
          <div><b>${q.chuva}%</b><span>chuva</span></div><div><b>${Math.round(q.t)}°</b><span>temperatura</span></div>`}
        </div>
        <div class="tr-card">
          <p class="tr-rot">Hora a hora · ${corrida ? "calor e chuva" : nada ? "ondas na praia" : "vento pra bola"}</p>
          ${faixaTreino(t, x)}
          <div class="tr-leg"><span><i class="bom"></i>bom</span><span><i class="medio"></i>atrapalha</span><span><i class="ruim"></i>ruim</span></div>
          ${corrida ? "" : nada ? `<p class="tr-lim">Natação: ondas boas até ${fmt1(E.ondas[0])} m · atrapalham até ${fmt1(E.ondas[1])} m · acima disso, ruim. Vento acima de ${E.vento[0]} km/h faz marola.</p>` : `<p class="tr-lim">${E.nome}: bom até ${E.vento[0]} km/h · atrapalha até ${E.vento[1]} · acima disso, ruim.</p>`}
        </div>
        <div class="tr-card tr-linhas">
          ${av ? "" : `<div><span>Seus dias</span><b>${textoDias(t.dias)}</b></div>`}
          <div><span>Nascer do sol</span><b>${(x.nascer || "").replace(/^0/, "").replace(":", "h")}</b></div>
          <div><span>UV alto</span><b>${uvAlto ? "a partir das " + uvAlto.h + "h" : "não fica alto"}</b></div>
          ${corrida ? `<div><span>Onde você corre</span><b>${t.piso === "areia" ? "Areia" : "Orla"}</b></div>
            ${t.piso === "areia" ? `<div><span>Maré às ${t.hora}h</span><b>${mareTxt(q.mare)}</b></div>` : ""}
            ${sens != null ? `<div><span>Calor + umidade</span><b>${sens < 23 ? "tranquilo" : sens < 28 ? "abafado, vá com calma" : "perigoso, evite"}</b></div>` : ""}` : ""}
        </div>
        ${av ? `<button class="tr-editar" id="trEditar">Mudar dia, horário ou praia</button>
               ${treinos.length < MAX_TREINOS ? `<button class="tr-editar claro" id="trVirarFixo">Faço toda ${SEMANA_CURTA[diaSemana(datas[av.d]) - 1].toLowerCase()}: salvar como treino da semana</button>` : ""}`
             : '<button class="tr-editar" id="trEditar">Editar dias, horário e praia</button>'}
        ${!av && !avisoTreino ? `<div class="tr-card tr-aviso">
          <p class="tr-rot">🔔 Aviso na véspera, às 20h30</p>
          <p class="tr-aviso-txt">Na noite anterior a cada treino, a gente avisa como vai estar no seu horário.</p>
          <button class="tr-ligar" id="trLigar">Ligar aviso</button>
          <p class="tr-aviso-msg" id="trAvisoMsg"></p>
        </div>` : ""}
        ${NOTA_RODAPE}`;
      const lg = $("#trLigar"); if (lg) lg.onclick = () => ligarAvisoTreino(() => desenharTreino());   // v19.10: ligar o aviso direto daqui
      $("#trEditar").onclick = () => irTreino("form", { rascunho: av ? { ...av } : { ...t, dias: t.dias.slice() } });
      const vf = $("#trVirarFixo");
      if (vf) vf.onclick = () => irTreino("form", { rascunho: { ...av, tipo: "fixo", dias: [diaSemana(datas[av.d])] } });
      return;
    }

    // lista: meus treinos
    const agora = horaAgora(), hojeData = datas[0], hojeSem = diaSemana(hojeData);
    // pergunta como foi o treino de hoje (só depois do horário, e não no dia em que o treino foi criado)
    const pendFb = treinos.filter((t) => t.dias.includes(hojeSem) && agora.h >= t.hora + 1 && t.criado !== hojeData && !guarda.ler(`pm-fb-${hojeData}-${t.id}`));
    corpo.innerHTML = `
      <div class="tr-ceu curto">${CEU_TREINO}<div class="tr-veredito"><h3>Meus treinos</h3><p>Toque num treino para ver hora a hora.</p></div></div>
      ${pendFb.map((t) => `<div class="tr-card tr-fb" data-fbid="${t.id}"><p>Como estava ${t.esp === "corrida" ? "a corrida" : t.esp === "natacao" ? "o mar pra nadar" : "o vento pro " + ESPORTES[t.esp].nome.toLowerCase()} hoje às ${t.hora}h?</p>
        <div><button data-fb="bom">👍 Bom</button><button data-fb="atrapalhou">😐 Atrapalhou</button><button data-fb="ruim">👎 Ruim</button></div></div>`).join("")}
      ${treinos.map((t) => { const E = ESPORTES[t.esp], s = proximaSessao(t);
        return `<button class="tr-card tr-item" data-abrir="${t.id}">
          <div class="tr-item-topo"><span class="tr-item-ic">${E.ic}</span><div><b>${E.nome}</b><small>${textoDias(t.dias)} · ${t.hora}h · ${nomePraia(t.praia)}${t.esp === "corrida" ? " · " + (t.piso === "areia" ? "areia" : "orla") : ""}</small></div>
            ${s ? `<span class="tr-selo n${s.nota.n}">${NOTA_CURTA[s.nota.n]}</span>` : ""}</div>
          ${s ? `<p class="tr-item-quando">${nomeDiaTreino(s.d)}, ${t.hora}h${s.nota.n ? " · " + s.nota.motivos.join(" e ") : ""} <span class="tr-oque">${t.esp === "corrida" ? "temperatura" : t.esp === "natacao" ? "ondas" : "vento"}</span></p>${faixaTreino(t, s.x, true)}` : '<p class="tr-item-quando">Sem previsão nos próximos dias</p>'}
        </button>`; }).join("")}
      <div class="tr-add-linha">
        ${treinos.length < MAX_TREINOS ? '<button class="tr-add" id="trAdd">+ Adicionar treino da semana</button>' : ""}
        <button class="tr-add" id="trUmDia">🔎 Pensando em ir num dia? Ver só esse dia</button>
      </div>
      <div class="tr-card tr-aviso">
        <p class="tr-rot">🔔 Aviso na véspera, às 20h30</p>
        <p class="tr-aviso-txt">${avisoTreino ? "Ligado: na noite anterior a cada treino, chega como vai estar no seu horário." : "Na noite anterior a cada treino, a gente avisa como vai estar no seu horário."}</p>
        <button class="tr-ligar${avisoTreino ? " ligado" : ""}" id="trLigar">${avisoTreino ? "✓ Aviso ligado · desligar" : "Ligar aviso"}</button>
        <p class="tr-aviso-msg" id="trAvisoMsg"></p>
      </div>
      ${NOTA_RODAPE}`;
    corpo.querySelectorAll("[data-abrir]").forEach((b) => b.onclick = () => irTreino("detalhe", { id: b.dataset.abrir }));
    const add = $("#trAdd"); if (add) add.onclick = () => irTreino("escolher");
    $("#trUmDia").onclick = () => irTreino("escolher", { avulso: true });
    $("#trLigar").onclick = () => {
      if (avisoTreino) { avisoTreino = false; gravaTreinos(); if (window.pmPush) window.pmPush.etiquetas({}); return desenharTreino(); }
      ligarAvisoTreino(() => desenharTreino());
    };
    corpo.querySelectorAll("[data-fbid]").forEach((card) => card.querySelectorAll("[data-fb]").forEach((b) => b.onclick = () => {
      const t = treinos.find((z) => z.id === card.dataset.fbid), x = previsao[t.praia][0], q = x && x.cedo ? x.cedo.find((y) => y.h === t.hora) : null;
      guarda.gravar(`pm-fb-${hojeData}-${t.id}`, b.dataset.fb);
      // vai pro contador (sem dado pessoal): esporte, resposta e o vento/temperatura que a previsão dava
      (window.pmEventos = window.pmEventos || []).push(`fb-${t.esp}-${b.dataset.fb}-v${q ? q.v ?? "x" : "x"}-r${q ? q.raj ?? "x" : "x"}-t${q ? Math.round(q.t) : "x"}`);
      card.innerHTML = "<p>Valeu! Isso ajuda a deixar o Treino cedo mais preciso. 🙌</p>";
    }));
    desenharBotaoTreino();
  }

  async function ligarAvisoTreino(depois) {
    const msg = $("#trAvisoMsg");
    if (!window.pmPush) { msg.textContent = "Os avisos não estão disponíveis agora. Tenta de novo daqui a pouco."; return; }
    msg.textContent = "Ligando…";
    const r = await window.pmPush.ligar();
    if (r === "ok") {
      avisoTreino = true; gravaTreinos();
      (window.pmEventos = window.pmEventos || []).push("ativou-aviso-treino");
      depois();
      const m2 = $("#trAvisoMsg"); if (m2) m2.textContent = "Pronto! Na véspera dos seus treinos, às 20h30, chega o aviso.";
    } else msg.innerHTML = {
      instalar: "No iPhone, primeiro instale o app: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Abra pelo ícone novo e ligue aqui.",
      carregando: "Carregando… tenta de novo em alguns segundos.",
      "nao-suporta": "Esse navegador não aceita notificações. Tenta pelo Chrome ou instalando o app.",
      bloqueado: "As notificações estão bloqueadas. Libere nas configurações do celular para o Praiômetro."
    }[r] || "Não deu certo agora. Tenta de novo daqui a pouco.";
  }

  // ---------- dias ----------
  // praião: só o horário de praia (9h às 17h); hora de sol = 1 ponto, entre nuvens = meio ponto (igual ao robô scripts/praiao.py)
  // v19.13: a hora só conta se o vento DAQUELA hora está bom (até 15 km/h). Antes valia o pico do dia: em 18/11 todas as praias
  // tiveram 5 a 7 horas de sol firme, mas ventou 16-20 km/h só à tarde e o dia inteiro foi cortado (sem aviso nenhum).
  const VENTO_PRAIA = 15;
  const ventoOk = (y) => (y.v ?? 0) <= VENTO_PRAIA;
  const pontosPraia = (x, de = 9, ate = 17) => x.horas.filter((y) => y.h >= de && y.h <= ate && ventoOk(y)).reduce((s, y) => s + (y.est === "sol" ? 1 : y.est === "parcial" ? 0.5 : 0), 0);
  const tipoPraiao = (x) => {
    const tot = pontosPraia(x), manha = pontosPraia(x, 9, 13), tarde = pontosPraia(x, 14, 17);
    return tot >= 8 ? "todo" : manha >= 4 && tarde <= 1.5 ? "manha" : tarde >= 3.5 && manha <= 2 ? "tarde" : "nuvens";
  };
  const JEITO_PRAIAO = { todo: "praião o dia todo", manha: "praião, mais pela manhã", tarde: "praião, mais à tarde", nuvens: "praião com visitas de algumas nuvens" };
  // PRAIÃO (dia raro): 4+ praias com 5+ horas de SOL FIRME com vento até 15 km/h (9h às 17h), chuva < 20% nessas horas
  // VAI DAR PRAIA (dia bom normal): 4+ praias com 5+ pontos de sol com vento até 15 (sol vai e vem = meio), chuva < 40%
  // v19.13: entram também as praias da baía (Flamengo, Botafogo, Urca, Icaraí...)
  const firmes = (x, de = 9, ate = 17) => x.horas.filter((y) => y.h >= de && y.h <= ate && y.est === "sol" && ventoOk(y)).length;
  const tipoFirme = (x) => { const t = firmes(x), m = firmes(x, 9, 13), ta = firmes(x, 14, 17);
    return t >= 8 ? "todo" : m >= 4 && ta <= 1 ? "manha" : ta >= 3 && m <= 1 ? "tarde" : "maior"; };
  const SOL_PRAIAO = { todo: "solzão o dia todo", manha: "solzão de manhã", tarde: "solzão à tarde", maior: "solzão na maior parte do dia" };
  const SOL_PRAIA = { todo: "sol na maior parte do dia", manha: "sol de manhã", tarde: "sol à tarde", nuvens: "sol vai e vem", maior: "sol na maior parte do dia" };
  // v19.10: PRAIÃO é dia de sol firme espalhado pela cidade, não só num canto. Além das 4+ praias com 5+ horas de sol firme,
  // pelo menos 2 delas têm de ser da Zona Sul (onde vai a maior parte do pessoal). Em 17/11 a Zona Sul ficou nublada e só
  // Barra + 3 de Niterói tinham sol firme à tarde: o app dizia "Hoje tem PRAIÃO!"; agora fica "Hoje vai dar praia".
  const praiaoValido = (lista) => lista.length >= 4 && lista.filter((p) => (p.p || p).regiao === "zs").length >= 2;
  const ehPraiao = (d) => praiaoDia(d).nivel === "praiao";
  // v19.5: o robô do alerta (scripts/praiao.py) abre o próprio app num navegador e pergunta isto, em vez de fazer a conta
  // de novo em Python. Antes os dois calculavam o céu de jeitos diferentes e discordavam (16/11: o app dizia "vai dar praia"
  // para 17/11 e o robô gravou e avisou "praião").
  window.pmPraiaoDetalhe = (d) => {
    if (!previsao || !datas[d]) return null;
    const mar = PRAIAS.filter((p) => previsao[p.id] && previsao[p.id][d]);
    const um = (p) => { const x = previsao[p.id][d];
      const chuvaSol = Math.max(0, ...x.horas.filter((y) => y.h >= 9 && y.h <= 17 && y.est === "sol").map((y) => y.chuva || 0));
      const chuvaBoa = Math.max(0, ...x.horas.filter((y) => y.h >= 9 && y.h <= 17 && (y.est === "sol" || y.est === "parcial")).map((y) => y.chuva || 0));
      const hs = x.horas.filter((y) => y.h >= 9 && y.h <= 17);
      return { id: p.id, nome: p.nome, firmes: firmes(x), pontos: pontosPraia(x), vento: x.vento, temp: x.temp, chuvaSol, chuvaBoa,
        tipoFirme: tipoFirme(x), tipoPraia: tipoPraiao(x),
        // v19.14: para o aviso personalizado (só das praias escolhidas): horas boas e o vento de cada hora
        firmesH: hs.filter((y) => y.est === "sol" && ventoOk(y)).map((y) => y.h),
        boasH: hs.filter((y) => (y.est === "sol" || y.est === "parcial") && ventoOk(y)).map((y) => y.h),
        ventos: hs.map((y) => [y.h, Math.round(y.v ?? 0)]) }; };
    const todas = mar.map(um);
    return { data: datas[d], todas,
      praiao: (() => { const t = todas.filter((q) => q.firmes >= 5 && q.chuvaSol < 20);
        return praiaoValido(t.map((q) => PRAIAS.find((p) => p.id === q.id))) ? t.map((q) => q.id) : []; })(),
      praia: todas.filter((q) => q.pontos >= 5 && q.chuvaBoa < 40).map((q) => q.id) };
  };
  function praiaoDia(d) {
    const mar = PRAIAS.filter((p) => previsao[p.id] && previsao[p.id][d]);
    const top = mar.filter((p) => { const x = previsao[p.id][d];
      const chuvaSol = Math.max(0, ...x.horas.filter((y) => y.h >= 9 && y.h <= 17 && y.est === "sol").map((y) => y.chuva || 0));
      return firmes(x) >= 5 && chuvaSol < 20; });
    const boas = mar.filter((p) => { const x = previsao[p.id][d]; // chuva: só nas horas boas (sol ou entre nuvens, 9h às 17h)
      const chuvaBoa = Math.max(0, ...x.horas.filter((y) => y.h >= 9 && y.h <= 17 && (y.est === "sol" || y.est === "parcial")).map((y) => y.chuva || 0));
      return pontosPraia(x) >= 5 && chuvaBoa < 40; });
    const nivel = praiaoValido(top) ? "praiao" : boas.length >= 4 ? "praia" : null;
    if (!nivel) return { n: 0 };
    const lista = nivel === "praiao" ? top : boas, tp = nivel === "praiao" ? tipoFirme : tipoPraiao;
    const conta = {}; lista.forEach((p) => { const t = tp(previsao[p.id][d]); conta[t] = (conta[t] || 0) + 1; });
    const tipo = Object.keys(conta).reduce((m, t) => (conta[t] > (conta[m] || 0) ? t : m), Object.keys(conta)[0]);
    const nomes = lista.slice(0, 3).map((p) => p.nome).join(", ") + (lista.length > 3 ? ` e mais ${lista.length - 3}` : "");
    return { n: lista.length, nivel, tipo, nomes, temp: previsao[lista[0].id][d].temp };
  }
  // v19.20: a faixa do topo olha SÓ as favoritas (quem tem favoritas). Cada praia é avaliada sozinha, como no aviso:
  // praião = 5h+ de sol firme com vento ok e pouca chuva; dia de praia = 5+ pontos de sol com vento ok, chuva < 40%.
  function praiaoFav(d) {
    const minhas = favoritas.map((id) => PRAIAS.find((p) => p.id === id)).filter((p) => p && previsao[p.id] && previsao[p.id][d]);
    const pr = [], pa = [];
    minhas.forEach((p) => { const x = previsao[p.id][d];
      const chuvaSol = Math.max(0, ...x.horas.filter((y) => y.h >= 9 && y.h <= 17 && y.est === "sol").map((y) => y.chuva || 0));
      const chuvaBoa = Math.max(0, ...x.horas.filter((y) => y.h >= 9 && y.h <= 17 && (y.est === "sol" || y.est === "parcial")).map((y) => y.chuva || 0));
      if (firmes(x) >= 5 && chuvaSol < 20) pr.push(p); else if (pontosPraia(x) >= 5 && chuvaBoa < 40) pa.push(p); });
    if (!pr.length && !pa.length) return { n: 0 };
    const lista = (ps) => ps.map((p) => p.nome).join(", ").replace(/, ([^,]*)$/, " e $1");
    const nivel = pr.length ? "praiao" : "praia", base = (pr.length ? pr : pa)[0], x = previsao[base.id][d];
    const nomes = pr.length && pa.length ? `${lista(pr)} · praia em ${lista(pa)}` : lista(pr.length ? pr : pa);
    return { n: pr.length + pa.length, nivel, tipo: (nivel === "praiao" ? tipoFirme : tipoPraiao)(x), nomes, temp: x.temp, fav: true };
  }
  const nomeDia = (d) => d === 0 ? "hoje" : d === 1 ? "amanhã" : SEMANA_LONGA[new Date(datas[d] + "T12:00:00").getDay()];

  // céu animado no fundo de cada aba de dia: sol com passarinhos, nuvens andando, chuva caindo
  const PASSARO = '<b class="passaro"><svg viewBox="0 0 10 5"><path d="M.5.8Q2.7 4 5 2.2Q7.3 4 9.5.8"/></svg></b>';
  const NUVEM = (top, dur, atraso, opac, g) => `<b class="nuvem" style="top:${top}px;animation-duration:${dur}s;animation-delay:-${atraso}s;opacity:${opac}">` +
    (g ? '<i style="left:0;top:8px;width:30px;height:14px"></i><i style="left:9px;top:0;width:18px;height:18px"></i><i style="left:20px;top:5px;width:20px;height:15px"></i>'
       : '<i style="left:0;top:8px;width:24px;height:12px"></i><i style="left:6px;top:1px;width:15px;height:15px"></i><i style="left:15px;top:5px;width:17px;height:13px"></i>') + "</b>";
  // mais nuvem prevista = mais nuvens passando na aba (média das 9h às 17h daquele dia)
  const NUVENS_POS = [[-4, 16], [18, 16], [4, 16], [24, 16], [9, 16], [-7, 16], [19, 16]];
  const nuvensDia = (k, pct, opacBase) => {
    const qtd = Math.max(0, Math.min(NUVENS_POS.length, Math.round(pct / 15)));
    let out = "";
    for (let i = 0; i < qtd; i++) {
      const [top, dur] = NUVENS_POS[i];
      const fase = (i / qtd + k * 0.37) % 1;   // espalha as nuvens pela aba, para nunca ficar vazia
      out += NUVEM(top, dur, (fase * dur).toFixed(1), Math.min(1, opacBase + pct / 300).toFixed(2), i % 2 === 1);
    }
    return out;
  };
  const CENA_DIA = {
    sol: (k, pct) => '<svg class="raios" viewBox="0 0 74 74"><path d="M37 2v10M37 62v10M2 37h10M62 37h10M12 12l7 7M55 55l7 7M12 62l7-7M55 19l7-7"/></svg><b class="astro"></b>' +
      PASSARO.replace('class="passaro"', `class="passaro" style="top:3px;animation-delay:-${(k * 2.3) % 7}s"`) +
      PASSARO.replace('class="passaro"', `class="passaro" style="top:7px;animation-duration:8.5s;animation-delay:-${(k * 3.1 + 2) % 8}s;transform:scale(.85)"`) +
      nuvensDia(k, pct, .45),
    parcial: (k, pct) => '<b class="astro peq"></b>' +
      PASSARO.replace('class="passaro"', `class="passaro" style="top:3px;animation-duration:9s;animation-delay:-${(k * 2.7) % 9}s"`) +
      nuvensDia(k, pct, .6),
    nublado: (k, pct) => nuvensDia(k, Math.max(pct, 75), .55),
    chuva: (k, pct) => gotasDia(k) + NUVEM(-7, 18, (k * 6) % 18, 1, true) + NUVEM(-9, 22, (k * 4 + 12) % 22, .85, false)
  };
  // chuva: cada gota cai sozinha, com posição, tamanho, velocidade e atraso diferentes (não vira um "replay")
  function gotasDia(k) {
    let out = "", sem = 9301 + k * 49297;
    const rnd = () => (sem = (sem * 233280 + 49297) % 1000003) / 1000003;
    for (let i = 0; i < 30; i++) {
      const x = (i / 30 * 100 + rnd() * 6).toFixed(1), dur = (0.55 + rnd() * 0.45).toFixed(2), atraso = (rnd() * 1.6).toFixed(2), alt = (7 + rnd() * 6).toFixed(0), op = (0.45 + rnd() * 0.45).toFixed(2);
      out += `<b class="gota" style="left:${x}%;height:${alt}px;opacity:${op};animation-duration:${dur}s;animation-delay:-${atraso}s"></b>`;
    }
    return out;
  }
  const cenaDia = (ceu, k, pct) => `<span class="cena-dia" aria-hidden="true">${CENA_DIA[ceu](k, pct)}</span>`;

  // v18.6: depois que o sol de hoje se põe (pôr do sol + 20 min), o app abre em AMANHÃ, com um aviso. Se a pessoa escolher um dia, vale a escolha dela.
  function solJaSePos() {
    try { const x = previsao && previsao[PRAIAS[0].id] && previsao[PRAIAS[0].id][0]; if (!x || !x.porDoSol) return false;
      return minutosDe(relogio.format(new Date())) >= minutosDe(x.porDoSol) + 20; } catch (e) { return false; }
  }
  function notaNoite() {
    const n = $("#notaNoite"); if (!n) return;
    const mostra = solJaSePos() && estado.dia === 1 && estado.abriuAmanha;
    n.hidden = !mostra;
    if (mostra) n.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/></svg><span>O sol de hoje já se pôs. Mostrando <b>amanhã</b>.</span>`;
  }
  function abrirNoDiaCerto() {
    if (estado.diaEscolhido || estado.abriuAmanha || estado.dia !== 0 || datas.length < 2 || !solJaSePos()) return;
    estado.dia = 1; estado.abriuAmanha = true;
  }
  function desenharDias() {
    abrirNoDiaCerto();
    $("#dias").innerHTML = datas.map((data, d) => {
      const dt = new Date(data + "T12:00:00");
      const nome = d === 0 ? "Hoje" : d === 1 ? "Amanhã" : SEMANA[dt.getDay()];
      const x = previsao.ipanema[d], a = analisar(x, PRAIAS.find((p) => p.id === "ipanema"));
      const ceu = CENA_DIA[a.ceu] ? a.ceu : "sol";
      const hsDia = (x.horas || []).filter((y) => y.h >= 9 && y.h <= 17), pct = hsDia.length ? hsDia.reduce((s, y) => s + y.nuvens, 0) / hsDia.length : 30;
      return `<button class="dia c-${ceu}" data-d="${d}" aria-pressed="${d === estado.dia}">${cenaDia(ceu, d, pct)}${icDia(a)}<span>${nome}</span><span class="dt">${x.temp}°</span>${ehPraiao(d) ? '<i class="pr" title="Dia de praião"></i>' : ""}</button>`;
    }).join("");
    document.querySelectorAll(".dia").forEach((b) => b.onclick = () => { estado.dia = +b.dataset.d; estado.minuto = null; estado.diaEscolhido = true; notaNoite(); desenhar(); });
  }

  // ---------- mapa ----------
  let mapa, mapaPronto = false, pinos = {}, marcadorSol = null;
  const ESTILO_URL = "https://tiles.openfreemap.org/styles/liberty";

  // Estilo próprio do Praiômetro: pega o mapa do OpenFreeMap e repinta com as cores do app,
  // tirando o que polui (lojas, ônibus, placas, prédios em 3D, nomes de ruazinhas).
  const COR = { terra: "#EFE6D3", mar: "#7FCBE3", areia: "#F6DCA6", verde: "#CFE0BF", mata: "#B7D2A2", predio: "#E4D8C2",
                rua: "#FFFFFF", via: "#FFF4DA", borda: "#E2D3B8", texto: "#5A4E3C", textoMar: "#1F6F8E" };
  function estiloPraiometro(st) {
    const tirar = /^(natural_earth|poi_|road_one_way|highway-shield|road_shield|airport|building-3d|boundary_|label_country|label_state|landuse_(track|pitch|hospital|school|cemetery)|landcover_(ice|wetland)|park_outline|road_area_pattern|tunnel_|.*_rail|.*_hatching|.*path_pedestrian|highway-name-(path|minor)|waterway_line_label|aeroway_(runway|taxiway))/;
    st.layers = st.layers.filter((l) => !tirar.test(l.id));
    const pinta = (id, prop, valor) => { const l = st.layers.find((x) => x.id === id); if (l) { l.paint = l.paint || {}; l.paint[prop] = valor; } };
    st.layers.forEach((l) => {
      l.paint = l.paint || {};
      if (l.type === "line" && /casing/.test(l.id)) l.paint["line-color"] = COR.borda;
      else if (l.type === "line" && /motorway|trunk_primary/.test(l.id)) l.paint["line-color"] = COR.via;
      else if (l.type === "line" && /^(road|bridge)_/.test(l.id)) l.paint["line-color"] = COR.rua;
      if (l.type === "symbol" && /^label_/.test(l.id)) { l.paint["text-color"] = COR.texto; l.paint["text-halo-color"] = COR.terra; l.paint["text-halo-width"] = 1.5; }
      if (l.type === "symbol" && /^water_name/.test(l.id)) { l.paint["text-color"] = COR.textoMar; l.paint["text-halo-color"] = COR.mar; l.paint["text-halo-width"] = 1; }
      if (l.type === "symbol" && /^highway-name/.test(l.id)) { l.paint["text-color"] = "#9A8E7A"; l.paint["text-halo-color"] = COR.rua; }
    });
    pinta("background", "background-color", COR.terra);
    pinta("water", "fill-color", COR.mar);
    ["waterway_river", "waterway_other"].forEach((id) => pinta(id, "line-color", COR.mar));
    pinta("landcover_sand", "fill-color", COR.areia); pinta("landcover_sand", "fill-opacity", 1);
    pinta("park", "fill-color", COR.verde); pinta("park", "fill-opacity", 0.9);
    pinta("landcover_grass", "fill-color", COR.verde); pinta("landcover_grass", "fill-opacity", 0.8);
    pinta("landcover_wood", "fill-color", COR.mata); pinta("landcover_wood", "fill-opacity", 0.9);
    pinta("landuse_residential", "fill-color", "#EAE0CB");
    pinta("aeroway_fill", "fill-color", "#E6DCC8");
    pinta("building", "fill-color", COR.predio); pinta("building", "fill-opacity", 0.7);
    return st;
  }

  async function iniciarMapa() {
    let estilo = ESTILO_URL;
    try { estilo = estiloPraiometro(await buscarJSON(ESTILO_URL)); } catch (e) { console.warn("Estilo padrão do mapa", e); }
    const r = REGIOES[estado.regiao].caixa;
    mapa = new maplibregl.Map({
      container: "mapa",
      style: estilo,
      bounds: [[r[0], r[1]], [r[2], r[3]]],
      fitBoundsOptions: { padding: 30 },
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false, touchPitch: false, maxPitch: 0
    });
    mapa.touchZoomRotate.disableRotation();
    mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapa.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), "top-right");
    const nomes = () => { $("#mapa").classList.toggle("mostrar-nomes", mapa.getZoom() >= 12.4); $("#mapa").classList.toggle("mostrar-postos", mapa.getZoom() >= 13.3); $("#mapa").classList.toggle("mostrar-servicos", mapa.getZoom() >= 14.2); };
    mapa.on("zoom", nomes);
    let quadro = 0; mapa.on("move", () => { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; arrumarPinos(); }); });
    const avisoMapa = $("#mapaCarregando");
    setTimeout(() => { if (avisoMapa && !mapaPronto) avisoMapa.querySelector("b").textContent = "O mapa está demorando… verifique a internet"; }, 20000);
    mapa.on("load", () => {
      if (avisoMapa) avisoMapa.hidden = true;
      nomes();
      const vazio = { type: "FeatureCollection", features: [] };
      mapa.addSource("sol-arco", { type: "geojson", data: vazio });
      mapa.addSource("sol-linhas", { type: "geojson", data: vazio });
      mapa.addLayer({ id: "sol-linhas", type: "line", source: "sol-linhas", layout: { "line-cap": "round" },
        paint: { "line-color": ["match", ["get", "tipo"], "nascer", "#E3B23C", "por", "#D2561E", "#10283A"],
                 "line-width": ["match", ["get", "tipo"], "agora", 2, 3], "line-dasharray": [1.5, 1.5] } });
      mapa.addLayer({ id: "sol-arco", type: "line", source: "sol-arco", layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["case", ["get", "sombra"], "#8C9AA5", "#FFB627"], "line-width": 6, "line-opacity": 0.95 } });
      // sombra dos prédios: fica por baixo dos prédios do mapa
      mapa.addSource("sombras", { type: "geojson", data: vazio });
      mapa.addLayer({ id: "sombras", type: "fill", source: "sombras", minzoom: 13,
        paint: { "fill-color": "#1E2A3A", "fill-opacity": 0.18, "fill-antialias": false } }, mapa.getLayer("building") ? "building" : undefined);
      mapaPronto = true;
      desenharSolNoMapa();
      let espera = null;
      const refazer = () => { clearTimeout(espera); espera = setTimeout(desenharSombrasPredios, 150); };
      mapa.on("moveend", refazer);
      mapa.on("sourcedata", (e) => { if (e.sourceId === "openmaptiles" && e.isSourceLoaded) refazer(); });
    });

    // postos de guarda-vidas (aparecem quando o mapa está mais perto)
    (window.POSTOS || []).forEach(([n, lat, lon, praia]) => {
      const el = document.createElement("div");
      el.className = "posto";
      el.textContent = n;
      el.title = n === "QM" ? "Posto do Quebra-Mar" : `Posto ${n} · ${praia}`;
      new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(mapa);   // no lugar exato do posto (no calçadão)
    });

    // banheiros e chuveiros (aparecem com o mapa bem perto); v18.6: ícones do traço do app, no lugar dos emojis
    const IC_BANHEIRO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="5" r="1.8"/><path d="M8 9v6M5.500 20.500L8 15l2.500 5.500M5.500 11h5"/><circle cx="16.500" cy="5" r="1.800"/><path d="M16.500 9v11.500M14 12h5"/></svg>';
    const IC_CHUVEIRO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V7a4 4 0 0 1 8 0M10.500 9h7M12 13v1M14 13v3M16 13v1"/></svg>';
    (window.SERVICOS || []).forEach(([tipo, lat, lon, pago]) => {
      const el = document.createElement("div");
      el.className = "servico " + tipo;
      el.innerHTML = tipo === "chuveiro" ? IC_CHUVEIRO : IC_BANHEIRO;
      el.title = (tipo === "chuveiro" ? "Chuveiro" : "Banheiro") + (pago === "yes" ? " (pago)" : pago === "no" ? " (grátis)" : "");
      new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(mapa);
    });

    PRAIAS.forEach((p) => {
      const el = document.createElement("div");
      el.className = "pin";
      el.innerHTML = '<span class="ic"></span><span class="rot"></span>';
      el.querySelector(".rot").textContent = p.nome;
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", p.nome);
      el.addEventListener("click", (e) => { e.stopPropagation(); selecionar(p.id, true); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selecionar(p.id, true); } });
      const mk = new maplibregl.Marker({ element: el, anchor: "left", offset: [-18, 0] }).setLngLat([p.lon, p.lat]).addTo(mapa);
      pinos[p.id] = { el, mk };
    });
    if (linhas.length) desenhar();
  }
  // v18.7: nome em todas as praias, desde que não encoste em outro pino nem em outro nome (prioridade: a selecionada,
  // depois as favoritas, depois a ordem da lista). As praias coladas na selecionada ficam esmaecidas, para o arco do sol não embolar.
  function arrumarPinos() {
    if (!mapa || !Object.keys(pinos).length) return;
    const pts = {}; PRAIAS.forEach((p) => { pts[p.id] = mapa.project([p.lon, p.lat]); });
    const sel = estado.sel, ps = pts[sel];
    const ocupados = PRAIAS.map((p) => ({ x0: pts[p.id].x - 19, x1: pts[p.id].x + 19, y0: pts[p.id].y - 19, y1: pts[p.id].y + 19, id: p.id }));
    const ordem = PRAIAS.slice().sort((a, b) => (b.id === sel) - (a.id === sel) || favoritas.includes(b.id) - favoritas.includes(a.id));
    // v18.8: o nome tenta 4 lugares (à direita, à esquerda, embaixo, em cima) e fica no primeiro que não encosta em nada.
    // Assim praias coladas (Arpoador e Praia do Diabo) mostram os dois nomes sem precisar de muito zoom.
    const LADOS = ["dir", "esq", "baixo", "cima"];
    ordem.forEach((p) => {
      const pin = pinos[p.id]; if (!pin) return;
      const pt = pts[p.id], larg = p.nome.length * 7.2 + 22;
      const caixa = (lado) => lado === "dir" ? { x0: pt.x + 20, x1: pt.x + 24 + larg, y0: pt.y - 13, y1: pt.y + 13 }
        : lado === "esq" ? { x0: pt.x - 24 - larg, x1: pt.x - 20, y0: pt.y - 13, y1: pt.y + 13 }
        : lado === "baixo" ? { x0: pt.x - larg / 2, x1: pt.x + larg / 2, y0: pt.y + 21, y1: pt.y + 46 }
        : { x0: pt.x - larg / 2, x1: pt.x + larg / 2, y0: pt.y - 46, y1: pt.y - 21 };
      const livre = (r) => !ocupados.some((o) => o.id !== p.id && r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0);
      let lado = LADOS.find((l) => livre(caixa(l)));
      if (!lado && p.id === sel) lado = "dir";                      // a selecionada sempre mostra o nome
      pin.el.classList.toggle("com-nome", !!lado);
      LADOS.forEach((l) => pin.el.classList.toggle("nome-" + l, l === lado));
      if (lado) ocupados.push({ ...caixa(lado), id: p.id });
      const d = ps ? Math.hypot(pt.x - ps.x, pt.y - ps.y) : 999;
      pin.el.classList.toggle("perto", p.id !== sel && d < 62);
    });
  }
  function irParaRegiao(r) {
    estado.regiao = r;
    document.querySelectorAll("#regioes button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.r === r));
    const c = REGIOES[r].caixa;
    if (mapa) mapa.fitBounds([[c[0], c[1]], [c[2], c[3]]], { padding: 30, duration: 900 });
    desenharLista();
  }
  function selecionar(id, voar, modoFav) {
    estado.sel = id;
    estado.modoFav = !!modoFav;
    estado.minuto = null;
    const p = PRAIAS.find((x) => x.id === id);
    if (voar && mapa) mapa.flyTo({ center: [p.lon, p.lat], zoom: Math.max(mapa.getZoom(), 13.4), duration: 900 });
    desenhar();
    if (mapaCheioAberto()) { $("#mapaMini").hidden = false; atualizarMini(); contar("mapa-tocou-praia"); }
    else if (matchMedia("(max-width:900px)").matches) $("#cartao").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // v19.1: no celular o mapa saiu da página principal. Ele abre em tela cheia pelo botão "Mapa" e fecha no X (ou no voltar do celular).
  // No computador (tela larga) nada muda: o mapa continua ao lado do cartão.
  const mapaCheioAberto = () => document.body.classList.contains("mapa-aberto");
  function atualizarMini() {
    const mini = $("#mapaMini"); if (!mini || mini.hidden) return;
    const p = PRAIAS.find((q) => q.id === estado.sel); if (!p) return;
    const v = document.querySelector("#cartao .veredito"), j = document.querySelector("#cartao .janela");
    $("#mmNome").textContent = p.nome; $("#mmLocal").textContent = p.local;
    $("#mmVeredito").textContent = v ? v.textContent : "";
    $("#mmJanela").innerHTML = j ? j.innerHTML : ""; $("#mmJanela").hidden = !j;
  }
  function abrirMapaCheio() {
    contar("abriu-mapa");
    if (!matchMedia("(max-width:900px)").matches) { const m = document.querySelector(".mapcard"); if (m) m.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (mapaCheioAberto()) return;
    $("#mapaMini").hidden = true;
    document.body.classList.add("mapa-aberto");
    try { history.pushState({ mapa: 1 }, ""); } catch (e) {}
    requestAnimationFrame(() => { if (mapa) { mapa.resize(); if (mapa.getPitch() || mapa.getBearing()) mapa.jumpTo({ pitch: 0, bearing: 0 }); } arrumarPinos(); });
  }
  function fecharMapaCheio(peloVoltar) {
    if (!mapaCheioAberto()) return;
    document.body.classList.remove("mapa-aberto");
    if (!peloVoltar) { try { if (history.state && history.state.mapa) history.back(); } catch (e) {} }
  }
  window.addEventListener("popstate", () => fecharMapaCheio(true));

  // ---------- relevo e sombra ----------
  let relevoSite = null;
  async function carregarHorizonte(p) {
    if (horizontes[p.id]) return;
    const chave = "pm-horizonte-v1-" + p.id;
    const salvo = guarda.ler(chave);
    if (salvo && salvo.length === 36) { horizontes[p.id] = salvo; return; }
    horizontes[p.id] = "carregando";
    await null;
    // 1º: o arquivo do site com o relevo de todas as praias (calculado uma vez pelo robô relevo.yml)
    try {
      relevoSite = relevoSite || buscarJSON("data/horizontes.json?v=1");
      const todos = await relevoSite, ang = todos && todos[p.id];
      if (Array.isArray(ang) && ang.length === 36) { horizontes[p.id] = ang; guarda.gravar(chave, ang); if (praiaAtual().p.id === p.id) { desenharSombra(); desenharSolNoMapa(); } return; }
    } catch (e) { relevoSite = null; }
    // 2º: pergunta ao serviço de relevo (até 3 tentativas)
    for (let tent = 0; tent < 3 && horizontes[p.id] !== "ok"; tent++) try {
      const pts = SOL.pontosHorizonte(p);
      const partes = [];
      for (let i = 0; i < pts.length; i += 100) partes.push(pts.slice(i, i + 100));
      const res = await Promise.all(partes.map((lote) => buscarJSON("https://api.open-meteo.com/v1/elevation?latitude=" +
        lote.map((q) => q[1].toFixed(5)).join(",") + "&longitude=" + lote.map((q) => q[0].toFixed(5)).join(","))));
      const elev = [].concat(...res.map((r) => r.elevation));
      const ang = SOL.anguloHorizonte(elev);
      horizontes[p.id] = ang;
      guarda.gravar(chave, ang);
      break;
    } catch (e) {
      console.warn("Relevo indisponível", e);
      horizontes[p.id] = "erro";
      await new Promise((ok) => setTimeout(ok, 1500 * (tent + 1)));
    }
    // se falhou, tenta de novo na próxima vez que a praia for aberta
    if (horizontes[p.id] === "erro") setTimeout(() => { if (horizontes[p.id] === "erro") delete horizontes[p.id]; }, 30000);
    if (praiaAtual().p.id === p.id) { desenharSombra(); desenharSolNoMapa(); }
  }
  const horizonteDe = (p) => Array.isArray(horizontes[p.id]) ? horizontes[p.id] : null;

  // Percorre o dia de 5 em 5 minutos e descobre quando a areia tem sol
  function sombraDoDia(p, x) {
    const hz = horizonteDe(p);
    const ini = minutosDe(x.nascer), fim = minutosDe(x.porDoSol);
    const pontos = [];
    for (let m = ini; m <= fim; m += 5) {
      const s = SOL.posicao(quando(x.data, m), p.lat, p.lon);
      pontos.push({ m, s, b: SOL.bloqueio(s, hz, p.predios) });
    }
    const comSol = pontos.filter((q) => q.b === null);
    const primeiro = comSol[0], ultimo = comSol[comSol.length - 1];
    let texto;
    const causa = (b) => b === "predios" ? "dos prédios" : "do morro";
    if (!primeiro) texto = "A areia fica na sombra quase o dia todo.";
    else {
      texto = `Sol na areia das <b>${textoMin(primeiro.m)}</b> às <b>${textoMin(ultimo.m)}</b>.`;
      if (primeiro.m > ini + 15) {
        const b = pontos.find((q) => q.b && q.b !== "noite");
        texto = `O sol só chega na areia às <b>${textoMin(primeiro.m)}</b>, por causa ${causa(b && b.b)}. ` + `Fica até as <b>${textoMin(ultimo.m)}</b>.`;
      }
      if (ultimo.m < fim - 15) {
        const depois = pontos.find((q) => q.m > ultimo.m && q.b && q.b !== "noite");
        texto += ` Depois disso, sombra ${causa(depois && depois.b)}.`;
      }
    }
    // sombra em cada hora (olhando a meia hora)
    const sombraHora = {};
    for (let h = HORA_INI; h <= HORA_FIM; h++) {
      const q = pontos.find((y) => y.m === h * 60 + 30) || pontos.find((y) => Math.abs(y.m - (h * 60 + 30)) < 5);
      sombraHora[h] = !!(q && q.b && q.b !== "noite");
    }
    return { texto, sombraHora, pontos };
  }

  function praiaAtual() {
    const ord = linhas.slice().sort((a, b) => b.a.score - a.a.score);
    return (estado.sel && linhas.find((l) => l.p.id === estado.sel)) || ord[0];
  }

  // ---------- desenho ----------
  let praiaDaAbertura = null, mexeuNaPraia = false, esperaPraia = null;
  function desenhar() {
    if (window.pmFecharAbertura) window.pmFecharAbertura();
    notaNoite();
    requestAnimationFrame(arrumarPinos);
    requestAnimationFrame(atualizarMini);
    document.querySelectorAll(".dia").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.d === estado.dia));
    linhas = PRAIAS.map((p) => { const x = previsao[p.id][estado.dia]; return { p, x, a: analisar(x, p) }; });
    const atual = praiaAtual();

    linhas.forEach(({ p, x, a }) => {
      const pin = pinos[p.id];
      if (!pin) return;
      const ic = pin.el.querySelector(".ic");
      ic.className = "ic " + a.ceu; ic.innerHTML = icDia(a);   // mapa: sempre o céu que predomina no dia
      pin.el.classList.toggle("on", p.id === atual.p.id);
    });

    let pr = praiaoDia(estado.dia);
    if (favoritas.length) pr = praiaoFav(estado.dia);   // v19.20: com favoritas, a faixa fala só delas
    // HOJE: o aviso nasce da previsão da VÉSPERA (o mesmo que foi para as notificações) e nunca sobe no dia.
    // v19.4: mas ele DESCE se o dia de hoje, com o que já aconteceu (aeroporto, satélite, pluviômetro) e a previsão
    // das horas que faltam, não fecha mais a conta. Em 17/11 a véspera cravou praião e o dia teve chuva de manhã
    // e nuvem na Zona Sul: o app seguia dizendo "Hoje tem PRAIÃO!" a tarde toda.
    if (estado.dia === 0 && !favoritas.length) {
      const rec = alertas[datas[0]];
      if (rec && (rec.praiao || rec.praia)) {
        const nm = rec.praias || [];
        // registro antigo (antes de nov/2026) não tinha "praia": tipo "nuvens" era o praião fraco, hoje "vai dar praia"
        const nivel = rec.praiao && rec.tipo !== "nuvens" ? "praiao" : "praia";
        const vivo = pr;   // a conta com os dados de agora
        if (!vivo.n) pr = { n: 0 };
        else if (nivel === "praiao" && vivo.nivel === "praia") pr = vivo;   // virou só "vai dar praia"
        else pr = { n: nm.length, nivel, tipo: rec.tipo || "todo", temp: rec.temp, nomes: nm.slice(0, 3).join(", ") + (nm.length > 3 ? ` e mais ${nm.length - 3}` : "") };
      } else pr = { n: 0 };
    }
    const n = pr.n;
    const banner = $("#praiao");
    banner.hidden = !n;
    banner.classList.toggle("praia", pr.nivel === "praia");
    if (n) { const D = nomeDia(estado.dia) === "hoje" ? "Hoje" : nomeDia(estado.dia).replace(/^./, (c) => c.toUpperCase());
      const sol = (pr.nivel === "praiao" ? SOL_PRAIAO : SOL_PRAIA)[pr.tipo] || (pr.nivel === "praiao" ? "solzão" : "sol");
      const extra = `${sol}${pr.temp != null ? `, ${pr.temp}°` : ""}${pr.nivel === "praiao" ? " e vento fraco" : ""}`;
      banner.innerHTML = pr.nivel === "praiao"
        ? `${IC.sol}<div>${D} tem PRAIÃO${pr.fav ? " nas suas praias" : ""}!<small>${pr.nomes} · ${extra}</small></div>`
        : `${IC.poucas || IC.sol}<div>${D} vai dar praia${pr.fav ? " nas suas praias" : ""}<small>${pr.nomes} · ${extra}</small></div>`; }
    // foto do topo (abas dos dias + faixa do praião) para a próxima abertura já mostrar tudo na hora, sem "pular"
    if (estado.dia === 0) guarda.gravar("pm-topo-foto", { data: datas[0], dias: $("#dias").innerHTML, praiao: n ? banner.innerHTML : "" });

    // só conta a praia que a pessoa ESCOLHEU: a que aparece sozinha ao abrir o app não entra (senão Ipanema ganharia sempre)
    if (praiaDaAbertura === null) praiaDaAbertura = atual.p.id;
    else if (atual.p.id !== praiaDaAbertura) mexeuNaPraia = true;
    // e só se a pessoa PARAR nela por 3,5 s (quem passa pelas praias até chegar na sua não conta as do caminho)
    clearTimeout(esperaPraia);
    if (mexeuNaPraia) { const id = atual.p.id; esperaPraia = setTimeout(() => { if (praiaAtual().p.id === id && !document.hidden) contar("praia-" + id); }, 3500); }
    carregarHorizonte(atual.p);      // usa o relevo guardado na hora, ou busca e redesenha quando chegar
    desenharCartao(atual);
    desenharLista();
    desenharSolNoMapa();
  }

  // HTML completo do cartão de uma praia (usado no cartão de verdade e na prévia que entra arrastando entre as favoritas)
  function htmlCartao(l) {
    const { p, x, a } = l;
    const ord = linhas.slice().sort((q, r) => r.a.score - q.a.score);
    const melhor = ord[0].p.id === p.id;
    const ca = ceuAgora(x, a), c = cena({ ...a, ceu: ca.ceu, raio: ca.raio, poucas: ca.poucas }, x, p);
    // sombra na areia: se o relevo já está guardado, o texto já vem pronto (sem "Calculando…")
    const hzOk = Array.isArray(horizontes[p.id]) || horizontes[p.id] === "erro";
    const somb = hzOk ? sombraDoDia(p, x) : null;
    const temSombra = somb && Object.values(somb.sombraHora).some(Boolean);
    const sombraTxt = somb ? somb.texto + (temSombra ? "" : "") + (horizontes[p.id] === "erro" ? "" : "") : "Calculando a sombra na areia…";
    const ultimaHora = x.horas.filter((y) => y.h >= 16 && y.h <= 18);
    const nuvensTarde = ultimaHora.length ? media(ultimaHora.map((y) => y.nuvens)) : 50;
    const porTxt = nuvensTarde >= 20 && nuvensTarde <= 60 ? "boa chance de céu colorido" : nuvensTarde < 20 ? "céu limpo, cores suaves" : "as nuvens devem esconder";
    // faixa hora a hora: horário, ícone do céu e temperatura
    const horaAgora = +relogio.format(new Date()).slice(0, 2);
    const NOME_EST = { sol: "Sol", parcial: "Sol vai e vem", nublado: "Nublado", chuva: "Chuva", noite: "Sem sol" };
    const horas = [];
    for (let h = HORA_INI; h <= HORA_FIM; h++) {
      const y = x.horas.find((q) => q.h === h);
      if (!y) continue;
      const passou = estado.dia === 0 && horaAgora <= HORA_FIM && h < horaAgora; // à noite mostra o dia inteiro normal
      horas.push(`<div class="hr ${y.est}${passou ? " passou" : ""}${estado.dia === 0 && h === horaAgora ? " agora" : ""}${somb && somb.sombraHora[h] ? " sombra" : ""}" data-h="${h}" title="${h}h: ${y.raio ? "Tempestade" : icHora(y) === IC.poucas ? "Sol com nuvens" : NOME_EST[y.est]}">
        <span class="hh${estado.dia === 0 && h === horaAgora ? " hh-ag" : ""}">${estado.dia === 0 && h === horaAgora ? "Agora\u200B" : h + "h"}</span>${icHora(y)}<b>${y.t}°</b><small>${y.chuva >= 30 ? y.chuva + "%" : "&nbsp;"}</small></div>`);
    }

    // passar para o lado entre as favoritas (só quando a praia aberta é uma favorita e há 2 ou mais)
    const sq = seqNav(p.id), favs = sq.lista;
    const iFav = favs.findIndex((q) => q.p.id === p.id);
    let navFav = "";
    // v18.6: a chave Favoritas / Orla fica NO MEIO da barra das setas (uma linha só). Só aparece com 2 ou mais favoritas.
    const nFav = listaFavoritas().length, modoF = sq.modo === "fav";
    const meio = nFav > 1
      ? `<span class="fn-chave" role="group" aria-label="Passar entre"><button data-modo="fav" aria-pressed="${modoF}"${modoF ? ' aria-label="Ver a lista das favoritas"' : ""}>${IC.estrelaCheia}${modoF ? `${iFav + 1} de ${favs.length}` : "Favoritas"}</button><button data-modo="orla" aria-pressed="${!modoF}">Orla</button></span>`
      : `<span class="fn-meio">${IC.onda}<b>Orla</b></span>`;
    if (iFav >= 0 && favs.length > 1) {
      const ant = favs[(iFav - 1 + favs.length) % favs.length].p, prox = favs[(iFav + 1) % favs.length].p;
      navFav = `<div class="fav-nav${modoF ? "" : " orla-nav"}" aria-label="${modoF ? "Navegar entre as favoritas" : "Navegar pela orla"}">
        <button class="fn-btn" data-ir="${ant.id}" aria-label="Praia anterior: ${ant.nome}">‹<span>${ant.nome}</span></button>
        ${meio}
        <button class="fn-btn dir" data-ir="${prox.id}" aria-label="Próxima praia: ${prox.nome}"><span>${prox.nome}</span>›</button>
      </div>`;
    }

    // v18.7: a janela virou UMA linha pequena embaixo da frase do dia (antes era uma caixa grande).
    // v18.6: MELHOR JANELA do dia = o maior trecho seguido (2 h ou mais, das 7h às 18h) com sol, sem chuva e areia com sol.
    // 1ª tentativa: sol firme e vento fraco (até 15 km/h); 2ª: sol firme, mesmo com vento; 3ª: sol vai e vem. Hoje, só as horas que ainda vêm.
    const jan = (() => {
      const hs = x.horas.filter((y) => y.h >= 7 && y.h <= 17 && !(estado.dia === 0 && y.h < horaAgora));
      const base = (y) => (y.chuva || 0) < 30 && !(somb && somb.sombraHora[y.h]);
      const niveis = [[(y) => y.est === "sol" && base(y) && (y.v == null || y.v <= 15), "sol firme, vento fraco"],
        [(y) => y.est === "sol" && base(y), "sol firme, mas venta"],
        [(y) => (y.est === "sol" || y.est === "parcial") && base(y), "sem chuva, areia com sol"]];
      for (const [ok, txt] of niveis) {
        let m = null, ini = null;
        for (let h = 7; h <= 18; h++) { const y = hs.find((q) => q.h === h);
          if (y && ok(y)) { if (ini == null) ini = h; } else { if (ini != null && (!m || h - ini > m.fim - m.ini)) m = { ini, fim: h }; ini = null; } }
        if (m && m.fim - m.ini >= 2) return { ...m, txt };
      }
      return null;
    })();
    if (jan) for (let k = 0; k < horas.length; k++) { const hh = HORA_INI + k; if (hh >= jan.ini && hh < jan.fim) horas[k] = horas[k].replace('class="hr ', 'class="hr jan '); }
    const faixa = `<div class="faixa-dia"><p class="veredito">${a.veredito}</p>${jan ? `<p class="janela"><b>Melhor janela: ${jan.ini}h às ${jan.fim}h</b><span> · ${jan.txt}</span></p>` : ""}</div>`;
    return `${navFav}
      <div class="cena${c.escura ? " escura" : ""}">${c.svg}
        <div class="tit">${melhor && a.tom !== "ruim" ? `<span class="badge">Melhor praia ${nomeDia(estado.dia)}</span>` : ""}<h2>${p.nome}</h2><span class="local">${p.local}</span></div>
        <div class="acoes na-arte">
          <button id="favoritar" aria-pressed="${ehFavorita(p.id)}">${ehFavorita(p.id) ? IC.estrelaCheia : IC.estrela}<span>${ehFavorita(p.id) ? "Favorita" : "Favoritar"}</span></button>
          <button id="compartilhar" aria-label="Compartilhar">${IC.compartilhar}<span>Compartilhar</span></button>
        </div>
      </div>
      ${faixa}
      <div class="horario" id="horas" role="list" aria-label="Céu hora a hora">${horas.join("")}</div>
      <div class="corpo">
        <div class="selos">${a.selos.map((s) => `<button class="selo ${s.cls}" data-k="${s.k}" aria-label="${s.t}. ${s.s}. Toque para ver o detalhe hora a hora">${s.ic}<b>${s.t}</b><span>${s.s}</span><i class="selo-mais" aria-hidden="true">›</i></button>`).join("")}</div>
        ${graficoUv(x)}
        ${graficoMare(x)}
        <div class="info sombra" id="sombra">${IC.sombra}<div class="sb"><span>${sombraTxt}</span>
          <p class="por-linha"><b>Pôr do sol às ${x.porDoSol.replace(":", "h")}</b>, ${porTxt}${p.porDoSol ? ". Vista clássica daqui" : ""}.</p></div></div>
        ${htmlMetro(p)}
      </div>`;
  }
  function desenharCartao(l) {
    const { p, x } = l;
    const ini = minutosDe(x.nascer), fim = minutosDe(x.porDoSol);
    if (estado.minuto == null || estado.minuto < ini || estado.minuto > fim) {
      const agora = new Date(), mAgora = +relogio.format(agora).slice(0, 2) * 60 + +relogio.format(agora).slice(3, 5);
      estado.minuto = estado.dia === 0 && mAgora >= ini && mAgora <= fim ? mAgora - (mAgora % 5) : Math.min(Math.max(12 * 60, ini), fim);
    }
    $("#cartao").innerHTML = htmlCartao(l);
    const favs = seqNav(p.id).lista, iFav = favs.findIndex((q) => q.p.id === p.id), navFav = iFav >= 0 && favs.length > 1;
    // já deixa o relevo das vizinhas pronto, para a prévia do arraste vir completa
    if (navFav) [favs[(iFav + 1) % favs.length], favs[(iFav - 1 + favs.length) % favs.length]].forEach((q) => carregarHorizonte(q.p));
    const agoraEl = document.querySelector("#horas .agora");
    if (agoraEl) $("#horas").scrollLeft = Math.max(0, agoraEl.offsetLeft - 8);
    // controle do horário do sol: fica junto do mapa (logo acima dele)
    // v18.7: a régua do sol fica recolhida num botão; some à noite (hoje, depois do pôr do sol) e em dia sem sol nenhum
    const semSol = (estado.dia === 0 && solJaSePos()) || !x.horas.some((y) => y.est === "sol" || y.est === "parcial");
    if (semSol) estado.reguaAberta = false;
    $("#relogioMapa").innerHTML = semSol ? "" : !estado.reguaAberta
      ? `<button class="regua-abrir" id="reguaAbrir">${IC.sol}<span>Ver o sol andando no mapa</span><i aria-hidden="true">›</i></button>`
      : `
        <div class="relogio">
          <button class="regua-fechar" id="reguaFechar" aria-label="Fechar a régua do sol">×</button>
          <label for="minuto"><span>${IC.relogio.replace("<svg", '<svg width="18" height="18" style="vertical-align:-4px;margin-right:4px"')}Onde está o sol às <b id="minutoTxt">${textoMin(estado.minuto)}</b></span><span id="minutoSit"></span></label>
          <input type="range" id="minuto" min="${ini - (ini % 5)}" max="${fim}" step="5" value="${estado.minuto}">
          <small>Arraste para ver o sol andando no mapa</small>
        </div>`;
    if ($("#reguaAbrir")) $("#reguaAbrir").onclick = () => { estado.reguaAberta = true; contar("abriu-regua-sol"); desenharCartao(l); };
    if ($("#reguaFechar")) $("#reguaFechar").onclick = () => { estado.reguaAberta = false; desenharCartao(l); };
    $("#favoritar").onclick = () => { alternarFavorita(p.id); desenharCartao(l); desenharLista(); };
    document.querySelectorAll(".fav-nav .fn-btn").forEach((b) => b.onclick = () => deslizarFavorita(b.classList.contains("dir") ? 1 : -1, 0));
    document.querySelectorAll(".fn-chave button").forEach((b) => b.onclick = () => {
      if (b.getAttribute("aria-pressed") === "true") { if (b.dataset.modo === "fav") abrirFavoritas(); return; }   // tocar no "★ 2 de 5" abre a lista das favoritas
      if (b.dataset.modo === "orla") { estado.modoFav = false; desenhar(); contar("chave-orla"); return; }
      contar("chave-favoritas");
      if (favoritas.includes(p.id)) { estado.modoFav = true; desenhar(); }
      else { const f = listaFavoritas()[0]; if (f) abrirPraia(f.p.id, true); }   // praia que não é favorita: vai para a melhor favorita do dia
    });
    $("#compartilhar").onclick = () => compartilhar(l);
    document.querySelectorAll("#cartao .selo[data-k]").forEach((b) => b.onclick = () => { guarda.gravar("pm-dica-selo", true); abrirRelatorio(b.dataset.k, l); });
    // tocar numa hora da faixa abre um resumo escrito daquela hora logo abaixo (tocar de novo fecha)
    document.querySelectorAll("#horas [data-h]").forEach((b) => b.onclick = () => resumoHora(b, x, p));

    // atalho "Trajeto do sol": abre a câmera na praia que está no cartão (só aparece se o aparelho tiver câmera e bússola)
    const sol = $("#abrirSol"), temCeu = !!(window.CEU && CEU.suportado());
    if (sol) { sol.hidden = !temCeu; $("#atalhos").classList.toggle("so3", !temCeu); sol.onclick = () => { contar("abriu-trajeto-sol"); CEU.abrir(p); }; }
    if ($("#minuto")) $("#minuto").addEventListener("input", (e) => {
      estado.minuto = +e.target.value;
      $("#minutoTxt").textContent = textoMin(estado.minuto);
      atualizarSituacao();
      desenharSolNoMapa(true);
    });
    desenharSombra();
  }

  function atualizarSituacao() {
    const l = praiaAtual(), el = $("#minutoSit");
    if (!el) return;
    const s = SOL.posicao(quando(l.x.data, estado.minuto), l.p.lat, l.p.lon);
    const b = SOL.bloqueio(s, horizonteDe(l.p), l.p.predios);
    el.textContent = b === null ? "na areia" : b === "predios" ? "atrás dos prédios" : b === "morro" ? "atrás do morro" : "já se pôs";
    el.style.fontWeight = "700";
    el.style.color = b === null ? "#B26B00" : "#5A6B78";
  }

  function desenharSombra() {
    const l = praiaAtual(), el = $("#sombra");
    if (!el) return;
    const st = horizontes[l.p.id];
    if (st === "carregando" || st === undefined) { el.querySelector("span").textContent = "Calculando a sombra na areia…"; return; }
    const r = sombraDoDia(l.p, l.x);
    const temSombra = Object.values(r.sombraHora).some(Boolean);
    el.querySelector("span").innerHTML = r.texto + (temSombra ? "" : "") + (st === "erro" ? "" : "");
    document.querySelectorAll("#horas [data-h]").forEach((i) => i.classList.toggle("sombra", r.sombraHora[+i.dataset.h]));
    atualizarSituacao();
  }

  // ---------- sombra dos prédios no mapa ----------
  // Para cada prédio na tela: estica a planta dele na direção oposta ao sol, com o comprimento
  // altura / tan(altura do sol). A altura vem do mapa (OpenStreetMap); onde não tem, usa a altura
  // média dos prédios da orla daquela praia (perto dos postos) ou uma casa baixa.
  const ALTURA_ORLA = {};
  PRAIAS.forEach((p) => { if (p.predios) ALTURA_ORLA[p.id] = p.predios.altura; });
  const PRAIA_DO_POSTO = { Leme: "leme", Copacabana: "copacabana", Arpoador: "arpoador", Ipanema: "ipanema", Leblon: "leblon", Barra: "barra", "Quebra-Mar": "barra", Flamengo: "botafogo" };
  function alturaPadrao(lon, lat) {
    let melhor = null;
    (window.POSTOS || []).forEach(([, plat, plon, praia]) => {
      const id = PRAIA_DO_POSTO[praia]; if (!id || !ALTURA_ORLA[id]) return;
      const d = distKm(lat, lon, plat, plon);
      if (d < 0.32 && (!melhor || d < melhor.d)) melhor = { d, h: ALTURA_ORLA[id] };
    });
    PRAIAS.forEach((p) => { if (p.predios) { const d = distKm(lat, lon, p.lat, p.lon); if (d < 0.32 && (!melhor || d < melhor.d)) melhor = { d, h: p.predios.altura }; } });
    return melhor ? melhor.h : 6;
  }
  function casco(pts) {     // contorno convexo (envolve a planta e a planta deslocada)
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of pts) { while (lo.length >= 2 && cruz(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cruz(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  function desenharSombrasPredios() {
    if (!mapaPronto || !linhas.length || !mapa.getSource("sombras")) return;
    const vazio = { type: "FeatureCollection", features: [] };
    if (mapa.getZoom() < 13) { mapa.getSource("sombras").setData(vazio); return; }
    const { x } = praiaAtual();
    const c = mapa.getCenter();
    const s = SOL.posicao(quando(x.data, estado.minuto ?? 12 * 60), c.lat, c.lng);
    if (s.alt <= 1) { mapa.getSource("sombras").setData(vazio); return; }
    const comp = Math.min(600, 1 / Math.tan(s.alt * Math.PI / 180));      // metros de sombra por metro de altura
    const dir = (s.az + 180) * Math.PI / 180;
    const mLat = 110540, mLon = 111320 * Math.cos(c.lat * Math.PI / 180);
    const dx = Math.sin(dir) / mLon, dy = Math.cos(dir) / mLat;           // graus por metro na direção da sombra
    let feats = [];
    try { feats = mapa.querySourceFeatures("openmaptiles", { sourceLayer: "building" }); } catch (e) { return; }
    const b = mapa.getBounds(), vistos = new Set(), saida = [];
    for (const f of feats) {
      const g = f.geometry; if (!g) continue;
      const aneis = g.type === "Polygon" ? [g.coordinates[0]] : g.type === "MultiPolygon" ? g.coordinates.map((pp) => pp[0]) : [];
      for (const anel of aneis) {
        if (!anel || anel.length < 3) continue;
        const k = anel[0][0].toFixed(6) + "," + anel[0][1].toFixed(6);
        if (vistos.has(k)) continue; vistos.add(k);
        if (!b.contains(anel[0])) continue;
        let h = +f.properties.render_height || 0;
        if (h <= 6) h = alturaPadrao(anel[0][0], anel[0][1]);
        const L = Math.min(h * comp, 600);
        if (L < 1) continue;
        const pts = anel.concat(anel.map(([lo, la]) => [lo + dx * L, la + dy * L]));
        const cont = casco(pts); cont.push(cont[0]);
        saida.push({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [cont] } });
      }
    }
    mapa.getSource("sombras").setData({ type: "FeatureCollection", features: saida });
  }

  function desenharSolNoMapa(soAgora) {
    if (!mapaPronto || !linhas.length) return;
    desenharSombrasPredios();
    const { p, x } = praiaAtual();
    const hz = horizonteDe(p);
    const ponto = (az, km) => SOL.destino(p.lat, p.lon, az, km);
    const ini = minutosDe(x.nascer), fim = minutosDe(x.porDoSol);

    if (!soAgora) {
      const feats = [];
      let atual = null, azAnt = null;
      for (let m = ini; m <= fim; m += 10) {
        const s = SOL.posicao(quando(x.data, m), p.lat, p.lon);
        const b = SOL.bloqueio(s, hz, p.predios);
        if (b === "noite") continue;
        const sombra = b !== null;
        const c = ponto(s.az, RAIO_SOL);
        // v19.1: arco redondo. Perto do meio-dia o sol passa quase a pino e a direção dele gira até 30° em 10 minutos;
        // ligar esses pontos com reta deixava o arco "quadrado". Agora o trecho é preenchido acompanhando o círculo, de 3° em 3°.
        if (atual && azAnt !== null) {
          const giro = ((s.az - azAnt + 540) % 360) - 180, n = Math.floor(Math.abs(giro) / 3);
          for (let i = 1; i <= n; i++) atual.geometry.coordinates.push(ponto(azAnt + giro * i / (n + 1), RAIO_SOL));
        }
        azAnt = s.az;
        if (!atual || atual.properties.sombra !== sombra) {
          if (atual) atual.geometry.coordinates.push(c);
          atual = { type: "Feature", properties: { sombra }, geometry: { type: "LineString", coordinates: [c] } };
          feats.push(atual);
        } else atual.geometry.coordinates.push(c);
      }
      mapa.getSource("sol-arco").setData({ type: "FeatureCollection", features: feats.filter((f) => f.geometry.coordinates.length > 1) });
    }
    const sN = SOL.posicao(quando(x.data, ini), p.lat, p.lon), sP = SOL.posicao(quando(x.data, fim), p.lat, p.lon);
    const sA = SOL.posicao(quando(x.data, estado.minuto ?? 720), p.lat, p.lon);
    const linha = (tipo, az, km) => ({ type: "Feature", properties: { tipo }, geometry: { type: "LineString", coordinates: [[p.lon, p.lat], ponto(az, km)] } });
    mapa.getSource("sol-linhas").setData({ type: "FeatureCollection", features: [linha("nascer", sN.az, 1.7), linha("por", sP.az, 1.7), linha("agora", sA.az, RAIO_SOL)] });

    if (!marcadorSol) {
      const el = document.createElement("div");
      el.className = "solzinho";
      marcadorSol = new maplibregl.Marker({ element: el }).setLngLat(ponto(sA.az, RAIO_SOL)).addTo(mapa);
    }
    marcadorSol.setLngLat(ponto(sA.az, RAIO_SOL));
    marcadorSol.getElement().classList.toggle("sombra", SOL.bloqueio(sA, hz, p.predios) !== null);
  }

  // texto da mini faixa para leitores de tela
  const miniTxt = (x) => x.horas.filter((y) => y.h >= HORA_INI && y.h <= HORA_FIM).map((y) => `${y.h}h ${({ sol: "sol", parcial: "sol vai e vem", nublado: "nublado", chuva: "chuva", noite: "sem sol" })[y.est]}`).join(", ");

  function desenharLista() {
    if (!linhas.length || !$("#lista")) return;   // a lista "Praias hoje" saiu da tela (nov/2026)
    const atual = praiaAtual();
    const ord = linhas.slice().sort((a, b) => b.a.score - a.a.score);
    const filtradas = estado.regiao === "todas" ? ord : ord.filter((l) => l.p.regiao === estado.regiao);
    const vis = filtradas.filter((l) => ehFavorita(l.p.id)).concat(filtradas.filter((l) => !ehFavorita(l.p.id)));
    $("#listaTitulo").textContent = "Praias " + nomeDia(estado.dia) + (estado.regiao === "todas" ? "" : " · " + REGIOES[estado.regiao].nome);
    $("#lista").innerHTML = vis.map((l) => `<li><button data-id="${l.p.id}" aria-current="${l.p.id === atual.p.id}">
      ${icAgora(l.x, l.a)}
      <span class="nm"><b>${ehFavorita(l.p.id) ? '<i class="fav" aria-label="favorita">★</i> ' : ""}${l.p.nome}</b><span>${l.a.resumo}</span></span>
      <span class="mini" aria-label="${miniTxt(l.x)}">${l.x.horas.filter((y) => y.h >= HORA_INI && y.h <= HORA_FIM).map((y) => `<i class="${y.est}"></i>`).join("")}</span>
      <span class="nota-lista n${l.a.nota >= 8 ? 3 : l.a.nota >= 6.5 ? 2 : l.a.nota >= 5 ? 1 : 0}" aria-label="nota ${fmt1(l.a.nota)} de 10"><b>${fmt1(l.a.nota)}</b></span></button></li>`).join("");
    document.querySelectorAll("#lista button").forEach((b) => b.onclick = () => selecionar(b.dataset.id, true));
  }

  // ---------- favoritas ----------
  let favoritas = guarda.ler("pm-favoritas") || [];
  const ehFavorita = (id) => favoritas.includes(id);
  // conta no GoatCounter (1 vez por dia por celular; ver index.html)
  const contar = (n) => { try { if (window.pmContar) window.pmContar(n); else (window.pmPendentes = window.pmPendentes || []).push(n); } catch (e) {} };
  document.addEventListener("toggle", (e) => { if (e.target.matches && e.target.matches("details.como") && e.target.open) contar("abriu-como-chegar"); }, true);
  function alternarFavorita(id) {
    if (!ehFavorita(id)) contar("favoritou-" + id);
    favoritas = ehFavorita(id) ? favoritas.filter((f) => f !== id) : favoritas.concat(id);
    guarda.gravar("pm-favoritas", favoritas);
    contarFavoritas();
    // v19.14: a praia que sai das favoritas sai dos avisos; a que entra, entra nos avisos se ainda cabe (até 4)
    let av = avisoPraias();
    av = ehFavorita(id) ? (av.length < AVISO_MAX && !av.includes(id) ? av.concat(id) : av) : av.filter((f) => f !== id);
    gravarAvisos(av);
  }
  // ---------- avisos de praia: até 4 praias (as etiquetas a_<praia> no OneSignal; o robô manda só para quem tem a praia boa) ----------
  const AVISO_MAX = 4;
  function avisoPraias() {
    const g = guarda.ler("pm-aviso-praias");
    return (Array.isArray(g) ? g : favoritas.slice(0, AVISO_MAX)).filter((id) => PRAIAS.some((p) => p.id === id)).slice(0, AVISO_MAX);
  }
  function gravarAvisos(ids) {
    guarda.gravar("pm-aviso-praias", ids);
    if (window.pmPush && window.pmPush.avisos) window.pmPush.avisos(ids);
  }
  // preferências do aviso: dias (0 = semana inteira, 1 = fim de semana e feriados, 2 = só fim de semana) e tipo (0 = praião e praia, 1 = só praião).
  // Vão juntas numa etiqueta só (a_pref = tipo × 3 + dias), para caber no limite de etiquetas do plano grátis.
  const avisoPref = () => Object.assign({ dias: 0, tipo: 0 }, guarda.ler("pm-aviso-pref") || {});
  function desenharAvisos() {
    const box = $("#favAvisos"); if (!box) return;
    const favs = favoritas.map((id) => PRAIAS.find((p) => p.id === id)).filter(Boolean);
    if (!favs.length) { box.innerHTML = ""; return; }
    const av = avisoPraias(), ligado = !!(window.pmPush && window.pmPush.ligado && window.pmPush.ligado());
    const reg = (p) => (p.local || "").replace("Baía de Guanabara", "Baía");
    const pf = avisoPref();
    // v19.17: design 3 (escolhido pelo Antônio): cartões dos dois avisos, bolinhas dos dias e praias em pílulas
    const DIAS_L = ["S", "T", "Q", "Q", "S", "S", "D"], fds = pf.dias !== 0;
    box.innerHTML = `<h3>Avisos de praia</h3>
      <p class="fav-av-sub">Na véspera, às 18h40, a gente olha a previsão das suas praias e avisa se vale a pena ir.</p>
      ${ligado ? "" : `<button class="fav-av-ligar" id="favAvLigar">🔔 Ligar os avisos</button><p class="fav-av-msg" id="favAvMsg"></p>`}
      <div class="fav-av-cards">
        <div class="fav-av-cd on"><b>☀️ Praião</b><small>Dia raro: 5h ou mais de sol firme, pouca chuva. Se for ventar, o aviso diz quando.</small><em>Sempre avisa</em></div>
        <button class="fav-av-cd${pf.tipo === 0 ? " on" : ""}" data-tipo="${pf.tipo === 0 ? 1 : 0}" aria-pressed="${pf.tipo === 0}"><b>🏖️ Dia de praia</b><small>Dia bom normal: sol na maior parte do dia, umas nuvens passando.</small><em>${pf.tipo === 0 ? "Ligado" : "Desligado"}</em></button>
      </div>
      <p class="fav-av-tit">Em que dias?</p>
      <div class="fav-av-dias">${DIAS_L.map((d, i) => `<span class="${!fds || i >= 5 ? "on" : ""}">${d}</span>`).join("")}</div>
      <div class="fav-av-seg"><button data-dias="0" class="${!fds ? "on" : ""}">Semana inteira</button><button data-dias="${pf.dias === 0 ? 1 : pf.dias}" class="${fds ? "on" : ""}">Fim de semana</button></div>
      ${fds ? `<button class="fav-av-check" data-dias="${pf.dias === 1 ? 2 : 1}" role="checkbox" aria-checked="${pf.dias === 1}"><i class="${pf.dias === 1 ? "on" : ""}">${pf.dias === 1 ? "✓" : ""}</i>Incluir feriados do Rio</button>` : ""}
      <p class="fav-av-tit">Praias · ${av.length} de ${AVISO_MAX}</p>
      <div class="fav-av-pilulas">${favs.map((p) => { const on = av.includes(p.id), cheio = !on && av.length >= AVISO_MAX;
        return `<button class="fav-av-pil${on ? " on" : ""}${cheio ? " cinza" : ""}" data-av="${p.id}" aria-pressed="${on}"${cheio ? " disabled" : ""}>${on ? "✓ " : "+ "}${p.nome}</button>`; }).join("")}</div>
      <p class="fav-av-sub">${av.length >= AVISO_MAX ? "Chegou em 4: para trocar, toque numa verde para tirar." : "Aparecem aqui as suas favoritas. Toque para ligar ou desligar."}</p>`;
    box.querySelectorAll("[data-tipo],[data-dias]").forEach((b) => b.onclick = () => {
      const novo = avisoPref(); if (b.dataset.tipo != null) novo.tipo = +b.dataset.tipo; else novo.dias = +b.dataset.dias;
      guarda.gravar("pm-aviso-pref", novo); contar("aviso-pref"); gravarAvisos(avisoPraias()); desenharAvisos();
    });
    box.querySelectorAll("[data-av]").forEach((b) => b.onclick = () => {
      const id = b.dataset.av, atual = avisoPraias();
      const novo = atual.includes(id) ? atual.filter((x) => x !== id) : atual.length < AVISO_MAX ? atual.concat(id) : atual;
      contar(atual.includes(id) ? "aviso-tirou" : "aviso-pos"); gravarAvisos(novo); desenharAvisos();
    });
    const lg = $("#favAvLigar");
    if (lg) lg.onclick = async () => {
      const r = window.pmPush ? await window.pmPush.ligar() : "carregando";
      const m = $("#favAvMsg");
      if (r === "ok") { gravarAvisos(avisoPraias()); return desenharAvisos(); }
      if (m) m.innerHTML = { instalar: "No iPhone, primeiro instale o app: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.",
        carregando: "Carregando… tenta de novo em alguns segundos.", "nao-suporta": "Esse navegador não aceita notificações.",
        bloqueado: "As notificações estão bloqueadas. Libere nas configurações do celular." }[r] || "Não deu certo agora. Tenta de novo daqui a pouco.";
    };
  }
  window.pmAvisoPraias = avisoPraias;
  function contarFavoritas() { const q = $("#favQtd"); if (q) q.textContent = favoritas.length ? favoritas.length : ""; }

  // ---------- tela das favoritas: previsão resumida de cada uma; tocando, abre a completa ----------
  // mesma ordem da tela das favoritas: da melhor nota para a pior
  // ordem da orla, de oeste para leste: arrastar para a esquerda anda para o leste (Ipanema → Arpoador → Copacabana...)
  const ORLA = ["grumari", "prainha", "recreio", "reserva", "barra", "joatinga", "saoconrado", "vidigal", "leblon", "ipanema", "arpoador", "diabo",
    "copacabana", "leme", "vermelha", "botafogo", "flamengo", "icarai", "piratininga", "itaipu", "itacoatiara"];
  const COSTA_FAV = ORLA.filter((x) => !["icarai", "piratininga", "itaipu", "itacoatiara"].includes(x)).reverse()
    .concat(["icarai", "piratininga", "itaipu", "itacoatiara"]);
  // por onde o arrastar passa: só as favoritas (se a praia foi aberta pela tela de favoritas) ou a orla toda
  function seqNav(id) {
    const favs = listaFavoritas();
    // v19.24: arrastando entre as favoritas, a ordem é a da costa (pedido do Antônio): Flamengo → Botafogo → Vermelha → Leme →
    // Copacabana → ... → Grumari, e depois Niterói (Icaraí → Itacoatiara). A tela das favoritas continua da melhor nota para a pior.
    if (estado.modoFav && favs.length > 1 && favs.some((q) => q.p.id === id)) {
      const pos = (x) => { const i = COSTA_FAV.indexOf(x); return i < 0 ? 99 : i; };
      return { modo: "fav", lista: favs.slice().sort((a, b) => pos(a.p.id) - pos(b.p.id)) };
    }
    // v19.25: a orla segue a mesma ordem da costa das favoritas (Flamengo → Botafogo → Leme → ... → Grumari → Niterói)
    const ids = COSTA_FAV.concat(PRAIAS.map((p) => p.id).filter((x) => !COSTA_FAV.includes(x)));
    return { modo: "orla", lista: ids.map((x) => linhas.find((l) => l.p.id === x)).filter(Boolean) };
  }
  function listaFavoritas() {
    return favoritas.map((id) => linhas.find((l) => l.p.id === id)).filter(Boolean).sort((a, b) => b.a.score - a.a.score);
  }
  function irFavorita(id) {
    const p = PRAIAS.find((x) => x.id === id);
    if (estado.regiao !== "todas" && estado.regiao !== p.regiao) irParaRegiao(p.regiao);
    estado.sel = id; estado.minuto = null;
    if (mapa) mapa.flyTo({ center: [p.lon, p.lat], zoom: Math.max(mapa.getZoom(), 13.4), duration: 900 });
    desenhar();
  }
  // o cartão inteiro sai pro lado e a próxima favorita entra junto, colada (como no app Tempo do iPhone)
  let deslizando = false, fantasma = null, ladoFantasma = 0;
  const GAP_FAV = 16;
  function vizinhaFav(lado) {
    const { lista } = seqNav(praiaAtual().p.id), i = lista.findIndex((q) => q.p.id === praiaAtual().p.id);
    if (i < 0 || lista.length < 2) return null;
    return lista[(i + lado + lista.length) % lista.length];
  }
  // prévia da praia vizinha (foto, nome e frase) que vem grudada no cartão enquanto arrasta
  function montarFantasma(lado) {
    if (fantasma && ladoFantasma === lado) return fantasma;
    tirarFantasma();
    const v = vizinhaFav(lado), c = $("#cartao");
    if (!v) return null;
    const pai = c.parentElement;
    if (getComputedStyle(pai).position === "static") pai.style.position = "relative";
    fantasma = document.createElement("div");
    fantasma.className = "cartao cartao-fantasma";
    fantasma.setAttribute("aria-hidden", "true");
    fantasma.style.cssText = `position:absolute;top:${c.offsetTop}px;left:${c.offsetLeft + lado * (c.offsetWidth + GAP_FAV)}px;width:${c.offsetWidth}px;height:${Math.min(c.offsetHeight, window.innerHeight * 1.5)}px;pointer-events:none`;
    fantasma.innerHTML = htmlCartao(v);     // igualzinho ao cartão de verdade (mesmo HTML, mesmos estilos); fica depois do cartão na página, então os comandos continuam achando o cartão de verdade
    pai.appendChild(fantasma);
    const hr = fantasma.querySelector(".horario"), ag = hr && hr.querySelector(".agora");
    if (ag) hr.scrollLeft = Math.max(0, ag.offsetLeft - 8);
    ladoFantasma = lado;
    return fantasma;
  }
  function tirarFantasma() { if (fantasma) fantasma.remove(); fantasma = null; ladoFantasma = 0; }
  function moverJuntos(dx, trans) {
    const c = $("#cartao");
    c.style.transition = trans || "none"; c.style.transform = dx ? `translateX(${dx}px)` : "";
    if (fantasma) { fantasma.style.transition = trans || "none"; fantasma.style.transform = dx ? `translateX(${dx}px)` : ""; }
  }
  function deslizarFavorita(lado, dxAtual) {
    if (deslizando) return;
    const v = vizinhaFav(lado);
    if (!v) return;
    deslizando = true;
    const c = $("#cartao"), W = c.offsetWidth + GAP_FAV;
    montarFantasma(lado);
    const resto = 1 - Math.min(1, Math.abs(dxAtual) / W), ms = Math.round(160 + 200 * resto);
    if (!dxAtual) moverJuntos(0);
    void c.offsetWidth;
    moverJuntos(-lado * W, `transform ${ms}ms cubic-bezier(.25,.8,.3,1)`);
    setTimeout(() => {
      irFavorita(v.p.id);
      moverJuntos(0);
      tirarFantasma();
      setTimeout(() => { c.style.transition = ""; deslizando = false; }, 30);
    }, ms + 10);
  }
  // arrastar o dedo em qualquer parte do cartão: ele acompanha o dedo; soltando depois de 1/4 da tela (ou rápido), troca
  function ligarArrasteCartao() {
    const c = $("#cartao");
    if (!c || c.dataset.arraste) return;
    c.dataset.arraste = "1";
    let x0 = 0, y0 = 0, t0 = 0, modo = null, dx = 0, ativo = false;
    c.addEventListener("touchstart", (e) => {
      ativo = false; modo = null; dx = 0;
      if (deslizando || e.touches.length > 1) return;
      if (e.target.closest("#horas, input, .tab-surf, .mare-g, .arrasta")) return;   // essas partes rolam para o lado sozinhas
      if (!vizinhaFav(1)) return;
      ativo = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    c.addEventListener("touchmove", (e) => {
      if (!ativo) return;
      const ddx = e.touches[0].clientX - x0, ddy = e.touches[0].clientY - y0;
      if (!modo && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) modo = Math.abs(ddx) > Math.abs(ddy) ? "h" : "v";
      if (modo !== "h") return;
      e.preventDefault();
      dx = ddx;
      const temViz = montarFantasma(dx < 0 ? 1 : -1);
      moverJuntos(temViz ? dx : dx * 0.3);
    }, { passive: false });
    const fim = () => {
      if (!ativo || modo !== "h") { ativo = false; return; }
      ativo = false;
      const W = c.offsetWidth, vel = Math.abs(dx) / Math.max(1, Date.now() - t0);
      if (Math.abs(dx) > W * 0.25 || (vel > 0.5 && Math.abs(dx) > 30)) deslizarFavorita(dx < 0 ? 1 : -1, dx);
      else { moverJuntos(0, "transform 250ms cubic-bezier(.2,.8,.2,1)"); setTimeout(() => { c.style.transition = ""; tirarFantasma(); }, 260); }
    };
    c.addEventListener("touchend", fim);
    c.addEventListener("touchcancel", fim);
  }
  function desenharFavoritas() {
    const dia = nomeDia(estado.dia);
    $("#favDia").textContent = `Previsão de ${dia}`;
    const minhas = listaFavoritas();
    if (!minhas.length) {
      $("#favLista").innerHTML = `<div class="fav-vazio">${IC.estrela}<b>Nenhuma praia favorita ainda</b>
        <span>Abra uma praia e toque em <b>Favoritar</b>. Ela aparece aqui, com a previsão resumida, sempre que você abrir.</span></div>`;
      return;
    }
    $("#favLista").innerHTML = minhas.map(({ p, x, a }) => `<button class="fav-card simples" data-id="${p.id}">
        ${icAgora(x, a)}
        <span class="fav-nome"><b>${p.nome}</b></span>
        <span class="fav-abrir">Previsão completa ›</span>
      </button>`).join("");
    document.querySelectorAll(".fav-card").forEach((b) => b.onclick = () => { fecharFavoritas(); abrirPraia(b.dataset.id, true); });
    desenharAvisos();
  }
  function abrirFavoritas() { contar("abriu-favoritas"); desenharFavoritas(); $("#favTela").hidden = false; }
  function fecharFavoritas() { $("#favTela").hidden = true; document.body.style.overflow = ""; }

  // ---------- surfe: só dados técnicos (swell, período, direção, vento, maré) ----------
  const PONTOS = ["N", "NNE", "NE", "ENE", "L", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
  const rumo = (g) => g == null ? "" : PONTOS[Math.round(((g % 360) + 360) % 360 / 22.5) % 16];
  const difAng = (a, b) => { const d = Math.abs((((a - b) % 360) + 360) % 360); return d > 180 ? 360 - d : d; };
  // terral / lateral / maral pela direção do vento em relação à orientação da praia
  function tipoVento(v, vd, praia) {
    if (v == null || vd == null) return { tipo: "–", cls: "neutro" };
    const c = Math.cos(difAng(vd, praia) * Math.PI / 180);
    if (c <= -0.5) return { tipo: "Terral", cls: "terral" };
    if (c >= 0.5) return { tipo: "Maral", cls: "maral" };
    return { tipo: "Lateral", cls: "lateral" };
  }
  const fmt1 = (n) => n == null ? "–" : String(Math.round(n * 10) / 10).replace(".", ",");
  const int = (n) => n == null ? "–" : Math.round(n);
  const seta = (g, cor) => g == null ? "" : `<svg class="seta" viewBox="0 0 24 24" style="transform:rotate(${(g + 180) % 360}deg)" aria-hidden="true"><path d="M12 3l6 9h-4v9h-4v-9H6z" fill="${cor || "currentColor"}"/></svg>`;
  // ondas de uma hora, igual em TODO o app: altura = altura total do mar (a mesma do quadradinho "Mar" e do relatório);
  // período e direção = os da ondulação principal quando ela é a maior parte do mar, senão os do mar todo
  const swP = (q) => { const usaSw = q.sw && q.sw.a != null && q.alt != null && q.sw.a >= 0.5 * q.alt && q.sw.p != null;
    return { a: q.alt != null ? q.alt : (q.sw ? q.sw.a : null), p: usaSw ? q.sw.p : q.per, d: usaSw ? q.sw.d : q.dir }; };
  const PICOS = () => PRAIAS.filter((p) => p.mar != null);
  let surfeDia = 0, surfeAberta = null, surfeModo = "lista", surfeHora = null;
  // ---------- mapa do mar: a previsão de todos os picos no mapa, com régua de horário ----------
  let mapaSurfe = null, mapaSurfePronto = false, marcasSurfe = [];
  const PRIORIDADE_SURFE = ["arpoador", "leblon", "ipanema", "copacabana", "saoconrado", "barra", "joatinga", "recreio", "prainha", "grumari", "reserva", "leme", "vidigal", "diabo", "itacoatiara", "itaipu", "piratininga", "vermelha", "botafogo", "flamengo", "icarai"];
  // ponto no mar, 1,3 km em frente à praia (na direção para onde ela está virada)
  const noMar = (p, km = 1.3) => { const r = p.mar * Math.PI / 180; return [p.lon + Math.sin(r) * km / (111.32 * Math.cos(p.lat * Math.PI / 180)), p.lat + Math.cos(r) * km / 110.57]; };
  const AREAS_SURFE = [
    { id: "zs", nome: "Zona Sul", caixa: [-43.29, -23.02, -43.155, -22.955] },
    { id: "barra", nome: "Barra e Recreio", caixa: [-43.49, -23.06, -43.27, -22.99] },
    { id: "grumari", nome: "Prainha e Grumari", caixa: [-43.55, -23.07, -43.45, -23.02] },
    { id: "nit", nome: "Niterói", caixa: [-43.11, -23.0, -43.0, -22.94] },
    { id: "tudo", nome: "Tudo", caixa: [-43.56, -23.09, -43.0, -22.93] }];
  let areaSurfe = "zs";
  async function desenharSurfeMapa() {
    $("#surfeAreas").innerHTML = AREAS_SURFE.map((a) => `<button data-a="${a.id}" aria-pressed="${a.id === areaSurfe}">${a.nome}</button>`).join("");
    document.querySelectorAll("#surfeAreas button").forEach((b) => b.onclick = () => {
      areaSurfe = b.dataset.a; const c = AREAS_SURFE.find((a) => a.id === areaSurfe).caixa;
      document.querySelectorAll("#surfeAreas button").forEach((o) => o.setAttribute("aria-pressed", o === b));
      if (mapaSurfe) mapaSurfe.fitBounds([[c[0], c[1]], [c[2], c[3]]], { padding: 16, duration: 800 });
    });
    if (surfeHora == null) surfeHora = horaLista();
    $("#surfeHoraBox").innerHTML = `<label for="surfeHoraR"><span>Previsão às <b>${surfeHora}h</b></span>${surfeDia === 0 && surfeHora !== horaLista() ? '<button id="surfeAgora">Agora</button>' : ""}</label>
      <input type="range" id="surfeHoraR" min="${HORA_INI}" max="${HORA_FIM}" step="1" value="${surfeHora}">`;
    $("#surfeHoraR").oninput = (e) => { surfeHora = +e.target.value; $("#surfeHoraBox b").textContent = surfeHora + "h"; colocarSurfe(); };
    $("#surfeHoraR").onchange = () => desenharSurfeMapa();
    if ($("#surfeAgora")) $("#surfeAgora").onclick = () => { surfeHora = horaLista(); desenharSurfeMapa(); };
    if (mapaSurfe) { mapaSurfe.resize(); if (mapaSurfePronto) colocarSurfe(); return; }
    if (!window.maplibregl) return;
    let estilo = ESTILO_URL;
    try { estilo = estiloPraiometro(await buscarJSON(ESTILO_URL)); } catch (e) { console.warn("Estilo padrão do mapa", e); }
    mapaSurfe = new maplibregl.Map({ container: "surfeMapa", style: estilo, bounds: (() => { const c = AREAS_SURFE.find((a) => a.id === areaSurfe).caixa; return [[c[0], c[1]], [c[2], c[3]]]; })(), fitBoundsOptions: { padding: 16 },
      attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0 });
    mapaSurfe.touchZoomRotate.disableRotation();
    mapaSurfe.on("load", () => { mapaSurfePronto = true; colocarSurfe(); });
    mapaSurfe.on("move", arrumarSurfe);
  }
  function colocarSurfe() {
    if (!mapaSurfe) return;
    marcasSurfe.forEach((m) => m.mk.remove()); marcasSurfe = [];
    PICOS().forEach((p) => {
      const x = previsao[p.id][surfeDia], q = x.surfe && x.surfe.find((y) => y.h === surfeHora);
      if (!q) return;
      const s = swP(q), tv = tipoVento(q.v, q.vd, p.mar);
      const el = document.createElement("button");
      el.className = "smk v-" + tv.cls;
      el.setAttribute("aria-label", `${p.nome}: ondas ${fmt1(s.a)} m, ${int(s.p)} s, ${rumo(s.d)}; vento ${rumo(q.vd)} ${int(q.v)} km/h, ${tv.tipo}`);
      el.innerHTML = `<span class="smk-n">${p.nome}</span>
        <span class="smk-o">${seta(s.d)}<b>${fmt1(s.a)}</b><small>m</small><em>${int(s.p)}s</em></span>
        <span class="smk-v ${tv.cls}">${seta(q.vd)}${int(q.v)}</span>`;
      el.onclick = (ev) => { ev.stopPropagation(); surfeAberta = p.id; desenharSurfe(); $("#surfeTela").scrollTop = 0; };
      const mk = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(noMar(p)).addTo(mapaSurfe);
      marcasSurfe.push({ id: p.id, mk, el, ll: noMar(p) });
    });
    arrumarSurfe();
  }
  // quando os balões se encostam, esconde os menos importantes (aparecem ao dar zoom)
  function arrumarSurfe() {
    if (!mapaSurfe || !marcasSurfe.length) return;
    const z = mapaSurfe.getZoom(), compacto = z < 10.2;
    const L = compacto ? 58 : 82, A = compacto ? 30 : 58;
    const ord = marcasSurfe.slice().sort((a, b) => PRIORIDADE_SURFE.indexOf(a.id) - PRIORIDADE_SURFE.indexOf(b.id));
    const mostrados = [];
    ord.forEach((m) => {
      const pt = mapaSurfe.project(m.ll);
      const bate = mostrados.some((o) => Math.abs(o.x - pt.x) < L && Math.abs(o.y - pt.y) < A);
      m.el.classList.toggle("compacto", compacto);
      m.el.style.visibility = bate ? "hidden" : "visible";
      if (!bate) mostrados.push(pt);
    });
  }
  // hora mostrada na lista: hoje, a hora atual; outros dias, 8h
  const horaLista = () => surfeDia === 0 ? Math.min(HORA_FIM, Math.max(HORA_INI, +relogio.format(new Date()).slice(0, 2))) : 8;
  function desenharSurfe() {
    const nomes = datas.map((dt, d) => d === 0 ? "Hoje" : d === 1 ? "Amanhã" : SEMANA[new Date(dt + "T12:00:00").getDay()]);
    $("#surfeDias").innerHTML = nomes.map((n, d) => `<button data-d="${d}" aria-pressed="${d === surfeDia}">${n}</button>`).join("");
    document.querySelectorAll("#surfeDias button").forEach((b) => b.onclick = () => { surfeDia = +b.dataset.d; ondT = null; desenharSurfe(); });
    if (surfeAberta) { $("#surfeModo").hidden = true; $("#surfeMapaBox").hidden = true; $("#ondBox").hidden = true; pararOnd(); $("#surfeLista").hidden = false; return desenharPico(surfeAberta); }
    $("#surfeTitulo").textContent = "Surfe";
    $("#surfeVoltar").hidden = true;
    $("#surfeModo").hidden = false;
    document.querySelectorAll("#surfeModo button").forEach((b) => { b.setAttribute("aria-pressed", b.dataset.m === surfeModo); b.onclick = () => { surfeModo = b.dataset.m; desenharSurfe(); }; });
    if (surfeModo !== "ond") pararOnd();
    $("#ondBox").hidden = surfeModo !== "ond";
    if (surfeModo === "ond") { $("#surfeLista").hidden = true; $("#surfeMapaBox").hidden = true; desenharOnd(); return; }
    if (surfeModo === "mapa") { $("#surfeLista").hidden = true; $("#surfeMapaBox").hidden = false; desenharSurfeMapa(); return; }
    $("#surfeLista").hidden = false; $("#surfeMapaBox").hidden = true;
    if (surfeVerFav) return desenharFavSurfe();
    const hL = horaLista();
    const lista = PICOS().map((p) => { const x = previsao[p.id][surfeDia]; return { p, q: x.surfe && x.surfe.find((y) => y.h === hL) }; }).filter((r) => r.q);
    // v18.7: primeiro onde tem onda (da maior para a menor); as praias de baía ficam no fim, separadas
    lista.sort((a, b) => (!!a.p.baia - !!b.p.baia) || swP(b.q).a - swP(a.q).a);
    const iBaia = lista.findIndex((r) => r.p.baia);
    const noite = surfeDia === 1 && estado.abriuAmanha && solJaSePos();
    const horaTxt = noite ? `Já escureceu. Mostrando <b>amanhã às ${hL}h</b>` : surfeDia === 0 ? (+relogio.format(new Date()).slice(0, 2) > HORA_FIM ? `Última hora de hoje (${hL}h)` : "Agora (" + hL + "h)") : "Às " + hL + "h";
    if (!lista.length) { $("#surfeLista").innerHTML = `<div class="fav-vazio"><b>Sem previsão de ondas agora</b><span>Tente de novo daqui a pouco.</span></div>`; return; }
    $("#surfeLista").innerHTML = `<button class="btn-fav-grande surf-fav-btn" id="abrirFavSurfe"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor"/></svg>
        <span>Meus picos favoritos</span>${favSurfe.length ? `<b>${favSurfe.length}</b>` : ""}<i aria-hidden="true">›</i></button>
      <p class="surf-hora">${horaTxt} · da maior onda para a menor · toque no pico para ver hora a hora</p>` + lista.map(({ p, q }, k) => {
      const s = swP(q), s2 = q.sw2, tv = tipoVento(q.v, q.vd, p.mar);
      return `${k === iBaia ? '<p class="surf-sep">Baía · sem onda pra surfar</p>' : ""}<button class="surf-card${p.baia ? " baia" : ""}" data-id="${p.id}">
        <span class="sc-meio"><b>${favSurfe.includes(p.id) ? '<i class="fav" aria-label="favorito">★</i> ' : ""}${p.nome}</b>
          <span class="sc-l">${seta(s.d)}<b>${fmt1(s.a)} m</b> · ${int(s.p)} s · ${rumo(s.d)}</span>
          <span class="sc-l">${seta(q.vd)}${rumo(q.vd)} ${int(q.v)} km/h · <i class="vt ${tv.cls}">${tv.tipo}</i></span>
        </span>
        <span class="fav-abrir">›</span>
      </button>`;
    }).join("");
    document.querySelectorAll(".surf-card").forEach((b) => b.onclick = () => { surfeAberta = b.dataset.id; desenharSurfe(); $("#surfeTela").scrollTop = 0; });
    $("#abrirFavSurfe").onclick = () => { surfeVerFav = true; desenharSurfe(); $("#surfeTela").scrollTop = 0; };
  }

  // ---------- favoritos do surfe (separados das praias favoritas) ----------
  let favSurfe = guarda.ler("pm-fav-surfe") || [], surfeVerFav = false;
  const ehFavSurfe = (id) => favSurfe.includes(id);
  function alternarFavSurfe(id) { favSurfe = ehFavSurfe(id) ? favSurfe.filter((f) => f !== id) : favSurfe.concat(id); guarda.gravar("pm-fav-surfe", favSurfe); }
  const listaFavSurfe = () => favSurfe.filter((id) => PICOS().some((p) => p.id === id));
  // tela "Meus picos": só os nomes; tocando abre as condições completas
  function desenharFavSurfe() {
    $("#surfeTitulo").textContent = "Meus picos";
    $("#surfeVoltar").hidden = false;
    const ids = listaFavSurfe();
    if (!ids.length) { $("#surfeLista").innerHTML = `<div class="fav-vazio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor"/></svg><b>Nenhum pico favorito ainda</b>
      <span>Abra um pico e toque em <b>Favoritar pico</b>. Ele aparece aqui.</span></div>`; return; }
    $("#surfeLista").innerHTML = ids.map((id) => { const p = PRAIAS.find((q) => q.id === id);
      return `<button class="fav-card simples" data-id="${id}"><span class="ic surf-ic">${IC.onda}</span><span class="fav-nome"><b>${p.nome}</b></span><span class="fav-abrir">Condições ›</span></button>`; }).join("");
    document.querySelectorAll("#surfeLista .fav-card").forEach((b) => b.onclick = () => { surfeAberta = b.dataset.id; desenharSurfe(); $("#surfeTela").scrollTop = 0; });
  }
  // passar para o lado entre os picos favoritos (o cartão acompanha o dedo)
  let deslizandoSurfe = false;
  function vizinhoFavSurfe(lado) { const ids = listaFavSurfe(), i = ids.indexOf(surfeAberta); if (i < 0 || ids.length < 2) return null; return ids[(i + lado + ids.length) % ids.length]; }
  function deslizarFavSurfe(lado, dxAtual) {
    const prox = vizinhoFavSurfe(lado), c = $("#surfeLista");
    if (!prox || deslizandoSurfe) return;
    deslizandoSurfe = true;
    const W = c.offsetWidth + 24, ms = Math.round(140 + 160 * (1 - Math.min(1, Math.abs(dxAtual) / W)));
    c.style.transition = `transform ${ms}ms cubic-bezier(.3,.6,.4,1)`; c.style.transform = `translateX(${-lado * W}px)`;
    setTimeout(() => {
      surfeAberta = prox; desenharSurfe();
      c.style.transition = "none"; c.style.transform = `translateX(${lado * W}px)`; void c.offsetWidth;
      c.style.transition = "transform 300ms cubic-bezier(.2,.8,.2,1)"; c.style.transform = "";
      setTimeout(() => { c.style.transition = ""; deslizandoSurfe = false; }, 320);
    }, ms);
  }
  function ligarArrasteSurfe() {
    const c = $("#surfeLista");
    if (!c || c.dataset.arraste) return;
    c.dataset.arraste = "1";
    let x0 = 0, y0 = 0, t0 = 0, modo = null, dx = 0, ativo = false;
    c.addEventListener("touchstart", (e) => {
      ativo = false; modo = null; dx = 0;
      if (!surfeAberta || deslizandoSurfe || e.touches.length > 1 || !vizinhoFavSurfe(1)) return;
      if (e.target.closest(".tab-surf, #mareSvg, input")) return;   // a tabela rola sozinha e a maré tem régua própria
      ativo = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    c.addEventListener("touchmove", (e) => {
      if (!ativo) return;
      const ddx = e.touches[0].clientX - x0, ddy = e.touches[0].clientY - y0;
      if (!modo && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) modo = Math.abs(ddx) > Math.abs(ddy) ? "h" : "v";
      if (modo !== "h") return;
      e.preventDefault(); dx = ddx; c.style.transition = "none"; c.style.transform = `translateX(${dx}px)`;
    }, { passive: false });
    const fim = () => {
      if (!ativo || modo !== "h") { ativo = false; return; }
      ativo = false;
      const W = c.offsetWidth, vel = Math.abs(dx) / Math.max(1, Date.now() - t0);
      if (Math.abs(dx) > W * 0.25 || (vel > 0.5 && Math.abs(dx) > 30)) deslizarFavSurfe(dx < 0 ? 1 : -1, dx);
      else { c.style.transition = "transform 250ms cubic-bezier(.2,.8,.2,1)"; c.style.transform = ""; setTimeout(() => { c.style.transition = ""; }, 260); }
    };
    c.addEventListener("touchend", fim); c.addEventListener("touchcancel", fim);
  }
  // maré do dia inteiro: curva suave, altas e baixas com hora e nível, noite sombreada e o "agora"
  function graficoMareSurfe(x) {
    const pts = x.mareDia || [];
    if (pts.length < 12) return "";
    const W = 340, H = 190, esq = 30, dir = 8, topo = 26, base = 150;
    const ext = (x.mares || []).filter((e) => e.min >= 0 && e.min < 1440 && e.nivel != null);
    const ns = pts.map((q) => q.n).concat(ext.map((e) => e.nivel));
    let lo = Math.min(...ns), hi = Math.max(...ns);
    const amp0 = hi - lo || 0.3; lo -= amp0 * 0.42; hi += amp0 * 0.22;
    const passo = hi - lo > 1.2 ? 0.4 : 0.2;
    const X = (min) => esq + (W - esq - dir) * min / 1440, Y = (n) => base - (base - topo) * (n - lo) / (hi - lo);
    const P = pts.map((q) => [X(q.h * 60), Y(q.n)]);
    // curva suave (Catmull-Rom)
    let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    const area = d + ` L${P[P.length - 1][0].toFixed(1)},${base} L${P[0][0].toFixed(1)},${base} Z`;
    const nas = minutosDe(x.nascer), por = minutosDe(x.porDoSol);
    let grade = "";
    for (let v = Math.ceil(lo / passo) * passo; v <= hi; v += passo) {
      const y = Y(v).toFixed(1);
      grade += `<line x1="${esq}" x2="${W - dir}" y1="${y}" y2="${y}" stroke="#E3EAF0" ${Math.abs(v) < 1e-6 ? 'stroke-dasharray="3 3" stroke="#B9C7D2"' : ""}/><text x="${esq - 4}" y="${+y + 3}" text-anchor="end" font-size="9" fill="#5A6B78">${fmt1(v)}</text>`;
    }
    let eixo = "";
    for (let h = 0; h <= 24; h += 3) eixo += `<text x="${X(h * 60)}" y="${base + 14}" text-anchor="middle" font-size="9" fill="#5A6B78">${h}h</text><line x1="${X(h * 60)}" x2="${X(h * 60)}" y1="${base}" y2="${base + 4}" stroke="#B9C7D2"/>`;
    const hhmm = (m) => `${Math.floor(m / 60)}h${pad(m % 60)}`;
    const marcas = ext.map((e) => {
      const cx = X(e.min), cy = Y(e.nivel), alta = e.tipo === "alta";
      const ty = alta ? cy - 16 : cy + 18, anc = cx < esq + 30 ? "start" : cx > W - 34 ? "end" : "middle";
      return `<circle cx="${cx}" cy="${cy}" r="4" fill="${alta ? "#0B6FA8" : "#fff"}" stroke="#0B6FA8" stroke-width="2"/>
        <text x="${cx}" y="${ty}" text-anchor="${anc}" font-size="10" font-weight="800" fill="#10283A">${hhmm(e.min)}</text>
        <text x="${cx}" y="${ty + 10}" text-anchor="${anc}" font-size="9" fill="#5A6B78">${fmt1(e.nivel)} m</text>`;
    }).join("");
    // linha amarela: começa no agora (outros dias: mesma hora de agora) e pode ser arrastada
    const tA = new Date(), mAgora = +relogio.format(tA).slice(0, 2) * 60 + +relogio.format(tA).slice(3, 5);
    const minIni = pts[0].h * 60, minFim = pts[pts.length - 1].h * 60;
    const nivelMin = (m) => { const k = Math.floor(m / 60), a0 = pts.find((q) => q.h === k), a1 = pts.find((q) => q.h === k + 1); return a0 ? (a1 ? a0.n + (a1.n - a0.n) * (m % 60) / 60 : a0.n) : null; };
    mareCursor = { X, Y, esq, dir, W, minIni, minFim, nivelMin, ext, hhmm, agora: surfeDia === 0 ? mAgora : null, topo, base };
    const m0 = Math.min(minFim, Math.max(minIni, mAgora));
    const agora = `<g id="mCursor" style="pointer-events:none"><line id="mcL" x1="0" x2="0" y1="${topo - 12}" y2="${base}" stroke="#E8A400" stroke-width="2" stroke-dasharray="4 3"/>
        <circle id="mcP" cx="0" cy="0" r="5.5" fill="#E8A400" stroke="#fff" stroke-width="2"/>
        <rect id="mcA" x="-9" y="${base - 7}" width="18" height="14" rx="7" fill="#E8A400"/><path id="mcS" d="M-4 ${base} l-2.5 0 m9 0 l-2.5 0 M-4.5 ${base - 3} l-3 3 l3 3 M4.5 ${base - 3} l3 3 l-3 3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
    const estadoTxt = `<p class="mare-agora" id="mcTxt"></p>`;
    setTimeout(() => moverCursorMare(m0), 0);
    return `<div class="mare-surf">${estadoTxt}
      <svg viewBox="0 0 ${W} ${H - 22}" role="img" aria-label="Maré do dia, arraste a linha amarela" id="mareSvg">
        <defs><linearGradient id="gMare" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FB3D9" stop-opacity=".55"/><stop offset="1" stop-color="#4FB3D9" stop-opacity=".08"/></linearGradient></defs>
        <rect x="${X(0)}" y="${topo - 14}" width="${Math.max(0, X(nas) - X(0))}" height="${base - topo + 14}" fill="#EEF1F6"/>
        <rect x="${X(por)}" y="${topo - 14}" width="${Math.max(0, X(1440) - X(por))}" height="${base - topo + 14}" fill="#EEF1F6"/>
        ${grade}
        <path d="${area}" fill="url(#gMare)"/>
        <path d="${d}" fill="none" stroke="#0B6FA8" stroke-width="2.2"/>
        ${eixo}${agora}${marcas}
      </svg>
      <div class="pico-leg"><span><i style="background:#0B6FA8"></i>Alta</span><span><i style="background:#fff;border:2px solid #0B6FA8;box-sizing:border-box"></i>Baixa</span><span><i style="background:#EEF1F6"></i>Noite</span><small>Arraste a linha amarela para ver outro horário</small></div>
    </div>`;
  }
  let mareCursor = null;
  function moverCursorMare(m) {
    const c = mareCursor, svg = $("#mareSvg");
    if (!c || !svg) return;
    m = Math.round(Math.min(c.minFim, Math.max(c.minIni, m)) / 5) * 5;
    const n = c.nivelMin(m), cx = c.X(m), cy = c.Y(n);
    $("#mcL").setAttribute("x1", cx); $("#mcL").setAttribute("x2", cx);
    $("#mcP").setAttribute("cx", cx); $("#mcP").setAttribute("cy", cy);
    $("#mcA").setAttribute("x", cx - 9); $("#mcS").setAttribute("transform", `translate(${cx} 0)`);
    const prox = c.ext.find((e) => e.min > m);
    const ehAgora = c.agora != null && Math.abs(m - c.agora) < 5;
    $("#mcTxt").innerHTML = `<b>${ehAgora ? "Agora" : c.hhmm(m)} · ${fmt1(n)} m</b>${prox ? ` · ${prox.tipo === "alta" ? "enchendo até " : "secando até "}${c.hhmm(prox.min)}` : ""}${c.agora != null && !ehAgora ? ' <button id="mcVolta">Voltar pro agora</button>' : ""}`;
    if ($("#mcVolta")) $("#mcVolta").onclick = () => moverCursorMare(c.agora);
    // destaca a coluna da mesma hora na tabela
    const h = Math.floor(m / 60);
    document.querySelectorAll(".tab-surf td.cur, .tab-surf th.cur").forEach((e) => e.classList.remove("cur"));
    document.querySelectorAll(`.tab-surf [data-h="${h}"]`).forEach((e) => e.classList.add("cur"));
    const td = document.querySelector(`.tab-surf td[data-h="${h}"]`), tab = $(".tab-surf");
    if (td && tab) { const l = td.offsetLeft, vis = tab.scrollLeft + 110, fim = tab.scrollLeft + tab.clientWidth - td.offsetWidth;
      if (l < vis || l > fim) tab.scrollLeft = Math.max(0, l - tab.clientWidth / 2); }
  }
  function ligarCursorMare() {
    const svg = $("#mareSvg");
    if (!svg || !mareCursor) return;
    const c = mareCursor;
    const paraMin = (ev) => { const r = svg.getBoundingClientRect(), vx = (ev.clientX - r.left) * c.W / r.width; return (vx - c.esq) / (c.W - c.esq - c.dir) * 1440; };
    let arrastando = false;
    svg.addEventListener("pointerdown", (ev) => { arrastando = true; svg.setPointerCapture(ev.pointerId); moverCursorMare(paraMin(ev)); });
    svg.addEventListener("pointermove", (ev) => { if (arrastando) moverCursorMare(paraMin(ev)); });
    const solta = () => { arrastando = false; };
    svg.addEventListener("pointerup", solta); svg.addEventListener("pointercancel", solta);
  }
  function desenharPico(id) {
    const p = PRAIAS.find((q) => q.id === id), x = previsao[id][surfeDia], hs = x.surfe;
    $("#surfeTitulo").textContent = p.nome;
    $("#surfeVoltar").hidden = false;
    if (!hs) { $("#surfeLista").innerHTML = `<div class="fav-vazio"><b>Sem previsão de ondas pra este dia</b></div>`; return; }
    const agoraH = surfeDia === 0 ? +relogio.format(new Date()).slice(0, 2) : -1;
    const nas = minutosDe(x.nascer), por = minutosDe(x.porDoSol);
    const escuro = (h) => h * 60 + 30 < nas - 10 || h * 60 + 30 > por + 10;
    const col = (q, html) => `<td data-h="${q.h}" class="${q.h === agoraH ? "ag" : ""}${escuro(q.h) ? " esc" : ""}">${html}</td>`;
    const linha = (rotulo, f, cls) => `<tr${cls ? ` class="${cls}"` : ""}><th>${rotulo}</th>${hs.map((q) => col(q, f(q))).join("")}</tr>`;
    const nivel = Object.fromEntries((x.mareDia || x.mareHoras || []).map((m) => [m.h, m.n]));
    const maxA = Math.max(1, ...hs.map((q) => swP(q).a || 0));
    // cor das ondas pelo tamanho e do período pela força
    const corOnda = (a) => a < 0.5 ? "#9CC9DD" : a < 1 ? "#4FB3D9" : a < 1.5 ? "#1E8FC6" : a < 2.2 ? "#0B6FA8" : "#3E2C93";
    const clsPer = (p) => p == null ? "" : p >= 12 ? "p3" : p >= 9 ? "p2" : p >= 7 ? "p1" : "p0";
    const tabela = `<div class="tab-surf"><table>
      <tr class="linha-h"><th></th>${hs.map((q) => col(q, `<b>${q.h === agoraH ? "Agora" : q.h + "h"}</b>`)).join("")}</tr>
      ${linha('Ondas <small>m</small>', (q) => { const a = swP(q).a; return a == null ? "–" : `<div class="ond"><b>${fmt1(a)}</b><i style="height:${Math.max(4, 36 * a / maxA)}px;background:${corOnda(a)}"></i></div>`; }, "l-ond")}
      ${linha('Período <small>s</small>', (q) => { const p = swP(q).p; return `<span class="per ${clsPer(p)}">${int(p)}</span>`; })}
      ${linha("Direção", (q) => `<span class="dirw">${seta(swP(q).d)}</span><small>${rumo(swP(q).d)}</small>`)}
      ${linha('Vento <small>km/h</small>', (q) => { const tv = tipoVento(q.v, q.vd, p.mar); return `<span class="vpill ${tv.cls}">${seta(q.vd)}<b>${int(q.v)}</b></span><small>${rumo(q.vd)}</small>`; }, "l-vento")}
      ${Object.keys(nivel).length ? linha('Maré <small>m</small>', (q) => { const n = nivel[q.h], n2 = nivel[q.h + 1]; if (n == null) return "–"; const sob = n2 == null ? null : n2 > n; return `<span class="mar-c">${sob == null ? "" : sob ? "↑" : "↓"}${fmt1(n)}</span>`; }) : ""}
    </table></div>`;
    const mares = (x.mares || []).filter((e) => e.min >= 0 && e.min < 1440).map((e) => `<span><b>${e.tipo === "alta" ? "Alta" : "Baixa"}</b> ${Math.floor(e.min / 60)}h${pad(e.min % 60)}</span>`).join("");
    const idsF = listaFavSurfe(), iF = idsF.indexOf(id);
    let navF = "";
    if (iF >= 0 && idsF.length > 1) {
      const ant = PRAIAS.find((q) => q.id === idsF[(iF - 1 + idsF.length) % idsF.length]), prox = PRAIAS.find((q) => q.id === idsF[(iF + 1) % idsF.length]);
      navF = `<div class="fav-nav surf-nav"><button class="fn-btn" data-l="-1" aria-label="Pico anterior: ${ant.nome}">‹<span>${ant.nome}</span></button>
        <span class="fn-meio">${IC.estrelaCheia}<b>${iF + 1} de ${idsF.length}</b><i>${idsF.map((q, k) => `<em${k === iF ? ' class="on"' : ""}></em>`).join("")}</i></span>
        <button class="fn-btn dir" data-l="1" aria-label="Próximo pico: ${prox.nome}"><span>${prox.nome}</span>›</button></div>`;
    }
    $("#surfeLista").innerHTML = `${navF}<div class="pico">
      <button class="surf-favoritar" id="favSurfeBtn" aria-pressed="${ehFavSurfe(id)}">${ehFavSurfe(id) ? IC.estrelaCheia : IC.estrela}<span>${ehFavSurfe(id) ? "Pico favorito" : "Favoritar pico"}</span></button>
      ${tabela}
      <div class="pico-leg"><b>Vento:</b><span><i class="terral"></i>Terral</span><span><i class="lateral"></i>Lateral</span><span><i class="maral"></i>Maral</span></div><div class="pico-leg"><b>Período:</b><span><i style="background:#D6EEF7"></i>7–8 s</span><span><i style="background:#7CC4E3"></i>9–11 s</span><span><i style="background:#0B6FA8"></i>12 s ou mais (longo)</span></div>
      ${mares || x.mareDia ? `<h3>Maré</h3>${graficoMareSurfe(x) || `<p class="pico-mare">${mares}</p>`}` : ""}
      ${x.agua != null ? `<p class="pico-dados"><span>Água <b>${fmt1(x.agua)} °C</b></span></p>` : ""}
      <button class="pico-abrir" data-id="${p.id}">Ver previsão completa da praia ›</button>
    </div>`;
    $(".pico-abrir").onclick = () => { fecharSurfe(); estado.dia = surfeDia; abrirPraia(p.id); };
    ligarCursorMare();
    $("#favSurfeBtn").onclick = () => { alternarFavSurfe(id); desenharPico(id); };
    document.querySelectorAll(".surf-nav .fn-btn").forEach((b) => b.onclick = () => deslizarFavSurfe(+b.dataset.l, 0));
    ligarArrasteSurfe();
    const ag = document.querySelector(".tab-surf td.ag");
    if (ag) $(".tab-surf").scrollLeft = Math.max(0, ag.offsetLeft - 120);
  }
  function abrirSurfe() { contar("abriu-surfe"); surfeDia = estado.dia; surfeAberta = null; surfeHora = null; surfeVerFav = false; desenharSurfe(); $("#surfeTela").hidden = false;  }
  function fecharSurfe() { pararOnd(); $("#surfeTela").hidden = true; document.body.style.overflow = ""; }

  // ---------- mapa de ondulação (estilo Windguru) ----------
  // Tudo é desenhado DENTRO do mapa (camadas do MapLibre), então arrastar e dar zoom fica liso e nada precisa "recarregar".
  // As cores só aparecem no mar: uma máscara terra/mar é tirada do próprio mapa uma vez e guardada no aparelho.
  // Na costa do Rio, uma máscara mais fina (uns 40 m) mostra o abrigo de pedras, pontões e ilhas.
  const GRADES_OND = {
    atl: { nome: "Atlântico Sul", lat0: -52, lat1: -16, lon0: -60, lon1: -22, passo: 2, sobe: 6, caixa: [-57, -47, -27, -19], linhaGrade: 5, zMax: 7.5, mascZ: 4.2 },
    costa: { nome: "Costa do Rio", lat0: -26.5, lat1: -22, lon0: -46, lon1: -40.5, passo: 0.5, sobe: 4, caixa: [-45.2, -25.5, -41.2, -22.4], linhaGrade: 1, zMax: 14.5, mascZ: 7.8 } };
  Object.values(GRADES_OND).forEach((g) => { g.lin = Math.round((g.lat1 - g.lat0) / g.passo) + 1; g.col = Math.round((g.lon1 - g.lon0) / g.passo) + 1; });
  // janela de detalhe da orla (Grumari a Itacoatiara)
  const JANELA_RIO = { w: -43.56, e: -43.0, s: -23.14, n: -22.93, z: 12 };
  const limitesOnd = (gid) => { const g = GRADES_OND[gid]; return [[g.lon0, g.lat0], [g.lon1, g.lat1]]; };
  const RAMPA_OND = [[0, [150, 200, 255]], [0.5, [110, 200, 240]], [1, [90, 215, 180]], [1.5, [120, 220, 90]], [2, [200, 235, 70]], [2.5, [250, 230, 60]],
    [3, [250, 185, 50]], [4, [240, 120, 40]], [5, [220, 50, 40]], [6, [170, 20, 40]], [7, [220, 40, 160]], [9, [255, 170, 255]]];
  const corOnd = (v) => {
    if (v <= RAMPA_OND[0][0]) return RAMPA_OND[0][1];
    for (let i = 1; i < RAMPA_OND.length; i++) if (v <= RAMPA_OND[i][0]) { const [a, ca] = RAMPA_OND[i - 1], [b, cb] = RAMPA_OND[i], f = (v - a) / (b - a); return ca.map((c, j) => Math.round(c + (cb[j] - c) * f)); }
    return RAMPA_OND[RAMPA_OND.length - 1][1];
  };
  // tabela de cores pronta (a cada 2 cm), em formato de pixel (RGBA little-endian)
  const LUT_OND = new Uint32Array(501);
  for (let i = 0; i <= 500; i++) { const c = corOnd(i * 0.02); LUT_OND[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; }
  const corPx = (v) => LUT_OND[v <= 0 ? 0 : v >= 10 ? 500 : (v * 50) | 0];
  const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  const latDeY = (y) => Math.atan(Math.sinh(y)) * 180 / Math.PI;

  const dadosOnd = {}, ondVelho = {}, mascaras = {}, mascaraPend = {};
  let gradeOnd = "atl", mapaOnd = null, ondPronto = false, ondT = null, ondPlay = null, campoCache = null, rioCache = null;
  const abrigoCache = new Map();
  function invalidarOnd() { Object.keys(dadosOnd).forEach((g) => { delete dadosOnd[g]; ondVelho[g] = true; }); campoCache = null; rioCache = null; }

  async function carregarOnd(gid, forcar) {
    const g = GRADES_OND[gid], chave = "pm-ondulacao-v2-" + gid, c = guarda.ler(chave);
    if (!forcar && c && Date.now() - c.t < CACHE_MIN * 60000) return c;
    const lats = [], lons = [];
    for (let i = 0; i < g.lin; i++) for (let j = 0; j < g.col; j++) { lats.push((g.lat1 - i * g.passo).toFixed(2)); lons.push((g.lon0 + j * g.passo).toFixed(2)); }
    const partes = [];
    for (let k = 0; k < lats.length; k += 130) partes.push(buscarJSON("https://marine-api.open-meteo.com/v1/marine?latitude=" + lats.slice(k, k + 130).join(",") + "&longitude=" + lons.slice(k, k + 130).join(",") +
      "&hourly=wave_height,wave_direction,wave_period&temporal_resolution=hourly_3&timezone=" + encodeURIComponent(FUSO) + "&forecast_days=7"));
    const arr = (await Promise.all(partes)).flatMap((r) => (Array.isArray(r) ? r : [r]));
    const arred = (v, f) => (v == null ? null : Math.round(v * f) / f);
    const novo = { t: Date.now(), time: arr[0].hourly.time,
      a: arr.map((q) => q.hourly.wave_height.map((v) => arred(v, 10))),
      d: arr.map((q) => q.hourly.wave_direction.map((v) => arred(v, 1))),
      p: arr.map((q) => q.hourly.wave_period.map((v) => arred(v, 1))) };
    try { guarda.gravar(chave, novo); } catch (e) { /* sem espaço: segue sem guardar */ }
    return novo;
  }
  const nomeOndT = (D, ti) => { const ts = D.time[ti], d = datas.indexOf(ts.slice(0, 10));
    return `${d === 0 ? "Hoje" : d === 1 ? "Amanhã" : SEMANA[new Date(ts.slice(0, 10) + "T12:00:00").getDay()]} ${+ts.slice(11, 13)}h`; };

  // ---------- máscara terra/mar (tirada do próprio mapa, uma vez, e guardada compactada) ----------
  function caixaMascara(id) {
    if (id === "rio") return { w: JANELA_RIO.w, e: JANELA_RIO.e, s: JANELA_RIO.s, n: JANELA_RIO.n, z: JANELA_RIO.z };
    const g = GRADES_OND[id]; return { w: g.lon0 - g.passo / 2, e: g.lon1 + g.passo / 2, s: g.lat0 - g.passo / 2, n: Math.min(g.lat1 + g.passo / 2, -1), z: g.mascZ };
  }
  const empacotar = (agua) => { const runs = []; let v = 0, n = 0; for (let i = 0; i < agua.length; i++) { if (agua[i] === v && n < 65535) n++; else { runs.push(n); if (agua[i] !== v) { v = agua[i]; n = 1; } else { runs.push(0); n = 1; } } } runs.push(n);
    const u = new Uint16Array(runs), b = new Uint8Array(u.buffer); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
  const desempacotar = (txt, N) => { const s = atob(txt), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const u = new Uint16Array(b.buffer), agua = new Uint8Array(N); let p = 0, v = 0; for (let i = 0; i < u.length; i++) { agua.fill(v, p, Math.min(N, p + u[i])); p += u[i]; v = 1 - v; } return agua; };
  async function pegarMascara(id) {
    if (mascaras[id]) return mascaras[id];
    if (mascaraPend[id]) return mascaraPend[id];
    mascaraPend[id] = (async () => {
      const C = caixaMascara(id), S = 512 * Math.pow(2, C.z);
      const W = Math.round((C.e - C.w) / 360 * S), H = Math.round((mercY(C.n) - mercY(C.s)) / (2 * Math.PI) * S);
      const chave = "pm-mascara-v1-" + id, salvo = guarda.ler(chave);
      if (salvo && salvo.W === W && salvo.H === H) {
        try { const m = { W, H, agua: desempacotar(salvo.r, W * H), w: salvo.w, e: salvo.e, yN: salvo.yN, yS: salvo.yS }; mascaras[id] = m; return m; } catch (e) { /* refaz */ }
      }
      const div = document.createElement("div");
      div.style.cssText = `position:fixed;left:${-W - 200}px;top:0;width:${W}px;height:${H}px;pointer-events:none`;
      document.body.appendChild(div);
      let m = null;
      try {
        const st = mapaOnd.getStyle(), camadas = st.layers.filter((l) => l.type === "fill" && (l.id === "water" || l["source-layer"] === "water"));
        const fontes = {}; camadas.forEach((l) => { fontes[l.source] = st.sources[l.source]; });
        m = new maplibregl.Map({ container: div, interactive: false, attributionControl: false, pixelRatio: 1, preserveDrawingBuffer: true, fadeDuration: 0,
          center: [(C.w + C.e) / 2, latDeY((mercY(C.n) + mercY(C.s)) / 2)], zoom: C.z,
          style: { version: 8, sources: fontes, layers: [{ id: "terra", type: "background", paint: { "background-color": "#fff" } }].concat(camadas.map((l, i) => {
            const c = { id: "agua" + i, type: "fill", source: l.source, paint: { "fill-color": "#000", "fill-antialias": false } };
            if (l["source-layer"]) { c["source-layer"] = l["source-layer"]; c.filter = ["!=", ["get", "class"], "lake"]; }
            return c; })) } });
        await new Promise((ok, erro) => { m.once("idle", ok); setTimeout(() => erro(new Error("demorou")), 40000); });
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const cx = cv.getContext("2d", { willReadFrequently: true });
        cx.drawImage(m.getCanvas(), 0, 0, W, H);
        const px = cx.getImageData(0, 0, W, H).data, agua = new Uint8Array(W * H);
        let n = 0;
        for (let i = 0; i < W * H; i++) if (px[i * 4] < 128) { agua[i] = 1; n++; }
        if (n < W * H * 0.02 || n > W * H * 0.995) throw new Error("máscara vazia");
        const b = m.getBounds();
        const masc = { W, H, agua, w: b.getWest(), e: b.getEast(), yN: mercY(b.getNorth()), yS: mercY(b.getSouth()) };
        try { guarda.gravar(chave, { W, H, w: masc.w, e: masc.e, yN: masc.yN, yS: masc.yS, r: empacotar(agua) }); } catch (e) { /* sem espaço */ }
        mascaras[id] = masc;
      } catch (e) { console.warn("Máscara da costa", id, e); }
      try { if (m) m.remove(); } catch (e) { /* nada */ }
      div.remove();
      delete mascaraPend[id];
      return mascaras[id] || null;
    })();
    return mascaraPend[id];
  }
  const cantosMasc = (M) => { const n = latDeY(M.yN), s = latDeY(M.yS); return [[M.w, n], [M.e, n], [M.e, s], [M.w, s]]; };

  // ---------- campo da ondulação (grade do modelo, com a terra preenchida pelo mar vizinho) ----------
  function baseGrade(gid, ti) {
    const g = GRADES_OND[gid], D = dadosOnd[gid], R = g.lin, C = g.col, base = new Float32Array(R * C).fill(NaN);
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const v = D.a[i * C + j][ti]; if (v != null) base[i * C + j] = v; }
    for (let passo = 0; passo < 8; passo++) {
      let falta = false; const nv = base.slice();
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const k = i * C + j; if (!isNaN(base[k])) continue;
        let s = 0, n = 0; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (a >= 0 && b >= 0 && a < R && b < C && !isNaN(base[a * C + b])) { s += base[a * C + b]; n++; }
        if (n) nv[k] = s / n; else falta = true; }
      base.set(nv); if (!falta) break;
    }
    for (let k = 0; k < base.length; k++) if (isNaN(base[k])) base[k] = 0;
    return base;
  }
  // valor bilinear da grade num ponto (lon, lat)
  const valorGrade = (g, base, lon, lat) => {
    const fi = Math.min(g.lin - 1.001, Math.max(0, (g.lat1 - lat) / g.passo)), fj = Math.min(g.col - 1.001, Math.max(0, (lon - g.lon0) / g.passo));
    const i0 = fi | 0, j0 = fj | 0, ti = fi - i0, tj = fj - j0, C = g.col;
    return base[i0 * C + j0] * (1 - ti) * (1 - tj) + base[(i0 + 1) * C + j0] * ti * (1 - tj) + base[i0 * C + j0 + 1] * (1 - ti) * tj + base[(i0 + 1) * C + j0 + 1] * ti * tj;
  };
  // ondulação em alto-mar, em frente ao Rio (ponto da grade a ~35 km da costa)
  function altoMarRio(D, g) {
    const iR = Math.round((g.lat1 - -23.3) / g.passo), jR = Math.round((-43.2 - g.lon0) / g.passo), kR = iR * g.col + jR;
    const a = D.a[kR] && D.a[kR][ondT], d = D.d[kR] && D.d[kR][ondT], p = D.p[kR] && D.p[kR][ondT];
    return a == null || d == null ? null : { a, d, p };
  }

  // ---------- abrigo da costa: quanto da ondulação chega em cada pedacinho de mar (varredura no sentido da onda) ----------
  // A onda anda em linha reta; terra bloqueia; um pouco de energia se espalha para os lados (é assim que ela contorna as pontas).
  function abrigo(M, dirDe) {
    const chave = Math.round(dirDe / 5) * 5 % 360;
    if (abrigoCache.has(chave)) return abrigoCache.get(chave);
    const { W, H, agua } = M, r = ((chave + 180) % 360) * Math.PI / 180, vx = Math.sin(r), vy = -Math.cos(r);   // sentido em que a onda anda (tela: y para baixo)
    // espalhamento lateral (difração): as sombras atrás de ilhas e pontas vão se fechando com a distância
    const E = new Float32Array(W * H), K = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => Math.exp(-k * k / 11)), sK = K.reduce((a, b) => a + b, 0);
    for (let i = 0; i < K.length; i++) K[i] /= sK;
    if (Math.abs(vy) >= Math.abs(vx)) {
      const passoY = vy < 0 ? -1 : 1, y0 = vy < 0 ? H - 1 : 0, s = vx / Math.abs(vy);
      for (let x = 0; x < W; x++) E[y0 * W + x] = agua[y0 * W + x];
      for (let y = y0 + passoY; y >= 0 && y < H; y += passoY) {
        const ant = (y - passoY) * W, lin = y * W;
        for (let x = 0; x < W; x++) {
          if (!agua[lin + x]) continue;
          let acc = 0; const xs = x - s;
          for (let k = -4; k <= 4; k++) { const xx = xs + k, x0 = Math.floor(xx), f = xx - x0;
            const a = x0 < 0 || x0 >= W ? 1 : E[ant + x0], b = x0 + 1 < 0 || x0 + 1 >= W ? 1 : E[ant + x0 + 1];
            acc += K[k + 4] * (a * (1 - f) + b * f); }
          E[lin + x] = acc;
        }
      }
    } else {
      const passoX = vx < 0 ? -1 : 1, x0 = vx < 0 ? W - 1 : 0, s = vy / Math.abs(vx);
      for (let y = 0; y < H; y++) E[y * W + x0] = agua[y * W + x0];
      for (let x = x0 + passoX; x >= 0 && x < W; x += passoX) {
        const ant = x - passoX;
        for (let y = 0; y < H; y++) {
          if (!agua[y * W + x]) continue;
          let acc = 0; const ys = y - s;
          for (let k = -4; k <= 4; k++) { const yy = ys + k, y1 = Math.floor(yy), f = yy - y1;
            const a = y1 < 0 || y1 >= H ? (y1 < 0 ? 0 : 1) : E[y1 * W + ant], b = y1 + 1 < 0 || y1 + 1 >= H ? (y1 + 1 < 0 ? 0 : 1) : E[(y1 + 1) * W + ant];
            acc += K[k + 4] * (a * (1 - f) + b * f); }
          E[y * W + x] = acc;
        }
      }
    }
    const q = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) q[i] = Math.min(255, Math.round(Math.sqrt(E[i]) * 255));   // guarda já a raiz (altura ~ raiz da energia)
    const out = { chave, q, vx, vy };
    if (abrigoCache.size >= 5) abrigoCache.delete(abrigoCache.keys().next().value);
    abrigoCache.set(chave, out);
    return out;
  }

  // ---------- pinta as imagens (uma por área) ----------
  const telas = {};
  function telaDe(id, M) { const c = telas[id]; if (c.width !== M.W || c.height !== M.H) { c.width = M.W; c.height = M.H; } return c; }
  // grade grande (Atlântico ou Costa): cor = ondulação do modelo; transparente na terra (e dentro da janela da orla, que tem imagem própria)
  function pintarGrade(gid) {
    const M = mascaras[gid], D = dadosOnd[gid];
    if (!M || !D) return false;
    const g = GRADES_OND[gid], base = baseGrade(gid, ondT), cv = telaDe(gid, M), ctx = cv.getContext("2d"), img = ctx.createImageData(M.W, M.H), px = new Uint32Array(img.data.buffer);
    const buraco = gid === "costa" && mascaras.rio;
    const xJ0 = buraco ? (JANELA_RIO.w - M.w) / (M.e - M.w) * M.W : -1, xJ1 = buraco ? (JANELA_RIO.e - M.w) / (M.e - M.w) * M.W : -1;
    // calcula num quadriculado de 8 px e interpola (bem mais rápido, mesmo resultado)
    const Q = 8, gx = Math.ceil(M.W / Q) + 1, gy = Math.ceil(M.H / Q) + 1, gv = new Float32Array(gx * gy);
    for (let j = 0; j < gy; j++) { const lat = latDeY(M.yN + (M.yS - M.yN) * Math.min(1, j * Q / M.H)); for (let i = 0; i < gx; i++) gv[j * gx + i] = valorGrade(g, base, M.w + (M.e - M.w) * Math.min(1, i * Q / M.W), lat); }
    for (let y = 0; y < M.H; y++) {
      const lat = latDeY(M.yN + (M.yS - M.yN) * (y + 0.5) / M.H), lin = y * M.W;
      const naJanelaLat = buraco && lat <= JANELA_RIO.n && lat >= JANELA_RIO.s;
      const fj = y / Q, j0 = Math.min(gy - 2, fj | 0), tj = fj - j0, r0 = j0 * gx, r1 = r0 + gx;
      for (let x = 0; x < M.W; x++) {
        if (!M.agua[lin + x]) continue;
        if (naJanelaLat && x >= xJ0 && x <= xJ1) continue;
        const fi = x / Q, i0 = Math.min(gx - 2, fi | 0), ti = fi - i0;
        px[lin + x] = corPx((gv[r0 + i0] * (1 - ti) + gv[r0 + i0 + 1] * ti) * (1 - tj) + (gv[r1 + i0] * (1 - ti) + gv[r1 + i0 + 1] * ti) * tj);
      }
    }
    ctx.putImageData(img, 0, 0);
    campoCache = { gid, t: ondT, base };
    return true;
  }
  // janela da orla do Rio: ondulação do modelo x abrigo da costa
  function pintarRio() {
    const M = mascaras.rio, D = dadosOnd.costa;
    if (!M || !D) return false;
    const g = GRADES_OND.costa, alto = altoMarRio(D, g);
    if (!alto) return false;
    const base = campoCache && campoCache.gid === "costa" && campoCache.t === ondT ? campoCache.base : baseGrade("costa", ondT);
    const A = abrigo(M, alto.d), cv = telaDe("rio", M), ctx = cv.getContext("2d"), img = ctx.createImageData(M.W, M.H), px = new Uint32Array(img.data.buffer);
    // a grade do modelo varia pouco dentro da janela: calcula num quadriculado de 16 px e interpola
    const gx = Math.ceil(M.W / 16) + 1, gy = Math.ceil(M.H / 16) + 1, gv = new Float32Array(gx * gy);
    for (let j = 0; j < gy; j++) { const lat = latDeY(M.yN + (M.yS - M.yN) * Math.min(1, j * 16 / M.H)); for (let i = 0; i < gx; i++) gv[j * gx + i] = valorGrade(g, base, M.w + (M.e - M.w) * Math.min(1, i * 16 / M.W), lat); }
    const H = new Float32Array(M.W * M.H);
    for (let y = 0; y < M.H; y++) {
      const fj = y / 16, j0 = Math.min(gy - 2, fj | 0), tj = fj - j0, lin = y * M.W;
      for (let x = 0; x < M.W; x++) {
        const k = lin + x;
        if (!M.agua[k]) continue;
        const fi = x / 16, i0 = Math.min(gx - 2, fi | 0), ti = fi - i0;
        const v = (gv[j0 * gx + i0] * (1 - ti) + gv[j0 * gx + i0 + 1] * ti) * (1 - tj) + (gv[(j0 + 1) * gx + i0] * (1 - ti) + gv[(j0 + 1) * gx + i0 + 1] * ti) * tj;
        H[k] = v * A.q[k] / 255;
      }
    }
    // acerto pelas praias: em cada praia, o valor tem que ser O MESMO da previsão daquela praia (aba Lista/tabela e quadradinho "Mar").
    // A correção vale perto da praia e some aos poucos no mar aberto (uns 3 km).
    const praias = [], ts = dadosOnd.costa.time[ondT], dia = datas.indexOf(ts.slice(0, 10)), hr = +ts.slice(11, 13);
    PICOS().forEach((p) => {
      const pt = pontoPraia(p, M);
      if (!pt) return;
      const x = dia >= 0 && previsao[p.id] ? previsao[p.id][dia] : null, q = x && x.surfe ? x.surfe.find((y) => y.h === hr) : null;
      const oficial = q ? swP(q).a : null, est = H[pt.k];
      praias.push({ p, ll: pt.ll, k: pt.k, x: pt.x, y: pt.y, oficial, f: oficial != null && est > 0.02 ? Math.min(4, Math.max(0.25, oficial / est)) : null });
    });
    const comF = praias.filter((q) => q.f != null);
    if (comF.length) {
      const pxKm = M.W / ((M.e - M.w) * 111.32 * Math.cos(23 * Math.PI / 180)), d0 = 0.15 * pxKm, dBg = 3 * pxKm;
      const cx = Math.ceil(M.W / 16) + 1, cy = Math.ceil(M.H / 16) + 1, corr = new Float32Array(cx * cy);
      for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
        let sw = 1 / (dBg * dBg), sf = sw, dmin = 1e9;
        comF.forEach((q) => { const dx = i * 16 - q.x, dy = j * 16 - q.y, d2 = dx * dx + dy * dy, w = 1 / (d2 + d0 * d0); sw += w; sf += w * q.f; if (d2 < dmin) dmin = d2; });
        // a correção vale perto das praias e some no mar aberto (some de vez a uns 5 km)
        const fade = Math.exp(-dmin / (dBg * dBg));
        corr[j * cx + i] = 1 + (sf / sw - 1) * fade;
      }
      for (let y = 0; y < M.H; y++) {
        const fj = y / 16, j0 = Math.min(cy - 2, fj | 0), tj = fj - j0, lin = y * M.W;
        for (let x = 0; x < M.W; x++) { const k = lin + x; if (!M.agua[k]) continue;
          const fi = x / 16, i0 = Math.min(cx - 2, fi | 0), ti = fi - i0;
          H[k] *= (corr[j0 * cx + i0] * (1 - ti) + corr[j0 * cx + i0 + 1] * ti) * (1 - tj) + (corr[(j0 + 1) * cx + i0] * (1 - ti) + corr[(j0 + 1) * cx + i0 + 1] * ti) * tj; }
      }
    }
    // nas bordas da janela (sul, leste e oeste) o detalhe da orla se mistura aos poucos com a grade grossa: sem "degrau" de cor
    const borda = 70;
    for (let y = 0; y < M.H; y++) {
      const fj = y / 16, j0 = Math.min(gy - 2, fj | 0), tj = fj - j0, lin = y * M.W, dyS = M.H - 1 - y;
      for (let x = 0; x < M.W; x++) { const k = lin + x; if (!M.agua[k]) continue;
        const de = Math.min(dyS, x, M.W - 1 - x);
        if (de < borda) {
          const fi = x / 16, i0 = Math.min(gx - 2, fi | 0), ti = fi - i0, t = de / borda;
          const v = (gv[j0 * gx + i0] * (1 - ti) + gv[j0 * gx + i0 + 1] * ti) * (1 - tj) + (gv[(j0 + 1) * gx + i0] * (1 - ti) + gv[(j0 + 1) * gx + i0 + 1] * ti) * tj;
          H[k] = v * (1 - t) + H[k] * t;
        }
        px[k] = corPx(H[k]); }
    }
    ctx.putImageData(img, 0, 0);
    rioCache = { t: ondT, H, A, alto, praias };
    return true;
  }
  // ponto de mar em frente à praia (o primeiro que for água a 250, 400 ou 600 m da areia)
  function pontoPraia(p, M) {
    for (const km of [0.25, 0.4, 0.6]) { const c = noMar(p, km), x = Math.round((c[0] - M.w) / (M.e - M.w) * M.W), y = Math.round((M.yN - mercY(c[1])) / (M.yN - M.yS) * M.H), k = y * M.W + x;
      if (x >= 0 && y >= 0 && x < M.W && y < M.H && M.agua[k]) return { ll: c, x, y, k }; }
    return null;
  }

  // ---------- contornos (linhas brancas), setas e etiquetas: camadas vetoriais, nítidas em qualquer zoom ----------
  function contornos(F, nx, ny, niveis, paraLL, pular) {
    const linhas = [], it = (a, b, v) => (v - a) / (b - a || 1e-6);
    for (const L of niveis) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = F[j * nx + i], b = F[j * nx + i + 1], c = F[(j + 1) * nx + i + 1], d = F[(j + 1) * nx + i];
      if (isNaN(a) || isNaN(b) || isNaN(c) || isNaN(d)) continue;
      const caso = (a >= L ? 8 : 0) | (b >= L ? 4 : 0) | (c >= L ? 2 : 0) | (d >= L ? 1 : 0);
      if (caso === 0 || caso === 15) continue;
      if (pular && pular(i, j)) continue;
      const top = [i + it(a, b, L), j], dir = [i + 1, j + it(b, c, L)], bot = [i + it(d, c, L), j + 1], esq = [i, j + it(a, d, L)];
      const seg = (p, q) => linhas.push([paraLL(p[0], p[1]), paraLL(q[0], q[1])]);
      switch (caso) {
        case 1: case 14: seg(esq, bot); break; case 2: case 13: seg(bot, dir); break; case 3: case 12: seg(esq, dir); break;
        case 4: case 11: seg(top, dir); break; case 6: case 9: seg(top, bot); break; case 7: case 8: seg(esq, top); break;
        case 5: seg(esq, top); seg(bot, dir); break; case 10: seg(esq, bot); seg(top, dir); break;
      }
    }
    return linhas;
  }
  function vetoresOnd() {
    const gid = gradeOnd, g = GRADES_OND[gid], D = dadosOnd[gid];
    if (!D || !mapaOnd || !mapaOnd.getSource("ondContorno")) return;
    // contornos da grade (suavizada) — na costa, fora da janela da orla
    const base = campoCache && campoCache.gid === gid && campoCache.t === ondT ? campoCache.base : baseGrade(gid, ondT), U = g.sobe;
    const nx = (g.col - 1) * U + 1, ny = (g.lin - 1) * U + 1, F = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[j * nx + i] = valorGrade(g, base, g.lon0 + i * g.passo / U, g.lat1 - j * g.passo / U);
    const paraLL = (i, j) => [g.lon0 + i * g.passo / U, g.lat1 - j * g.passo / U];
    const Mg = mascaras[gid], comJanela = gid === "costa" && rioCache;
    // não desenha linha em cima da terra (nem dentro da janela da orla, que tem as linhas dela)
    const pular = (i, j) => { const [lo, la] = paraLL(i + 0.5, j + 0.5);
      if (comJanela && lo > JANELA_RIO.w && lo < JANELA_RIO.e && la > JANELA_RIO.s && la < JANELA_RIO.n) return true;
      if (!Mg) return false;
      const x = Math.floor((lo - Mg.w) / (Mg.e - Mg.w) * Mg.W), y = Math.floor((Mg.yN - mercY(la)) / (Mg.yN - Mg.yS) * Mg.H);
      return x >= 0 && y >= 0 && x < Mg.W && y < Mg.H && !Mg.agua[y * Mg.W + x]; };
    let linhas = contornos(F, nx, ny, [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8], paraLL, pular);
    // contornos da orla (a cada 25 cm), num quadriculado de 4 px
    if (gid === "costa" && rioCache) {
      const M = mascaras.rio, P = 6, mx = Math.floor(M.W / P), my = Math.floor(M.H / P), G = new Float32Array(mx * my).fill(NaN);
      for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) { const k = j * P * M.W + i * P; if (M.agua[k]) G[j * mx + i] = rioCache.H[k]; }
      const ll = (i, j) => [M.w + (M.e - M.w) * (i * P + 0.5) / M.W, latDeY(M.yN + (M.yS - M.yN) * (j * P + 0.5) / M.H)];
      const niv = []; for (let L = 0.25; L <= 3; L += 0.25) niv.push(L);
      linhas = linhas.concat(contornos(G, mx, my, niv, ll));
    }
    mapaOnd.getSource("ondContorno").setData({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: linhas } });
    // setas da grade
    const pts = [];
    for (let i = 0; i < g.lin; i++) for (let j = 0; j < g.col; j++) { const k = i * g.col + j, a = D.a[k][ondT], d = D.d[k][ondT];
      if (a == null || d == null) continue;
      const lo = g.lon0 + j * g.passo, la = g.lat1 - i * g.passo;
      pts.push({ type: "Feature", properties: { r: (d + 180) % 360, o: 1, j: lo > JANELA_RIO.w && lo < JANELA_RIO.e && la > JANELA_RIO.s && la < JANELA_RIO.n ? 1 : 0 }, geometry: { type: "Point", coordinates: [lo, la] } }); }
    // setas da orla: a cada ~700 m onde a ondulação chega
    const ptsRio = [];
    if (gid === "costa" && rioCache) {
      // quatro densidades: de longe uma seta a cada ~5 km, depois ~2,4 km, ~1,2 km e, bem perto, ~600 m
      const M = mascaras.rio, P = 16, r = (rioCache.A.chave + 180) % 360;
      for (let iy = 0, y = P / 2; y < M.H; y += P, iy++) for (let ix = 0, x = P / 2; x < M.W; x += P, ix++) { const k = y * M.W + x;
        if (!M.agua[k] || rioCache.A.q[k] < 40) continue;
        const n = ix % 8 === 0 && iy % 8 === 0 ? 1 : ix % 4 === 0 && iy % 4 === 0 ? 2 : ix % 2 === 0 && iy % 2 === 0 ? 3 : 4;
        ptsRio.push({ type: "Feature", properties: { r, n, o: Math.min(1, 0.35 + rioCache.A.q[k] / 255) }, geometry: { type: "Point", coordinates: [M.w + (M.e - M.w) * (x + 0.5) / M.W, latDeY(M.yN + (M.yS - M.yN) * (y + 0.5) / M.H)] } }); }
    }
    // em volta da janela da orla, setas na mesma densidade (vindas da grade grossa), para não ter "buraco" sem seta
    if (gid === "costa" && rioCache) {
      const Mg = mascaras.costa, st = 0.0125;
      for (let a1 = 0; a1 <= 44; a1++) for (let b1 = 0; b1 <= 88; b1++) { const la = -23.40 + a1 * st, lo = -43.85 + b1 * st;
        if (lo > JANELA_RIO.w && lo < JANELA_RIO.e && la > JANELA_RIO.s && la < JANELA_RIO.n) continue;
        if (Mg) { const x = Math.floor((lo - Mg.w) / (Mg.e - Mg.w) * Mg.W), y = Math.floor((Mg.yN - mercY(la)) / (Mg.yN - Mg.yS) * Mg.H); if (x < 0 || y < 0 || x >= Mg.W || y >= Mg.H || !Mg.agua[y * Mg.W + x]) continue; }
        // direção do ponto da grade mais perto que seja mar (o mais perto pode cair em terra)
        const fi = (g.lat1 - la) / g.passo, fj = (lo - g.lon0) / g.passo;
        let d = null, melhor = 1e9;
        for (const ii of [Math.floor(fi), Math.ceil(fi), Math.ceil(fi) + 1]) for (const jj of [Math.floor(fj), Math.ceil(fj)]) {
          if (ii < 0 || jj < 0 || ii >= g.lin || jj >= g.col) continue;
          const v = D.d[ii * g.col + jj] && D.d[ii * g.col + jj][ondT], dd = (ii - fi) ** 2 + (jj - fj) ** 2;
          if (v != null && dd < melhor) { melhor = dd; d = v; } }
        if (d == null) continue;
        const n = a1 % 2 === 0 && b1 % 2 === 0 ? 1 : 2;
        ptsRio.push({ type: "Feature", properties: { r: (d + 180) % 360, n, o: 1 }, geometry: { type: "Point", coordinates: [lo, la] } });
      }
    }
    mapaOnd.getSource("ondSetas").setData({ type: "FeatureCollection", features: pts });
    mapaOnd.getSource("ondSetasRio").setData({ type: "FeatureCollection", features: ptsRio });
    etiquetasPraias();
  }
  // etiqueta "Leme 1,5 m" em cada praia (só com zoom)
  let marcasOnd = [];
  function etiquetasPraias() {
    marcasOnd.forEach((m) => m.remove()); marcasOnd = [];
    if (gradeOnd !== "costa" || !rioCache) return;
    (rioCache.praias || []).forEach((q) => {
      // mesmo número da previsão da praia; de madrugada (sem previsão por praia) mostra a estimativa do mapa
      const p = q.p, ll = q.ll, h = q.oficial != null ? q.oficial : rioCache.H[q.k];
      const el = document.createElement("div"); el.className = "ond-etq"; el.textContent = `${p.nome} ${fmt1(Math.round(h * 10) / 10)} m`;
      marcasOnd.push(new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(ll).addTo(mapaOnd));
    });
    mostrarEtiquetas();
  }
  function mostrarEtiquetas() {
    if (!mapaOnd) return;
    const z = mapaOnd.getZoom(), usados = [];
    marcasOnd.forEach((m) => { const el = m.getElement(); if (z < 9.6) { el.style.display = "none"; return; }
      el.style.display = ""; const pt = mapaOnd.project(m.getLngLat()), w = el.offsetWidth || 90;
      const bate = usados.some((u) => Math.abs(u.x - pt.x) < (u.w + w) / 2 + 4 && Math.abs(u.y - pt.y) < 24);
      el.style.visibility = bate ? "hidden" : "visible"; if (!bate) usados.push({ x: pt.x, y: pt.y, w }); });
  }
  // grade de latitude/longitude tracejada
  function linhasGrade() {
    const f = [];
    Object.values(GRADES_OND).forEach((g) => {
      const st = g.linhaGrade;
      for (let lo = Math.ceil(g.lon0 / st) * st; lo <= g.lon1; lo += st) f.push({ type: "Feature", properties: { g: g === GRADES_OND.atl ? "atl" : "costa" }, geometry: { type: "LineString", coordinates: [[lo, g.lat0], [lo, g.lat1]] } });
      for (let la = Math.ceil(g.lat0 / st) * st; la <= g.lat1; la += st) f.push({ type: "Feature", properties: { g: g === GRADES_OND.atl ? "atl" : "costa" }, geometry: { type: "LineString", coordinates: [[g.lon0, la], [g.lon1, la]] } });
    });
    return { type: "FeatureCollection", features: f };
  }

  // ---------- montagem do mapa ----------
  function seta32() {
    const c = document.createElement("canvas"); c.width = 40; c.height = 40; const x = c.getContext("2d");
    x.strokeStyle = "rgba(20,24,28,.9)"; x.lineWidth = 2.6; x.lineCap = "round"; x.lineJoin = "round";
    x.beginPath(); x.moveTo(20, 34); x.lineTo(20, 6); x.moveTo(12, 15); x.lineTo(20, 6); x.lineTo(28, 15); x.stroke();
    return x.getImageData(0, 0, 40, 40);
  }
  function camadasOnd() {
    const st = mapaOnd.getStyle(), primeiroTexto = (st.layers.find((l) => l.type === "symbol") || {}).id;
    const add = (l) => mapaOnd.addLayer(l, primeiroTexto);
    const vazio = { type: "FeatureCollection", features: [] };
    ["atl", "costa", "rio"].forEach((id) => {
      telas[id] = document.createElement("canvas"); telas[id].width = 2; telas[id].height = 2;
      mapaOnd.addSource("ondImg-" + id, { type: "canvas", canvas: telas[id], coordinates: [[-1, 1], [1, 1], [1, -1], [-1, -1]], animate: false });
      add({ id: "ondImg-" + id, type: "raster", source: "ondImg-" + id, paint: { "raster-opacity": 0.92, "raster-resampling": "linear", "raster-fade-duration": 0 }, layout: { visibility: "none" } });
    });
    // contorno da costa por cima das cores (deixa a junção mar/terra nítida)
    const agua = st.layers.find((l) => l.type === "fill" && (l.id === "water" || l["source-layer"] === "water"));
    if (agua) { const c = { id: "ondCosta", type: "line", source: agua.source, paint: { "line-color": "#56636D", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.4, 10, 0.9, 14, 1.4] } };
      if (agua["source-layer"]) { c["source-layer"] = agua["source-layer"]; c.filter = ["!=", ["get", "class"], "lake"]; } add(c); }
    mapaOnd.addSource("ondGradeLL", { type: "geojson", data: linhasGrade() });
    add({ id: "ondGradeLL", type: "line", source: "ondGradeLL", paint: { "line-color": "rgba(0,0,0,.28)", "line-width": 1, "line-dasharray": [3, 4] } });
    mapaOnd.addSource("ondContorno", { type: "geojson", data: vazio });
    add({ id: "ondContorno", type: "line", source: "ondContorno", paint: { "line-color": "rgba(255,255,255,.75)", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.8, 12, 1.1] } });
    mapaOnd.addImage("seta-ond", seta32(), { pixelRatio: 2 });
    mapaOnd.addSource("ondSetas", { type: "geojson", data: vazio });
    add({ id: "ondSetas", type: "symbol", source: "ondSetas", maxzoom: 12.2, layout: { "icon-image": "seta-ond", "icon-rotate": ["get", "r"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.55, 6, 0.75, 10, 0.85] } });
    mapaOnd.addSource("ondSetasRio", { type: "geojson", data: vazio });
    [["ondSetasRio1", 9.6, 11, 1], ["ondSetasRio2", 11, 12.2, 2], ["ondSetasRio3", 12.2, 13.3, 3], ["ondSetasRio", 13.3, 24, 4]].forEach(([id, z0, z1, n]) =>
      add({ id, type: "symbol", source: "ondSetasRio", minzoom: z0, maxzoom: z1, filter: ["<=", ["get", "n"], n], layout: { "icon-image": "seta-ond", "icon-rotate": ["get", "r"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true,
        "icon-size": ["interpolate", ["linear"], ["zoom"], 9.6, 0.6, 14, 0.85] }, paint: { "icon-opacity": ["get", "o"] } }));
    // na costa, as setas da grade que caem dentro da janela da orla só aparecem de longe
    add({ id: "ondSetasJ", type: "symbol", source: "ondSetas", maxzoom: 9.6, filter: ["==", ["get", "j"], 1], layout: { "icon-image": "seta-ond", "icon-rotate": ["get", "r"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.55, 6, 0.75, 9.5, 0.85], visibility: "none" } });
    mapaOnd.addSource("ondRioPt", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [-43.2, -22.99] } } });
    mapaOnd.addLayer({ id: "ondRioPt", type: "circle", source: "ondRioPt", maxzoom: 8.5, paint: { "circle-radius": 5, "circle-color": "#FFB627", "circle-stroke-color": "#10283A", "circle-stroke-width": 2 } });
  }
  function mostrarCamadas() {
    if (!mapaOnd || !ondPronto) return;
    const vis = (id, s) => { if (mapaOnd.getLayer(id)) mapaOnd.setLayoutProperty(id, "visibility", s ? "visible" : "none"); };
    vis("ondImg-atl", gradeOnd === "atl" && !!mascaras.atl);
    vis("ondImg-costa", gradeOnd === "costa" && !!mascaras.costa);
    vis("ondImg-rio", gradeOnd === "costa" && !!mascaras.rio && !!rioCache);
    ["ondSetasRio1", "ondSetasRio2", "ondSetasRio3", "ondSetasRio"].forEach((id) => vis(id, gradeOnd === "costa"));
    mapaOnd.setFilter("ondGradeLL", ["==", ["get", "g"], gradeOnd]);
    // na costa: as setas da grade grossa que caem na orla do Rio dão lugar às setas da orla quando chega perto
    const comRio = gradeOnd === "costa" && !!rioCache;
    mapaOnd.setFilter("ondSetas", comRio ? ["==", ["get", "j"], 0] : null);
    vis("ondSetasJ", comRio);
  }
  // manda a imagem nova para o mapa
  function enviarTela(id) {
    const M = mascaras[id], src = mapaOnd && mapaOnd.getSource("ondImg-" + id);
    if (!M || !src || !telas[id]) return;
    if (!src._ondPosto) { src.setCoordinates(cantosMasc(M)); src._ondPosto = true; }
    src.play(); mapaOnd.triggerRepaint(); mapaOnd.once("render", () => src.pause());
  }
  // redesenha tudo para a hora escolhida
  function renderOnd() {
    if (!mapaOnd || !ondPronto || !dadosOnd[gradeOnd] || $("#ondBox").hidden) return;
    const D = dadosOnd[gradeOnd];
    if (gradeOnd === "atl") { if (pintarGrade("atl")) enviarTela("atl"); rioCache = null; }
    else { if (pintarGrade("costa")) enviarTela("costa"); if (mascaras.rio && pintarRio()) enviarTela("rio"); }
    vetoresOnd(); mostrarCamadas(); textoOnd(D, GRADES_OND[gradeOnd]);
  }
  function textoOnd(D, g) {
    // o "alto-mar em frente ao Rio" vem sempre da grade da costa (mais fina), nas duas áreas: o número não muda ao trocar de área
    const r = dadosOnd.costa ? altoMarRio(dadosOnd.costa, GRADES_OND.costa) : altoMarRio(D, g), falta = !mascaras[gradeOnd] || (gradeOnd === "costa" && !mascaras.rio);
    if ($("#ondRio")) $("#ondRio").innerHTML = (r ? `Alto-mar em frente ao Rio: <b>${fmt1(r.a)} m · ${r.p ?? "–"} s · de ${rumo(r.d)}</b>` : "") +
      (falta ? `<br><small>Preparando o contorno da costa… (só na primeira vez)</small>` : "");
    if ($(".ond-obs")) $(".ond-obs").textContent = gradeOnd === "costa"
      ? "Cor e linhas brancas: altura das ondas · setas: para onde a ondulação vai · dê zoom numa praia: a orla mostra o abrigo das pedras e ilhas"
      : "Cor e linhas brancas: altura das ondas · setas: para onde a ondulação vai";
  }

  async function desenharOnd() {
    $("#ondAreas").innerHTML = Object.entries(GRADES_OND).map(([id, g]) => `<button data-g="${id}" aria-pressed="${id === gradeOnd}">${g.nome}</button>`).join("");
    // atalhos da Costa do Rio: vai direto para um trecho, já no zoom em que aparecem as praias e as setas
    const SUB = [["zs", "Zona Sul", [-43.30, -23.035, -43.155, -22.935]], ["zo", "Zona Oeste", [-43.54, -23.075, -43.27, -22.985]], ["nit", "Niterói", [-43.14, -23.0, -43.01, -22.89]], ["tudo", "Toda a costa", null]];
    $("#ondSub").hidden = gradeOnd !== "costa";
    $("#ondSub").innerHTML = SUB.map(([id, n]) => `<button data-s="${id}">${n}</button>`).join("");
    document.querySelectorAll("#ondSub button").forEach((b) => b.onclick = () => {
      const sub = SUB.find((q) => q[0] === b.dataset.s), c = sub[2] || GRADES_OND.costa.caixa;
      document.querySelectorAll("#ondSub button").forEach((o) => o.setAttribute("aria-pressed", o === b));
      if (mapaOnd) mapaOnd.fitBounds([[c[0], c[1]], [c[2], c[3]]], { padding: 6, duration: 900 });
    });
    document.querySelectorAll("#ondAreas button").forEach((b) => b.onclick = () => {
      if (gradeOnd === b.dataset.g) return;
      gradeOnd = b.dataset.g; campoCache = null; rioCache = null;
      const c = GRADES_OND[gradeOnd].caixa;
      if (mapaOnd) {
        mapaOnd.setMaxBounds(null); mapaOnd.setMaxZoom(16);
        mapaOnd.fitBounds([[c[0], c[1]], [c[2], c[3]]], { padding: 4, duration: 900 });
        const gid = gradeOnd;
        mapaOnd.once("moveend", () => { if (gid === gradeOnd) { mapaOnd.setMaxBounds(limitesOnd(gid)); mapaOnd.setMaxZoom(GRADES_OND[gid].zMax); } });
      }
      desenharOnd();
    });
    if (!dadosOnd[gradeOnd]) {
      $("#ondHora").innerHTML = `<span>Carregando a ondulação…</span>`;
      try { dadosOnd[gradeOnd] = await carregarOnd(gradeOnd, ondVelho[gradeOnd]); delete ondVelho[gradeOnd]; campoCache = null; rioCache = null; }
      catch (e) { $("#ondHora").innerHTML = `<span>Não consegui carregar a ondulação agora.</span>`; return; }
    }
    const D = dadosOnd[gradeOnd];
    if (ondT == null) { const rf = relogio.format(new Date()), agora = +rf.slice(0, 2) + +rf.slice(3, 5) / 60; ondT = Math.round((surfeDia * 24 + (surfeDia === 0 ? agora : 9)) / 3); }
    ondT = Math.max(0, Math.min(ondT, D.time.length - 1));
    $("#ondHora").innerHTML = `<div class="ond-l"><button id="ondPlay" aria-label="Animar">${ondPlay ? "❚❚" : "▶"}</button><span>Ondulação <b id="ondTxt">${nomeOndT(D, ondT)}</b></span></div>
      <input type="range" id="ondR" min="0" max="${D.time.length - 1}" step="1" value="${ondT}" aria-label="Horário">
      <div class="ond-dias">${datas.map((dt, d) => `<span>${d === 0 ? "Hoje" : d === 1 ? "Amanhã" : SEMANA[new Date(dt + "T12:00:00").getDay()]}</span>`).join("")}</div>`;
    $("#ondR").oninput = (e) => { ondT = +e.target.value; pararOnd(); atualizarOndT(); };
    $("#ondPlay").onclick = () => { if (ondPlay) pararOnd(); else tocarOnd(); };
    if (!mapaOnd) {
      if (!window.maplibregl) return;
      let estilo = ESTILO_URL;
      try { estilo = estiloPraiometro(await buscarJSON(ESTILO_URL)); } catch (e) { console.warn("Estilo padrão do mapa", e); }
      // terra cinza, sem detalhes; mar neutro (as cores entram por cima)
      if (estilo && estilo.layers) {
        estilo = JSON.parse(JSON.stringify(estilo));
        estilo.layers = estilo.layers.filter((l) => l.type === "background" || l.type === "symbol" && /place|city|town|country|state/.test(l.id) || (l.type === "fill" && (l.id === "water" || l["source-layer"] === "water")) || l.type === "line" && /boundary/.test(l.id));
        estilo.layers.forEach((l) => { l.paint = l.paint || {};
          if (l.type === "background") l.paint["background-color"] = "#C4C7CA";
          if (l.type === "fill") { l.paint["fill-color"] = "#9DB3C4"; l.paint["fill-opacity"] = 1; if (l["source-layer"]) l.filter = ["!=", ["get", "class"], "lake"]; }
          if (l.type === "symbol") { l.paint["text-color"] = "#2E3A44"; l.paint["text-halo-color"] = "#E6E8EA"; } });
      }
      const c = GRADES_OND[gradeOnd].caixa;
      mapaOnd = new maplibregl.Map({ container: "ondMapa", style: estilo, bounds: [[c[0], c[1]], [c[2], c[3]]], fitBoundsOptions: { padding: 4 },
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, maxZoom: GRADES_OND[gradeOnd].zMax, maxBounds: limitesOnd(gradeOnd), fadeDuration: 0 });
      mapaOnd.touchZoomRotate.disableRotation();
      mapaOnd.on("zoom", mostrarEtiquetas);
      mapaOnd.on("moveend", mostrarEtiquetas);
      await new Promise((ok) => mapaOnd.once("load", ok));
      camadasOnd(); ondPronto = true;
    } else mapaOnd.resize();
    renderOnd();
    if (!dadosOnd.costa) carregarOnd("costa", ondVelho.costa).then((d) => { if (!dadosOnd.costa) { dadosOnd.costa = d; delete ondVelho.costa; } if (dadosOnd[gradeOnd]) textoOnd(dadosOnd[gradeOnd], GRADES_OND[gradeOnd]); }).catch(() => {});
    // máscaras (só a primeira vez demora; depois ficam guardadas no aparelho)
    const precisa = gradeOnd === "atl" ? ["atl"] : ["costa", "rio"];
    precisa.forEach((id) => { if (!mascaras[id]) pegarMascara(id).then(() => renderOnd()); });
  }
  // ao arrastar a régua, desenha só o último horário (não acumula trabalho)
  let renderPend = false;
  function atualizarOndT() { const D = dadosOnd[gradeOnd]; if (!D) return; if ($("#ondTxt")) $("#ondTxt").textContent = nomeOndT(D, ondT); if ($("#ondR")) $("#ondR").value = ondT;
    if (renderPend) return; renderPend = true; requestAnimationFrame(() => { renderPend = false; renderOnd(); }); }
  function tocarOnd() { pararOnd(); ondPlay = setInterval(() => { const D = dadosOnd[gradeOnd]; if (!D) return; ondT = (ondT + 1) % D.time.length; atualizarOndT(); }, 500); if ($("#ondPlay")) $("#ondPlay").textContent = "❚❚"; }
  function pararOnd() { if (ondPlay) clearInterval(ondPlay); ondPlay = null; if ($("#ondPlay")) $("#ondPlay").textContent = "▶"; }

  // ---------- relatório detalhado de cada quadradinho (selo): gráfico com régua arrastável ----------
  const NOME_CEU = { sol: "Sol", parcial: "Sol vai e vem", nublado: "Nublado", chuva: "Chuva", noite: "Sem sol" };
  const COR_CEU = { sol: "#FFB627", parcial: "#FFD98A", nublado: "#8C9AA5", chuva: "#5B7FA3", noite: "#B9C0D4" };
  const SAUDE_UV = ["Risco baixo para a pele.", "Use protetor solar.", "Protetor, chapéu e óculos.", "Protetor FPS 50 e reaplique sempre.", "Queima rápido: proteção máxima."];
  // UV é sempre mostrado em número inteiro, então a faixa (Leve, Moderado...) também sai do número inteiro: 5 = Moderado, 6 = Alto
  const faixaIdx = (u) => { const i = FAIXAS_UV.findIndex((f) => Math.round(u) <= f.ate); return i < 0 ? FAIXAS_UV.length - 1 : i; };
  const marCat = (o) => o < 0.6 ? { n: "Piscininha", c: "#8FD3EA" } : o < 1.2 ? { n: "Marolinha", c: "#4FB3D9" } : o < 2 ? { n: "Mar mexido", c: "#1E8FC6" } : { n: "Mar pesado", c: "#0B3F6B" };
  const ventoCat = (v) => { const f = faixaVento(v); return { n: f.n, c: f.c }; };
  const aguaCat = (t) => t < 19 ? "Gelada" : t < 22 ? "Fresquinha" : t < 24.5 ? "Agradável" : "Quentinha";
  let relAtual = null, relAberto = null;
  // "das 9h às 13h" (a última hora já não conta) ou "a partir das 15h" quando vai até o fim do dia
  const faixaH = (j) => (j.fim > HORA_FIM ? `a partir das ${j.ini}h` : `das ${j.ini}h às ${j.fim}h`);
  function configRelatorio(k, l) {
    const { p, x } = l;
    const hs = x.horas;
    if (k === "ceu") return { titulo: "Céu hora a hora", unid: "°", min: Math.min(...hs.map((y) => y.t)) - 4, max: Math.max(...hs.map((y) => y.t)) + 2, tipo: "barra",
      pts: hs.map((y) => ({ h: y.h, v: y.t, cor: COR_CEU[y.est], rot: y.chuva >= 20 ? y.chuva + "%" : "" })), barraNome: "Temperatura",
      texto: (q, y = hs.find((z) => z.h === q.h)) => `<b>${NOME_CEU[y.est]}</b><span>Nuvens ${y.nuvens}% · Chuva ${y.chuva}% · ${y.t}°</span>`,
      resumo: () => { const j = maiorSequencia(hs, (y) => y.est === "sol"), ch = hs.filter((y) => y.chuva >= 50).map((y) => y.h);
        return [j && j.fim - j.ini >= 1 ? `Sol firme ${faixaH(j)}` : "Sem sol firme", ch.length ? `Chance alta de chuva a partir das ${ch[0]}h` : "Sem chance alta de chuva", `Máxima de ${x.temp}°`]; },
      leg: Object.keys(NOME_CEU).map((e) => [COR_CEU[e], NOME_CEU[e]]), nota: "Altura da barra: temperatura · número azul: chance de chuva" };
    if (k === "uv") { const pts = hs.filter((y) => y.uv != null).map((y) => { const v = Math.round(y.uv); return { h: y.h, v, cor: FAIXAS_UV[faixaIdx(v)].cor, rot: v > 0 ? String(v) : "", rotCor: "#10283A", bruto: y.uv }; });
      const uvPts = hs.filter((y) => y.uv != null).map((y) => [y.h, y.uv]);
      return { titulo: "Índice UV hora a hora", unid: "", max: Math.max(11, ...pts.map((q) => q.v)), tipo: "barra", pts, barraNome: "UV",
        fluido: true, valorEm: (min) => uvMinuto(uvPts, min), corDe: (v) => FAIXAS_UV[faixaIdx(v)].cor,   // v19.9: régua livre e barrinhas de 15 min
        texto: (q) => `<b>UV ${Math.round(q.v)} · ${FAIXAS_UV[faixaIdx(q.v)].nome}</b><span>${SAUDE_UV[faixaIdx(q.v)]}</span>`,
        resumo: () => { const pk = pts.reduce((a, b) => (b.bruto > a.bruto ? b : a), pts[0] || { v: 0, h: 0, bruto: 0 }), alto = pts.filter((q) => q.v >= 6);
          const j = maiorSequencia(hs, (y) => y.uv != null && Math.round(y.uv) >= 6);
          return [`Pico do UV ${picoUvTxt(hs)}`, alto.length && j ? `UV alto ou mais ${faixaH(j)}` : "Sem UV alto no dia"]; },
        leg: FAIXAS_UV.map((f) => [f.cor, f.nome]) }; }
    if (k === "mar") { const pts = (x.surfe ? x.surfe.map((q) => { const o = swP(q); return { h: q.h, o: o.a, d: o.d, per: o.p }; }) : (x.marH || []))
        .filter((q) => q.o != null).map((q) => ({ h: q.h, v: Math.round(q.o * 10) / 10, cor: marCat(q.o).c, d: q.d, per: q.per }));
      return { titulo: p.baia ? "Mar de baía" : "Ondas hora a hora", unid: "m", max: Math.max(1.5, ...pts.map((q) => q.v)), tipo: "barra", pts, barraNome: "Ondas (m)", setas: true,
        texto: (q) => `<b>${fmt1(q.v)} m · ${marCat(q.v).n}</b><span>${q.per ? Math.round(q.per) + " s" : ""}${q.d != null ? " · de " + rumo(q.d) : ""}</span>`,
        resumo: () => { if (!pts.length) return ["Sem dado do mar agora"]; const mx = pts.reduce((a, b) => (b.v > a.v ? b : a)), mn = pts.reduce((a, b) => (b.v < a.v ? b : a));
          return [`Maior às ${mx.h}h: ${fmt1(mx.v)} m`, `Menor às ${mn.h}h: ${fmt1(mn.v)} m`, ...(p.baia ? ["Dentro da baía o mar fica calmo"] : [])]; },
        leg: [["#8FD3EA", "Piscininha"], ["#4FB3D9", "Marolinha"], ["#1E8FC6", "Mexido"], ["#0B3F6B", "Pesado"]] }; }
    if (k === "agua") { const pts = (x.marH || []).filter((q) => q.s != null).map((q) => ({ h: q.h, v: Math.round(q.s * 10) / 10, cor: "#16A3C9" }));
      const lo = Math.min(...pts.map((q) => q.v)), hi = Math.max(...pts.map((q) => q.v));
      return { titulo: "Temperatura da água", unid: "°C", min: Math.floor(lo - 1), max: Math.ceil(hi + 1), tipo: "linha", pts, barraNome: "Água °C",
        texto: (q) => `<b>${fmt1(q.v)} °C · ${aguaCat(q.v)}</b><span>Estimada perto da areia</span>`,
        resumo: () => pts.length ? [`Entre ${fmt1(lo)} e ${fmt1(hi)} °C no dia`] : ["Sem dado da temperatura"], leg: [] }; }
    if (k === "vento") { const pts = hs.filter((y) => y.v != null).map((y) => ({ h: y.h, v: y.v, cor: ventoCat(y.v).c, d: y.vd, raj: y.raj, medido: y.medido }));
      return { titulo: "Vento hora a hora", unid: "km/h", max: Math.max(25, ...pts.map((q) => q.v)), tipo: "barra", pts, barraNome: "Vento (km/h)", setas: true, setaVento: true,
        texto: (q) => `<b>${q.v} km/h · ${ventoCat(q.v).n}</b><span>${q.d != null ? "De " + rumo(q.d) : ""}${q.raj && q.raj > q.v ? " · rajadas de " + q.raj + " km/h" : ""}${q.medido ? ` · medido ${NOME_ESTACAO[q.medido] || q.medido}` : ""}</span>`,
        resumo: () => { if (!pts.length) return ["Sem dado do vento"]; const mx = pts.reduce((a, b) => (b.v > a.v ? b : a)), calmo = pts.filter((q) => q.v <= 10);
          const j = maiorSequencia(hs, (y) => y.v != null && y.v <= 10);
          return [`Mais forte às ${mx.h}h: ${mx.v} km/h`, calmo.length && j ? `Vento fraco ${faixaH(j)}` : "Sem horário de vento fraco"]; },
        leg: FAIXAS_VENTO.map((f) => [f.c, f.n]) }; }
    return null;
  }
  // ---------- "Céu hora a hora" no estilo do app Tempo do iPhone: dias em cima, curva de temperatura e chance de chuva, régua arrastável ----------
  const LETRA_DIA = ["D", "S", "T", "Q", "Q", "S", "S"];
  const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  // curva suave passando pelos pontos (Catmull-Rom)
  const curva = (P) => P.length < 2 ? "" : P.map((q, i) => {
    if (!i) return `M${q[0].toFixed(1)},${q[1].toFixed(1)}`;
    const a = P[i - 2] || P[i - 1], b = P[i - 1], c = q, e = P[i + 1] || q;
    // os pontos de controle ficam entre as duas alturas: a curva não passa do valor real (nada de chuva "abaixo de 0%")
    const lo = Math.min(b[1], c[1]), hi = Math.max(b[1], c[1]), cl = (v) => Math.min(hi, Math.max(lo, v));
    return `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${cl(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${cl(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }).join(" ");
  let ceuSt = null;
  // resumo de uma hora em linhas (aparece embaixo da faixa de horas; tocar de novo ou no × fecha)
  function resumoHora(b, x, p) {
    const h = +b.dataset.h, y = x.horas.find((q) => q.h === h), velho = $("#horaRes");
    const mesma = velho && +velho.dataset.h === h;
    if (velho) velho.remove();
    document.querySelectorAll("#horas .hr.sel").forEach((e) => e.classList.remove("sel"));
    if (mesma || !y) return;
    b.classList.add("sel");
    const NOMES = { sol: "Sol", parcial: "Sol vai e vem", nublado: "Nublado", chuva: "Chuva", noite: "Sem sol" };
    const ceu = y.raio ? "Tempestade" : y.mormaco ? "Nublado com mormaço" : icHora(y) === IC.poucas ? "Sol com nuvens" : NOMES[y.est];
    // descrição curta (até 3 palavras) pra deixar clara a diferença entre os estados
    const curta = y.raio ? "sai da areia" : y.mormaco ? "abafado, mas queima" : ceu === "Sol com nuvens" ? "sol quase sempre"
      : { sol: "céu limpo", parcial: "alterna sol e sombra", nublado: "sem sol direto", chuva: "leva guarda-chuva", noite: "" }[y.est];
    const ch = y.chuva || 0, fv = faixaVento(y.v), uv = y.uv != null ? Math.round(y.uv) : null, fu = uv != null ? faixaUv(uv) : null;
    const somb = b.classList.contains("sombra"), dia = y.est !== "noite";
    const dicaUv = { "Leve": "sem perigo pra pele", "Moderado": "use protetor", "Alto": "protetor e chapéu", "Muito alto": "protetor FPS 50", "Extremo": "evite o sol" };
    const ehAgora = estado.dia === 0 && h === +relogio.format(new Date()).slice(0, 2), mvA = ehAgora ? movRadar(radar.praias[p.id]) : null;
    const gA = ehAgora ? pluvEm(p) : null;
    const L = [
      ["Céu", `${ceu}, ${y.t}°` + (curta ? ` <span class="hl-d">· ${curta}</span>` : ""), y.est === "sol" ? "#F2C12E" : y.est === "parcial" ? "#F5D27A" : y.est === "chuva" ? "#3C6E9E" : "#9AA7B3"],
      ["Chuva", (gA && gA.m15 >= 0.2 ? `Chovendo: ${String(gA.m15).replace(".", ",")} mm em 15 min (pluviômetro ${gA.nome})` : "") || (ehAgora && mvA && mvA.chega != null && mvA.chega <= 60 ? `Chuva chegando em ~${Math.max(5, mvA.chega)} min (radar)` : ehAgora && mvA && mvA.para != null ? `Chovendo · deve parar em ~${Math.max(5, mvA.para)} min (radar)` : "") ||
        (ch >= 50 ? `Deve chover (${ch}%)` : ch >= 20 ? `Pode chover (${ch}%)` : `Chuva improvável (${ch}%)`), "#3C6E9E"],
      y.v != null ? ["Vento", `${fv.n}, ${y.v} km/h: ${fv.frase.split(",")[0]}${y.raj >= 25 ? ` · rajadas de ${y.raj}` : ""}`, fv.c] : null,
      dia && uv != null ? ["UV", `UV ${uv}, ${fu.nome.toLowerCase()}: ${dicaUv[fu.nome]}`, fu.cor] : null,
      // areia: sombra do morro/prédios; se o céu está fechado não tem "sol batendo"
      dia ? ["Areia", somb ? "Sombra do morro ou dos prédios" : y.est === "sol" || y.est === "parcial" ? "Sol batendo na areia" : y.mormaco ? "Sol difuso (mormaço)" : "Sem sol direto (céu fechado)", "#D9B77E"] : null
    ].filter(Boolean);
    const el = document.createElement("div");
    el.id = "horaRes"; el.className = "hora-res"; el.dataset.h = h;
    el.innerHTML = `<div class="hl-cab"><b>${nomeDiaTreino(estado.dia)}, ${h}h</b><button class="hres-x" aria-label="Fechar">×</button></div>` +
      L.map(([t, txt, cor]) => `<div class="hl" style="border-left-color:${cor}"><small>${t}</small>${txt}</div>`).join("");
    $("#horas").after(el);
    el.querySelector(".hres-x").onclick = () => { el.remove(); b.classList.remove("sel"); };
  }

  function abrirCeu(p, d, min = null) {
    contar("abriu-ceu");
    ceuSt = { p, d, min };
    $("#relTela").classList.add("ceu24");
    $("#relTitulo").textContent = "Céu hora a hora";
    $("#relLocal").textContent = p.nome;
    desenharCeu();
    $("#relTela").hidden = false; document.body.style.overflow = "hidden";
  }
  function desenharCeu() {
    const { p, d } = ceuSt, x = previsao[p.id][d], hs = x.dia24 && x.dia24.length ? x.dia24 : x.horas;
    const dt = new Date(datas[d] + "T12:00:00");
    const W = 340, esq = 4, dir = 42, larg = W - esq - dir, X = (min) => esq + larg * min / 1440;
    const temp = (y) => y.t;
    const ts = hs.map(temp), lo = Math.floor((Math.min(...ts) - 4) / 5) * 5, hi = Math.ceil((Math.max(...ts) + 4) / 5) * 5;
    // gráfico de temperatura
    const T0 = 46, T1 = 196, YT = (v) => T1 - (T1 - T0) * (v - lo) / (hi - lo);
    const PT = hs.map((y) => [X(y.h * 60 + 30), YT(temp(y))]);
    let gT = "";
    for (let v = lo; v <= hi; v += 5) gT += `<line x1="${esq}" x2="${W - dir}" y1="${YT(v).toFixed(1)}" y2="${YT(v).toFixed(1)}" class="cg"/><text x="${W - dir + 6}" y="${(YT(v) + 4).toFixed(1)}" class="ct">${v}°</text>`;
    for (const h of [6, 12, 18]) gT += `<line x1="${X(h * 60)}" x2="${X(h * 60)}" y1="${T0 - 8}" y2="${T1 + 22}" class="cv"/>`;
    for (const h of [0, 6, 12, 18]) gT += `<text x="${X(h * 60) + 4}" y="${T1 + 20}" class="cx">${pad(h)}</text>`;
    const icones = hs.filter((y) => y.h % 2 === 0).map((y) => `<g transform="translate(${(X(y.h * 60 + 60) - 9).toFixed(1)} 6)" class="ci ${y.est}">${icHora(y).replace("<svg", '<svg width="18" height="18"')}</g>`).join("");
    const kMin = ts.indexOf(Math.min(...ts)), kMax = ts.indexOf(Math.max(...ts));
    const marca = (k, nome, cima) => `<circle cx="${PT[k][0].toFixed(1)}" cy="${PT[k][1].toFixed(1)}" r="5" class="cm"/><text x="${PT[k][0].toFixed(1)}" y="${(PT[k][1] + (cima ? -12 : 20)).toFixed(1)}" class="cmt">${nome}</text>`;
    const linhaT = curva(PT), fundoT = `${linhaT} L${PT[PT.length - 1][0].toFixed(1)},${T1} L${PT[0][0].toFixed(1)},${T1} Z`;
    // gráfico de chuva
    const C0 = 14, C1 = 120, YC = (v) => C1 - (C1 - C0) * v / 100;
    const PC = hs.map((y) => [X(y.h * 60 + 30), YC(y.chuva || 0)]);
    let gC = "";
    for (const v of [0, 20, 40, 60, 80, 100]) gC += `<line x1="${esq}" x2="${W - dir}" y1="${YC(v)}" y2="${YC(v)}" class="cg"/><text x="${W - dir + 6}" y="${YC(v) + 4}" class="ct">${v}%</text>`;
    for (const h of [6, 12, 18]) gC += `<line x1="${X(h * 60)}" x2="${X(h * 60)}" y1="${C0}" y2="${C1 + 22}" class="cv"/>`;
    for (const h of [0, 6, 12, 18]) gC += `<text x="${X(h * 60) + 4}" y="${C1 + 20}" class="cx">${pad(h)}</text>`;
    // chuva em colunas, uma por hora (mais forte = azul mais escuro)
    const bw = larg / 24;
    const barrasC = hs.map((y) => { const v = y.chuva || 0, yy = YC(Math.max(v, 1.5));
      const cor = v >= 50 ? "#1E6FB0" : v >= 25 ? "#4FA3DB" : "#A9D4EF";
      return `<rect x="${(X(y.h * 60) + 1.5).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${(C1 - yy).toFixed(1)}" rx="3" fill="${cor}"/>`; }).join("");
    const maxC = Math.max(0, ...hs.map((y) => y.chuva || 0));
    const regua = (id, y0, y1) => `<g id="${id}" class="cr"><line y1="${y0}" y2="${y1}"/><circle r="7"/></g>`;
    $("#relCorpo").innerHTML = `
      <div class="c24-dias">${datas.map((dd, i) => { const q = new Date(dd + "T12:00:00"); return `<button data-d="${i}" class="${i === d ? "on" : ""}"><small>${LETRA_DIA[q.getDay()]}</small><b>${q.getDate()}</b></button>`; }).join("")}</div>
      <p class="c24-data">${SEMANA_LONGA[dt.getDay()].replace(/^./, (c) => c.toUpperCase())}${dt.getDay() % 6 ? "-feira" : ""}, ${dt.getDate()} de ${MES_LONGO[dt.getMonth()]}</p>
      <div class="c24-agora"><small id="c24H"></small><div><span id="c24I"></span><b id="c24T"></b></div><span id="c24D"></span></div>
      <svg viewBox="0 0 ${W} ${T1 + 28}" class="c24-g" id="c24Temp">
        <defs><linearGradient id="c24gF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB627" stop-opacity=".55"/><stop offset=".6" stop-color="#FFD98A" stop-opacity=".35"/><stop offset="1" stop-color="#F6EFE3" stop-opacity=".2"/></linearGradient>
          <linearGradient id="c24gL" x1="0" y1="${T0}" x2="0" y2="${T1}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#E8562A"/><stop offset="1" stop-color="#FFB627"/></linearGradient></defs>
        ${icones}${gT}<path d="${fundoT}" fill="url(#c24gF)"/><path d="${linhaT}" fill="none" stroke="url(#c24gL)" stroke-width="3.5" stroke-linecap="round"/>
        ${marca(kMin, "MÍN", true)}${marca(kMax, "MÁX", true)}${regua("c24R1", T0 - 8, T1)}
      </svg>
      <h3 class="c24-h">Chance de chuva</h3><p class="c24-sub">Maior chance no dia: ${maxC}%</p>
      <svg viewBox="0 0 ${W} ${C1 + 28}" class="c24-g" id="c24Chuva">
        ${gC}${barrasC}${regua("c24R2", C0, C1)}
      </svg>
      <p class="c24-nota">Cada coluna é uma hora. A chance é quantos dos 9 modelos de previsão põem chuva naquela hora. Arraste nos gráficos para ver cada horário.</p>`;
    let horaMostrada = null, pedido = null, minPedido = null;
    // arrastar: no máximo um desenho por quadro da tela (fica liso mesmo em celular mais fraco)
    const moverSuave = (min) => { minPedido = min; if (pedido) return; pedido = requestAnimationFrame(() => { pedido = null; mover(minPedido); }); };
    const mover = (min) => {
      const mn = Math.max(hs[0].h * 60, Math.min(hs[hs.length - 1].h * 60 + 59, min)), y = hs.find((z) => z.h === Math.floor(mn / 60)) || hs[0];
      ceuSt.min = mn;
      const cx = X(mn), vt = temp(y);
      // ponto da curva na posição exata da régua (interpola entre as horas)
      const f = (mn - (y.h * 60 + 30)) / 60, viz = hs.find((z) => z.h === y.h + (f >= 0 ? 1 : -1)) || y, peso = Math.abs(f);
      const vT = vt + (temp(viz) - vt) * peso;
      $("#c24R1").setAttribute("transform", `translate(${cx.toFixed(1)} 0)`); $("#c24R1 circle").setAttribute("cy", YT(vT).toFixed(1));
      $("#c24R2").setAttribute("transform", `translate(${cx.toFixed(1)} 0)`); $("#c24R2 circle").setAttribute("cy", YC(y.chuva || 0).toFixed(1));
      $("#c24H").textContent = `${pad(Math.floor(mn / 60))}:${pad(mn % 60)}`;
      // ícone, temperatura e frase só mudam quando troca a hora (menos trabalho a cada movimento do dedo)
      if (horaMostrada !== y.h) {
        horaMostrada = y.h;
        $("#c24I").innerHTML = icHora(y);
        $("#c24I").className = "ci " + y.est;
        $("#c24T").textContent = Math.round(vt) + "°";
        $("#c24D").textContent = `${icHora(y) === IC.poucas ? "Sol com nuvens" : NOME_CEU[y.est]} · chuva ${y.chuva || 0}%`;
      }
    };
    const agora = relogio.format(new Date()), minAg = +agora.slice(0, 2) * 60 + +agora.slice(3, 5);
    mover(ceuSt.min ?? (d === 0 ? minAg : 12 * 60));
    ["#c24Temp", "#c24Chuva"].forEach((sel) => {
      const el = $(sel); let arr = false;
      const paraMin = (ev) => { const r = el.getBoundingClientRect(); return Math.round(((ev.clientX - r.left) * W / r.width - esq) / larg * 1440); };
      el.addEventListener("pointerdown", (ev) => { arr = true; el.setPointerCapture(ev.pointerId); moverSuave(paraMin(ev)); });
      el.addEventListener("pointermove", (ev) => { if (arr) moverSuave(paraMin(ev)); });
      el.addEventListener("pointerup", () => { arr = false; }); el.addEventListener("pointercancel", () => { arr = false; });
    });
    document.querySelectorAll(".c24-dias button").forEach((b) => b.onclick = () => { ceuSt.d = +b.dataset.d; ceuSt.min = null; desenharCeu(); });
  }
  function abrirRelatorio(k, l) {
    if (k !== "ceu") contar("abriu-" + k);
    $("#relTela").classList.remove("ceu24");
    if (k === "ceu") { abrirCeu(l.p, estado.dia); return; }
    relAberto = { k, id: l.p.id, min: null };
    if (k === "surfe" && l.p.mar != null) { surfeDia = estado.dia; surfeAberta = l.p.id; surfeHora = null; desenharSurfe(); $("#surfeTela").hidden = false;  return; }
    const sh = $("#relTela"), corpo = $("#relCorpo");
    $("#relLocal").textContent = `${l.p.nome} · ${nomeDia(estado.dia)}`;
    if (k === "inea") {
      const x = l.x, dt = x.aguaData ? x.aguaData.slice(8, 10) + "/" + x.aguaData.slice(5, 7) + "/" + x.aguaData.slice(0, 4) : null;
      $("#relTitulo").textContent = "Balneabilidade (INEA)";
      corpo.innerHTML = `<div class="rel-agora"><b>${x.propria === true ? "Água própria" : x.propria === false ? "Água imprópria" : x.aguaTotal ? `Própria em ${x.aguaOk} de ${x.aguaTotal} pontos` : x.aguaVelha ? "Aguardando novo boletim do INEA" : "Sem boletim"}</b>
        <span>${dt ? "Coleta de " + dt : x.aguaVelha ? `Último: ${x.aguaVelha.propria === true ? "própria" : x.aguaVelha.propria === false ? "imprópria" : "parcial"} em ${x.aguaVelha.data.slice(8, 10)}/${x.aguaVelha.data.slice(5, 7)}` : ""}</span></div>
        ${x.aguaTotal ? `<div class="rel-pontos">${Array.from({ length: x.aguaTotal }, (_, i) => `<i class="${i < x.aguaOk ? "ok" : "ruim"}">Ponto ${i + 1}: ${i < x.aguaOk ? "próprio" : "impróprio"}</i>`).join("")}</div>` : ""}
        <ul class="rel-resumo"><li>O INEA publica o boletim às terças e sextas. O resultado vale no app por até 4 dias depois da coleta.</li><li>Depois de chuva forte, a água costuma piorar por até 24 h.</li></ul>
        <a class="pico-abrir rel-link" href="https://www.inea.rj.gov.br/ar-agua-e-solo/balneabilidade-das-praias/" target="_blank" rel="noopener">Ver boletim no site do INEA ›</a>`;
      sh.hidden = false; document.body.style.overflow = "hidden"; return;
    }
    const cfg = configRelatorio(k, l);
    if (!cfg || !cfg.pts.length) return;
    relAtual = cfg;
    $("#relTitulo").textContent = cfg.titulo;
    corpo.innerHTML = `<div class="rel-agora" id="relTxt"></div>${graficoRelatorio(cfg)}
      ${cfg.leg.length ? `<div class="pico-leg">${cfg.leg.map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}${cfg.linha ? `<span><i style="background:#2F6FB0;height:3px;border-radius:2px"></i>${cfg.linhaNome}</span>` : ""}</div>` : ""}
      <p class="rel-dica">${cfg.nota ? cfg.nota + "<br>" : ""}Arraste no gráfico para ver cada horário</p>
      <h3 class="rel-h3">Resumo do dia</h3><ul class="rel-resumo">${cfg.resumo().map((t) => `<li>${t}</li>`).join("")}</ul>`;
    sh.hidden = false; document.body.style.overflow = "hidden";
    const agH = estado.dia === 0 ? +relogio.format(new Date()).slice(0, 2) : 12;
    moverRel(agH * 60 + (estado.dia === 0 ? +relogio.format(new Date()).slice(3, 5) : 0));
    ligarRel();
  }
  function fecharRelatorio() { $("#relTela").hidden = true; document.body.style.overflow = ""; relAtual = null; relAberto = null; }
  // gráfico: barras (ou linha) de 6h às 20h, com régua amarela
  let relGeo = null;
  function graficoRelatorio(cfg) {
    const W = 340, H = 200, esq = 30, dir = 8, topo = 18, base = cfg.setas ? 150 : 166;
    const pts = cfg.pts, n = pts.length, h0 = pts[0].h, h1 = pts[n - 1].h + 1;
    const lo = cfg.min ?? 0, hi = cfg.max;
    const X = (min) => esq + (W - esq - dir) * (min - h0 * 60) / ((h1 - h0) * 60), Y = (v) => base - (base - topo) * (v - lo) / (hi - lo);
    const larg = (W - esq - dir) / (h1 - h0);
    let grade = "";
    const passo = (hi - lo) <= 3 ? 0.5 : (hi - lo) <= 12 ? 2 : (hi - lo) <= 30 ? 5 : 25;
    for (let v = Math.ceil(lo / passo) * passo; v <= hi + 1e-9; v += passo) grade += `<line x1="${esq}" x2="${W - dir}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#E8EEF2"/><text x="${esq - 4}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#6B7A86">${fmt1(v)}</text>`;
    let marcas = "";
    if (cfg.fluido) {   // v19.9: barrinhas de 15 em 15 minutos, cada uma com a cor do seu valor; número em cima de cada hora cheia
      const pw = X(15) - X(0);
      for (let m = h0 * 60; m < h1 * 60; m += 15) { const v = cfg.valorEm(m + 7.5), y = Y(Math.max(lo, v));
        marcas += `<rect x="${(X(m) + 0.4).toFixed(1)}" y="${y.toFixed(1)}" width="${(pw - 0.8).toFixed(1)}" height="${Math.max(1.5, base - y).toFixed(1)}" rx="1.5" fill="${cfg.corDe(v)}"/>`; }
      marcas += pts.map((q) => q.rot ? `<text x="${X(q.h * 60).toFixed(1)}" y="${(Y(Math.max(lo, q.v)) - 4).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${q.rotCor || "#2F6FB0"}">${q.rot}</text>` : "").join("");
    } else if (cfg.tipo === "barra") marcas = pts.map((q) => { const x0 = X(q.h * 60) + 2, y = Y(Math.max(lo, q.v)); return `<rect x="${x0.toFixed(1)}" y="${y.toFixed(1)}" width="${(larg - 4).toFixed(1)}" height="${Math.max(1.5, base - y).toFixed(1)}" rx="3" fill="${q.cor}"/>${q.rot ? `<text x="${(x0 + (larg - 4) / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${q.rotCor || "#2F6FB0"}">${q.rot}</text>` : ""}`; }).join("");
    else { const d = pts.map((q, i) => `${i ? "L" : "M"}${X(q.h * 60 + 30).toFixed(1)},${Y(q.v).toFixed(1)}`).join(" ");
      marcas = `<path d="${d} L${X(pts[n - 1].h * 60 + 30).toFixed(1)},${base} L${X(pts[0].h * 60 + 30).toFixed(1)},${base} Z" fill="#16A3C9" opacity=".15"/><path d="${d}" fill="none" stroke="#16A3C9" stroke-width="2.5"/>`; }
    if (cfg.linha) { const d = cfg.linha.map((q, i) => `${i ? "L" : "M"}${X(q.h * 60 + 30).toFixed(1)},${(base - (base - topo) * q.v / 100).toFixed(1)}`).join(" ");
      marcas += `<path d="${d}" fill="none" stroke="#2F6FB0" stroke-width="2" stroke-dasharray="1 0"/>`; }
    let eixo = "";
    for (let h = h0; h <= h1; h += 2) eixo += `<text x="${X(h * 60).toFixed(1)}" y="${H - 22 + (cfg.setas ? 0 : 0)}" text-anchor="middle" font-size="9" fill="#6B7A86">${h}h</text>`;
    let setas = "";
    if (cfg.setas) setas = pts.map((q) => q.d == null ? "" : `<g transform="translate(${(X(q.h * 60) + larg / 2).toFixed(1)} ${base + 12}) rotate(${(q.d + 180) % 360})"><path d="M0 -6 L4 1 L1 1 L1 6 L-1 6 L-1 1 L-4 1 Z" fill="#33505F"/></g>`).join("");
    relGeo = { X, Y, esq, dir, W, h0, h1, base, topo, larg };
    return `<svg viewBox="0 0 ${W} ${H - 10}" class="rel-graf" id="relSvg" role="img" aria-label="${cfg.titulo}">
      ${grade}${marcas}${setas}${eixo}
      <g id="rcG" style="pointer-events:none"><rect id="rcB" x="0" y="${topo - 8}" width="0" height="${base - topo + 8}" fill="#E8A400" opacity=".12"/>
        <line id="rcL" x1="0" x2="0" y1="${topo - 10}" y2="${base}" stroke="#E8A400" stroke-width="2" stroke-dasharray="4 3"/>
        <rect id="rcA" x="-9" y="${base - 7}" width="18" height="14" rx="7" fill="#E8A400"/>
        <path id="rcS" d="M-4.5 ${base - 3} l-3 3 l3 3 M4.5 ${base - 3} l3 3 l-3 3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
    </svg>`;
  }
  function moverRel(min) {
    const g = relGeo, cfg = relAtual;
    if (!g || !cfg || !$("#relSvg")) return;
    min = Math.min(g.h1 * 60 - 1, Math.max(g.h0 * 60, min));
    if (cfg.fluido) {   // v19.9: a régua anda livre e o valor é o daquele minuto
      const cx = g.X(min), h = Math.floor(min / 60);
      $("#rcL").setAttribute("x1", cx); $("#rcL").setAttribute("x2", cx); $("#rcB").setAttribute("width", 0);
      $("#rcA").setAttribute("x", cx - 9); $("#rcS").setAttribute("transform", `translate(${cx} 0)`);
      const ag = estado.dia === 0 && Math.abs(min - minAgora()) < 1;
      $("#relTxt").innerHTML = `<small>${ag ? "Agora · " : ""}${hmMin(min)}</small>${cfg.texto({ h, v: cfg.valorEm(min) })}`;
      if (relAberto) relAberto.min = min;
      return;
    }
    const h = Math.floor(min / 60), q = cfg.pts.find((z) => z.h === h) || cfg.pts[0];
    const cx = g.X(h * 60) + g.larg / 2;
    $("#rcL").setAttribute("x1", cx); $("#rcL").setAttribute("x2", cx);
    $("#rcB").setAttribute("x", g.X(h * 60)); $("#rcB").setAttribute("width", g.larg);
    $("#rcA").setAttribute("x", cx - 9); $("#rcS").setAttribute("transform", `translate(${cx} 0)`);
    const ag = estado.dia === 0 && h === +relogio.format(new Date()).slice(0, 2);
    $("#relTxt").innerHTML = `<small>${ag ? "Agora · " : ""}${h}h</small>${cfg.texto(q)}`;
    if (relAberto) relAberto.min = min;
  }
  function ligarRel() {
    const svg = $("#relSvg"), g = relGeo;
    if (!svg) return;
    const paraMin = (ev) => { const r = svg.getBoundingClientRect(), vx = (ev.clientX - r.left) * g.W / r.width; return g.h0 * 60 + (vx - g.esq) / (g.W - g.esq - g.dir) * (g.h1 - g.h0) * 60; };
    let arr = false;
    svg.addEventListener("pointerdown", (ev) => { arr = true; svg.setPointerCapture(ev.pointerId); moverRel(paraMin(ev)); });
    svg.addEventListener("pointermove", (ev) => { if (arr) moverRel(paraMin(ev)); });
    svg.addEventListener("pointerup", () => { arr = false; }); svg.addEventListener("pointercancel", () => { arr = false; });
  }

  // ---------- compartilhar: monta uma imagem do cartão no formato de story (1080 x 1920) ----------
  const COR_SELO = { sol: ["#FFE7B3", "#5E3B00"], bronze: ["#FFD9C2", "#6E2A08"], mar: ["#CDEFF6", "#0A4A5C"], mexido: ["#CDE0EA", "#0A3A4D"],
    quente: ["#D8F1E4", "#0C4F33"], frio: ["#D6E4F5", "#12345C"], neutro: ["#E7EEF3", "#1F3546"], ok: ["#D8F1E4", "#0C4F33"], ruim: ["#FBDAD5", "#7F1A10"] };
  function quebrar(ctx, texto, larg) {
    const palavras = texto.split(" "), linhasT = []; let atual = "";
    palavras.forEach((w) => { const t = atual ? atual + " " + w : w; if (ctx.measureText(t).width > larg && atual) { linhasT.push(atual); atual = w; } else atual = t; });
    if (atual) linhasT.push(atual);
    return linhasT;
  }
  function arred(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  async function gerarImagem(l) {
    const { p, x, a } = l;
    try { await document.fonts.ready; } catch (e) {}
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#F6EFE3"; ctx.fillRect(0, 0, W, H);
    // cena
    const c = cena(a, x, p);
    const svgTxt = c.svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="760" ');
    const img = new Image();
    await new Promise((ok, erro) => { img.onload = ok; img.onerror = erro; setTimeout(() => erro(new Error("imagem demorou")), 8000); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgTxt); });
    ctx.save(); arred(ctx, 40, 40, W - 80, 760, 56); ctx.clip(); ctx.drawImage(img, 40, 40, W - 80, 760); ctx.restore();
    const escuro = c.escura;
    ctx.fillStyle = escuro ? "#FFFFFF" : "#10283A";
    let tam = 96; ctx.font = `700 ${tam}px Unbounded, 'Arial Rounded MT Bold', sans-serif`;
    while (ctx.measureText(p.nome).width > 640 && tam > 56) { tam -= 4; ctx.font = `700 ${tam}px Unbounded, 'Arial Rounded MT Bold', sans-serif`; }
    ctx.fillText(p.nome, 90, 175);
    ctx.font = "600 34px Figtree, sans-serif"; ctx.fillText(`${nomeDia(estado.dia).replace(/^./, (q) => q.toUpperCase())} · ${p.local}`, 92, 228);
    // frase
    ctx.fillStyle = "#10283A"; ctx.font = "600 52px Figtree, sans-serif";
    let y = 900;
    quebrar(ctx, a.veredito, W - 160).slice(0, 4).forEach((t) => { ctx.fillText(t, 80, y); y += 68; });
    // selos (2 colunas)
    y = Math.max(y + 20, 1180);
    const sw = (W - 160 - 24) / 2, sh = 128;
    a.selos.slice(0, 6).forEach((s, i) => {
      const cx = 80 + (i % 2) * (sw + 24), cy = y + Math.floor(i / 2) * (sh + 24);
      const [bg, fg] = COR_SELO[s.cls] || COR_SELO.neutro;
      ctx.fillStyle = bg; arred(ctx, cx, cy, sw, sh, 28); ctx.fill();
      ctx.fillStyle = fg; ctx.font = "800 40px Figtree, sans-serif"; ctx.fillText(s.t, cx + 30, cy + 56);
      ctx.font = "500 30px Figtree, sans-serif"; ctx.fillText(quebrar(ctx, s.s, sw - 56)[0], cx + 30, cy + 98);
    });
    // rodapé
    ctx.fillStyle = "#10283A"; ctx.font = "700 52px Unbounded, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Praiômetro", W / 2, H - 130);
    ctx.fillStyle = "#5A6B78"; ctx.font = "500 34px Figtree, sans-serif"; ctx.fillText("praiometrorio.com.br", W / 2, H - 78); ctx.textAlign = "left";
    return new Promise((ok) => cv.toBlob(ok, "image/png"));
  }
  async function compartilhar(l) {
    const bt = $("#compartilhar"); bt.disabled = true;
    try {
      const blob = await gerarImagem(l);
      const nome = `praiometro-${l.p.id}.png`;
      const arq = new File([blob], nome, { type: "image/png" });
      const texto = `${l.p.nome} ${nomeDia(estado.dia)}: ${l.a.veredito} https://praiometrorio.com.br/${l.p.id}`;   // v19.0: link direto da praia
      if (navigator.canShare && navigator.canShare({ files: [arq] })) {
        await navigator.share({ files: [arq], text: texto, title: "Praiômetro" });
        contar("compartilhou");
      } else {
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
    } catch (e) { if (e && e.name !== "AbortError") console.error(e); }
    bt.disabled = false;
  }

  // ---------- busca de praia ----------
  const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // apelidos e pontos conhecidos para achar a praia por outro nome
  const APELIDOS = {
    copacabana: "copa posto 2 posto 3 posto 4 posto 5 posto 6 forte", ipanema: "posto 8 posto 9 posto 10",
    leblon: "posto 11 posto 12 baixo leblon", arpoador: "posto 7 pedra do arpoador", leme: "posto 1 pedra do leme",
    barra: "barra da tijuca quebra-mar pepe pepê jardim oceanico", saoconrado: "pepino asa delta", reserva: "reserva",
    recreio: "recreio dos bandeirantes macumba pontal", flamengo: "aterro", vermelha: "urca", itaipu: "camboinhas",
    icarai: "niteroi", diabo: "diabo", joatinga: "joa", grumari: "grumari", prainha: "prainha"
  };
  function buscarPraias(q) {
    q = semAcento(q.trim());
    if (!q) return [];
    return PRAIAS.map((p) => {
      const nome = semAcento(p.nome), extra = semAcento(`${p.local} ${APELIDOS[p.id] || ""}`);
      const pontos = nome.startsWith(q) ? 3 : (" " + nome).includes(" " + q) ? 2 : (" " + extra).includes(" " + q) ? 1 : 0;   // só começo de palavra
      return { p, pontos };
    }).filter((r) => r.pontos).sort((a, b) => b.pontos - a.pontos || a.p.nome.localeCompare(b.p.nome)).slice(0, 6).map((r) => r.p);
  }
  function abrirPraia(id, modoFav) {
    const p = PRAIAS.find((x) => x.id === id);
    if (estado.regiao !== "todas" && estado.regiao !== p.regiao) irParaRegiao(p.regiao);
    $("#busca").value = ""; $("#buscaRes").hidden = true; $("#busca").blur();
    selecionar(id, true, modoFav);
  }
  // v18.7: boas-vindas (uma única vez, para quem ainda não tem favoritas): escolher as praias numa lista com rolagem
  function boasVindas() {
    if (guarda.ler("pm-boasvindas") || favoritas.length || !linhas.length || document.querySelector(".bv")) return;
    // v18.8: uma tela por vez. Se o convite de instalar (ou outra tela) está aberto, espera fechar e só então aparece.
    if (document.querySelector(".convite:not([hidden]), .fav-tela:not([hidden]), .rel-tela:not([hidden]), #treinoTela:not([hidden]), #surfeTela:not([hidden])")) { setTimeout(boasVindas, 700); return; }
    const REG = [["zs", "Zona Sul"], ["zo", "Zona Oeste"], ["nit", "Niterói"]];
    const el = document.createElement("div");
    el.className = "bv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Escolha as suas praias");
    // visual "azul da marca": topo azul com onda (como a tela inicial) e as praias em etiquetas, por região, numa área com rolagem
    el.innerHTML = `<div class="bv-cx"><div class="bv-topo"><h2>Quais são as suas praias?</h2>
        <svg viewBox="0 0 290 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22V10c24-12 48-12 72 0s48 12 72 0 48-12 72 0 48 12 74 0v12z" fill="#fff"/></svg></div>
      <div class="bv-corpo"><p>Toque nas que você frequenta.</p>
      <div class="bv-lista">${REG.map(([r, nome]) => `<h3>${nome}</h3><div class="bv-chips">` + ORLA.map((id) => PRAIAS.find((p) => p.id === id)).filter((p) => p && p.regiao === r).reverse()
        .map((p) => `<button data-id="${p.id}" aria-pressed="false">${p.nome}</button>`).join("") + "</div>").join("")}</div>
      <button class="bv-ok" id="bvOk">Começar</button><button class="bv-pular" id="bvPular">Pular por enquanto</button></div></div>`;
    document.body.appendChild(el); document.body.style.overflow = "hidden";
    const escolhidas = () => [...el.querySelectorAll('.bv-lista button[aria-pressed="true"]')].map((b) => b.dataset.id);
    el.querySelectorAll(".bv-lista button").forEach((b) => b.onclick = () => {
      const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
      const n = escolhidas().length; $("#bvOk").textContent = n ? `Começar com ${n} praia${n > 1 ? "s" : ""}` : "Começar";
    });
    const fechar = () => { guarda.gravar("pm-boasvindas", true); el.remove(); document.body.style.overflow = ""; };
    $("#bvPular").onclick = () => { contar("boasvindas-pulou"); fechar(); };
    $("#bvOk").onclick = () => {
      const ids = escolhidas(); fechar();
      if (!ids.length) { contar("boasvindas-pulou"); return; }
      contar("boasvindas-escolheu");
      favoritas = ids; guarda.gravar("pm-favoritas", favoritas); contarFavoritas();
      abrirPraia(listaFavoritas()[0].p.id, ids.length > 1);
    };
  }
  function ligarBusca() {
    const inp = $("#busca"), res = $("#buscaRes");
    if (!inp) return;
    const mostrar = () => {
      const achadas = buscarPraias(inp.value);
      if (!inp.value.trim()) { res.hidden = true; return; }
      res.innerHTML = achadas.length ? achadas.map((p) => {
        const l = linhas.find((q) => q.p.id === p.id);
        const ic = l ? icAgora(l.x, l.a) : "";
        return `<li role="option"><button data-id="${p.id}">${ic}<span><b>${p.nome}</b><small>${l ? l.a.resumo : p.local}</small></span></button></li>`;
      }).join("") : `<li class="vazio">Não achei essa praia. Tente outro nome.</li>`;
      res.hidden = false;
      res.querySelectorAll("button").forEach((b) => b.onclick = () => abrirPraia(b.dataset.id));
    };
    inp.addEventListener("input", mostrar);
    inp.addEventListener("focus", mostrar);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const p = buscarPraias(inp.value)[0]; if (p) abrirPraia(p.id); }
      if (e.key === "Escape") { inp.value = ""; res.hidden = true; }
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".busca")) res.hidden = true; });
  }

  // ---------- início ----------
  function controles() {
    ligarBusca();
    contarFavoritas();
    if ($("#abrirFav")) $("#abrirFav").onclick = abrirFavoritas;
    if ($("#abrirMapa")) $("#abrirMapa").onclick = abrirMapaCheio;
    if ($("#fecharMapa")) $("#fecharMapa").onclick = () => fecharMapaCheio();
    if ($("#mmVer")) $("#mmVer").onclick = () => { fecharMapaCheio(); setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 120); };   // espera o "voltar" do histórico terminar, senão ele desfaz a rolagem
    $("#abrirSurfe").onclick = abrirSurfe;
    $("#abrirTreino").onclick = abrirTreino;
    // v19.31: Favoritas, Surfe e Treino NÃO travam mais a rolagem da página (body overflow hidden). No iPhone isso fazia a
    // barra de baixo "subir" ~60 pt, deixando uma faixa azul embaixo (21/11, tela do Surfe). A tela cheia já cobre tudo e
    // segura a rolagem sozinha (overscroll-behavior: contain no CSS).
    // v19.14: barra de baixo no estilo do Instagram. Ela fica por cima das telas Favoritas, Surfe e Treino; a aberta fica
    // marcada. Tocar em outra troca de tela; tocar de novo na marcada volta para a página principal.
    const ABAS = [["favTela", "abrirFav", fecharFavoritas], ["surfeTela", "abrirSurfe", fecharSurfe], ["treinoTela", "abrirTreino", fecharTreino]];
    const marcarAba = () => {
      let alguma = false;
      ABAS.forEach(([t, b]) => { const on = !!$("#" + t) && !$("#" + t).hidden; alguma = alguma || on; const bt = $("#" + b); if (bt) bt.classList.toggle("sel", on); });
      document.body.classList.toggle("aba-aberta", alguma);
    };
    ABAS.forEach(([t]) => { const el = $("#" + t); if (el) new MutationObserver(marcarAba).observe(el, { attributes: true, attributeFilter: ["hidden"] }); });
    $("#atalhos").addEventListener("click", (e) => {
      const bt = e.target.closest("button"); if (!bt) return;
      const minha = ABAS.find(([, b]) => b === bt.id);
      if (minha && bt.classList.contains("sel")) { e.stopImmediatePropagation(); minha[2](); return; }   // tocou de novo: fecha
      ABAS.forEach(([t, b, fechar]) => { if (b !== bt.id && $("#" + t) && !$("#" + t).hidden) fechar(); });   // fecha a outra aba aberta
    }, true);
    $("#fecharTreino").onclick = fecharTreino;
    $("#treinoVoltar").onclick = () => irTreino(treinos.length ? "lista" : "escolher");
    $("#fecharRel").onclick = fecharRelatorio;
    $("#relTela").addEventListener("click", (e) => { if (e.target.id === "relTela") fecharRelatorio(); });
    ligarArrasteCartao();
    $("#fecharSurfe").onclick = fecharSurfe;
    $("#surfeVoltar").onclick = () => { if (surfeAberta) surfeAberta = null; else surfeVerFav = false; desenharSurfe(); };
    $("#fecharFav").onclick = fecharFavoritas;
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#favTela").hidden) fecharFavoritas(); if (e.key === "Escape" && !$("#surfeTela").hidden) fecharSurfe(); if (e.key === "Escape" && !$("#relTela").hidden) fecharRelatorio(); if (e.key === "Escape" && !$("#treinoTela").hidden) fecharTreino(); });
    $("#regioes").innerHTML = Object.entries(REGIOES).map(([k, v]) => `<button data-r="${k}" aria-pressed="${k === estado.regiao}">${v.nome}</button>`).join("");
    document.querySelectorAll("#regioes button").forEach((b) => b.onclick = () => irParaRegiao(b.dataset.r));
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const instalado = window.navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    $("#fecharInstalar").onclick = () => { $("#instalar").hidden = true; guarda.gravar("pm-instalar-fechado", true); };
    // Convite para instalar (tela cheia, fundo escurecido): para quem abriu pelo navegador do celular.
    // iPhone: passo a passo do Safari. Android (Chrome): botão que instala direto.
    // "Agora não" → volta em 5 dias; "Entendi" → volta em 2 dias se ainda não instalou.
    const celular = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820;
    let pedidoAndroid = null;
    const conv = $("#convInstalar");
    // aberto de dentro do Instagram/Facebook/TikTok: ali não dá pra instalar; primeiro precisa abrir no navegador de verdade
    const dentroDeApp = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|Line\//i.test(navigator.userAgent);

    // dentro do Instagram etc. a "lembrança" é separada e mais curta (1 dia): ali o convite é o único jeito de sair pro navegador
    const CHAVE_CONV = () => (dentroDeApp ? "pm-inst-convite-app" : "pm-inst-convite");
    const fecharConv = (dias) => { conv.hidden = true; document.body.style.overflow = ""; guarda.gravar(CHAVE_CONV(), Date.now() + (dentroDeApp ? 1 : dias) * 864e5); };
    const prepararNavegador = () => {
      const url = "praiometrorio.com.br" + location.pathname.replace(/^\/praiometro/, "");
      $("#instTit").textContent = "Abra no " + (ios ? "Safari" : "Chrome") + " pra instalar";
      conv.querySelector(".convite-intro").textContent = "Você abriu o Praiômetro por dentro do Instagram (ou outro app). Daqui não dá pra colocar na tela de início. É rapidinho:";
      $("#instPassos").innerHTML = `<li><span>1</span><div><b>Toque nos ••• ou ⋮</b>No canto de cima, à direita.</div></li>
        <li><span>2</span><div><b>${ios ? "Abrir no navegador externo" : "Abrir no Chrome"}</b>${ios ? "Ou \"Abrir no Safari\"." : "Ou \"Abrir no navegador\"."}</div></li>
        <li><span>3</span><div><b>Lá, siga os passos</b>A gente mostra como colocar na tela de início.</div></li>`;
      $("#instSim").textContent = ios ? "Abrir no Safari" : "Abrir no Chrome";
      $("#instSim").dataset.ir = ios ? "x-safari-https://" + url : `intent://${url}#Intent;scheme=https;package=com.android.chrome;end`;
    };
    const abrirConv = () => {
      if (!conv || instalado || !celular || (guarda.ler(CHAVE_CONV()) || 0) > Date.now()) return;
      if (dentroDeApp) prepararNavegador();
      else if (!ios && !pedidoAndroid) return;                              // Android sem o pedido do Chrome: não dá pra ajudar direito
      if (pedidoAndroid && !dentroDeApp) { $("#instPassos").hidden = true; $("#instSim").textContent = "Instalar agora"; }
      if (document.querySelector(".fav-tela:not([hidden]), .rel-tela:not([hidden]), .convite:not([hidden]), .bv")) return;
      conv.hidden = false; document.body.style.overflow = "hidden";
      (window.pmEventos = window.pmEventos || []).push("viu-instalar");
    };
    if (conv) {
      $("#instNao").onclick = () => fecharConv(5);
      $("#instSim").onclick = async () => {
        // dentro do Instagram etc.: tenta abrir direto no navegador (se o app bloquear, ficam os passos na tela)
        if ($("#instSim").dataset.ir) {
          // o Instagram às vezes bloqueia abrir o Safari direto: se em 1 s a página continuar aqui, copia o link e explica o caminho manual
          location.href = $("#instSim").dataset.ir;
          setTimeout(() => {
            if (document.hidden) return;
            const link = "https://praiometrorio.com.br/";
            try { navigator.clipboard.writeText(link); } catch (e) {}
            conv.querySelector(".convite-intro").innerHTML = "<b>O Instagram não deixou abrir direto.</b> Faça assim:";
            $("#instPassos").innerHTML = `<li><span>1</span><div><b>Toque nos ••• lá em cima</b>No canto direito da tela do Instagram.</div></li>
              <li><span>2</span><div><b>Abrir no navegador externo</b>Pronto, abre no ${ios ? "Safari" : "Chrome"}.</div></li>
              <li><span>✓</span><div><b>Ou cole o link no ${ios ? "Safari" : "Chrome"}</b>Já copiamos pra você: praiometrorio.com.br</div></li>`;
            $("#instSim").textContent = "Entendi"; delete $("#instSim").dataset.ir;
          }, 1000);
          return;
        }
        if (pedidoAndroid) { pedidoAndroid.prompt(); try { await pedidoAndroid.userChoice; } catch (e) {} pedidoAndroid = null; }
        fecharConv(2);
      };
      window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pedidoAndroid = e; setTimeout(abrirConv, 1200); });
      if (ios || dentroDeApp) setTimeout(abrirConv, 1200);
    }
  }

  async function iniciar() {
    controles();
    iniciarMapa().catch((e) => { console.error("Mapa indisponível", e); const av = $("#mapaCarregando"); if (av) { av.classList.add("falhou"); av.querySelector("b").textContent = "Mapa indisponível agora"; } });
    // abre NA HORA com a última previsão guardada no celular (se for de hoje); a internet atualiza logo depois, sem a tela ficar vazia
    let jaMostrou = false;
    try {
      const guardada = guarda.ler(CACHE_CHAVE);
      const diaDe = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
      if (guardada && guardada.tempo && diaDe(guardada.t) === diaHoje()) {
        balneab = guarda.ler("pm-balneab-foto") || { praias: {} };
        observado = guarda.ler("pm-observado-foto") || { estacoes: {} };
        inmet = guarda.ler("pm-inmet-foto") || { praias: {}, estacoes: {} };
        montar(guardada); desenharDias(); desenhar(); desenharBotaoTreino(); avisoPrevisao(guardada);
        jaMostrou = true;
      }
    } catch (e) { console.warn("Abertura rápida falhou; carregando normal", e); }
    try {
      [balneab, observado] = await Promise.all([buscarJSON("data/balneabilidade.json").catch(() => guarda.ler("pm-balneab-foto") || { praias: {} }),
        buscarJSON("data/observado.json?t=" + Math.floor(Date.now() / 6e5)).catch(() => guarda.ler("pm-observado-foto") || { estacoes: {} })]);
      if (balneab && balneab.praias) guarda.gravar("pm-balneab-foto", balneab);
      if (observado && observado.estacoes) guarda.gravar("pm-observado-foto", observado);
      alertas = await buscarJSON("data/alertas.json?t=" + Math.floor(Date.now() / 6e5)).catch(() => alertas) || {};
      { const sh = await buscarJSON("data/satelite.json?t=" + Math.floor(Date.now() / 6e5)).catch(() => null); if (sh && sh.leituras) satHist = sh; }
      const im = await buscarJSON("data/inmet.json?t=" + Math.floor(Date.now() / 6e5)).catch(() => null);
      if (im && im.estacoes) { inmet = im; guarda.gravar("pm-inmet-foto", im); }
      const [dados] = await Promise.all([carregar(), Promise.race([Promise.all([carregarRadar(), carregarSatelite(), carregarChuva()]), new Promise((ok) => setTimeout(ok, 4000))])]);
      montar(dados);
      desenharDias();
      desenhar();
      desenharBotaoTreino();
      if (/[?&]treino\b/.test(location.search)) abrirTreino();
      else setTimeout(boasVindas, 2500);       // depois do convite de instalar (que abre antes); a boas-vindas espera ele fechar
      avisoPrevisao(dados);
      if (dados.offline) ultimaBusca = Date.now() - (CACHE_MIN - 1) * 60000;    // sem internet: tenta de novo em 1 minuto
    } catch (e) {
      console.error(e);
      if (jaMostrou) return;   // já tem a previsão guardada na tela: não troca por mensagem de erro
      if (window.pmFecharAbertura) window.pmFecharAbertura();
      $("#cartao").innerHTML = '<div class="aviso">Não consegui carregar a previsão agora. Verifique a internet e tente de novo.<br><button id="tentar">Tentar de novo</button></div>';
      $("#tentar").onclick = () => location.reload();
    }
  }

  // atualização automática: a cada 10 minutos com o app aberto, e ao voltar para o app depois de 10 minutos fora
  let ultimaBusca = Date.now(), buscando = false;
  // v18.4: a previsão dos modelos só é baixada de novo se já está velha (eles mudam de hora em hora; são ~3 MB).
  // v18.7: de 5 para 30 min. Cada carga completa pesa ~200 "chamadas" na conta do Open-Meteo (21 praias x 9 modelos),
  // e o limite grátis é 600 por minuto / 5.000 por hora / 10.000 por dia por endereço de internet.
  // O que muda de minuto a minuto (radar, satélite, pluviômetros, aeroportos) é sempre buscado.
  const PREV_MIN = 30;
  let atualizando = null;
  function atualizarPrevisao() {
    if (atualizando) return atualizando;
    if (document.hidden || !linhas.length) return Promise.resolve();
    atualizando = atualizarAgora().finally(() => { atualizando = null; });
    return atualizando;
  }
  async function atualizarAgora() {
    buscando = true;
    try {
      const extras = Promise.all([carregarRadar(), carregarSatelite(), carregarChuva()]);
      let extrasProntos = false; extras.then(() => extrasProntos = true);
      const velha = Date.now() - ((guarda.ler(CACHE_CHAVE) || {}).t || 0) >= PREV_MIN * 60000;
      // tudo em paralelo (antes INMET e satélite só começavam depois do resto); radar e cia. esperam no máximo 2,5 s
      const [dados, bal, obs, im, sh] = await Promise.all([carregar(velha), buscarJSON("data/balneabilidade.json?t=" + Date.now(), 8000).catch(() => null),
        buscarJSON("data/observado.json?t=" + Date.now(), 8000).catch(() => null),
        buscarJSON("data/inmet.json?t=" + Date.now(), 8000).catch(() => null), buscarJSON("data/satelite.json?t=" + Date.now(), 8000).catch(() => null),
        Promise.race([extras, new Promise((ok) => setTimeout(ok, 2500))])]);
      // radar/satélite atrasados: quando chegarem, refaz a tela com eles (sem deixar o usuário esperando)
      if (!extrasProntos) extras.then(() => { try { montar(dados); desenhar(); } catch (e) {} });
      if (bal && bal.praias) { balneab = bal; guarda.gravar("pm-balneab-foto", bal); }
      if (obs && obs.estacoes) { observado = obs; guarda.gravar("pm-observado-foto", obs); }
      if (im && im.estacoes) { inmet = im; guarda.gravar("pm-inmet-foto", im); }
      if (sh && sh.leituras) satHist = sh;
      {
        montar(dados);
        desenharDias();
        desenhar();
        if (!$("#favTela").hidden) desenharFavoritas();
        // mapa de ondulação: marca como velho e recarrega se estiver aberto
        invalidarOnd();
        if (!$("#surfeTela").hidden) desenharSurfe();
        if (!$("#treinoTela").hidden) desenharTreino(); else desenharBotaoTreino();
        // relatório aberto: redesenha com os dados novos, no mesmo horário
        if (!$("#relTela").hidden && relAberto) {
          const ra = { ...relAberto }, l = linhas.find((q) => q.p.id === ra.id);
          if (l) { abrirRelatorio(ra.k, l); if (ra.min != null && $("#relSvg")) moverRel(ra.min); }
        }
        avisoPrevisao(dados);
      }
      ultimaBusca = dados.offline ? Date.now() - (CACHE_MIN - 1) * 60000 : Date.now();
    } catch (e) { console.warn("Não consegui atualizar agora", e); }
    buscando = false;
  }
  setInterval(atualizarPrevisao, CACHE_MIN * 60000);
  // voltou para o app (outra aba, celular bloqueado, app em segundo plano): se passou 10 min, atualiza na hora
  const aoVoltar = () => { if (!document.hidden && Date.now() - ultimaBusca >= CACHE_MIN * 60000) atualizarPrevisao(); };
  document.addEventListener("visibilitychange", aoVoltar);
  window.addEventListener("pageshow", aoVoltar);
  window.addEventListener("focus", aoVoltar);
  window.addEventListener("online", () => { ultimaBusca = 0; atualizarPrevisao(); });   // a internet voltou

  // puxar a tela para baixo (no topo): a página toda desce, o sol aparece no espaço de cima, e recarrega tudo
  (function puxarParaAtualizar() {
    const wrap = $(".wrap"), cab = wrap.querySelector("header");
    const ind = document.createElement("div");
    ind.id = "puxar"; ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<svg viewBox="0 0 40 40"><circle class="nucleo" cx="20" cy="20" r="7"/>' + Array.from({ length: 8 }, (_, i) =>
      `<line class="raio" x1="20" y1="3.5" x2="20" y2="9" transform="rotate(${i * 45} 20 20)"/>`).join("") + "</svg>";
    wrap.appendChild(ind);
    const raios = ind.querySelectorAll(".raio"), LIMITE = 70, PARADO = 72;
    let y0 = null, x0 = 0, puxando = false, dist = 0, ocupado = false, blocos = [];
    const telaAberta = () => ["#surfeTela", "#favTela", "#relTela", "#treinoTela"].some((q) => $(q) && !$(q).hidden);
    const mover = (d, anim) => {
      blocos.forEach((b) => { b.style.transition = anim ? "transform .3s ease" : "none"; b.style.transform = d ? `translateY(${d}px)` : ""; });
      ind.style.transition = anim ? "transform .3s ease, opacity .2s" : "none";
      ind.style.top = "0px";   // o sol fica no espaço que abre acima de tudo, até do logo
      ind.style.transform = `translate(-50%, ${Math.max(0, (cab.offsetTop + d) / 2 - 18)}px)`;
      ind.style.opacity = d > 14 ? 1 : 0;
    };
    const nucleo = ind.querySelector(".nucleo");
    const acender = (p) => {   // o sol nasce: o miolo cresce e os raios acendem um por um
      raios.forEach((r, i) => r.style.opacity = p >= (i + 1) / 8 ? 1 : 0);
      nucleo.setAttribute("r", (3 + 4 * Math.min(1, p)).toFixed(2));
    };
    document.addEventListener("touchstart", (e) => {
      if (ocupado || e.touches.length !== 1 || window.scrollY > 0 || telaAberta()) { y0 = null; return; }
      if (e.target.closest(".maplibregl-map, input, .arrasta")) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; puxando = false; dist = 0;
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (!puxando) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { y0 = null; return; }   // arrasto pro lado: é o cartão
        if (dy < 8) { if (dy < -4) y0 = null; return; }
        if (window.scrollY > 0) { y0 = null; return; }
        puxando = true;
        blocos = [...wrap.children].filter((b) => b !== ind && !b.hidden && getComputedStyle(b).position !== "fixed");
        ind.classList.remove("girando");
      }
      e.preventDefault();
      const d = dy - 8;
      dist = d < 90 ? d * 0.6 : 54 + (d - 90) * 0.25;   // vai ficando mais pesado, como no iPhone
      mover(dist); acender(dist / LIMITE);
    }, { passive: false });
    const soltar = async () => {
      if (y0 == null || !puxando) { y0 = null; return; }
      y0 = null; puxando = false;
      if (dist < LIMITE) { mover(0, true); return; }
      ocupado = true;
      mover(PARADO, true); acender(1); ind.classList.add("girando");
      const t0 = Date.now();
      if (!linhas.length) { location.reload(); return; }
      ultimaBusca = 0;
      // v18.4: o sol gira no MÁXIMO 2 s. Se a internet estiver lenta, a atualização termina sozinha por trás
      // (o rodapé mostra "Atualizando…") e a tela se refaz quando chegar — ninguém fica olhando o sol girando.
      const tarefa = atualizarPrevisao();
      const terminou = await Promise.race([tarefa.then(() => true), new Promise((r) => setTimeout(() => r(false), 2000))]);
      if (!terminou && $("#atualizado")) $("#atualizado").textContent = "Atualizando…";
      await new Promise((r) => setTimeout(r, Math.max(0, 700 - (Date.now() - t0))));
      ind.classList.remove("girando");
      mover(0, true);
      setTimeout(() => { blocos.forEach((b) => b.style.transition = ""); ocupado = false; }, 320);
    };
    document.addEventListener("touchend", soltar);
    document.addEventListener("touchcancel", soltar);
  })();
  // segurança extra: confere a cada minuto (o relógio do navegador pode atrasar com o app parado)
  setInterval(aoVoltar, 60000);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  window.PRAIOMETRO = { analisar, sombraDoDia, cena };   // usado nos testes
  iniciar();
})();
