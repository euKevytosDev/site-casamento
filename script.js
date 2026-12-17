const hero = document.querySelector(".hero");
const site = document.querySelector(".site");
const btnAbrirConvite = document.getElementById("btn-abrir-convite");

const API_BASE = window.SITE_CONFIG?.apiBase || "https://api.somosloven.com.br";

/** Paths reservados — não são slug de casamento (ex.: /admin, /imagens). */
const PATHS_RESERVADOS = new Set([
    "admin", "app", "imagens", "musicas", "landing", "api", "assets", "css", "js",
    "sucesso", "sucesso.html", "index.html", "favicon.ico", "robots.txt"
]);

/** Slug em /maria-e-joao (path) ou ?site=maria-e-joao (legado). */
function slugDaUrl() {
    const parts = window.location.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
    if (parts.length === 1) {
        const p = parts[0].toLowerCase();
        if (!PATHS_RESERVADOS.has(p) && !p.includes(".") && /^[a-z0-9-]{3,40}$/.test(p)) {
            return p;
        }
    }
    const params = new URLSearchParams(window.location.search);
    return (params.get("site") || params.get("siteId") || "").trim().toLowerCase();
}

/** Domínio próprio do casal (ex.: rafaekevin.com.br → rafaekevin) */
function slugDoHost() {
    const h = window.location.hostname.toLowerCase();
    if (h === "rafaekevin.com.br" || h === "www.rafaekevin.com.br") return "rafaekevin";
    return "";
}

/** Slug do casamento: path /slug, domínio próprio, ?site=, ou config.js */
function resolverSiteId() {
    const daUrl = slugDaUrl();
    if (daUrl) return daUrl;
    const doHost = slugDoHost();
    if (doHost) return doHost;
    return (window.SITE_CONFIG?.siteId || "rafaekevin").trim().toLowerCase();
}

let SITE_ID = resolverSiteId();
if (window.SITE_CONFIG) {
    window.SITE_CONFIG.siteId = SITE_ID;
}

// Helper: junta headers + X-Site-Id em todo fetch da API
function apiHeaders(extras = {}) {
    return {
        "X-Site-Id": SITE_ID,
        ...extras
    };
}

const API_FETCH_TIMEOUT_MS = 30000;
const API_FETCH_TENTATIVAS = 8;

/** Fetch na API com timeout e retentativas (Render free demora ~40s para acordar). */
async function apiFetch(path, options = {}, tentativas = API_FETCH_TENTATIVAS) {
    let ultimoErro;
    for (let i = 0; i < tentativas; i++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), API_FETCH_TIMEOUT_MS);
        try {
            const res = await fetch(`${API_BASE}${path}`, {
                ...options,
                headers: apiHeaders(options.headers || {}),
                signal: controller.signal
            });
            clearTimeout(timer);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res;
        } catch (erro) {
            clearTimeout(timer);
            ultimoErro = erro;
            if (i < tentativas - 1) {
                await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
            }
        }
    }
    throw ultimoErro;
}

/** Escapa texto para uso seguro em HTML (previne XSS). */
function escapeHtml(valor) {
    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/** Só permite URLs http(s) ou caminhos relativos locais (imagens). */
function safeUrl(valor, fallback = "") {
    const raw = String(valor ?? "").trim();
    if (!raw) return fallback;
    const lower = raw.toLowerCase();
    if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
        return fallback;
    }
    if (/^https?:\/\//i.test(raw) || raw.startsWith("/") || raw.startsWith("imagens/") || raw.startsWith("musicas/")) {
        return raw;
    }
    return fallback;
}

/** Fontes cursivas disponíveis para os nomes dos noivos (slug = id salvo no painel). */
const FONTES_NOMES = {
    "great-vibes": { family: "'Great Vibes', cursive" },
    "allura": { family: "'Allura', cursive" },
    "pinyon-script": { family: "'Pinyon Script', cursive" },
    "alex-brush": { family: "'Alex Brush', cursive" },
    "tangerine": { family: "'Tangerine', cursive" },
    "sacramento": { family: "'Sacramento', cursive" },
    "parisienne": { family: "'Parisienne', cursive" },
    "meie-script": { family: "'Meie Script', cursive" },
    "monsieur-la-doulaise": { family: "'Monsieur La Doulaise', cursive" },
    "bona-nova": { family: "'Bona Nova', serif" },
    "playfair-italic": { family: '"Playfair", serif' }
};

function aplicarFonteNomes(slug) {
    const id = FONTES_NOMES[slug] ? slug : "great-vibes";
    const fonte = FONTES_NOMES[id];
    document.documentElement.style.setProperty("--fonte-nomes", fonte.family);
    document.documentElement.dataset.fonteNomes = id;
}

