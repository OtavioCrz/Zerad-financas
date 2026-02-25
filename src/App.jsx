import { useEffect, useMemo, useRef, useState } from "react";

const STORAGE_KEYS = {
  session: "zerad_session_v2"
};
const RAW_API_BASE = import.meta.env.VITE_API_URL || "/api";
const API_BASE = RAW_API_BASE.replace(/\/+$/, "");

const flow = [
  {
    step: "01",
    title: "Capture o movimento real",
    description:
      "Registre venda, custo e despesa com poucos toques, sem montar planilhas complexas."
  },
  {
    step: "02",
    title: "Zerad classifica por você",
    description:
      "Cada lançamento entra no lugar certo da DRE para manter leitura contábil profissional."
  },
  {
    step: "03",
    title: "Decida com contexto",
    description:
      "Margem, ponto de equilíbrio e lucro líquido aparecem com clareza para orientar ação."
  }
];

const benefits = [
  {
    title: "Saiba onde cortar sem prejudicar crescimento",
    description:
      "Visualize as despesas que comprimem sua margem e ajuste antes de perder ritmo."
  },
  {
    title: "Entenda o lucro por cliente ou fonte de renda",
    description:
      "Não basta faturar. O Zerad mostra quem realmente gera resultado na sua operação."
  },
  {
    title: "Antecipe risco de caixa",
    description:
      "Indicadores integrados avisam quando o mês está saindo do plano para você agir rápido."
  },
  {
    title: "Troque incerteza por controle",
    description:
      "Você para de operar por intuição e passa a decidir com dados objetivos e acionáveis."
  }
];

const indicators = [
  {
    label: "Margem de contribuição",
    value: 65.8,
    type: "percent",
    decimals: 1,
    note: "Acima da meta operacional de 60%"
  },
  {
    label: "Ponto de equilíbrio",
    value: 58300,
    type: "currency",
    decimals: 0,
    note: "14% acima da média histórica"
  },
  {
    label: "Caixa projetado em 90 dias",
    value: 74120,
    type: "currency",
    decimals: 0,
    note: "Fôlego para expansão com segurança"
  }
];

const testimonials = [
  {
    quote:
      "Antes eu olhava apenas saldo bancário. Hoje acompanho lucro real e margem toda semana.",
    author: "Camila M.",
    role: "Consultora autônoma"
  },
  {
    quote:
      "A DRE automática me mostrou onde eu estava girando dinheiro sem gerar riqueza.",
    author: "Rafael P.",
    role: "Empreendedor local"
  }
];

const seals = [
  "Criptografia ponta a ponta",
  "Backups diários automatizados",
  "Controle de acesso com autenticação segura"
];

const DRE_CATEGORY_OPTIONS = [
  { value: "receita_bruta", label: "Receita Bruta" },
  { value: "impostos", label: "Impostos" },
  { value: "custo_variavel", label: "Custo Variável" },
  { value: "despesas_administrativas", label: "Despesas Administrativas" },
  { value: "aluguel", label: "Aluguel" },
  { value: "mao_de_obra", label: "Mão de Obra" },
  { value: "outras_despesas", label: "Outras Despesas" }
];

const DRE_CATEGORY_LABEL = DRE_CATEGORY_OPTIONS.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 2
});
const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const BASE_URL = import.meta.env.BASE_URL || "/";
const BASE_PATH = BASE_URL === "/" ? "" : BASE_URL.replace(/\/$/, "");
const LOGO_SRC = `${BASE_URL}img/logo-zerad.png`;

function isGitHubPagesRuntime() {
  if (typeof window === "undefined") return false;
  return window.location.hostname.endsWith("github.io");
}

function getRoutePath() {
  if (typeof window === "undefined") return "/";

  const queryRoute = new URLSearchParams(window.location.search).get("route");
  if (queryRoute) {
    const normalizedQuery = queryRoute.replace(/^\/+/, "").replace(/\/+$/, "");
    return normalizedQuery ? `/${normalizedQuery}` : "/";
  }

  const pathname = window.location.pathname || "/";
  const relativePath =
    BASE_PATH && pathname.startsWith(BASE_PATH)
      ? pathname.slice(BASE_PATH.length) || "/"
      : pathname;
  const normalized = relativePath.replace(/\/+$/, "");
  return normalized || "/";
}

function getRouteUrl(route = "/") {
  const normalized = route.replace(/^\/+/, "").replace(/\/+$/, "");
  const query = normalized ? `?route=${encodeURIComponent(normalized)}` : "";
  return `${BASE_URL}${query}`;
}

function navigateToRoute(route = "/") {
  if (typeof window === "undefined") return;
  window.location.href = getRouteUrl(route);
}

function readJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function getStoredSession() {
  return readJson(STORAGE_KEYS.session, null);
}

function saveStoredSession(session) {
  writeJson(STORAGE_KEYS.session, session);
}

function clearStoredSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEYS.session);
}

function normalizeSessionPayload(session) {
  if (!session) return null;
  const token = String(session.token || "");
  const user = session.user || {};
  if (!token || !user?.id || !user?.email || !user?.name) return null;
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email
    }
  };
}

function createApiError(status, message) {
  const error = new Error(message || "Erro de comunicação com a API.");
  error.status = status;
  return error;
}

function isUnauthorizedApiError(error) {
  return Number(error?.status) === 401;
}

async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    token,
    headers: customHeaders = {}
  } = options;

  const headers = {
    ...customHeaders
  };

  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    const offlineMessage =
      isGitHubPagesRuntime() && API_BASE === "/api"
        ? "API indisponível. No GitHub Pages, publique o backend e configure VITE_API_URL."
        : "Erro de comunicação com a API.";
    throw createApiError(0, offlineMessage);
  }

  const rawText = await response.text();
  let payload = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const fallbackMessage =
      isGitHubPagesRuntime() && API_BASE === "/api"
        ? "API não publicada para este site. Configure VITE_API_URL com a URL da API."
        : "Erro de comunicação com a API.";
    const message = payload?.error || payload?.message || fallbackMessage;
    throw createApiError(response.status, message);
  }

  return payload;
}

function formatMetric(value, type, decimals = 0) {
  if (type === "currency") return currencyFormatter.format(value);
  if (type === "percent") return `${value.toFixed(decimals).replace(".", ",")}%`;
  return Math.round(value).toLocaleString("pt-BR");
}