// Lê o config e preenche a página (nomes, data, pais...)
function aplicarConfigDoSite() {
    const c = window.SITE_CONFIG;
    if (!c) return;

    const nomes = `${c.nomeNoiva} & ${c.nomeNoivo}`;

    const hero = document.getElementById("cfg-nomes-hero");
    if (hero) hero.textContent = nomes;

    const bloco = document.getElementById("cfg-nomes-bloco");
    if (bloco) {
        bloco.replaceChildren();
        bloco.append(document.createTextNode(c.nomeNoiva || ""));
        bloco.append(document.createElement("br"));
        bloco.append(document.createTextNode("&"));
        bloco.append(document.createElement("br"));
        bloco.append(document.createTextNode(c.nomeNoivo || ""));
    }

    const paisNoiva = document.getElementById("cfg-pais-noiva");
    if (paisNoiva) paisNoiva.textContent = c.paisNoiva || "";

    const paisNoivo = document.getElementById("cfg-pais-noivo");
    if (paisNoivo) paisNoivo.textContent = c.paisNoivo || "";

    const versiculoEl = document.getElementById("cfg-versiculo");
    if (versiculoEl && c.versiculo) versiculoEl.textContent = c.versiculo;

    const fraseBencaoEl = document.getElementById("cfg-frase-bencao");
    if (fraseBencaoEl && c.fraseBencao) fraseBencaoEl.textContent = c.fraseBencao;

    const tituloGaleriaEl = document.getElementById("cfg-titulo-galeria");
    if (tituloGaleriaEl) {
        tituloGaleriaEl.textContent = c.tituloGaleria || "Nossos momentos";
    }
    const historiaEl = document.getElementById("cfg-historia-curta");
    if (historiaEl) {
        const hist = (c.historiaCurta || "").trim();
        historiaEl.textContent = hist;
        historiaEl.hidden = !hist;
    }

    const dcTrajePadrao = "Esporte Fino";
    const dcTextoPadrao =
        "Pedimos um traje elegante e confortável para curtir a festa do início ao fim. Elas, vestidos ou conjuntos sociais; eles, calça, camisa e, se quiserem, blazer.";
    const dcCoresPadrao =
        "Com todo carinho, pedimos que evitem o off-white e o branco (exclusivo da noiva) e o verde oliva, que será a cor exclusiva do nosso cortejo de padrinhos.";
    const dcRodapePadrao = "O mais importante é a sua presença. Nos vemos lá!";
    const trajeEl = document.getElementById("cfg-dresscode-traje");
    if (trajeEl) trajeEl.textContent = (c.dresscodeTraje || "").trim() || dcTrajePadrao;
    const dcTextoEl = document.getElementById("cfg-dresscode-texto");
    if (dcTextoEl) dcTextoEl.textContent = (c.dresscodeTexto || "").trim() || dcTextoPadrao;
    const coresDc = (c.dresscodeCores != null ? c.dresscodeCores : dcCoresPadrao).trim();
    const blocoCores = document.getElementById("cfg-dresscode-bloco-cores");
    if (blocoCores) blocoCores.hidden = !coresDc;
    const coresEl = document.getElementById("cfg-dresscode-cores");
    if (coresEl) coresEl.textContent = coresDc;
    const rodapeEl = document.getElementById("cfg-dresscode-rodape");
    if (rodapeEl) rodapeEl.textContent = (c.dresscodeRodape || "").trim() || dcRodapePadrao;

    // dataCasamento = "2027-04-24" → ano, mês, dia
    const partes = (c.dataCasamento || "").split("-"); // [ano, mes, dia]
    if (partes.length === 3) {
        const diaEl = document.getElementById("cfg-dia");
        const anoEl = document.getElementById("cfg-ano");
        if (diaEl) diaEl.textContent = String(Number(partes[2])); // 24 (sem zero à esquerda)
        if (anoEl) anoEl.textContent = partes[0];
    }

    const mesEl = document.getElementById("cfg-mes");
    if (mesEl) mesEl.textContent = c.mesExtenso || "";

    const semanaEl = document.getElementById("cfg-dia-semana");
    if (semanaEl) semanaEl.textContent = c.diaSemana || "";

    const horaEl = document.getElementById("cfg-hora");
    if (horaEl) horaEl.textContent = (c.horaCasamento || "") + "H";

    // Título da aba + data legível (meta / painel do local)
    const curto = c.nomeCurto || nomes;
    let tituloAba = nomes;
    let dataLegivel = "";
    if (partes.length === 3) {
        tituloAba = `${nomes} · ${partes[2]}.${partes[1]}.${partes[0]}`;
        const meses = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho",
            "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
        const mesNum = Number(partes[1]);
        dataLegivel = `${Number(partes[2])} de ${meses[mesNum] || partes[1]} de ${partes[0]}`;
    }
    document.title = tituloAba;

    // Local + Maps
    const localEl = document.getElementById("cfg-local");
    const mapsUrl = c.mapsUrl ? safeUrl(c.mapsUrl) : "";
    const mapsUrlFesta = c.mapsUrlFesta ? safeUrl(c.mapsUrlFesta) : "";
    const mesmoLocal = c.mesmoLocal !== false;

    if (localEl) {
        if (mesmoLocal) {
            localEl.textContent = c.localNome || "Local do casamento";
        } else {
            localEl.textContent = "Cerimônia e festa";
        }
    }

    const nomeCerFoto = document.getElementById("cfg-foto-nome-cerimonia");
    if (nomeCerFoto) nomeCerFoto.textContent = c.localNome || "Local da cerimônia";
    const nomeFesFoto = document.getElementById("cfg-foto-nome-festa");
    if (nomeFesFoto) nomeFesFoto.textContent = c.localNomeFesta || "Local da festa";

    const cenaLocal = document.getElementById("local-cena");
    const containerLocal = document.querySelector(".container-local");
    const fotoFestaEl = document.querySelector(".local-foto--festa");
    if (cenaLocal) {
        cenaLocal.dataset.doisLocais = mesmoLocal ? "false" : "true";
    }
    if (containerLocal) {
        containerLocal.dataset.doisLocais = mesmoLocal ? "false" : "true";
    }
    if (fotoFestaEl) {
        fotoFestaEl.hidden = mesmoLocal;
    }

    const mapsEl = document.getElementById("cfg-maps");
    if (mapsEl && mapsUrl) {
        mapsEl.setAttribute("href", mapsUrl);
    }
    const mapsLocalEl = document.getElementById("cfg-maps-local");
    if (mapsLocalEl && mapsUrl) {
        mapsLocalEl.setAttribute("href", mapsUrl);
    }

    const mapsCerimonia = document.getElementById("cfg-maps-cerimonia");
    if (mapsCerimonia) {
        if (mapsUrl) mapsCerimonia.setAttribute("href", mapsUrl);
        const nomeCer = document.getElementById("cfg-maps-nome-cerimonia");
        if (nomeCer) nomeCer.textContent = c.localNome || "Local da cerimônia";
    }
    const mapsFesta = document.getElementById("cfg-maps-festa");
    if (mapsFesta) {
        if (mapsUrlFesta) mapsFesta.setAttribute("href", mapsUrlFesta);
        const nomeFes = document.getElementById("cfg-maps-nome-festa");
        if (nomeFes) nomeFes.textContent = c.localNomeFesta || "Local da festa";
    }

    const painelTexto = document.getElementById("cfg-local-painel-texto")
        || document.querySelector(".local-painel-texto");
    if (painelTexto) {
        if (mesmoLocal) {
            painelTexto.classList.remove("local-painel-texto--dois");
            painelTexto.textContent = "Será uma alegria receber você neste dia especial.";
        } else {
            painelTexto.classList.add("local-painel-texto--dois");
            const cer = escapeHtml(c.localNome || "—");
            const fes = escapeHtml(c.localNomeFesta || "—");
            painelTexto.innerHTML =
                `<span class="local-painel-endereco"><em>Cerimônia</em> ${cer}</span>` +
                `<span class="local-painel-endereco"><em>Festa</em> ${fes}</span>`;
        }
    }

    const painelEyebrow = document.querySelector(".local-painel-eyebrow");
    if (painelEyebrow) {
        painelEyebrow.textContent = mesmoLocal ? "Cerimônia e recepção" : "Dois endereços";
    }

    document.documentElement.dataset.mesmoLocal = mesmoLocal ? "true" : "false";

    const localQuando = document.getElementById("cfg-local-quando");
    if (localQuando) {
        const diaSem = (c.diaSemana || "").trim();
        const partesQuando = [];
        if (diaSem) partesQuando.push(diaSem.charAt(0) + diaSem.slice(1).toLowerCase());
        if (dataLegivel) partesQuando.push(dataLegivel);
        if (partesQuando.length) localQuando.textContent = partesQuando.join(" · ");
    }
    const localHora = document.getElementById("cfg-local-hora");
    if (localHora && c.horaCasamento) {
        localHora.textContent = c.horaCasamento;
    }

    const descricaoPadrao = dataLegivel
        ? `Convite de casamento de ${nomes} — ${dataLegivel}.`
        : `Convite de casamento de ${nomes}.`;
    const descricaoOg = c.ogDescricao || descricaoPadrao;
    const baseUrl = (c.siteUrl || "").replace(/\/?$/, "/");
    const ogImagePath = (c.ogImagem || "imagens/og-image.jpg").replace(/^\//, "");
    const ogImageUrl = baseUrl ? baseUrl + ogImagePath : ogImagePath;

    const setMeta = (id, value) => {
        const el = document.getElementById(id);
        if (el && value) el.setAttribute("content", value);
    };
    setMeta("meta-description", descricaoPadrao);
    setMeta("meta-app-name", curto);
    setMeta("meta-apple-title", curto);
    setMeta("og-title", tituloAba);
    setMeta("og-description", descricaoOg);
    setMeta("og-url", baseUrl);
    setMeta("og-image", ogImageUrl);
    setMeta("twitter-image", ogImageUrl);

    aplicarMusicaDoConfig();

    // Aplica cores do config nas variáveis CSS (sem mudar o visual se forem as mesmas)
    if (c.cores) {
        const root = document.documentElement.style;
        const map = {
            verde: "--cor-verde",
            verdeEscuro: "--cor-verde-escuro",
            verdeClaro: "--cor-verde-claro",
            fundo: "--cor-fundo",
            fundoBege: "--cor-fundo-bege",
            texto: "--cor-texto",
            textoHero: "--cor-texto-hero"
        };
        Object.entries(map).forEach(([chave, cssVar]) => {
            if (c.cores[chave]) root.setProperty(cssVar, c.cores[chave]);
        });
    }

    aplicarFonteNomes(c.fonteNomes);

    aplicarFotosDoSite(c);
    atualizarOpcaoCartaoPresente(c);
    atualizarPrazoConfirmacao(c);
    aplicarCreditoRodape();
}

function aplicarCreditoRodape() {
    const el = document.getElementById("credito-rodape");
    if (!el) return;
    if (ehSiteVitrine()) {
        el.innerHTML =
            "© 2026 Rafaella &amp; Kevin<br>" +
            '<span class="credito-noivo">Feito pelo Noivo · Dev Raian Kevin</span>';
        return;
    }
    el.innerHTML =
        "© 2026 Loven. Todos os direitos reservados.<br>" +
        "Loven Tecnologia LTDA<br>" +
        "Feito com ♥ para o seu grande dia.";
}

function formatarDataLimiteConfirmacao(iso) {
    if (!iso || typeof iso !== "string") return "";
    const partes = iso.trim().split("-");
    if (partes.length !== 3) return "";
    const data = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
    if (Number.isNaN(data.getTime())) return "";
    return data.toLocaleDateString("pt-BR", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function atualizarPrazoConfirmacao(c) {
    const el = document.getElementById("prazo-confirmacao");
    if (!el) return;
    const formatada = formatarDataLimiteConfirmacao(c?.dataLimiteConfirmacao);
    if (!formatada) {
        el.hidden = true;
        el.textContent = "";
        return;
    }
    el.textContent = `Confirme sua presença até ${formatada}.`;
    el.hidden = false;
}

function atualizarOpcaoCartaoPresente(c) {
    const ok = !!(c && c.mpCartaoDisponivel);
    const btn = document.getElementById("btn-pagar-cartao");
    const dica = document.getElementById("dica-cartao-presente");
    if (btn) btn.classList.toggle("escondido", !ok);
    if (dica) dica.classList.toggle("escondido", !ok);
}

/** Slug da vitrine de venda (com fotos reais). Qualquer outro slug usa layout neutro. */
const SITE_VITRINE = "rafaekevin";

function ehSiteVitrine() {
    return SITE_ID === SITE_VITRINE;
}

function aplicarFotoLocalImg(img, wrap, url, placeholderTexto, vitrine) {
    if (!img) return;
    if (url) {
        img.src = url;
        img.style.display = "";
        img.classList.remove("foto-vazia-img");
        wrap?.querySelector(".placeholder-foto")?.remove();
    } else if (!vitrine) {
        img.removeAttribute("src");
        img.style.display = "none";
        if (wrap && !wrap.querySelector(".placeholder-foto")) {
            const ph = document.createElement("div");
            ph.className = "placeholder-foto";
            ph.textContent = placeholderTexto;
            wrap.insertBefore(ph, img);
        }
    }
}

/** Aplica URLs de fotos da API. Fora da vitrine, sem URL = placeholder (nunca herda foto do Rafa). */
function aplicarFotosDoSite(c) {
    if (!c) return;
    const vitrine = ehSiteVitrine();

    const heroEl = document.querySelector(".hero");
    if (heroEl) {
        if (c.fotoHeroUrl) {
            heroEl.style.backgroundImage = `url("${c.fotoHeroUrl}")`;
            heroEl.classList.remove("foto-vazia");
        } else if (!vitrine) {
            heroEl.style.backgroundImage = "none";
            heroEl.classList.add("foto-vazia");
        }
    }

    const foto2 = document.querySelector(".foto2");
    if (foto2) {
        if (c.fotoSecundariaUrl) {
            foto2.style.backgroundImage = `url("${c.fotoSecundariaUrl}")`;
            foto2.classList.remove("foto-vazia");
        } else if (!vitrine) {
            foto2.style.backgroundImage = "none";
            foto2.classList.add("foto-vazia");
        }
    }

    const imgLocal = document.getElementById("cfg-foto-local")
        || document.querySelector(".local-foto[data-local='cerimonia'] .espaco-foto-wrapper img");
    const wrapLocal = imgLocal?.closest(".espaco-foto-wrapper");
    aplicarFotoLocalImg(imgLocal, wrapLocal, c.fotoLocalUrl, "Foto do local", vitrine);

    const imgLocalFesta = document.getElementById("cfg-foto-local-festa");
    const wrapLocalFesta = imgLocalFesta?.closest(".espaco-foto-wrapper");
    if (c.mesmoLocal === false) {
        aplicarFotoLocalImg(imgLocalFesta, wrapLocalFesta, c.fotoLocalFestaUrl, "Foto da festa", vitrine);
    }

    const imgRodape = document.getElementById("cfg-foto-rodape")
        || document.querySelector(".fotomeio");
    if (imgRodape) {
        if (c.fotoRodapeUrl) {
            imgRodape.src = c.fotoRodapeUrl;
            imgRodape.style.display = "";
            imgRodape.classList.remove("foto-vazia-img");
        } else if (!vitrine) {
            imgRodape.removeAttribute("src");
            imgRodape.alt = "Espaço para foto";
            imgRodape.classList.add("foto-vazia-img");
        }
    }

    const fotos = Array.isArray(c.fotosCarrossel) ? c.fotosCarrossel.filter(Boolean) : [];
    const rootCarrossel = document.getElementById("carrossel-momentos");
    if (rootCarrossel) {
        if (fotos.length) {
            rootCarrossel.dataset.fotos = JSON.stringify(fotos.map((url) => safeUrl(url, "")));
            if (typeof iniciarCarrosselMomentos === "function") {
                iniciarCarrosselMomentos();
            }
        } else if (!vitrine) {
            rootCarrossel.dataset.fotos = "[]";
            if (typeof iniciarCarrosselMomentos === "function") {
                iniciarCarrosselMomentos({ placeholder: true });
            }
        }
    }
}

/**
 * Busca personalização no backend e mescla em SITE_CONFIG.
 * Retenta em cold start do Render; se falhar de vez, tira o layout neutro
 * e mostra placeholders (nunca as fotos da vitrine Rafa & Kevin).
 */
async function carregarConfigRemota(tentativas = API_FETCH_TENTATIVAS) {
    for (let i = 0; i < tentativas; i++) {
        try {
            const res = await apiFetch("/api/site/config", {}, 1);
            const remoto = await res.json();
            window.SITE_CONFIG = {
                ...(window.SITE_CONFIG || {}),
                ...Object.fromEntries(
                    Object.entries(remoto).filter(([, v]) => v !== null && v !== undefined && v !== "")
                ),
                cores: {
                    ...((window.SITE_CONFIG && window.SITE_CONFIG.cores) || {}),
                    ...(remoto.cores || {})
                },
                siteId: remoto.siteId || SITE_ID
            };
            if (remoto.siteId) {
                SITE_ID = remoto.siteId;
            }
            aplicarConfigDoSite();
            return true;
        } catch (_) {
            if (i < tentativas - 1) {
                await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
            }
        }
    }
    return false;
}

const SITE_VIA_URL = !!slugDaUrl();

/** Qualquer casal que não seja a vitrine: não pinta Rafa/Kevin antes da API. */
const USAR_LAYOUT_NEUTRO = SITE_VIA_URL && !ehSiteVitrine();

if (USAR_LAYOUT_NEUTRO) {
    document.documentElement.classList.add("site-carregando");
    if (SITE_ID) document.title = "Carregando convite…";
    carregarConfigRemota().then((ok) => {
        document.documentElement.classList.remove("site-via-url", "site-carregando");
        if (!ok) {
            // Sem API: nomes genéricos + placeholders — não herda Rafa & Kevin
            window.SITE_CONFIG = {
                ...(window.SITE_CONFIG || {}),
                nomeNoiva: "Noiva",
                nomeNoivo: "Noivo",
                nomeCurto: "Nosso casamento",
                fotoHeroUrl: "",
                fotoSecundariaUrl: "",
                fotoLocalUrl: "",
                fotoLocalFestaUrl: "",
                fotoRodapeUrl: "",
                fotosCarrossel: []
            };
            aplicarConfigDoSite();
            document.documentElement.classList.add("site-config-erro");
        }
    });
} else {
    aplicarConfigDoSite();
    carregarConfigRemota();
}

/* Laterais decorativas: altura = documento inteiro (rola com o site) */
function ajustarAlturaLaterais() {
    const camada = document.querySelector(".laterais-decor");
    if (!camada) return;
    const altura = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
        window.innerHeight
    );
    camada.style.height = altura + "px";
    camada.style.bottom = "auto";
}

window.addEventListener("load", ajustarAlturaLaterais);
window.addEventListener("resize", ajustarAlturaLaterais);

/* =======================================================
   TOAST (substitui alert)
   ======================================================= */
function toast(mensagem, tipo = "info") {
    let container = document.getElementById("toast-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "toast-container";
        document.body.appendChild(container);
    }

    const el = document.createElement("div");
    el.className = `toast toast-${tipo}`;
    el.textContent = mensagem;
    container.appendChild(el);

    requestAnimationFrame(() => el.classList.add("visivel"));

    setTimeout(() => {
        el.classList.remove("visivel");
        setTimeout(() => el.remove(), 300);
    }, 3200);
}

/* Mantém a barra do Chrome/Android branca ao rolar (não herda verde/bege da página) */
(function fixarBarraNavegadorBranca() {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
        meta = document.createElement("meta");
        meta.name = "theme-color";
        document.head.appendChild(meta);
    }

    const branco = "#ffffff";

    function aplicar() {
        meta.setAttribute("content", branco);
    }

    aplicar();
    window.addEventListener("scroll", aplicar, { passive: true });
    window.addEventListener("resize", aplicar, { passive: true });
    document.addEventListener("visibilitychange", aplicar);
})();

/** Blessings tem trecho específico; outras músicas tocam do início. */
function configMusicaAtual() {
    const el = document.getElementById("musica");
    if (!el) return { inicio: 0, loopEm: 0 };
    const src = (el.querySelector("source")?.getAttribute("src")
        || el.currentSrc
        || window.SITE_CONFIG?.musicaUrl
        || "").toLowerCase();
    const isBlessings = src.includes("blessings");
    return {
        inicio: isBlessings ? 70 : 0,
        loopEm: isBlessings ? 99 : 0
    };
}

function aplicarMusicaDoConfig() {
    const el = document.getElementById("musica");
    const url = window.SITE_CONFIG?.musicaUrl;
    if (!url || !el) return;
    const source = el.querySelector("source");
    const atual = source?.getAttribute("src") || "";
    if (atual === url) return;
    if (source) source.setAttribute("src", url);
    else {
        const s = document.createElement("source");
        s.src = url;
        s.type = "audio/mpeg";
        el.appendChild(s);
    }
    el.load();
}

const musica = document.getElementById("musica");
if (musica) {
    musica.volume = 0.4;
    musica.loop = false;
}

btnAbrirConvite.addEventListener("click", () => {
    aplicarMusicaDoConfig();
    const cfgMusica = configMusicaAtual();
    if (musica) {
        musica.currentTime = cfgMusica.inicio;
        musica.play();
    }

    // 🚀 GATILHO SILENCIOSO: Acorda a Render em segundo plano assim que entra no site!
    // Como não colocamos o ".then", o JS só faz a chamada e continua rodando o resto do site sem travar nada.
    fetch(`${API_BASE}/api/health`, {
        headers: apiHeaders()
    })
        .then(() => console.log("Servidor alertado com sucesso nos bastidores! ⏰"))
        .catch(() => console.log("Servidor já deve estar acordado ou processando."));

    hero.style.opacity = "0";

    setTimeout(() => {
        hero.style.display = "none";

        // mostra o site
        site.style.display = "block";
        ajustarAlturaLaterais();

        // pequeno delay pra ativar o fade in
        setTimeout(() => {
            site.style.opacity = "1";
        }, 50);

    }, 800); // tempo igual ao CSS
});

/* Feedback de aperto no selo (melhor no toque do celular) */
if (btnAbrirConvite) {
    const pressOn = () => btnAbrirConvite.classList.add("selo-pressionado");
    const pressOff = () => btnAbrirConvite.classList.remove("selo-pressionado");
    btnAbrirConvite.addEventListener("pointerdown", pressOn);
    btnAbrirConvite.addEventListener("pointerup", pressOff);
    btnAbrirConvite.addEventListener("pointercancel", pressOff);
    btnAbrirConvite.addEventListener("pointerleave", pressOff);
}

// EVENTO DE LOOP
if (musica) {
    musica.addEventListener("ended", () => {
        const cfgMusica = configMusicaAtual();
        musica.currentTime = cfgMusica.loopEm;
        musica.play();
    });
}

const versiculo = document.querySelector(".versiculo");
const indicadorScroll = document.getElementById("indicador-scroll");
let indicadorScrollOculto = false;

function ocultarIndicadorScroll() {
    if (indicadorScrollOculto || !indicadorScroll) return;
    indicadorScrollOculto = true;
    indicadorScroll.classList.add("oculto");
}

window.addEventListener("scroll", () => {

    if (window.scrollY > 40) {
        ocultarIndicadorScroll();
    }

    const posicao = versiculo.getBoundingClientRect().top; /* posição do elemento */
    const alturaTela = window.innerHeight; /* altura da tela */

    if (posicao < alturaTela - 50) { /* quando entra na tela */
        versiculo.classList.add("ativo"); /* ativa animação */
    }

}, { passive: true });

// Animação suave ao rolar até seções marcadas com .revelar-scroll
const elementosRevelar = document.querySelectorAll(".revelar-scroll");

if (elementosRevelar.length > 0) {
    const observadorScroll = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
            if (entrada.isIntersecting) {
                entrada.target.classList.add("visivel");
                observadorScroll.unobserve(entrada.target);
            }
        });
    }, { threshold: 0.15 });

    elementosRevelar.forEach((el) => observadorScroll.observe(el));
}

/** Carrossel "Nossos momentos": peek (central + laterais) + swipe, sem setas */
function iniciarCarrosselMomentos(opts = {}) {
    const root = document.getElementById("carrossel-momentos");
    if (!root) return;

    if (typeof root._carrosselCleanup === "function") {
        root._carrosselCleanup();
        root._carrosselCleanup = null;
    }

    const track = root.querySelector(".carrossel-track");
    const dotsWrap = root.querySelector(".carrossel-dots");
    const contadorEl = root.querySelector(".carrossel-contador") || document.getElementById("carrossel-contador");
    if (!track || !dotsWrap) return;

    let photos = [];
    try {
        const raw = root.dataset.fotos || "[]";
        photos = JSON.parse(raw).filter(Boolean);
    } catch (_) {
        photos = [];
    }

    if (opts.placeholder || photos.length === 0) {
        root.classList.add("is-solo", "is-peek");
        root.classList.remove("is-dragging");
        track.innerHTML = `
            <figure class="carrossel-card is-active">
                <div class="placeholder-foto placeholder-foto--carrossel">Suas fotos aqui</div>
            </figure>
        `;
        dotsWrap.innerHTML = "";
        if (contadorEl) contadorEl.textContent = "00 / 00";
        return;
    }

    photos.forEach((src) => {
        const img = new Image();
        img.src = src;
    });

    const wrap = (i) => ((i % photos.length) + photos.length) % photos.length;
    let index = 0;
    let busy = false;
    const intervaloMs = Number(root.dataset.intervalo) || 4200;
    const reduzirMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    root.classList.add("is-peek");
    root.classList.toggle("is-solo", photos.length < 2);

    function atualizarContador() {
        if (!contadorEl) return;
        const atual = String(index + 1).padStart(2, "0");
        const total = String(photos.length).padStart(2, "0");
        contadorEl.textContent = `${atual} / ${total}`;
    }

    function syncDots() {
        dotsWrap.innerHTML = "";
        if (photos.length < 2) return;
        photos.forEach((_, i) => {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = "carrossel-dot" + (i === index ? " ativo" : "");
            dot.setAttribute("role", "tab");
            dot.setAttribute("aria-label", `Foto ${i + 1}`);
            dot.addEventListener("click", () => {
                if (i === index || busy) return;
                index = i;
                syncCards({ animated: true });
                reiniciar();
            });
            dotsWrap.appendChild(dot);
        });
    }

    function setImg(el, photoIndex) {
        if (!el) return;
        el.dataset.i = String(photoIndex);
        let img = el.querySelector("img.carrossel-card-photo");
        if (!img) {
            el.innerHTML = `<img class="carrossel-card-photo" alt="" draggable="false" />`;
            img = el.querySelector("img");
        }
        const src = photos[photoIndex];
        if (img.getAttribute("src") !== src) img.src = src;
        img.alt = `Momento ${photoIndex + 1}`;
    }

    function clearInline(el) {
        if (!el) return;
        el.classList.remove("is-dragging");
        el.style.transform = "";
        el.style.opacity = "";
        el.style.zIndex = "";
        el.style.transition = "";
    }

    function clearAllInline() {
        track.querySelectorAll(".carrossel-card").forEach(clearInline);
    }

    function cardByRole(role) {
        return track.querySelector(`.carrossel-card.${role}`);
    }

    function syncCards({ animated = true } = {}) {
        const need = photos.length < 2 ? 1 : 3;
        while (track.querySelectorAll(".carrossel-card").length < need) {
            const fig = document.createElement("figure");
            fig.className = "carrossel-card";
            fig.innerHTML = `<img class="carrossel-card-photo" alt="" draggable="false" />`;
            track.appendChild(fig);
        }
        [...track.querySelectorAll(".carrossel-card")].slice(need).forEach((el) => el.remove());

        const cards = [...track.querySelectorAll(".carrossel-card")];
        if (!animated) {
            cards.forEach((el) => {
                el.style.transition = "none";
            });
        }

        clearAllInline();
        if (photos.length < 2) {
            cards[0].className = "carrossel-card is-active";
            setImg(cards[0], 0);
        } else {
            cards[0].className = "carrossel-card is-prev";
            cards[1].className = "carrossel-card is-active";
            cards[2].className = "carrossel-card is-next";
            setImg(cards[0], wrap(index - 1));
            setImg(cards[1], index);
            setImg(cards[2], wrap(index + 1));
        }

        if (!animated) {
            void track.offsetWidth;
            cards.forEach((el) => {
                el.style.transition = "";
            });
        }
        atualizarContador();
        syncDots();
    }

    function go(dir) {
        if (busy || photos.length < 2) return;
        busy = true;
        clearAllInline();

        const prevEl = cardByRole("is-prev");
        const activeEl = cardByRole("is-active");
        const nextEl = cardByRole("is-next");
        if (!prevEl || !activeEl || !nextEl) {
            index = wrap(index + dir);
            syncCards({ animated: true });
            busy = false;
            return;
        }

        if (dir > 0) {
            const incoming = wrap(index + 2);
            activeEl.className = "carrossel-card is-prev";
            nextEl.className = "carrossel-card is-active";
            prevEl.style.transition = "none";
            setImg(prevEl, incoming);
            prevEl.className = "carrossel-card is-exit-right";
            void prevEl.offsetWidth;
            prevEl.style.transition = "";
            prevEl.className = "carrossel-card is-next";
            track.appendChild(prevEl);
            index = wrap(index + 1);
        } else {
            const incoming = wrap(index - 2);
            activeEl.className = "carrossel-card is-next";
            prevEl.className = "carrossel-card is-active";
            nextEl.style.transition = "none";
            setImg(nextEl, incoming);
            nextEl.className = "carrossel-card is-exit-left";
            void nextEl.offsetWidth;
            nextEl.style.transition = "";
            nextEl.className = "carrossel-card is-prev";
            track.insertBefore(nextEl, track.firstChild);
            index = wrap(index - 1);
        }

        atualizarContador();
        syncDots();
        window.setTimeout(() => {
            busy = false;
        }, 420);
    }

    let timer = null;
    function parar() {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
    }
    function reiniciar() {
        parar();
        if (reduzirMotion || photos.length < 2) return;
        timer = setInterval(() => go(1), intervaloMs);
    }

    function bindDrag() {
        if (photos.length < 2) return;

        let startX = 0;
        let startY = 0;
        let dx = 0;
        let dragging = false;
        let axis = null;
        let pointerId = null;
        let captured = false;

        const clearListeners = () => {
            window.removeEventListener("pointermove", onProbe);
            window.removeEventListener("pointermove", onDrag);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
        };

        const onProbe = (e) => {
            if (!dragging || e.pointerId !== pointerId) return;
            dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;

            if (Math.abs(dy) >= Math.abs(dx) * 0.75) {
                axis = "y";
                dragging = false;
                clearListeners();
                clearAllInline();
                root.classList.remove("is-dragging");
                return;
            }

            axis = "x";
            window.removeEventListener("pointermove", onProbe);
            if (!captured) {
                try {
                    root.setPointerCapture?.(pointerId);
                    captured = true;
                } catch (_) {}
            }
            window.addEventListener("pointermove", onDrag, { passive: false });
            onDrag(e);
        };

        const onDrag = (e) => {
            if (!dragging || axis !== "x" || e.pointerId !== pointerId) return;
            dx = e.clientX - startX;
            e.preventDefault();
            root.classList.add("is-dragging");
            parar();

            const active = cardByRole("is-active");
            const prev = cardByRole("is-prev");
            const next = cardByRole("is-next");
            if (!active) return;

            // Centro sempre na frente no arraste; a lateral só “vira” meio no go()
            active.classList.add("is-dragging");
            active.style.transform = `translateX(${dx}px) scale(1)`;
            active.style.zIndex = "6";
            active.style.opacity = "1";

            const travel = Math.max(140, root.clientWidth * 0.38);
            if (dx < 0 && next) {
                const p = Math.min(1, -dx / travel);
                next.classList.add("is-dragging");
                next.style.transform = `translateX(${38 * (1 - p)}%) scale(${0.84 + 0.16 * p})`;
                next.style.opacity = String(0.72 + 0.28 * p);
                next.style.zIndex = p > 0.2 ? "4" : "2";
                if (prev) {
                    prev.classList.add("is-dragging");
                    prev.style.transform = `translateX(${-38 - p * 24}%) scale(${0.84 - 0.06 * p})`;
                    prev.style.opacity = String(0.72 * (1 - p * 0.55));
                    prev.style.zIndex = "2";
                }
            } else if (dx > 0 && prev) {
                const p = Math.min(1, dx / travel);
                prev.classList.add("is-dragging");
                prev.style.transform = `translateX(${-38 * (1 - p)}%) scale(${0.84 + 0.16 * p})`;
                prev.style.opacity = String(0.72 + 0.28 * p);
                prev.style.zIndex = p > 0.2 ? "4" : "2";
                if (next) {
                    next.classList.add("is-dragging");
                    next.style.transform = `translateX(${38 + p * 24}%) scale(${0.84 - 0.06 * p})`;
                    next.style.opacity = String(0.72 * (1 - p * 0.55));
                    next.style.zIndex = "2";
                }
            } else {
                if (prev) {
                    prev.classList.add("is-dragging");
                    prev.style.transform = "translateX(-38%) scale(0.84)";
                    prev.style.opacity = "0.72";
                    prev.style.zIndex = "2";
                }
                if (next) {
                    next.classList.add("is-dragging");
                    next.style.transform = "translateX(38%) scale(0.84)";
                    next.style.opacity = "0.72";
                    next.style.zIndex = "2";
                }
            }
        };

        const onUp = (e) => {
            if (e.pointerId !== pointerId) return;
            clearListeners();
            root.classList.remove("is-dragging");
            if (captured) {
                try {
                    root.releasePointerCapture?.(pointerId);
                } catch (_) {}
            }
            const shouldFlip = axis === "x" && Math.abs(dx) > 56;
            clearAllInline();
            if (shouldFlip) go(dx < 0 ? 1 : -1);
            dragging = false;
            axis = null;
            pointerId = null;
            captured = false;
            reiniciar();
        };

        const onDown = (e) => {
            if (busy || e.button != null && e.button !== 0) return;
            dragging = true;
            axis = null;
            pointerId = e.pointerId;
            captured = false;
            startX = e.clientX;
            startY = e.clientY;
            dx = 0;
            window.addEventListener("pointermove", onProbe, { passive: true });
            window.addEventListener("pointerup", onUp, { passive: true });
            window.addEventListener("pointercancel", onUp, { passive: true });
        };

        root.addEventListener("pointerdown", onDown);
        root._carrosselDragOff = () => {
            root.removeEventListener("pointerdown", onDown);
            clearListeners();
        };
    }

    syncCards({ animated: false });
    bindDrag();

    const observador = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
            if (entrada.isIntersecting) reiniciar();
            else parar();
        });
    }, { threshold: 0.35 });
    observador.observe(root);
    reiniciar();

    root._carrosselCleanup = () => {
        parar();
        observador.disconnect();
        if (typeof root._carrosselDragOff === "function") root._carrosselDragOff();
        dotsWrap.innerHTML = "";
        root.classList.remove("is-dragging");
    };
}