function animateCounter(element, targetValue, type, decimals) {
  if (element.dataset.animated === "true") return;
  element.dataset.animated = "true";

  const durationMs = 1000;
  const startTime = performance.now();

  const frame = (time) => {
    const progress = Math.min((time - startTime) / durationMs, 1);
    const eased = 1 - (1 - progress) * (1 - progress);
    element.textContent = formatMetric(targetValue * eased, type, decimals);
    if (progress < 1) requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

function AnimatedHeadline({ text }) {
  return (
    <h1 className="hero-title">
      {text.split(" ").map((word, index) => (
        <span className="word-mask" key={`${word}-${index}`}>
          <span className="word" style={{ "--word-index": index }}>
            {word}&nbsp;
          </span>
        </span>
      ))}
    </h1>
  );
}

function LandingPage({ isLoggedIn }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.classList.add("js-ready");

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const revealTargets = root.querySelectorAll(
      ".reveal-up, .stagger-item, .metric-value, .progress-fill"
    );

    if (prefersReducedMotion) {
      root.classList.add("intro-visible");
      revealTargets.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    root.querySelectorAll(".metric-value").forEach((element) => {
      const type = element.dataset.type || "number";
      const decimals = Number(element.dataset.decimals || 0);
      element.textContent = formatMetric(0, type, decimals);
    });

    const introFrame = requestAnimationFrame(() => {
      root.classList.add("intro-visible");
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const target = entry.target;
          target.classList.add("is-visible");

          if (target.classList.contains("metric-value")) {
            animateCounter(
              target,
              Number(target.dataset.value || 0),
              target.dataset.type || "number",
              Number(target.dataset.decimals || 0)
            );
          }

          observer.unobserve(target);
        });
      },
      {
        threshold: 0.18,
        rootMargin: "0px 0px -8% 0px"
      }
    );

    revealTargets.forEach((element) => observer.observe(element));

    return () => {
      cancelAnimationFrame(introFrame);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="page" ref={rootRef}>
      <header className="site-header section intro-block" style={{ "--intro-delay": "40ms" }}>
        <a href={getRouteUrl("/")} className="brand">
          <img src={LOGO_SRC} alt="Zerad" className="brand-logo" />
          <span>Zerad</span>
        </a>

        <nav className="nav-links">
          <a href="#remap">Remap</a>
          <a href="#indicadores">Indicadores</a>
          <a href="#seguranca">Segurança</a>
        </nav>

        <a href={isLoggedIn ? getRouteUrl("/app") : getRouteUrl("/login")} className="btn btn-primary">
          {isLoggedIn ? "Acessar plataforma" : "Experimente Zerar Grátis"}
        </a>
      </header>

      <main>
        <section className="hero section" id="topo">
          <div className="hero-copy">
            <p className="eyebrow intro-block" style={{ "--intro-delay": "100ms" }}>
              A clareza que faltava no seu dinheiro
            </p>
            <AnimatedHeadline text="Domine suas finanças com precisão de DRE e simplicidade de app." />
            <p className="hero-subtitle intro-block" style={{ "--intro-delay": "240ms" }}>
              O Zerad traduz receitas e despesas em resultado real. Você para de apenas
              anotar movimentações e passa a enxergar lucro operacional, margem de
              contribuição e ponto de equilíbrio em minutos.
            </p>

            <div className="hero-actions intro-block" style={{ "--intro-delay": "320ms" }}>
              <a href={getRouteUrl("/login")} className="btn btn-primary">
                Experimente Zerar Grátis
              </a>
              <a href="#remap" className="btn btn-secondary">
                Ver remapeamento
              </a>
            </div>

            <div className="hero-kpis">
              <article className="kpi-chip intro-block" style={{ "--intro-delay": "390ms" }}>
                <strong>DRE automática</strong>
                <span>Estrutura profissional sem planilha</span>
              </article>
              <article className="kpi-chip intro-block" style={{ "--intro-delay": "460ms" }}>
                <strong>Margem por fonte</strong>
                <span>Entenda o que realmente gera riqueza</span>
              </article>
              <article className="kpi-chip intro-block" style={{ "--intro-delay": "530ms" }}>
                <strong>Controle de caixa</strong>
                <span>Ação antecipada para reduzir risco</span>
              </article>
            </div>
          </div>

          <div className="hero-dashboard-wrap">
            <article className="hero-dashboard intro-block" style={{ "--intro-delay": "300ms" }}>
              <div className="dashboard-head">
                <div>
                  <p className="caption">Resultado do mês</p>
                  <h3 className="positive">{formatMetric(18740, "currency")}</h3>
                </div>
                <span className="chip-up">+12,8%</span>
              </div>

              <div className="chart">
                <svg viewBox="0 0 420 180" aria-hidden="true" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="rgba(0,168,150,0.30)" />
                      <stop offset="100%" stopColor="rgba(0,168,150,0.02)" />
                    </linearGradient>
                  </defs>
                  <path
                    className="trend-area"
                    d="M0,156 C40,130 75,138 118,108 C146,89 173,96 201,70 C241,36 272,45 312,28 C344,16 377,14 420,8 L420,180 L0,180 Z"
                    fill="url(#trendFill)"
                  />
                  <path
                    className="trend-line"
                    d="M0,156 C40,130 75,138 118,108 C146,89 173,96 201,70 C241,36 272,45 312,28 C344,16 377,14 420,8"
                    fill="none"
                    stroke="#00A896"
                    strokeWidth="4"
                    strokeLinecap="round"
                    pathLength="1"
                  />
                </svg>
              </div>

              <div className="mini-dre">
                <h4>DRE simplificada</h4>
                <ul>
                  <li>
                    <span>Receita bruta</span>
                    <strong>{formatMetric(92400, "currency")}</strong>
                  </li>
                  <li>
                    <span>Custos variáveis</span>
                    <strong className="negative">- {formatMetric(31600, "currency")}</strong>
                  </li>
                  <li className="highlight">
                    <span>Margem de contribuição</span>
                    <strong>{formatMetric(60800, "currency")}</strong>
                  </li>
                  <li>
                    <span>Despesas fixas</span>
                    <strong className="negative">- {formatMetric(42060, "currency")}</strong>
                  </li>
                  <li className="result">
                    <span>Lucro líquido</span>
                    <strong className="positive">{formatMetric(18740, "currency")}</strong>
                  </li>
                </ul>
              </div>
            </article>

            <article className="floating-card card-margin intro-block" style={{ "--intro-delay": "430ms" }}>
              <p>Margem de contribuição</p>
              <strong>65,8%</strong>
            </article>

            <article className="floating-card card-break-even intro-block" style={{ "--intro-delay": "500ms" }}>
              <p>Ponto de equilíbrio</p>
              <strong>{formatMetric(58300, "currency")}</strong>
            </article>
          </div>
        </section>

        <section className="section remap reveal-up" id="remap">
          <div className="section-head">
            <p className="eyebrow">Remap financeiro Zerad</p>
            <h2>Uma leitura profissional para cada decisão de negócio</h2>
            <p>
              A plataforma pega movimentos opostos de receita e despesa, organiza na
              mesma lógica de uma DRE e transforma números dispersos em direção clara.
            </p>
          </div>

          <div className="flow-grid stagger-group">
            {flow.map((item, index) => (
              <article
                className="flow-card stagger-item"
                key={item.step}
                style={{ "--stagger-delay": `${index * 70}ms` }}
              >
                <span className="flow-step">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section value-section">
          <div className="section-head reveal-up">
            <p className="eyebrow">Benefícios estratégicos</p>
            <h2>Mais do que controle, uma nova qualidade de gestão</h2>
          </div>

          <div className="value-layout">
            <div className="benefits-grid stagger-group">
              {benefits.map((item, index) => (
                <article
                  className="benefit-card stagger-item"
                  key={item.title}
                  style={{ "--stagger-delay": `${index * 60}ms` }}
                >
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>

            <aside className="impact-board reveal-up">
              <h3>Painel de impacto mensal</h3>
              <p>Exemplo de leitura após 60 dias de uso consistente do Zerad.</p>

              <div className="impact-item">
                <div className="impact-line">
                  <span>Despesas operacionais</span>
                  <strong className="impact-negative">-18%</strong>
                </div>
                <div className="progress-track">
                  <span className="progress-fill fill-teal" style={{ "--fill-size": "64%" }} />
                </div>
              </div>

              <div className="impact-item">
                <div className="impact-line">
                  <span>Lucro líquido mensal</span>
                  <strong className="impact-positive">+24%</strong>
                </div>
                <div className="progress-track">
                  <span className="progress-fill fill-navy" style={{ "--fill-size": "82%" }} />
                </div>
              </div>

              <div className="impact-item">
                <div className="impact-line">
                  <span>Previsibilidade de caixa</span>
                  <strong className="impact-warning">+31%</strong>
                </div>
                <div className="progress-track">
                  <span className="progress-fill fill-amber" style={{ "--fill-size": "76%" }} />
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="section indicators reveal-up" id="indicadores">
          <div className="section-head">
            <p className="eyebrow">Indicadores integrados</p>
            <h2>Dados densos, leitura simples e acionável</h2>
            <p>
              Sem economês confuso. O Zerad entrega métrica certa no momento certo,
              para você ajustar rota com precisão e velocidade.
            </p>
          </div>

          <div className="indicator-grid stagger-group">
            {indicators.map((item, index) => (
              <article
                className={`metric-card stagger-item ${
                  item.label.includes("Ponto") ? "metric-alert" : ""
                }`}
                key={item.label}
                style={{ "--stagger-delay": `${index * 70}ms` }}
              >
                <p>{item.label}</p>
                <strong
                  className="metric-value"
                  data-value={item.value}
                  data-type={item.type}
                  data-decimals={item.decimals}
                >
                  {formatMetric(item.value, item.type, item.decimals)}
                </strong>
                <span>{item.note}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="section trust reveal-up" id="seguranca">
          <div className="section-head">
            <p className="eyebrow">Confiança e segurança</p>
            <h2>Profissional no cálculo, sério na proteção dos dados</h2>
          </div>

          <div className="trust-layout">
            <article className="security-card stagger-item" style={{ "--stagger-delay": "20ms" }}>
              <h3>Camada de segurança ativa</h3>
              <ul>
                {seals.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>

            <div className="testimonial-list stagger-group">
              {testimonials.map((item, index) => (
                <article
                  className="testimonial-card stagger-item"
                  key={item.author}
                  style={{ "--stagger-delay": `${index * 90}ms` }}
                >
                  <p>"{item.quote}"</p>
                  <h4>{item.author}</h4>
                  <span>{item.role}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section cta-panel reveal-up" id="cta">
          <p className="eyebrow">Zerad</p>
          <h2>A clareza que faltava no seu dinheiro.</h2>
          <p>Comece grátis e transforme entradas e saídas em estratégia de resultado.</p>
          <a href={getRouteUrl("/login")} className="btn btn-primary">
            Experimente Zerar Grátis
          </a>
        </section>
      </main>

      <footer className="site-footer section" id="footer">
        <div className="footer-grid">
          <div className="footer-brand">
            <span>Zerad</span>
            <p>
              Controle financeiro profissional, democratizado para quem quer clareza
              de verdade.
            </p>
          </div>

          <nav className="footer-links" aria-label="Links do rodapé">
            <a href="#topo">Início</a>
            <a href="#remap">Remap</a>
            <a href="#indicadores">Indicadores</a>
            <a href="#seguranca">Segurança</a>
          </nav>

          <div className="footer-contact">
            <p>Contato</p>
            <a href="mailto:contato@zerad.com.br">contato@zerad.com.br</a>
          </div>
        </div>

        <div className="footer-bottom">
          <small>© 2026 Zerad. Todos os direitos reservados.</small>
        </div>
      </footer>
    </div>
  );
}

function AuthPage({ defaultMode = "login", redirectNotice = "" }) {
  const [mode, setMode] = useState(defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const staticPagesWithoutApi = isGitHubPagesRuntime() && API_BASE === "/api";

  const isRegister = mode === "register";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword || (isRegister && !cleanName)) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }

    if (cleanPassword.length < 6) {
      setError("A senha precisa ter no mínimo 6 caracteres.");
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const payload = isRegister
        ? {
            name: cleanName,
            email: cleanEmail,
            password: cleanPassword
          }
        : {
            email: cleanEmail,
            password: cleanPassword
          };

      const response = await apiRequest(endpoint, {
        method: "POST",
        body: payload
      });
      const session = normalizeSessionPayload(response?.session);

      if (!session) {
        throw createApiError(500, "Não foi possível iniciar a sessão.");
      }

      saveStoredSession(session);
      navigateToRoute("/app");
    } catch (requestError) {
      setError(requestError.message || "Falha ao acessar a plataforma.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell section">
        <a href={getRouteUrl("/")} className="brand auth-brand">
          <img src={LOGO_SRC} alt="Zerad" className="brand-logo" />
          <span>Zerad</span>
        </a>

        <div className="auth-card">
          <div className="auth-tabs" role="tablist" aria-label="Acesso da conta">
            <button
              type="button"
              className={`tab-btn ${!isRegister ? "active" : ""}`}
              onClick={() => setMode("login")}
            >
              Entrar
            </button>
            <button
              type="button"
              className={`tab-btn ${isRegister ? "active" : ""}`}
              onClick={() => setMode("register")}
            >
              Criar conta
            </button>
          </div>

          <h1>{isRegister ? "Crie sua conta de acesso" : "Acesse sua conta Zerad"}</h1>
          <p>
            {isRegister
              ? "Seu ambiente será criado com dados isolados para a sua conta."
              : "Cada login acessa apenas os dados financeiros da própria conta."}
          </p>
          {staticPagesWithoutApi ? (
            <p className="auth-notice">
              Esta versao no GitHub Pages esta sem backend conectado. Publique a API e
              configure VITE_API_URL para habilitar login real.
            </p>
          ) : null}
          {redirectNotice ? <p className="auth-notice">{redirectNotice}</p> : null}

          <form onSubmit={handleSubmit} className="auth-form">
            {isRegister ? (
              <label className="field">
                Nome completo
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Seu nome"
                  autoComplete="name"
                />
              </label>
            ) : null}

            <label className="field">
              E-mail
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="voce@empresa.com"
                autoComplete="email"
              />
            </label>

            <label className="field">
              Senha
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Mínimo de 6 caracteres"
                autoComplete={isRegister ? "new-password" : "current-password"}
              />
            </label>

            {error ? <p className="auth-error">{error}</p> : null}

            <button
              type="submit"
              className="btn btn-primary auth-submit"
              disabled={isSubmitting || staticPagesWithoutApi}
            >
              {isSubmitting
                ? "Validando acesso..."
                : isRegister
                  ? "Criar conta e entrar"
                  : "Entrar na plataforma"}
            </button>
          </form>

          <p className="auth-footer-note">
            Ambiente com persistência em banco de dados e dados isolados por conta.
          </p>
        </div>
      </div>
    </div>
  );
}

function SubscriberApp({ session }) {
  const [entries, setEntries] = useState([]);
  const [account, setAccount] = useState(() => session.user);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("receita_bruta");
  const [activeView, setActiveView] = useState(() => {
    if (typeof window === "undefined") return "dashboard";
    const params = new URLSearchParams(window.location.search);
    return params.get("view") === "dre" ? "dre" : "dashboard";
  });
  const [formError, setFormError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [isLoadingEntries, setIsLoadingEntries] = useState(true);
  const [isSavingEntry, setIsSavingEntry] = useState(false);
  const [removingEntryId, setRemovingEntryId] = useState("");

  const redirectToLogin = () => {
    clearStoredSession();
    navigateToRoute("/login");
  };

  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      setIsLoadingEntries(true);
      setLoadError("");

      try {
        const [sessionResponse, entriesResponse] = await Promise.all([
          apiRequest("/auth/session", { token: session.token }),
          apiRequest("/entries", { token: session.token })
        ]);

        if (!isMounted) return;

        if (sessionResponse?.user) setAccount(sessionResponse.user);
        setEntries(Array.isArray(entriesResponse?.entries) ? entriesResponse.entries : []);
      } catch (requestError) {
        if (!isMounted) return;
        if (isUnauthorizedApiError(requestError)) {
          redirectToLogin();
          return;
        }
        setLoadError(requestError.message || "Falha ao carregar os dados da conta.");
      } finally {
        if (isMounted) setIsLoadingEntries(false);
      }
    };

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, [session.token]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveView(params.get("view") === "dre" ? "dre" : "dashboard");
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const resolveEntryCategory = (entry) => {
    if (entry.category && DRE_CATEGORY_LABEL[entry.category]) return entry.category;
    if (entry.kind === "receita") return "receita_bruta";
    if (entry.kind === "despesa" && entry.group === "variavel") return "custo_variavel";
    if (entry.kind === "despesa") return "despesas_administrativas";
    return "outras_despesas";
  };

  const metrics = useMemo(() => {
    const totals = {
      receita_bruta: 0,
      impostos: 0,
      custo_variavel: 0,
      despesas_administrativas: 0,
      aluguel: 0,
      mao_de_obra: 0,
      outras_despesas: 0
    };

    entries.forEach((entry) => {
      const normalizedCategory = resolveEntryCategory(entry);
      if (!totals[normalizedCategory] && totals[normalizedCategory] !== 0) return;
      totals[normalizedCategory] += Math.abs(Number(entry.amount) || 0);
    });

    const receitaBruta = totals.receita_bruta;
    const impostos = totals.impostos;
    const receitaLiquida = receitaBruta - impostos;

    const custoVariavel = totals.custo_variavel;
    const lucroBruto = receitaLiquida - custoVariavel;

    const despesasAdministrativas =
      totals.despesas_administrativas + totals.aluguel + totals.mao_de_obra;
    const lucroOperacional = lucroBruto - despesasAdministrativas;

    const outrasDespesas = totals.outras_despesas;
    const lucroLiquido = lucroOperacional - outrasDespesas;

    const margemContribuicaoRatio =
      receitaLiquida > 0 ? lucroBruto / receitaLiquida : 0;

    const indicadorMargem =
      receitaLiquida > 0 ? (lucroLiquido / receitaLiquida) * 100 : 0;
    const margemBruta = receitaLiquida > 0 ? (lucroBruto / receitaLiquida) * 100 : 0;

    const pontoEquilibrioFinanceiro =
      margemContribuicaoRatio > 0
        ? despesasAdministrativas / margemContribuicaoRatio
        : 0;
    const pontoEquilibrioEconomico =
      margemContribuicaoRatio > 0
        ? (despesasAdministrativas + outrasDespesas) / margemContribuicaoRatio
        : 0;

    const indicadorAluguel =
      receitaLiquida > 0 ? (totals.aluguel / receitaLiquida) * 100 : 0;
    const indicadorMaoObra =
      receitaLiquida > 0 ? (totals.mao_de_obra / receitaLiquida) * 100 : 0;

    return {
      receitaBruta,
      impostos,
      receitaLiquida,
      custoVariavel,
      lucroBruto,
      despesasAdministrativas,
      lucroOperacional,
      outrasDespesas,
      lucroLiquido,
      indicadorMargem,
      margemBruta,
      pontoEquilibrioFinanceiro,
      pontoEquilibrioEconomico,
      indicadorAluguel,
      indicadorMaoObra
    };
  }, [entries]);

  const dashboardData = useMemo(() => {
    const dreBarsBase = [
      { label: "Receita Bruta", value: metrics.receitaBruta, tone: "tone-teal" },
      { label: "Impostos", value: metrics.impostos, tone: "tone-amber", expense: true },
      { label: "Receita Líquida", value: metrics.receitaLiquida, tone: "tone-blue" },
      { label: "Custo Variável", value: metrics.custoVariavel, tone: "tone-red", expense: true },
      { label: "Lucro Bruto", value: metrics.lucroBruto, tone: "tone-teal" },
      {
        label: "Despesas Administrativas",
        value: metrics.despesasAdministrativas,
        tone: "tone-slate",
        expense: true
      },
      { label: "Lucro Operacional", value: metrics.lucroOperacional, tone: "tone-blue" },
      {
        label: "Outras Despesas",
        value: metrics.outrasDespesas,
        tone: "tone-red",
        expense: true
      },
      { label: "Lucro Líquido", value: metrics.lucroLiquido, tone: "tone-teal" }
    ];

    const maxDre = Math.max(
      1,
      ...dreBarsBase.map((item) => Math.abs(Number(item.value) || 0))
    );

    const dreBars = dreBarsBase.map((item) => ({
      ...item,
      width: (Math.abs(Number(item.value) || 0) / maxDre) * 100
    }));

    const expenseParts = [
      { label: "Impostos", value: metrics.impostos, color: "#ffb347" },
      { label: "Custo Variável", value: metrics.custoVariavel, color: "#ef4444" },
      {
        label: "Despesas Administrativas",
        value: metrics.despesasAdministrativas,
        color: "#0c243c"
      },
      { label: "Outras Despesas", value: metrics.outrasDespesas, color: "#6b7c8f" }
    ];

    const expenseTotal = expenseParts.reduce((acc, item) => acc + item.value, 0);
    let accumulated = 0;
    const slices = expenseParts.map((item) => {
      const start = accumulated;
      const slice = expenseTotal > 0 ? (item.value / expenseTotal) * 100 : 0;
      accumulated += slice;
      return `${item.color} ${start}% ${accumulated}%`;
    });

    const donutBackground =
      expenseTotal > 0
        ? `conic-gradient(${slices.join(", ")})`
        : "conic-gradient(#dbe4ea 0% 100%)";

    const percentageIndicators = [
      { label: "Indicador de Margem", value: metrics.indicadorMargem },
      { label: "Margem Bruta", value: metrics.margemBruta },
      { label: "Indicador de Aluguel", value: metrics.indicadorAluguel },
      { label: "Indicador de Mão de Obra", value: metrics.indicadorMaoObra }
    ].map((item) => ({
      ...item,
      width: Math.min(Math.max(item.value, 0), 100)
    }));

    const peBase = Math.max(
      1,
      metrics.receitaLiquida,
      metrics.pontoEquilibrioFinanceiro,
      metrics.pontoEquilibrioEconomico
    );

    const peBars = [
      {
        label: "Ponto de Equilíbrio Financeiro",
        value: metrics.pontoEquilibrioFinanceiro,
        tone: "pe-financeiro"
      },
      {
        label: "Ponto de Equilíbrio Econômico",
        value: metrics.pontoEquilibrioEconomico,
        tone: "pe-economico"
      },
      {
        label: "Receita Líquida Atual",
        value: metrics.receitaLiquida,
        tone: "pe-receita"
      }
    ].map((item) => ({
      ...item,
      width: (Math.max(item.value, 0) / peBase) * 100
    }));

    const now = new Date();
    const monthKeys = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const label = monthFormatter.format(date).replace(".", "");
      return { key, label: label.charAt(0).toUpperCase() + label.slice(1) };
    });

    const monthMap = monthKeys.reduce((acc, item) => {
      acc[item.key] = {
        key: item.key,
        label: item.label,
        receita: 0,
        despesas: 0,
        net: 0
      };
      return acc;
    }, {});

    entries.forEach((entry) => {
      const category = resolveEntryCategory(entry);
      const date = entry.createdAt ? new Date(entry.createdAt) : new Date();
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      if (!monthMap[key]) return;

      const value = Math.abs(Number(entry.amount) || 0);
      if (category === "receita_bruta") {
        monthMap[key].receita += value;
        monthMap[key].net += value;
      } else {
        monthMap[key].despesas += value;
        monthMap[key].net -= value;
      }
    });

    const monthlySeries = monthKeys.map((item) => monthMap[item.key]);

    const maxColumn = Math.max(
      1,
      ...monthlySeries.flatMap((item) => [item.receita, item.despesas])
    );
    const columnSeries = monthlySeries.map((item) => ({
      ...item,
      receitaHeight: (item.receita / maxColumn) * 100,
      despesasHeight: (item.despesas / maxColumn) * 100
    }));

    const netValues = monthlySeries.map((item) => item.net);
    const lineMin = Math.min(...netValues, 0);
    const lineMax = Math.max(...netValues, 0, 1);

    const toLinePoint = (value, index, total) => {
      const x = total === 1 ? 50 : 8 + (index / (total - 1)) * 84;
      const y =
        lineMax === lineMin
          ? 32
          : 56 - ((value - lineMin) / (lineMax - lineMin)) * 48;
      return { x, y, value };
    };

    const linePoints = netValues.map((value, index) =>
      toLinePoint(value, index, netValues.length)
    );

    const linePath = linePoints
      .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
      .join(" ");

    const baselineY =
      lineMax === lineMin ? 32 : 56 - ((0 - lineMin) / (lineMax - lineMin)) * 48;
    const areaPath = linePoints.length
      ? `${linePath} L ${linePoints[linePoints.length - 1].x} ${baselineY} L ${linePoints[0].x} ${baselineY} Z`
      : "";

    const scatterMaxX = Math.max(1, ...monthlySeries.map((item) => item.despesas));
    const scatterMaxY = Math.max(1, ...monthlySeries.map((item) => item.receita));
    const scatterPoints = monthlySeries.map((item) => ({
      ...item,
      x: 10 + (item.despesas / scatterMaxX) * 80,
      y: 90 - (item.receita / scatterMaxY) * 80
    }));

    let accumulatedBalance = 0;
    const cashFlowRaw = monthlySeries.map((item) => {
      accumulatedBalance += item.net;
      return { ...item, saldo: accumulatedBalance };
    });
    const cashFlowMaxAbs = Math.max(1, ...cashFlowRaw.map((item) => Math.abs(item.net)));
    const cashFlowSeries = cashFlowRaw.map((item) => ({
      ...item,
      height: (Math.abs(item.net) / cashFlowMaxAbs) * 100,
      positive: item.net >= 0
    }));

    const valueSamples = entries.map((entry) => Math.abs(Number(entry.amount) || 0));
    const hasSamples = valueSamples.length > 0;
    const maxSample = hasSamples ? Math.max(...valueSamples) : 0;
    const bucketCount = 6;
    const bucketSize = maxSample > 0 ? maxSample / bucketCount : 1;
    const histogramBuckets = Array.from({ length: bucketCount }, (_, index) => {
      const min = index * bucketSize;
      const max = (index + 1) * bucketSize;
      return { min, max, count: 0, label: `${Math.round(min)}-${Math.round(max)}` };
    });

    if (hasSamples) {
      valueSamples.forEach((value) => {
        const rawIndex = Math.floor(value / bucketSize);
        const index = Math.min(bucketCount - 1, Math.max(0, rawIndex));
        histogramBuckets[index].count += 1;
      });
    }

    const maxBucket = Math.max(1, ...histogramBuckets.map((bucket) => bucket.count));
    const histogram = histogramBuckets.map((bucket) => ({
      ...bucket,
      height: (bucket.count / maxBucket) * 100
    }));

    return {
      hasEntries: entries.length > 0,
      dreBars,
      expenseParts,
      expenseTotal,
      donutBackground,
      percentageIndicators,
      peBars,
      columnSeries,
      lineSeries: monthlySeries,
      linePath,
      areaPath,
      linePoints,
      baselineY,
      scatterPoints,
      cashFlowSeries,
      histogram
    };
  }, [entries, metrics]);

  const handleAddEntry = async (event) => {
    event.preventDefault();
    setFormError("");

    const normalizedDescription = description.trim();
    const numericAmount = Number(amount.replace(",", "."));

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Informe um valor válido maior que zero.");
      return;
    }

    const categoryLabel = DRE_CATEGORY_LABEL[category] || "Lançamento";
    const payload = {
      description: normalizedDescription || categoryLabel,
      amount: numericAmount,
      category
    };

    setIsSavingEntry(true);
    try {
      const response = await apiRequest("/entries", {
        method: "POST",
        token: session.token,
        body: payload
      });

      if (!response?.entry) {
        throw createApiError(500, "Não foi possível salvar o lançamento.");
      }

      setEntries((current) => [response.entry, ...current]);
      setDescription("");
      setAmount("");
      setCategory("receita_bruta");
    } catch (requestError) {
      if (isUnauthorizedApiError(requestError)) {
        redirectToLogin();
        return;
      }
      setFormError(requestError.message || "Não foi possível salvar o lançamento.");
    } finally {
      setIsSavingEntry(false);
    }
  };

  const handleRemoveEntry = async (entryId) => {
    setFormError("");
    setRemovingEntryId(entryId);

    try {
      await apiRequest(`/entries/${entryId}`, {
        method: "DELETE",
        token: session.token
      });
      setEntries((current) => current.filter((entry) => entry.id !== entryId));
    } catch (requestError) {
      if (isUnauthorizedApiError(requestError)) {
        redirectToLogin();
        return;
      }
      setFormError(requestError.message || "Não foi possível remover o lançamento.");
    } finally {
      setRemovingEntryId("");
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
        token: session.token
      });
    } catch {
      // Se a sessão já estiver inválida, seguimos com limpeza local.
    } finally {
      redirectToLogin();
    }
  };

  const navigateToView = (nextView) => {
    const baseRoute = getRouteUrl("/app");
    const target = nextView === "dre" ? `${baseRoute}&view=dre` : baseRoute;
    window.history.pushState({}, "", target);
    setActiveView(nextView);
  };

  return (
    <div className="app-page">
      <header className="app-header section">
        <a href={getRouteUrl("/")} className="brand">
          <img src={LOGO_SRC} alt="Zerad" className="brand-logo" />
          <span>Zerad</span>
        </a>

        <div className="app-user">
          <p>{account.name}</p>
          <span>{account.email}</span>
        </div>

        <button type="button" className="btn btn-secondary" onClick={handleLogout}>
          Sair
        </button>
      </header>

      <section className="section app-view-switch">
        <button
          type="button"
          className={`view-switch-btn ${activeView === "dashboard" ? "active" : ""}`}
          onClick={() => navigateToView("dashboard")}
        >
          Dashboard
        </button>
        <button
          type="button"
          className={`view-switch-btn ${activeView === "dre" ? "active" : ""}`}
          onClick={() => navigateToView("dre")}
        >
          Registrar e DRE
        </button>
      </section>

      <main className="section app-content">
        {loadError ? (
          <section className="app-panel chart-empty-note">
            <p>{loadError}</p>
          </section>
        ) : null}

        {isLoadingEntries ? (
          <section className="app-panel chart-empty-note">
            <p>Carregando dados da conta...</p>
          </section>
        ) : activeView === "dashboard" ? (
          <>
            <section className="app-intro">
              <h1>Dashboard da sua conta</h1>
              <p>
                Visualize seus dados financeiros em gráficos. Para registrar novos
                lançamentos e ver a DRE detalhada, clique em <strong>Registrar e DRE</strong>.
              </p>
              <div className="app-intro-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigateToView("dre")}
                >
                  Ir para Registrar e DRE
                </button>
              </div>
            </section>

            <section className="app-metrics">
              <article className="app-card">
                <p>Receita Líquida</p>
                <strong>{formatMetric(metrics.receitaLiquida, "currency")}</strong>
              </article>
              <article className="app-card">
                <p>Lucro Operacional</p>
                <strong className={metrics.lucroOperacional >= 0 ? "positive" : "negative"}>
                  {formatMetric(metrics.lucroOperacional, "currency")}
                </strong>
              </article>
              <article className="app-card">
                <p>Lucro Líquido</p>
                <strong className={metrics.lucroLiquido >= 0 ? "positive" : "negative"}>
                  {formatMetric(metrics.lucroLiquido, "currency")}
                </strong>
              </article>
            </section>

            <section className="app-dashboard-grid">
              <article className="app-panel">
                <h2>Estrutura da DRE</h2>
                <div className="dre-chart-list">
                  {dashboardData.dreBars.map((item) => (
                    <div className="dre-chart-row" key={item.label}>
                      <div className="dre-chart-head">
                        <span>{item.label}</span>
                        <strong className={item.expense ? "negative" : ""}>
                          {item.expense ? "- " : ""}
                          {formatMetric(item.value, "currency")}
                        </strong>
                      </div>
                      <div className="dre-chart-track">
                        <span
                          className={`dre-chart-fill ${item.tone}`}
                          style={{ width: `${item.width}%` }}
                          title={`${item.label}: ${formatMetric(item.value, "currency")}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              <article className="app-panel">
                <h2>Distribuição das saídas</h2>
                <div className="expense-donut-wrap">
                  <div
                    className="expense-donut"
                    style={{ background: dashboardData.donutBackground }}
                    title={`Total de saídas: ${formatMetric(
                      dashboardData.expenseTotal,
                      "currency"
                    )}`}
                  >
                    <div className="expense-donut-center">
                      <span>Total de saídas</span>
                      <strong>{formatMetric(dashboardData.expenseTotal, "currency")}</strong>
                    </div>
                  </div>

                  <div className="expense-legend">
                    {dashboardData.expenseParts.map((item) => (
                      <div
                        className="expense-legend-item"
                        key={item.label}
                        title={`${item.label}: ${formatMetric(item.value, "currency")}`}
                      >
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: item.color }}
                        />
                        <p>{item.label}</p>
                        <strong>{formatMetric(item.value, "currency")}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </article>

              <article className="app-panel">
                <h2>Indicadores percentuais</h2>
                <div className="indicator-chart-list">
                  {dashboardData.percentageIndicators.map((item) => (
                    <div className="indicator-chart-row" key={item.label}>
                      <div className="indicator-chart-head">
                        <span>{item.label}</span>
                        <strong>{formatMetric(item.value, "percent", 1)}</strong>
                      </div>
                      <div className="indicator-chart-track">
                        <span
                          className="indicator-chart-fill"
                          style={{ width: `${item.width}%` }}
                          title={`${item.label}: ${formatMetric(item.value, "percent", 1)}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              <article className="app-panel">
                <h2>Pontos de equilíbrio</h2>
                <div className="pe-chart-list">
                  {dashboardData.peBars.map((item) => (
                    <div className="pe-chart-row" key={item.label}>
                      <div className="pe-chart-head">
                        <span>{item.label}</span>
                        <strong>{formatMetric(item.value, "currency")}</strong>
                      </div>
                      <div className="pe-chart-track">
                        <span
                          className={`pe-chart-fill ${item.tone}`}
                          style={{ width: `${item.width}%` }}
                          title={`${item.label}: ${formatMetric(item.value, "currency")}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </section>

            <section className="app-charts-grid">
              <article className="app-panel">
                <h2>Gráfico de Colunas</h2>
                <div className="column-chart">
                  {dashboardData.columnSeries.map((item) => (
                    <div className="column-group" key={item.key}>
                      <div className="column-bars">
                        <span
                          className="column-bar bar-receita"
                          style={{
                            height: `${
                              item.receita > 0
                                ? Math.max(8, item.receitaHeight)
                                : 2
                            }%`
                          }}
                          title={`${item.label} • Receita: ${formatMetric(item.receita, "currency")}`}
                        />
                        <span
                          className="column-bar bar-despesa"
                          style={{
                            height: `${
                              item.despesas > 0
                                ? Math.max(8, item.despesasHeight)
                                : 2
                            }%`
                          }}
                          title={`${item.label} • Despesa: ${formatMetric(item.despesas, "currency")}`}
                        />
                      </div>
                      <p>{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="chart-legend-inline">
                  <span>
                    <i className="legend-box bar-receita" />
                    Receita
                  </span>
                  <span>
                    <i className="legend-box bar-despesa" />
                    Despesa
                  </span>
                </div>
              </article>

              <article className="app-panel">
                <h2>Gráfico de Linhas</h2>
                <svg className="line-chart-svg" viewBox="0 0 100 64" aria-hidden="true">
                  <line
                    x1="8"
                    y1={dashboardData.baselineY}
                    x2="92"
                    y2={dashboardData.baselineY}
                    className="line-baseline"
                  />
                  {dashboardData.areaPath ? (
                    <path d={dashboardData.areaPath} className="line-area" />
                  ) : null}
                  {dashboardData.linePath ? (
                    <path d={dashboardData.linePath} className="line-stroke" />
                  ) : null}
                  {dashboardData.linePoints.map((point, index) => {
                    const month = dashboardData.lineSeries[index];
                    return (
                      <circle
                        key={`${point.x}-${index}`}
                        cx={point.x}
                        cy={point.y}
                        r="1.8"
                        className="line-point"
                      >
                        <title>
                          {`${month?.label || "Mês"} • Resultado: ${formatMetric(
                            point.value,
                            "currency"
                          )}`}
                        </title>
                      </circle>
                    );
                  })}
                </svg>
                <div className="chart-label-row">
                  {dashboardData.lineSeries.map((item) => (
                    <span key={item.key}>{item.label}</span>
                  ))}
                </div>
              </article>

              <article className="app-panel">
                <h2>Gráfico de Dispersão</h2>
                <svg className="scatter-svg" viewBox="0 0 100 100" aria-hidden="true">
                  <line x1="10" y1="90" x2="92" y2="90" className="scatter-axis" />
                  <line x1="10" y1="10" x2="10" y2="90" className="scatter-axis" />
                  {dashboardData.scatterPoints.map((point) => (
                    <circle
                      key={point.key}
                      cx={point.x}
                      cy={point.y}
                      r="2.4"
                      className="scatter-point"
                    >
                      <title>
                        {`${point.label} • Despesas: ${formatMetric(
                          point.despesas,
                          "currency"
                        )} • Receitas: ${formatMetric(point.receita, "currency")}`}
                      </title>
                    </circle>
                  ))}
                </svg>
                <div className="chart-legend-inline">
                  <span>Eixo X: despesas mensais</span>
                  <span>Eixo Y: receitas mensais</span>
                </div>
              </article>

              <article className="app-panel">
                <h2>Fluxo de Caixa</h2>
                <svg className="cashflow-svg" viewBox="0 0 100 70" aria-hidden="true">
                  <line x1="6" y1="35" x2="94" y2="35" className="line-baseline" />
                  {dashboardData.cashFlowSeries.map((item, index) => {
                    const x = 8 + index * 14;
                    const h = (Math.max(item.height, item.net !== 0 ? 8 : 2) / 100) * 24;
                    const y = item.positive ? 35 - h : 35;
                    return (
                      <rect
                        key={item.key}
                        x={x}
                        y={y}
                        width="8"
                        height={h}
                        rx="1.6"
                        className={item.positive ? "cashflow-bar-pos" : "cashflow-bar-neg"}
                      >
                        <title>
                          {`${item.label} • Fluxo: ${formatMetric(
                            item.net,
                            "currency"
                          )} • Saldo acumulado: ${formatMetric(item.saldo, "currency")}`}
                        </title>
                      </rect>
                    );
                  })}
                </svg>
                <div className="chart-label-row">
                  {dashboardData.cashFlowSeries.map((item) => (
                    <span key={item.key}>{item.label}</span>
                  ))}
                </div>
              </article>

              <article className="app-panel">
                <h2>Histograma</h2>
                <div className="histogram-chart">
                  {dashboardData.histogram.map((bucket, index) => (
                    <div className="histogram-bin" key={`${bucket.label}-${index}`}>
                      <span
                        className="histogram-bar"
                        style={{
                          height: `${bucket.count > 0 ? Math.max(8, bucket.height) : 2}%`
                        }}
                        title={`Faixa ${bucket.label} • Quantidade: ${bucket.count}`}
                      />
                      <p>{bucket.label}</p>
                    </div>
                  ))}
                </div>
              </article>
            </section>

            {!dashboardData.hasEntries ? (
              <section className="app-panel chart-empty-note">
                <p>
                  Ainda não há lançamentos suficientes para análises avançadas. Registre
                  movimentos em <strong>Registrar e DRE</strong> para enriquecer os gráficos.
                </p>
              </section>
            ) : null}
          </>
        ) : (
          <>
            <section className="app-intro">
              <h1>Registrar e ver DRE</h1>
              <p>
                Cadastre lançamentos e acompanhe a DRE detalhada da conta de{" "}
                <strong>{account.email}</strong>.
              </p>
            </section>

            <section className="app-metrics">
              <article className="app-card">
                <p>Receita Líquida</p>
                <strong>{formatMetric(metrics.receitaLiquida, "currency")}</strong>
              </article>
              <article className="app-card">
                <p>Lucro Operacional</p>
                <strong className={metrics.lucroOperacional >= 0 ? "positive" : "negative"}>
                  {formatMetric(metrics.lucroOperacional, "currency")}
                </strong>
              </article>
              <article className="app-card">
                <p>Lucro Líquido</p>
                <strong className={metrics.lucroLiquido >= 0 ? "positive" : "negative"}>
                  {formatMetric(metrics.lucroLiquido, "currency")}
                </strong>
              </article>
            </section>

            <section className="app-indicators">
              <article className="app-card">
                <p>INDICADOR DE MARGEM</p>
                <strong>{formatMetric(metrics.indicadorMargem, "percent", 1)}</strong>
              </article>
              <article className="app-card">
                <p>MARGEM BRUTA</p>
                <strong>{formatMetric(metrics.margemBruta, "percent", 1)}</strong>
              </article>
              <article className="app-card">
                <p>PONTO DE EQUILÍBRIO FINANCEIRO</p>
                <strong>{formatMetric(metrics.pontoEquilibrioFinanceiro, "currency")}</strong>
              </article>
              <article className="app-card">
                <p>PONTO DE EQUILÍBRIO ECONÔMICO</p>
                <strong>{formatMetric(metrics.pontoEquilibrioEconomico, "currency")}</strong>
              </article>
              <article className="app-card">
                <p>INDICADOR DE ALUGUEL</p>
                <strong>{formatMetric(metrics.indicadorAluguel, "percent", 1)}</strong>
              </article>
              <article className="app-card">
                <p>INDICADOR DE MÃO DE OBRA</p>
                <strong>{formatMetric(metrics.indicadorMaoObra, "percent", 1)}</strong>
              </article>
            </section>

            <section className="app-grid">
              <article className="app-panel">
                <h2>Novo lançamento</h2>
                <form className="entry-form" onSubmit={handleAddEntry}>
                  <label className="field">
                    Descrição (opcional)
                    <input
                      type="text"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Ex.: Venda de serviço de consultoria"
                    />
                  </label>

                  <label className="field">
                    Categoria DRE
                    <select value={category} onChange={(event) => setCategory(event.target.value)}>
                      {DRE_CATEGORY_OPTIONS.map((item) => (
                        <option value={item.value} key={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    Valor (R$)
                    <input
                      type="text"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="0,00"
                    />
                  </label>

                  {formError ? <p className="auth-error">{formError}</p> : null}

                  <button type="submit" className="btn btn-primary" disabled={isSavingEntry}>
                    {isSavingEntry ? "Salvando..." : "Salvar lançamento"}
                  </button>
                </form>
              </article>

              <article className="app-panel">
                <h2>DRE da conta</h2>
                <ul className="dre-list">
                  <li>
                    <span>RECEITA BRUTA</span>
                    <strong>{formatMetric(metrics.receitaBruta, "currency")}</strong>
                  </li>
                  <li>
                    <span>IMPOSTOS</span>
                    <strong className="negative">- {formatMetric(metrics.impostos, "currency")}</strong>
                  </li>
                  <li className="highlight">
                    <span>RECEITA LÍQUIDA</span>
                    <strong>{formatMetric(metrics.receitaLiquida, "currency")}</strong>
                  </li>
                  <li>
                    <span>CUSTO VARIÁVEL</span>
                    <strong className="negative">- {formatMetric(metrics.custoVariavel, "currency")}</strong>
                  </li>
                  <li className="highlight">
                    <span>LUCRO BRUTO</span>
                    <strong>{formatMetric(metrics.lucroBruto, "currency")}</strong>
                  </li>
                  <li>
                    <span>DESPESAS ADMINISTRATIVAS</span>
                    <strong className="negative">
                      - {formatMetric(metrics.despesasAdministrativas, "currency")}
                    </strong>
                  </li>
                  <li className="highlight">
                    <span>LUCRO OPERACIONAL</span>
                    <strong className={metrics.lucroOperacional >= 0 ? "positive" : "negative"}>
                      {formatMetric(metrics.lucroOperacional, "currency")}
                    </strong>
                  </li>
                  <li>
                    <span>OUTRAS DESPESAS</span>
                    <strong className="negative">- {formatMetric(metrics.outrasDespesas, "currency")}</strong>
                  </li>
                  <li className="highlight">
                    <span>LUCRO LÍQUIDO</span>
                    <strong className={metrics.lucroLiquido >= 0 ? "positive" : "negative"}>
                      {formatMetric(metrics.lucroLiquido, "currency")}
                    </strong>
                  </li>
                </ul>
              </article>
            </section>

            <section className="app-panel">
              <h2>Lançamentos desta conta</h2>
              {entries.length === 0 ? (
                <p className="empty-state">
                  Ainda não há lançamentos para este login. Adicione seu primeiro registro.
                </p>
              ) : (
                <div className="entries-list">
                  {entries.map((entry) => (
                    <article key={entry.id} className="entry-item">
                      <div>
                        <h3>{entry.description}</h3>
                        <p>{DRE_CATEGORY_LABEL[resolveEntryCategory(entry)] || "Categoria"}</p>
                      </div>

                      <div className="entry-actions">
                        <strong
                          className={
                            resolveEntryCategory(entry) === "receita_bruta"
                              ? "positive"
                              : "negative"
                          }
                        >
                          {resolveEntryCategory(entry) === "receita_bruta" ? "" : "- "}
                          {formatMetric(entry.amount, "currency")}
                        </strong>
                        <button
                          type="button"
                          className="text-btn"
                          disabled={removingEntryId === entry.id}
                          onClick={() => handleRemoveEntry(entry.id)}
                        >
                          {removingEntryId === entry.id ? "Removendo..." : "Remover"}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function App() {
  const route = getRoutePath();
  const session = normalizeSessionPayload(getStoredSession());

  if (route === "/login") {
    if (session) return <SubscriberApp session={session} />;
    return <AuthPage />;
  }

  if (route === "/app") {
    if (!session) {
      return <AuthPage defaultMode="login" redirectNotice="Faça login para acessar sua conta." />;
    }
    return <SubscriberApp session={session} />;
  }

  return <LandingPage isLoggedIn={Boolean(session)} />;
}

export default App;