iniciarCarrosselMomentos();

const DURACAO_MODAL_MS = 280;

function abrirModal(modalEl) {
    if (!modalEl) return;
    modalEl.style.display = "flex";
    requestAnimationFrame(() => modalEl.classList.add("modal-aberto"));
}

function fecharModal(modalEl) {
    if (!modalEl) return;
    if (!modalEl.classList.contains("modal-aberto")) {
        modalEl.style.display = "none";
        return;
    }
    modalEl.classList.remove("modal-aberto");
    window.setTimeout(() => {
        if (!modalEl.classList.contains("modal-aberto")) {
            modalEl.style.display = "none";
        }
    }, DURACAO_MODAL_MS);
}

function locaisSeparados() {
    const c = window.SITE_CONFIG || {};
    if (c.mesmoLocal !== false) return false;
    const festaHref = document.getElementById("cfg-maps-festa")?.getAttribute("href") || c.mapsUrlFesta || "";
    return !!(festaHref && festaHref !== "#");
}

function abrirEscolhaMapa(evento) {
    if (!locaisSeparados()) return;
    evento.preventDefault();
    abrirModal(document.getElementById("modal-mapas"));
}

document.querySelectorAll(".js-abrir-mapa").forEach((el) => {
    el.addEventListener("click", abrirEscolhaMapa);
});

const modalMapas = document.getElementById("modal-mapas");
document.getElementById("fechar-modal-mapas")?.addEventListener("click", () => fecharModal(modalMapas));
modalMapas?.addEventListener("click", (evento) => {
    if (evento.target === modalMapas) fecharModal(modalMapas);
});
modalMapas?.querySelectorAll(".mapa-escolha").forEach((a) => {
    a.addEventListener("click", () => fecharModal(modalMapas));
});

function atualizarContador() {
    const dataIso = window.SITE_CONFIG?.dataCasamento || "2027-04-24";
    const dataCasamento = new Date(dataIso + "T00:00:00").getTime();
    const agora = new Date().getTime();
    const diferenca = dataCasamento - agora;



    // Cálculos de tempo
    const dias = Math.floor(diferenca / (1000 * 60 * 60 * 24));
    const horas = Math.floor((diferenca % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutos = Math.floor((diferenca % (1000 * 60 * 60)) / (1000 * 60));
    const segundos = Math.floor((diferenca % (1000 * 60)) / 1000);

    // Exibindo no HTML (Garante os dois dígitos "00")
    document.getElementById("dias").innerText = dias < 10 ? "0" + dias : dias;
    document.getElementById("horas").innerText = horas < 10 ? "0" + horas : horas;
    document.getElementById("minutos").innerText = minutos < 10 ? "0" + minutos : minutos;
    document.getElementById("segundos").innerText = segundos < 10 ? "0" + segundos : segundos;

    // Se o tempo acabar
    if (diferenca < 0) {
        clearInterval(intervalo);
        document.querySelector(".regressiva").innerHTML = "<p>É hoje! ✨</p>";
    }
}

// Atualiza a cada 1 segundo
const intervalo = setInterval(atualizarContador, 1000);
atualizarContador();

/* =======================================================
   LÓGICA DO MODAL DE CONFIRMAÇÃO DE PRESENÇA
   ======================================================= */

const botaoPresenca = document.getElementById("btn-presenca");
const modalPresenca = document.getElementById("modal-presenca");
const botaoFechar = document.getElementById("fechar-modal");
const formulario = document.getElementById("form-presenca");
const subtituloPresenca = document.getElementById("subtitulo-presenca");
const fluxoPresencaBloqueado = document.getElementById("fluxo-presenca-bloqueado");
const fluxoPresencaLivre = document.getElementById("fluxo-presenca-livre");
const passoEscolherFamilia = document.getElementById("passo-escolher-familia");
const passoMembrosFamilia = document.getElementById("passo-membros-familia");
const loadingFamiliasPresenca = document.getElementById("loading-familias-presenca");
const listaFamiliasConvidadas = document.getElementById("lista-familias-convidadas");
const avisoFamiliasVazio = document.getElementById("aviso-familias-vazio");
const buscaFamilia = document.getElementById("busca-familia");
const btnVoltarFamilias = document.getElementById("btn-voltar-familias");
const nomeFamiliaSelecionada = document.getElementById("nome-familia-selecionada");
const listaMembrosFamilia = document.getElementById("lista-membros-familia");
const btnEnviarFamiliaBloqueada = document.getElementById("btn-enviar-familia-bloqueada");
const btnTextoBloqueada = document.getElementById("btn-texto-bloqueada");
const spinnerBloqueada = document.getElementById("spinner-bloqueada");

let familiasConvidadasCache = [];
let modoPresencaBloqueado = false;
let familiaSelecionadaId = null;
let membrosFamiliaSelecionada = [];

function normalizarBusca(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

botaoPresenca.addEventListener("click", () => {
    atualizarPrazoConfirmacao(window.SITE_CONFIG);
    prepararModalPresencaCarregando();
    abrirModal(modalPresenca);
    iniciarFluxoPresenca();
});

botaoFechar.addEventListener("click", () => {
    fecharModal(modalPresenca);
});

window.addEventListener("click", (evento) => {
    if (evento.target === modalPresenca) {
        fecharModal(modalPresenca);
    }
});

function prepararModalPresencaCarregando() {
    // Evita flash do formulário antigo (nomes avulsos) enquanto a API responde.
    fluxoPresencaLivre?.classList.add("escondido");
    fluxoPresencaBloqueado?.classList.remove("escondido");
    passoEscolherFamilia?.classList.add("escondido");
    passoMembrosFamilia?.classList.add("escondido");
    loadingFamiliasPresenca?.classList.remove("escondido");
    if (subtituloPresenca) {
        subtituloPresenca.textContent = "Selecione sua família na lista!";
    }
    if (buscaFamilia) buscaFamilia.value = "";
    familiaSelecionadaId = null;
    membrosFamiliaSelecionada = [];
}

async function iniciarFluxoPresenca() {
    prepararModalPresencaCarregando();
    try {
        const res = await fetch(`${API_BASE}/api/presenca/familias`, {
            headers: apiHeaders({ Accept: "application/json" })
        });
        const corpo = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(typeof corpo === "string" ? corpo : corpo.message || "Erro ao carregar famílias");
        familiasConvidadasCache = Array.isArray(corpo.familias) ? corpo.familias : [];
        modoPresencaBloqueado = !!corpo.modoBloqueado && familiasConvidadasCache.length > 0;
    } catch (_) {
        modoPresencaBloqueado = false;
        familiasConvidadasCache = [];
    }

    loadingFamiliasPresenca?.classList.add("escondido");

    if (modoPresencaBloqueado) {
        fluxoPresencaBloqueado?.classList.remove("escondido");
        fluxoPresencaLivre?.classList.add("escondido");
        if (subtituloPresenca) {
            subtituloPresenca.textContent = "Selecione sua família na lista!";
        }
        mostrarPassoEscolherFamilia();
        renderizarListaFamilias();
        buscaFamilia?.focus();
    } else {
        fluxoPresencaBloqueado?.classList.add("escondido");
        fluxoPresencaLivre?.classList.remove("escondido");
        if (subtituloPresenca) {
            subtituloPresenca.textContent = "Será uma honra ter você conosco!";
        }
        atualizarInterfaceLista();
    }
}

function mostrarPassoEscolherFamilia() {
    loadingFamiliasPresenca?.classList.add("escondido");
    passoEscolherFamilia?.classList.remove("escondido");
    passoMembrosFamilia?.classList.add("escondido");
    familiaSelecionadaId = null;
    membrosFamiliaSelecionada = [];
}

function ordenarFamiliasAlfabetico(lista) {
    const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
    return [...lista].sort((a, b) => collator.compare(String(a.nome || ""), String(b.nome || "")));
}

function familiaCorrespondeBusca(familia, filtroNorm) {
    if (!filtroNorm) return true;
    const nomeFam = normalizarBusca(familia.nome);
    if (nomeFam.includes(filtroNorm)) return true;
    // também busca nos nomes “soltos” do rótulo (ex.: patricia em “Casal Juninho e Patrícia”)
    return nomeFam.split(/\s+/).some(parte => parte.includes(filtroNorm) || filtroNorm.includes(parte));
}

function renderizarListaFamilias() {
    if (!listaFamiliasConvidadas) return;
    const filtroNorm = normalizarBusca(buscaFamilia?.value || "");
    const filtradas = ordenarFamiliasAlfabetico(
        familiasConvidadasCache.filter(f => familiaCorrespondeBusca(f, filtroNorm))
    );

    listaFamiliasConvidadas.innerHTML = "";
    if (!filtradas.length) {
        avisoFamiliasVazio?.classList.remove("escondido");
        return;
    }
    avisoFamiliasVazio?.classList.add("escondido");

    filtradas.forEach(familia => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-familia-item" + (familia.jaRespondida ? " ja-respondida" : "");
        btn.disabled = !!familia.jaRespondida;
        const nome = document.createElement("span");
        nome.className = "nome-familia-item";
        nome.textContent = familia.nome;
        btn.appendChild(nome);
        if (familia.jaRespondida) {
            const badge = document.createElement("small");
            badge.textContent = "Já confirmou";
            btn.appendChild(badge);
        }
        btn.addEventListener("click", () => selecionarFamiliaConvidada(familia.id));
        li.appendChild(btn);
        listaFamiliasConvidadas.appendChild(li);
    });
}

buscaFamilia?.addEventListener("input", renderizarListaFamilias);

btnVoltarFamilias?.addEventListener("click", () => {
    mostrarPassoEscolherFamilia();
    renderizarListaFamilias();
});

async function selecionarFamiliaConvidada(familiaId) {
    try {
        const res = await fetch(`${API_BASE}/api/presenca/familias/${familiaId}`, {
            headers: apiHeaders({ Accept: "application/json" })
        });
        const corpo = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(typeof corpo === "string" ? corpo : corpo.message || "Família não encontrada");
        }
        if (corpo.jaRespondida) {
            toast("Esta família já confirmou a presença.", "info");
            iniciarFluxoPresenca();
            return;
        }

        familiaSelecionadaId = Number(corpo.id);
        membrosFamiliaSelecionada = (corpo.membros || []).map(m => ({
            membroId: Number(m.id),
            nome: m.nome,
            idade: m.idade,
            confirmado: true
        }));

        if (nomeFamiliaSelecionada) nomeFamiliaSelecionada.textContent = corpo.nome || "";
        passoEscolherFamilia?.classList.add("escondido");
        passoMembrosFamilia?.classList.remove("escondido");
        renderizarMembrosFamiliaBloqueada();
    } catch (erro) {
        toast(erro.message || "Não foi possível abrir a família.", "erro");
    }
}

function renderizarMembrosFamiliaBloqueada() {
    if (!listaMembrosFamilia) return;
    listaMembrosFamilia.innerHTML = "";

    if (!membrosFamiliaSelecionada.length) {
        listaMembrosFamilia.innerHTML = `<p class="lista-vazia-aviso">Esta família ainda não tem nomes cadastrados.</p>`;
        if (btnEnviarFamiliaBloqueada) btnEnviarFamiliaBloqueada.disabled = true;
        return;
    }

    if (btnEnviarFamiliaBloqueada) btnEnviarFamiliaBloqueada.disabled = false;

    membrosFamiliaSelecionada.forEach((membro, index) => {
        const li = document.createElement("li");
        if (!membro.confirmado) li.classList.add("membro-nao-vai");

        const span = document.createElement("span");
        const strong = document.createElement("strong");
        strong.textContent = membro.nome;
        span.append(strong);
        const idadeTxt = membro.idade != null ? ` (${membro.idade} anos)` : "";
        span.append(document.createTextNode(
            `${idadeTxt} — ${membro.confirmado ? "Vai" : "Não vai"}`
        ));

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-remover-membro";
        btn.setAttribute("aria-label", membro.confirmado ? "Marcar que não vai" : "Marcar que vai");
        btn.textContent = membro.confirmado ? "×" : "↩";
        btn.title = membro.confirmado ? "Não vai" : "Voltar a confirmar";
        btn.addEventListener("click", () => {
            membrosFamiliaSelecionada[index].confirmado = !membrosFamiliaSelecionada[index].confirmado;
            renderizarMembrosFamiliaBloqueada();
        });

        li.append(span, btn);
        listaMembrosFamilia.appendChild(li);
    });
}

btnEnviarFamiliaBloqueada?.addEventListener("click", () => {
    if (!familiaSelecionadaId || !membrosFamiliaSelecionada.length) {
        toast("Selecione sua família para confirmar.", "erro");
        return;
    }

    spinnerBloqueada?.classList.remove("escondido");
    if (btnTextoBloqueada) btnTextoBloqueada.textContent = "Confirmando...";
    btnEnviarFamiliaBloqueada.disabled = true;

    const payload = {
        familiaId: familiaSelecionadaId,
        membros: membrosFamiliaSelecionada.map(m => ({
            membroId: m.membroId,
            confirmado: !!m.confirmado
        }))
    };

    fetch(`${API_BASE}/api/presenca/confirmar-familia`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload)
    })
        .then(async resposta => {
            const corpo = await resposta.json().catch(() => ({}));
            if (!resposta.ok) {
                const msg = typeof corpo === "string" ? corpo : corpo.message || "Erro ao confirmar presença";
                throw new Error(msg);
            }
            toast((corpo && corpo.mensagem) || "Presença confirmada com sucesso! Muito obrigado. ✨", "sucesso");
            fecharModal(modalPresenca);
        })
        .catch(erro => {
            toast(erro.message || "Não foi possível confirmar. Tente novamente.", "erro");
        })
        .finally(() => {
            spinnerBloqueada?.classList.add("escondido");
            if (btnTextoBloqueada) btnTextoBloqueada.textContent = "Confirmar presença";
            btnEnviarFamiliaBloqueada.disabled = membrosFamiliaSelecionada.length === 0;
        });
});

/* --- Modo livre (legado) --- */
const btnAdicionarMembro = document.getElementById("btn-adicionar-membro");
const btnEnviarFamilia = document.getElementById("btn-enviar-familia");
const listaFamiliaVisual = document.getElementById("lista-familia-visual");
const campoNome = document.getElementById("nome-convidado");
const campoIdade = document.getElementById("idade-convidado");
let listaFamilia = [];

function atualizarInterfaceLista() {
    if (!listaFamiliaVisual || !btnEnviarFamilia) return;
    listaFamiliaVisual.innerHTML = "";

    if (listaFamilia.length === 0) {
        listaFamiliaVisual.innerHTML = `<p class="lista-vazia-aviso">Nenhum membro adicionado ainda</p>`;
        btnEnviarFamilia.disabled = true;
        return;
    }

    btnEnviarFamilia.disabled = false;

    listaFamilia.forEach((membro, index) => {
        const li = document.createElement("li");
        const span = document.createElement("span");
        const strong = document.createElement("strong");
        strong.textContent = membro.nomeConvidado;
        span.append(strong);
        span.append(document.createTextNode(
            ` (${membro.idade} anos) - ${membro.confirmado ? "Confirmado" : "Não vai"}`
        ));
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-remover-membro";
        btn.setAttribute("aria-label", "Remover");
        btn.textContent = "×";
        btn.addEventListener("click", () => window.removerMembroDaLista(index));
        li.append(span, btn);
        listaFamiliaVisual.appendChild(li);
    });
}

btnAdicionarMembro?.addEventListener("click", () => {
    if (!campoNome.value || !campoIdade.value) {
        toast("Preencha o Nome e a Idade antes de adicionar.", "erro");
        return;
    }

    const radioStatus = document.querySelector('input[name="status-presenca"]:checked').value;
    const estaConfirmado = radioStatus === "sim";

    listaFamilia.push({
        nomeConvidado: campoNome.value,
        idade: parseInt(campoIdade.value),
        confirmado: estaConfirmado
    });
    atualizarInterfaceLista();

    campoNome.value = "";
    campoIdade.value = "";
    document.querySelector('input[name="status-presenca"][value="sim"]').checked = true;
});

window.removerMembroDaLista = function (index) {
    listaFamilia.splice(index, 1);
    atualizarInterfaceLista();
};

btnEnviarFamilia?.addEventListener("click", () => {
    const spinner = document.getElementById("spinner");
    const btnTexto = document.getElementById("btn-texto");

    spinner?.classList.remove("escondido");
    if (btnTexto) btnTexto.innerText = "Confirmando presença, aguarde...";
    btnEnviarFamilia.disabled = true;

    fetch(`${API_BASE}/api/presenca/confirmar-familia`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(listaFamilia)
    })
        .then(async resposta => {
            if (resposta.ok) {
                toast("Presença confirmada com sucesso! Muito obrigado. ✨", "sucesso");
                listaFamilia = [];
                atualizarInterfaceLista();
                fecharModal(modalPresenca);
            } else {
                const corpo = await resposta.json().catch(() => ({}));
                const msg = typeof corpo === "string" ? corpo : corpo.message || "Ops! Erro ao enviar os dados.";
                toast(msg, "erro");
            }
        })
        .catch(() => {
            toast("Não foi possível conectar ao servidor. Tente novamente em instantes.", "erro");
        })
        .finally(() => {
            spinner?.classList.add("escondido");
            if (btnTexto) btnTexto.innerText = "Confirmar Pessoa(s)!";
            btnEnviarFamilia.disabled = listaFamilia.length === 0;
        });
});

/* =======================================================
   LÓGICA DO MODAL DE PRESENTES
   ======================================================= */

const botaoPresentes = document.getElementById("btn-presentes");
const modalPresentes = document.getElementById("modal-presentes");
const botaoFecharPresentes = document.getElementById("fechar-modal-presentes");
const listaPresentes = document.getElementById("lista-presentes");
const loadingPresentes = document.getElementById("loading-presentes");
const painelCarrinho = document.getElementById("painel-carrinho");
const listaCarrinho = document.getElementById("lista-carrinho");
const totalCarrinhoEl = document.getElementById("total-carrinho");
const campoNomeComprador = document.getElementById("nome-comprador");
const btnLimparCarrinho = document.getElementById("btn-limpar-carrinho");
const btnFinalizarCarrinho = document.getElementById("btn-finalizar-carrinho");
const spinnerCompra = document.getElementById("spinner-compra");
const textoFinalizarCarrinho = document.getElementById("texto-finalizar-carrinho");
const btnPagarCartao = document.getElementById("btn-pagar-cartao");
const spinnerCartao = document.getElementById("spinner-cartao");
const textoPagarCartao = document.getElementById("texto-pagar-cartao");
const dicaCartaoPresente = document.getElementById("dica-cartao-presente");
const painelPix = document.getElementById("painel-pix");
const totalPixEl = document.getElementById("total-pix");
const canvasQrPix = document.getElementById("qrcode-pix");
const campoPixCopiaCola = document.getElementById("pix-copia-cola");
const btnCopiarPix = document.getElementById("btn-copiar-pix");
const btnVoltarCarrinho = document.getElementById("btn-voltar-carrinho");
const btnConfirmarPagamento = document.getElementById("btn-confirmar-pagamento");
const spinnerPagamento = document.getElementById("spinner-pagamento");
const textoConfirmarPagamento = document.getElementById("texto-confirmar-pagamento");

let presentesCache = [];
let carrinho = [];
const quantidadesSelecionadas = {};

function urlImagem(caminho, tamanho = "card") {
    if (!caminho) return "imagens/flor-central2.png";
    if (caminho.startsWith("http://") || caminho.startsWith("https://")) {
        if (caminho.includes("res.cloudinary.com") && caminho.includes("/image/upload/") && !caminho.includes("/image/upload/w_")) {
            const transform = tamanho === "admin"
                ? "w_480,h_264,c_fill,q_auto:good,f_auto"
                : "w_320,h_320,c_fill,q_auto:good,f_auto";
            return caminho.replace("/image/upload/", `/image/upload/${transform}/`);
        }
        return caminho;
    }
    return `${API_BASE}${caminho}`;
}

function formatarValor(valor) {
    const numero = Number(valor);
    if (Number.isNaN(numero)) return "R$ 0,00";
    return numero.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function cotasDisponiveis(presente) {
    if (presente.comprado && (!presente.cotasVendidas || presente.cotasVendidas === 0)) {
        return 0;
    }
    const total = presente.cotasTotal || 1;
    const vendidas = presente.cotasVendidas || 0;
    return Math.max(0, total - vendidas);
}

function quantidadeNoCarrinho(presenteId) {
    const item = carrinho.find(i => i.presenteId === presenteId);
    return item ? item.quantidade : 0;
}

function limparCarrinho() {
    carrinho = [];
    esconderPainelPix();
    atualizarPainelCarrinho();
    renderizarPresentes(presentesCache);
}

function esconderPainelPix() {
    painelPix.classList.add("escondido");
    painelCarrinho.classList.remove("escondido");
    campoPixCopiaCola.value = "";
    const ctx = canvasQrPix.getContext("2d");
    ctx.clearRect(0, 0, canvasQrPix.width, canvasQrPix.height);
}

function montarItensCarrinho() {
    return carrinho.map(item => ({
        presenteId: item.presenteId,
        quantidade: item.quantidade
    }));
}

function exibirPainelPix(dadosPix) {
    painelCarrinho.classList.add("escondido");
    painelPix.classList.remove("escondido");
    totalPixEl.textContent = formatarValor(dadosPix.total);
    campoPixCopiaCola.value = dadosPix.pixCopiaCola;

    const ctx = canvasQrPix.getContext("2d");
    ctx.clearRect(0, 0, canvasQrPix.width, canvasQrPix.height);

    if (typeof QRCode === "undefined") {
        toast("QR Code indisponível. Use o código copia e cola abaixo.", "erro");
        painelPix.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
    }

    QRCode.toCanvas(canvasQrPix, dadosPix.pixCopiaCola, {
        width: 200,
        margin: 1,
        color: { dark: "#433f3f", light: "#ffffff" }
    }).catch(() => {
        toast("Não foi possível gerar o QR Code. Use o código copia e cola.", "erro");
    });

    painelPix.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function atualizarPainelCarrinho() {
    if (!carrinho.length) {
        painelCarrinho.classList.add("escondido");
        listaCarrinho.innerHTML = "";
        totalCarrinhoEl.textContent = formatarValor(0);
        return;
    }

    painelCarrinho.classList.remove("escondido");

    let total = 0;
    listaCarrinho.innerHTML = carrinho.map(item => {
        const subtotal = Number(item.valor) * item.quantidade;
        total += subtotal;
        return `
            <li class="item-carrinho">
                <div class="item-carrinho-info">
                    <span>${escapeHtml(item.nome)}</span>
                    <small>${item.quantidade} cota${item.quantidade > 1 ? "s" : ""} × ${formatarValor(item.valor)}</small>
                </div>
                <span>${formatarValor(subtotal)}</span>
                <button type="button" class="btn-remover-carrinho" data-id="${Number(item.presenteId)}" aria-label="Remover">×</button>
            </li>
        `;
    }).join("");

    totalCarrinhoEl.textContent = formatarValor(total);

    listaCarrinho.querySelectorAll(".btn-remover-carrinho").forEach(botao => {
        botao.addEventListener("click", () => {
            const id = Number(botao.dataset.id);
            carrinho = carrinho.filter(i => i.presenteId !== id);
            delete quantidadesSelecionadas[id];
            atualizarPainelCarrinho();
            renderizarPresentes(presentesCache);
        });
    });
}

function abrirModalPresentes() {
    abrirModal(modalPresentes);
    carregarPresentes();
}

function fecharModalPresentes() {
    fecharModal(modalPresentes);
    esconderPainelPix();
}

function renderizarPresentes(presentes) {
    loadingPresentes.style.display = "none";
    listaPresentes.innerHTML = "";
    presentesCache = presentes;

    if (!presentes.length) {
        listaPresentes.innerHTML = `<p class="aviso-presentes">Nenhum presente cadastrado ainda. Em breve!</p>`;
        return;
    }

    presentes.forEach(presente => {
        const disponiveis = cotasDisponiveis(presente);
        const noCarrinho = quantidadeNoCarrinho(presente.id);
        const restantes = disponiveis - noCarrinho;
        const esgotado = restantes <= 0;
        const qtd = quantidadesSelecionadas[presente.id] || 1;
        const qtdMax = Math.max(restantes, 1);

        if (!quantidadesSelecionadas[presente.id]) {
            quantidadesSelecionadas[presente.id] = 1;
        } else if (quantidadesSelecionadas[presente.id] > restantes && restantes > 0) {
            quantidadesSelecionadas[presente.id] = restantes;
        }

        const card = document.createElement("article");
        card.className = `card-presente${esgotado ? " comprado" : ""}`;
        card.dataset.id = presente.id;

        const cotasTotal = presente.cotasTotal || 1;
        const cotasVendidas = presente.cotasVendidas || 0;
        const infoCotas = esgotado
            ? `<span class="badge-comprado">${disponiveis === 0 && presente.comprado ? "Esgotado" : "No carrinho"}</span>`
            : `<p class="cotas-info">${disponiveis}/${cotasTotal} cotas livres</p>`;

        const nomeSafe = escapeHtml(presente.nome);
        const descSafe = escapeHtml(presente.descricao || "");
        const imgSafe = escapeHtml(safeUrl(urlImagem(presente.imagem), "imagens/flor-central2.png"));

        card.innerHTML = `
            <img src="${imgSafe}" alt="${nomeSafe}" onerror="this.src='imagens/flor-central2.png'">
            <div class="card-presente-corpo">
                ${infoCotas}
                <h4>${nomeSafe}</h4>
                <p class="descricao-presente">${descSafe}</p>
                <p class="valor-presente">${formatarValor(presente.valor)}<small style="font-size:10px;font-weight:400;color:#888"> / cota</small></p>
                <div class="controle-quantidade">
                    <button type="button" class="btn-qtd btn-menos" data-id="${presente.id}" ${esgotado ? "disabled" : ""}>−</button>
                    <span class="qtd-valor" data-id="${presente.id}">${Math.min(qtd, qtdMax)}</span>
                    <button type="button" class="btn-qtd btn-mais" data-id="${presente.id}" ${esgotado || qtd >= restantes ? "disabled" : ""}>+</button>
                </div>
                <button type="button" class="btn-presentear" data-id="${presente.id}" ${esgotado ? "disabled" : ""}>
                    ${esgotado ? "Indisponível" : "Presentear"}
                </button>
            </div>
        `;

        listaPresentes.appendChild(card);
    });

    listaPresentes.querySelectorAll(".btn-menos").forEach(botao => {
        botao.addEventListener("click", () => {
            const id = Number(botao.dataset.id);
            const atual = quantidadesSelecionadas[id] || 1;
            quantidadesSelecionadas[id] = Math.max(1, atual - 1);
            renderizarPresentes(presentesCache);
        });
    });

    listaPresentes.querySelectorAll(".btn-mais").forEach(botao => {
        botao.addEventListener("click", () => {
            const id = Number(botao.dataset.id);
            const presente = presentesCache.find(p => p.id === id);
            if (!presente) return;
            const max = cotasDisponiveis(presente) - quantidadeNoCarrinho(id);
            const atual = quantidadesSelecionadas[id] || 1;
            quantidadesSelecionadas[id] = Math.min(max, atual + 1);
            renderizarPresentes(presentesCache);
        });
    });

    listaPresentes.querySelectorAll(".btn-presentear:not(:disabled)").forEach(botao => {
        botao.addEventListener("click", () => {
            const id = Number(botao.dataset.id);
            const presente = presentesCache.find(p => p.id === id);
            if (!presente) return;

            const qtd = quantidadesSelecionadas[id] || 1;
            const max = cotasDisponiveis(presente) - quantidadeNoCarrinho(id);

            if (qtd > max) {
                toast(`Só restam ${max} cota(s) para "${presente.nome}".`, "erro");
                return;
            }

            const existente = carrinho.find(i => i.presenteId === id);
            if (existente) {
                existente.quantidade += qtd;
            } else {
                carrinho.push({
                    presenteId: id,
                    nome: presente.nome,
                    valor: presente.valor,
                    quantidade: qtd
                });
            }

            quantidadesSelecionadas[id] = 1;
            atualizarPainelCarrinho();
            renderizarPresentes(presentesCache);
            painelCarrinho.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
    });
}

function carregarPresentes() {
    loadingPresentes.style.display = "flex";
    listaPresentes.innerHTML = "";

    apiFetch("/api/presentes")
        .then(resposta => resposta.json())
        .then(renderizarPresentes)
        .catch(() => {
            loadingPresentes.style.display = "none";
            listaPresentes.innerHTML = `<p class="aviso-presentes">Não foi possível carregar os presentes. Aguarde alguns segundos e tente de novo — o servidor pode estar acordando.</p>`;
        });
}

botaoPresentes.addEventListener("click", abrirModalPresentes);
botaoFecharPresentes.addEventListener("click", fecharModalPresentes);

window.addEventListener("click", (evento) => {
    if (evento.target === modalPresentes) {
        fecharModalPresentes();
    }
});

btnLimparCarrinho.addEventListener("click", limparCarrinho);

btnFinalizarCarrinho.addEventListener("click", () => {
    if (!carrinho.length) {
        toast("Adicione pelo menos uma cota ao carrinho.", "erro");
        return;
    }

    const nome = campoNomeComprador.value.trim();
    if (!nome) {
        toast("Digite seu nome antes de pagar.", "erro");
        campoNomeComprador.focus();
        return;
    }

    spinnerCompra.classList.remove("escondido");
    textoFinalizarCarrinho.textContent = "Gerando PIX...";
    btnFinalizarCarrinho.disabled = true;

    fetch(`${API_BASE}/api/presentes/gerar-pix`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ nomeComprador: nome, itens: montarItensCarrinho() })
    })
        .then(async resposta => {
            const corpo = await resposta.json().catch(() => ({}));
            if (!resposta.ok) {
                const msg = typeof corpo === "string" ? corpo : corpo.message || "Erro ao gerar PIX";
                throw new Error(msg);
            }
            exibirPainelPix(corpo);
        })
        .catch(erro => {
            toast(erro.message || "Não foi possível gerar o PIX. Tente novamente.", "erro");
        })
        .finally(() => {
            spinnerCompra.classList.add("escondido");
            textoFinalizarCarrinho.textContent = "Pagar com PIX";
            btnFinalizarCarrinho.disabled = false;
        });
});

btnPagarCartao?.addEventListener("click", () => {
    if (!carrinho.length) {
        toast("Adicione pelo menos uma cota ao carrinho.", "erro");
        return;
    }
    const nome = campoNomeComprador.value.trim();
    if (!nome) {
        toast("Digite seu nome antes de pagar.", "erro");
        campoNomeComprador.focus();
        return;
    }

    spinnerCartao?.classList.remove("escondido");
    if (textoPagarCartao) textoPagarCartao.textContent = "Abrindo Mercado Pago...";
    btnPagarCartao.disabled = true;

    fetch(`${API_BASE}/api/presentes/checkout-cartao`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ nomeComprador: nome, itens: montarItensCarrinho() })
    })
        .then(async resposta => {
            const corpo = await resposta.json().catch(() => ({}));
            if (!resposta.ok) {
                const msg = typeof corpo === "string" ? corpo : corpo.message || "Erro ao iniciar cartão";
                throw new Error(msg);
            }
            if (!corpo.checkoutUrl) throw new Error("Link de pagamento não retornado.");
            sessionStorage.setItem("pedido_presente_id", String(corpo.pedidoId || ""));
            window.location.href = corpo.checkoutUrl;
        })
        .catch(erro => {
            toast(erro.message || "Não foi possível abrir o pagamento no cartão.", "erro");
        })
        .finally(() => {
            spinnerCartao?.classList.add("escondido");
            if (textoPagarCartao) textoPagarCartao.textContent = "Pagar com cartão";
            btnPagarCartao.disabled = false;
        });
});

/* Retorno do Mercado Pago após pagar presente no cartão */
(function confirmarPresentePagoSeRetorno() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("presente_pago") !== "1") return;
    const pedidoId = params.get("pedido") || sessionStorage.getItem("pedido_presente_id");
    const paymentId = params.get("payment_id") || params.get("collection_id");
    if (!pedidoId || !paymentId || paymentId === "null") {
        toast("Recebemos seu retorno. Se o pagamento foi aprovado, a cota será confirmada em instantes.", "info");
        return;
    }
    fetch(`${API_BASE}/api/presentes/confirmar-pagamento-mp`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ pedidoId: Number(pedidoId), paymentId: String(paymentId) })
    })
        .then(async res => {
            const corpo = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(typeof corpo === "string" ? corpo : corpo.message || "Falha ao confirmar");
            limparCarrinho();
            sessionStorage.removeItem("pedido_presente_id");
            toast(corpo.mensagem || "Presente confirmado! Obrigado 💚", "sucesso");
            if (typeof carregarPresentes === "function") carregarPresentes();
        })
        .catch(err => {
            toast(err.message || "Pagamento em processamento. Obrigado!", "info");
        });
})();

btnVoltarCarrinho.addEventListener("click", esconderPainelPix);

btnCopiarPix.addEventListener("click", async () => {
    const codigo = campoPixCopiaCola.value;
    if (!codigo) return;

    try {
        await navigator.clipboard.writeText(codigo);
        btnCopiarPix.textContent = "Código copiado!";
        toast("Código PIX copiado!", "sucesso");
        setTimeout(() => {
            btnCopiarPix.textContent = "Copiar código PIX";
        }, 2000);
    } catch {
        campoPixCopiaCola.select();
        document.execCommand("copy");
        toast("Código selecionado — use Ctrl+C ou Cmd+C para copiar.", "info");
    }
});

btnConfirmarPagamento.addEventListener("click", () => {
    if (!carrinho.length) return;

    const nome = campoNomeComprador.value.trim();
    if (!nome) {
        toast("Informe seu nome antes de confirmar.", "erro");
        return;
    }

    spinnerPagamento.classList.remove("escondido");
    textoConfirmarPagamento.textContent = "Confirmando...";
    btnConfirmarPagamento.disabled = true;

    fetch(`${API_BASE}/api/presentes/finalizar-carrinho`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ nomeComprador: nome, itens: montarItensCarrinho() })
    })
        .then(async resposta => {
            const corpo = await resposta.json().catch(() => ({}));
            if (!resposta.ok) {
                const msg = typeof corpo === "string" ? corpo : corpo.message || "Erro ao confirmar pagamento";
                throw new Error(msg);
            }
            const total = corpo.total != null ? formatarValor(corpo.total) : "";
            toast(corpo.mensagem || `Obrigado pelo carinho! Total: ${total} 💚`, "sucesso");
            carrinho = [];
            campoNomeComprador.value = "";
            Object.keys(quantidadesSelecionadas).forEach(k => delete quantidadesSelecionadas[k]);
            esconderPainelPix();
            atualizarPainelCarrinho();
            carregarPresentes();
        })
        .catch(erro => {
            toast(erro.message || "Não foi possível confirmar. Tente novamente.", "erro");
        })
        .finally(() => {
            spinnerPagamento.classList.add("escondido");
            textoConfirmarPagamento.textContent = "Já paguei — avisar o casal";
            btnConfirmarPagamento.disabled = false;
        });
});

/* =======================================================
   LÓGICA DO MODAL DE DRESS CODE
   ======================================================= */

const botaoDresscode = document.getElementById("btn-dresscode");
const modalDresscode = document.getElementById("modal-dresscode");
const botaoFecharDresscode = document.getElementById("fechar-modal-dresscode");

function abrirModalDresscode() {
    abrirModal(modalDresscode);
}

function fecharModalDresscode() {
    fecharModal(modalDresscode);
}

botaoDresscode.addEventListener("click", abrirModalDresscode);
botaoFecharDresscode.addEventListener("click", fecharModalDresscode);

window.addEventListener("click", (evento) => {
    if (evento.target === modalDresscode) {
        fecharModalDresscode();
    }
});

/* =======================================================
   MURAL DE RECADOS
   ======================================================= */
(function initRecados() {
    const listaEl = document.getElementById("lista-recados");
    const form = document.getElementById("form-recado");
    const campoNome = document.getElementById("recado-nome");
    const campoMsg = document.getElementById("recado-mensagem");
    const contador = document.getElementById("recado-contador");
    const btn = document.getElementById("btn-enviar-recado");
    const textoBtn = document.getElementById("texto-enviar-recado");
    const msgStatus = document.getElementById("msg-recado");
    if (!listaEl || !form) return;

    function atualizarContador() {
        if (!contador || !campoMsg) return;
        contador.textContent = `${campoMsg.value.length} / 280`;
    }

    function renderRecados(lista) {
        listaEl.innerHTML = "";
        if (!lista.length) {
            const p = document.createElement("p");
            p.className = "lista-recados-vazia";
            p.textContent = "Seja o primeiro a deixar um recado.";
            listaEl.appendChild(p);
            return;
        }
        lista.forEach((item) => {
            const li = document.createElement("li");
            li.className = "item-recado";

            const nomeEl = document.createElement("p");
            nomeEl.className = "recado-nome";
            nomeEl.textContent = item.nome || "Convidado";

            const textoEl = document.createElement("p");
            textoEl.className = "recado-texto";
            textoEl.textContent = item.mensagem || "";

            li.append(nomeEl, textoEl);
            listaEl.appendChild(li);
        });
    }

    async function carregarRecados() {
        try {
            const res = await fetch(`${API_BASE}/api/recados`, { headers: apiHeaders() });
            if (!res.ok) throw new Error("falha");
            const data = await res.json();
            renderRecados(Array.isArray(data) ? data : []);
        } catch {
            listaEl.innerHTML = "";
            const p = document.createElement("p");
            p.className = "lista-recados-vazia";
            p.textContent = "Os recados aparecem em instantes.";
            listaEl.appendChild(p);
        }
    }

    campoMsg?.addEventListener("input", atualizarContador);
    atualizarContador();
    carregarRecados();

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nome = (campoNome?.value || "").trim();
        const mensagem = (campoMsg?.value || "").trim();
        if (!nome || !mensagem) {
            if (msgStatus) {
                msgStatus.className = "msg-recado erro";
                msgStatus.textContent = "Preencha nome e mensagem.";
            }
            return;
        }
        if (btn) btn.disabled = true;
        if (textoBtn) textoBtn.textContent = "Enviando...";
        if (msgStatus) {
            msgStatus.className = "msg-recado";
            msgStatus.textContent = "";
        }
        try {
            const res = await fetch(`${API_BASE}/api/recados`, {
                method: "POST",
                headers: apiHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({ nome, mensagem })
            });
            const texto = await res.text();
            let data;
            try { data = JSON.parse(texto); } catch { data = texto; }
            if (!res.ok) {
                throw new Error(typeof data === "string" ? data : (data.message || "Não foi possível enviar."));
            }
            form.reset();
            atualizarContador();
            if (msgStatus) {
                msgStatus.className = "msg-recado ok";
                msgStatus.textContent = "Recado publicado. Obrigado!";
            }
            if (typeof toast === "function") toast("Recado enviado!", "sucesso");
            await carregarRecados();
        } catch (err) {
            if (msgStatus) {
                msgStatus.className = "msg-recado erro";
                msgStatus.textContent = err.message || "Falha ao enviar.";
            }
        } finally {
            if (btn) btn.disabled = false;
            if (textoBtn) textoBtn.textContent = "Enviar recado";
        }
    });
})();

(function initLinkPainel() {
    const link = document.getElementById("link-painel");
    if (!link) return;
    const token = localStorage.getItem("casamento_admin_token");
    if (token) {
        link.href = "admin/painel.html";
        link.textContent = "Abrir painel";
    }
})();
