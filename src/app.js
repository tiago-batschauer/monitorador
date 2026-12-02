/* =====================================================================
   MonitoraDOR v2 — Lógica da aplicação
   Modelo biopsicossocial · sinais de segurança (DIMs/SIMs)
   ===================================================================== */

/* ---------------------------------------------------------------------
   Configuração de itens
   tipo 'estado'  → Muito bem / Bem / Mal / Muito mal
   tipo 'acao'    → Bastante / Um pouco / Quase nada / Não
   modo padrão: 'diario' | 'semanal' | 'off' (ajustável na consulta)
   --------------------------------------------------------------------- */
const DOMAINS = {
  bio:    { name: 'Físico / Biológico', short: 'Físico', color: '#218996' },
  psico:  { name: 'Psicológico',        short: 'Psico',  color: '#4459A0' },
  social: { name: 'Social / Contextual', short: 'Social', color: '#D96F2B' }
};

const ITEMS = [
  { id: 'sono',            dom: 'bio',    tipo: 'estado', modo: 'diario',  d: 'Meu sono foi reparador',                              w: 'Meu sono foi reparador nesta semana',                       s: 'Sono' },
  { id: 'exercicio',       dom: 'bio',    tipo: 'exercicio', modo: 'diario', d: 'Exercício de hoje, comparado ao combinado',         w: 'Exercício de hoje, comparado ao combinado',                 s: 'Exercício' },
  { id: 'movimento',       dom: 'bio',    tipo: 'acao',   modo: 'diario',  d: 'Variei movimentos e posturas ao longo do dia',        w: 'Variei movimentos e posturas nesta semana',                 s: 'Movimento' },
  { id: 'relaxamento',     dom: 'bio',    tipo: 'acao',   modo: 'semanal', d: 'Reservei um momento para relaxar',                    w: 'Reservei momentos para relaxar nesta semana',               s: 'Relaxar' },
  { id: 'alimentacao',     dom: 'bio',    tipo: 'acao',   modo: 'semanal', d: 'Comi comida natural, pouco processada',               w: 'Comi comida natural, pouco processada, nesta semana',       s: 'Alimentação' },
  { id: 'tranquilidade',   dom: 'psico',  tipo: 'estado', modo: 'diario',  d: 'Me senti tranquilo(a), com pouco estresse',           w: 'Me senti tranquilo(a), com pouco estresse, nesta semana',   s: 'Tranquilidade' },
  { id: 'humor',           dom: 'psico',  tipo: 'estado', modo: 'diario',  d: 'Meu humor esteve bom',                                w: 'Meu humor esteve bom nesta semana',                         s: 'Humor' },
  { id: 'confianca_corpo', dom: 'psico',  tipo: 'estado', modo: 'diario',  d: 'Confiei no meu corpo para me movimentar',             w: 'Confiei no meu corpo para me movimentar nesta semana',      s: 'Confiança no corpo' },
  { id: 'pensamentos',     dom: 'psico',  tipo: 'estado', modo: 'diario',  d: 'Pensei na dor de forma equilibrada, sem imaginar o pior', w: 'Pensei na dor de forma equilibrada nesta semana',     s: 'Pensamentos' },
  { id: 'autoeficacia',    dom: 'psico',  tipo: 'estado', modo: 'semanal', d: 'Me senti capaz de lidar com a minha dor',             w: 'Me senti capaz de lidar com a minha dor nesta semana',      s: 'Autoeficácia' },
  { id: 'conexoes',        dom: 'social', tipo: 'estado', modo: 'diario',  d: 'Me senti bem com as pessoas próximas',                w: 'Me senti bem com as pessoas próximas nesta semana',         s: 'Pessoas próximas' },
  { id: 'lazer',           dom: 'social', tipo: 'acao',   modo: 'semanal', d: 'Tive um momento de lazer ou de algo que gosto',       w: 'Tive momentos de lazer ou de coisas que gosto nesta semana', s: 'Lazer' },
  { id: 'trabalho',        dom: 'social', tipo: 'estado', modo: 'semanal', d: 'Me senti bem com meu trabalho ou ocupação',           w: 'Me senti bem com meu trabalho ou ocupação nesta semana',    s: 'Trabalho' },
  { id: 'financeiro',      dom: 'social', tipo: 'estado', modo: 'semanal', d: 'Minha situação financeira me deixou tranquilo(a)',    w: 'Minha situação financeira me deixou tranquilo(a) nesta semana', s: 'Finanças' }
];
const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));

const SCALES = {
  estado:       [[3, 'Muito bem', '👍👍'], [2, 'Bem', '👍'], [1, 'Mal', '👎'], [0, 'Muito mal', '👎👎']],
  acao:         [[3, 'Bastante', ''], [2, 'Um pouco', ''], [1, 'Quase nada', ''], [0, 'Não', '']],
  acao_semanal: [[3, 'Quase todo dia', ''], [2, 'Alguns dias', ''], [1, 'Um dia', ''], [0, 'Nenhum dia', '']]
};
/* Exercício: resposta categórica (relação dose–dor não é linear). Só "dentro do combinado" conta como segurança.
   cor = valor usado apenas para a cor do botão. */
const EX_OPTS = [['dentro', 'Dentro do combinado', 3], ['menos', 'Menos que o combinado', 1], ['limite', 'Passei do meu limite', 0], ['nao', 'Não fiz', 1]];
const EX_LABEL = Object.fromEntries(EX_OPTS.map(o => [o[0], o[1]]));
const isEx = v => typeof v === 'string' && EX_LABEL[v] !== undefined;
const PIN = '2468';   // código da Área do fisioterapeuta (evita mudanças por engano; não é segurança forte)

const TAGS = [
  { id: 'crise',      label: 'Crise de dor' },
  { id: 'medicacao',  label: 'Mudança de remédio' },
  { id: 'tratamento', label: 'Comecei algo novo no tratamento' },
  { id: 'atipico',    label: 'Dia fora da rotina' }
];
const TAG = Object.fromEntries(TAGS.map(t => [t.id, t.label]));

const KEY = 'monitorador_v2';
const ONB_KEY = 'monitorador_v2_onboarding';
const MIN_ASSOC = 14;   // registros com dor necessários para análises de associação

/* ---------------------------------------------------------------------
   Utilitários
   --------------------------------------------------------------------- */
const $ = id => document.getElementById(id);
const isNum = v => typeof v === 'number' && !isNaN(v);
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function isoOf(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dateOf(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
function todayISO() { return isoOf(new Date()); }
function addDays(iso, n) { const d = dateOf(iso); d.setDate(d.getDate() + n); return isoOf(d); }
function diffDays(a, b) { return Math.round((dateOf(b) - dateOf(a)) / 86400000); }
function br(iso) { if (!iso) return ''; const p = iso.split('-'); return `${p[2]}/${p[1]}/${p[0]}`; }
function brShort(iso) { const p = iso.split('-'); return `${p[2]}/${p[1]}`; }
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function mean(a) { return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; }
function sd(a) { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); }
function median(a) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const h = Math.floor(s.length / 2); return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
function fmt(v, d = 1) { return isNum(v) ? v.toFixed(d).replace('.', ',') : '–'; }
function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1;
  }
  return r;
}
function pearson(x, y) {
  const mx = mean(x), my = mean(y); let n = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return dx && dy ? n / Math.sqrt(dx * dy) : null;
}
function spearman(x, y) { return x.length < 3 ? null : pearson(ranks(x), ranks(y)); }
function getPainColor(v) { v = Number(v); if (v <= 2) return '#10B981'; if (v <= 4) return '#84cc16'; if (v <= 6) return '#f59e0b'; if (v <= 8) return '#ea580c'; return '#dc2626'; }

let toastTimer = null;
function showToast(msg) {
  $('toast-msg').textContent = msg; const t = $('toast-el'); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3400);
}

/* ---------------------------------------------------------------------
   Ambiente: iOS, modo instalado, navegador embutido
   --------------------------------------------------------------------- */
const UA = navigator.userAgent || '';
const ENV = {
  ios: /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
  android: /Android/.test(UA),
  standalone: !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)),
  inApp: /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|MicroMessenger|; wv\)/i.test(UA)
};

/* ---------------------------------------------------------------------
   Dados: carregamento, migração da v1, gravação
   --------------------------------------------------------------------- */
function blankDB() {
  return {
    versao: 2,
    perfil: { nome: '', ultimaConsulta: '', focos: [], lembrete: { hora: '21:00', ancora: '' }, combinado: { dose: '', corte: 4, ajuste: '' }, modos: {} },
    registros: [], semanais: [],
    meta: { criadoEm: new Date().toISOString(), ultimoBackup: null, persistPedido: false }
  };
}
/* Validação de esquema: tudo que vem do armazenamento ou de um arquivo passa por aqui.
   Valores fora do formato são descartados campo a campo, sem derrubar o registro inteiro. */
const validISO = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && isoOf(dateOf(v)) === v;
const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
function cleanItens(it) {
  const out = {};
  if (!it || typeof it !== 'object') return out;
  Object.entries(it).forEach(([id, v]) => {
    if (!ITEM[id]) return;
    if (ITEM[id].tipo === 'exercicio' && isEx(v)) out[id] = v;
    else if (isNum(v) && Number.isInteger(v) && v >= 0 && v <= 3) out[id] = v;
  });
  return out;
}
function normalizeDB(d) {
  const b = blankDB();
  if (!d || typeof d !== 'object' || Array.isArray(d)) return b;
  const p = d.perfil && typeof d.perfil === 'object' ? d.perfil : {};
  const out = { versao: 2, perfil: { ...b.perfil }, registros: [], semanais: [], meta: { ...b.meta } };
  out.perfil.nome = str(p.nome, 40);
  out.perfil.ultimaConsulta = validISO(p.ultimaConsulta) ? p.ultimaConsulta : '';
  out.perfil.focos = Array.isArray(p.focos) ? p.focos.filter(id => ITEM[id]).slice(0, 2) : [];
  const lb = p.lembrete && typeof p.lembrete === 'object' ? p.lembrete : {};
  out.perfil.lembrete = { hora: /^\d{2}:\d{2}$/.test(lb.hora) ? lb.hora : '21:00', ancora: str(lb.ancora, 60) };
  const cb = p.combinado && typeof p.combinado === 'object' ? p.combinado : {};
  const ct = Math.round(Number(cb.corte));
  out.perfil.combinado = { dose: str(cb.dose, 120), corte: ct >= 1 && ct <= 9 ? ct : 4, ajuste: str(cb.ajuste, 120) };
  out.perfil.modos = {};
  if (p.modos && typeof p.modos === 'object') Object.entries(p.modos).forEach(([id, v]) => { if (ITEM[id] && ['diario', 'semanal', 'off'].includes(v)) out.perfil.modos[id] = v; });
  const m = d.meta && typeof d.meta === 'object' ? d.meta : {};
  out.meta = { ...b.meta, criadoEm: str(m.criadoEm, 40) || b.meta.criadoEm, ultimoBackup: typeof m.ultimoBackup === 'string' && !isNaN(Date.parse(m.ultimoBackup)) ? m.ultimoBackup : null, persistPedido: !!m.persistPedido };
  const regs = {};
  (Array.isArray(d.registros) ? d.registros : []).forEach(r => {
    if (!r || typeof r !== 'object' || !validISO(r.data)) return;
    const dor = Number.isInteger(r.dor) && r.dor >= 0 && r.dor <= 10 ? r.dor : null;
    const rec = { data: r.data, itens: cleanItens(r.itens), dor, tags: Array.isArray(r.tags) ? r.tags.filter(t => TAG[t]) : [], nota: str(r.nota, 160), retro: !!r.retro, salvoEm: str(r.salvoEm, 40),
      exAcima: typeof r.exAcima === 'boolean' ? r.exAcima : null };
    const prev = regs[r.data]; if (!prev || (rec.salvoEm || '') >= (prev.salvoEm || '')) regs[r.data] = rec;   // um registro por dia: fica o mais recente
  });
  out.registros = Object.values(regs).sort((x, y) => x.data.localeCompare(y.data));
  const sem = {};
  (Array.isArray(d.semanais) ? d.semanais : []).forEach(s2 => { if (s2 && validISO(s2.data)) sem[s2.data] = { data: s2.data, itens: cleanItens(s2.itens), salvoEm: str(s2.salvoEm, 40) }; });
  out.semanais = Object.values(sem).filter(x => Object.keys(x.itens).length).sort((x, y) => x.data.localeCompare(y.data));
  return out;
}
let STORAGE_BLOCKED = false;
function loadDB() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      try { return normalizeDB(JSON.parse(raw)); }
      catch (e) {   // dado corrompido: guarda uma cópia bruta antes de qualquer nova gravação
        console.error(e);
        try { localStorage.setItem(KEY + '_corrompido_' + Date.now(), raw); } catch (e2) { }
      }
    }
  } catch (e) { console.error(e); STORAGE_BLOCKED = true; }
  return blankDB();
}
let DB = loadDB();
function saveDB() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; }
  catch (e) { showToast('Não foi possível salvar neste aparelho (memória cheia ou bloqueada).'); return false; }
}
function modoOf(id) { return DB.perfil.modos[id] || ITEM[id].modo; }
function dailyItems() { return ITEMS.filter(i => modoOf(i.id) === 'diario'); }
function weeklyItems() { return ITEMS.filter(i => modoOf(i.id) === 'semanal'); }
function corte() { return Number(DB.perfil.combinado.corte) || 4; }
function recordOn(iso) { return DB.registros.find(r => r.data === iso); }

async function askPersist() {
  try {
    if (navigator.storage && navigator.storage.persist && !DB.meta.persistPedido) {
      DB.meta.persistPedido = true; saveDB();
      await navigator.storage.persist();
    }
  } catch (e) { /* sem suporte */ }
}

/* ---------------------------------------------------------------------
   Registro diário e checagem semanal: uma pergunta por tela (Etapa 2, B1)
   --------------------------------------------------------------------- */
let form = { date: null, ans: {}, pain: null, tags: new Set(), nota: '', exAcima: null };
let wForm = { itens: {} };
const answered = v => isNum(v) || isEx(v);
const ADVANCE_MS = 600, DEBOUNCE_MS = 300;
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// screen: 'q' (pergunta) | 'review' | 'done' | 'saved' ; mode: 'daily' | 'weekly'
let FLOW = { mode: 'daily', steps: [], i: 0, screen: 'q', back: false, lastTap: 0, timer: null };

function defaultFormDate() { return new Date().getHours() < 4 ? addDays(todayISO(), -1) : todayISO(); }
const needsFollow = v => ['dentro', 'menos', 'limite'].includes(v);

function dailySteps() {
  const its = dailyItems();
  const acts = its.filter(i => i.tipo !== 'estado'), states = its.filter(i => i.tipo === 'estado');
  return [...acts, ...states].map(it => ({ kind: 'item', it })).concat([{ kind: 'pain' }, { kind: 'extra' }]);
}
function weeklySteps() { return weeklyItems().map(it => ({ kind: 'item', it })); }

function dayLabel(iso) { const t = todayISO(); return iso === t ? `hoje, ${brShort(iso)}` : iso === addDays(t, -1) ? `ontem, ${brShort(iso)}` : br(iso); }

/* Abre o formulário de um dia. Se o dia já tem registro, mostra o estado "salvo". */
function loadFormFor(iso) {
  const ex = recordOn(iso);
  form = { date: iso, ans: ex ? { ...ex.itens } : {}, pain: ex && isNum(ex.dor) ? ex.dor : null, tags: new Set(ex ? ex.tags : []), nota: ex ? ex.nota : '', exAcima: ex ? ex.exAcima : null };
  FLOW = { mode: 'daily', steps: dailySteps(), i: 0, screen: ex ? 'saved' : 'q', back: false, lastTap: 0, timer: null };
  renderFlow();
}
function setFormDate(iso) { loadFormFor(iso); }
function toggleFlowDate() { const t = todayISO(); setFormDate(form.date === t ? addDays(t, -1) : t); focusFlow(); }

function startWeekly() {
  wForm = { itens: {} };
  FLOW = { mode: 'weekly', steps: weeklySteps(), i: 0, screen: 'q', back: false, lastTap: 0, timer: null };
  if (!FLOW.steps.length) { loadFormFor(form.date || defaultFormDate()); return; }
  renderFlow(); focusFlow();
}
function cancelWeekly() { loadFormFor(form.date || defaultFormDate()); focusFlow(); }

function curAnswer(step) {
  if (step.kind === 'pain') return form.pain;
  if (step.kind !== 'item') return null;
  return FLOW.mode === 'weekly' ? wForm.itens[step.it.id] : form.ans[step.it.id];
}
function optionsFor(it, weekly) {
  if (it.tipo === 'exercicio') return EX_OPTS.map(([v, lbl]) => [v, lbl, '']);
  return it.tipo === 'acao' ? (weekly ? SCALES.acao_semanal : SCALES.acao) : SCALES.estado;
}
function answerLabel(it, v, weekly) {
  if (!answered(v)) return null;
  const o = optionsFor(it, weekly).find(x => x[0] === v); return o ? o[1] : String(v);
}
function questionText(step) {
  if (step.kind === 'pain') return form.date === todayISO() ? 'Na média, como esteve a sua dor hoje?' : `Na média, como esteve a sua dor em ${brShort(form.date)}?`;
  if (step.kind === 'extra') return 'Algo marcou o dia?';
  if (FLOW.mode === 'weekly') return step.it.w;
  if (step.it.tipo === 'exercicio') return 'Como foi o exercício hoje, perto do que você combinou?';
  if (step.it.id === 'pensamentos') return 'Consegui pensar na dor sem imaginar o pior';
  return step.it.d;
}

function renderFlow() {
  const el = $('flow'); if (!el) return;
  clearTimeout(FLOW.timer);
  if (FLOW.screen === 'review') { el.innerHTML = reviewHTML(); return; }
  if (FLOW.screen === 'done' || FLOW.screen === 'saved') { el.innerHTML = doneHTML(); return; }
  const n = FLOW.steps.length, st = FLOW.steps[FLOW.i]; if (!st) { FLOW.screen = 'review'; renderFlow(); return; }
  const weekly = FLOW.mode === 'weekly';
  const pct = Math.round((FLOW.i / n) * 100);
  const head = weekly
    ? `<div class="flow-date"><b>Checagem da semana</b> · pense nos últimos 7 dias <button type="button" class="link-btn" onclick="cancelWeekly()">Deixar para depois</button></div>`
    : `<div class="flow-date">Registrando <b>${dayLabel(form.date)}</b>${recordOn(form.date) ? ' (já salvo)' : ''} <button type="button" class="link-btn" onclick="toggleFlowDate()">${form.date === todayISO() ? 'Mudar para ontem' : 'Mudar para hoje'}</button></div>`;
  const intro = !weekly && FLOW.i === 0 ? `<p class="flow-intro"><b>Como foi o seu dia?</b> Leva menos de 1 minuto.</p>` : '';
  let body = '';
  if (st.kind === 'item') {
    const v = curAnswer(st);
    body = `<div class="opt-list" role="radiogroup" aria-labelledby="flow-q">${optionsFor(st.it, weekly).map(([val, lbl, emo]) => {
      const on = v === val;
      return `<button type="button" class="opt ${on ? 'selected' : ''}" role="radio" aria-checked="${on}" onclick='pickOption(${JSON.stringify(val)})'>
        ${emo ? `<span class="opt-emo" aria-hidden="true">${emo}</span>` : ''}<span class="opt-lbl">${lbl}</span><span class="opt-check" aria-hidden="true"></span></button>`;
    }).join('')}</div>${st.it.tipo === 'exercicio' && !weekly ? exFollowHTML() : ''}`;
  } else if (st.kind === 'pain') {
    const p = form.pain;
    body = `<div class="pain-pick">
      <div class="pain-big ${isNum(p) ? 'has' : ''}" ${isNum(p) ? `style="background:${getPainColor(p)};color:${painTextColor(p)}"` : ''} aria-hidden="true">${isNum(p) ? p : '–'}<span>/10</span></div>
      <div class="pain-grid" role="radiogroup" aria-labelledby="flow-q">${Array.from({ length: 11 }, (_, k) => {
        const on = p === k; const extra = k === 0 ? ', sem dor' : k === 10 ? ', pior dor que você imagina' : '';
        return `<button type="button" class="pain-btn ${on ? 'selected' : ''}" role="radio" aria-checked="${on}" aria-label="${k}${extra}" ${on ? `style="background:${getPainColor(k)};color:${painTextColor(k)}"` : ''} onclick="pickPain(${k})">${k}</button>`;
      }).join('')}</div>
      <div class="pain-strip" aria-hidden="true"></div>
      <div class="pain-anchors"><span>0 = sem dor</span><span>10 = pior dor que você imagina</span></div></div>`;
  } else {
    body = `<p class="flow-help">Opcional.</p>
      <div class="chip-row" style="margin-bottom:12px">${TAGS.map(t => `<button type="button" class="chip ${form.tags.has(t.id) ? 'selected' : ''}" aria-pressed="${form.tags.has(t.id)}" onclick="toggleTag('${t.id}')">${t.label}</button>`).join('')}</div>
      <label for="day-note" class="sr-only">Nota do dia</label>
      <textarea id="day-note" class="text-area" maxlength="160" placeholder="Uma frase, se quiser. Ex.: viagem longa de carro, discussão no trabalho." oninput="setNota(this.value)">${esc(form.nota || '')}</textarea>`;
  }
  const isAns = st.kind === 'extra' || answered(curAnswer(st));
  const last = FLOW.i === n - 1;
  const nextLbl = FLOW.back ? 'Voltar à revisão' : last ? 'Revisar' : 'Próxima';
  el.innerHTML = `<div class="flow-top">${head}
      <div class="flow-progress" aria-hidden="true"><div style="width:${pct}%"></div></div>
      <p class="flow-count">Pergunta ${FLOW.i + 1} de ${n}</p></div>
    ${intro}
    <div class="flow-card">
      <h2 class="flow-q" id="flow-q" tabindex="-1">${esc(questionText(st))}</h2>
      ${body}
    </div>
    <div class="flow-nav">
      ${FLOW.i > 0 ? `<button type="button" class="nav-link" onclick="flowPrev()">Voltar</button>` : '<span></span>'}
      ${isAns ? `<button type="button" class="nav-next" onclick="flowNext()">${nextLbl}</button>` : `<button type="button" class="nav-link" onclick="flowNext()">${st.kind === 'pain' ? 'Pular por agora' : 'Pular esta'}</button>`}
    </div>`;
}
function painTextColor(v) { return v >= 9 ? '#ffffff' : '#0f172a'; }
function exFollowHTML() {
  if (!needsFollow(form.ans.exercicio)) return '';
  return `<div class="ex-follow" id="ex-follow"><span id="ex-follow-q">Durante o exercício, a dor passou de ${corte()}?</span>
    <div class="opt-row" role="radiogroup" aria-labelledby="ex-follow-q">${[[true, 'Sim'], [false, 'Não']].map(([v, l]) => `<button type="button" class="opt opt-sm ${form.exAcima === v ? 'selected' : ''}" role="radio" aria-checked="${form.exAcima === v}" onclick="setExAcima(${v})"><span class="opt-lbl">${l}</span><span class="opt-check" aria-hidden="true"></span></button>`).join('')}</div></div>`;
}
function tapOK() { const now = Date.now(); if (now - FLOW.lastTap < DEBOUNCE_MS) return false; FLOW.lastTap = now; return true; }
function scheduleAdvance() {
  clearTimeout(FLOW.timer);
  document.querySelectorAll('#flow .opt, #flow .pain-btn').forEach(b => b.classList.add('locked'));
  FLOW.timer = setTimeout(() => flowNext(), ADVANCE_MS);
}
function pickOption(v) {
  if (!tapOK()) return;
  const st = FLOW.steps[FLOW.i]; if (!st || st.kind !== 'item') return;
  // tocar de novo na mesma opção não desmarca (evita desmarcar por toque duplo)
  if (FLOW.mode === 'weekly') wForm.itens[st.it.id] = v;
  else {
    form.ans[st.it.id] = v;
    if (st.it.tipo === 'exercicio') { if (!needsFollow(v)) form.exAcima = null; renderFlow(); if (needsFollow(v)) { const f = $('ex-follow'); if (f) f.querySelector('button').focus(); return; } }
  }
  if (st.it.tipo !== 'exercicio' || FLOW.mode === 'weekly') renderFlow();
  scheduleAdvance();
}
function setExAcima(v) { if (!tapOK()) return; form.exAcima = v; renderFlow(); scheduleAdvance(); }
function pickPain(v) { if (!tapOK()) return; form.pain = v; renderFlow(); scheduleAdvance(); }
function setNota(v) { form.nota = String(v || "").slice(0, 160); }
function toggleTag(id) { form.tags.has(id) ? form.tags.delete(id) : form.tags.add(id); const ta = $('day-note'); if (ta) form.nota = ta.value; renderFlow(); }
function focusFlow() { setTimeout(() => { const h = $('flow-q') || document.querySelector('#flow h2'); if (h) h.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); }, 30); }
function flowNext() {
  clearTimeout(FLOW.timer);
  const ta = $('day-note'); if (ta) form.nota = ta.value;
  if (FLOW.back || FLOW.i >= FLOW.steps.length - 1) { FLOW.back = false; FLOW.screen = 'review'; }
  else FLOW.i++;
  renderFlow(); focusFlow();
}
function flowPrev() { clearTimeout(FLOW.timer); const ta = $('day-note'); if (ta) form.nota = ta.value; if (FLOW.i > 0) FLOW.i--; FLOW.back = false; renderFlow(); focusFlow(); }
function goToStep(i) { FLOW.i = i; FLOW.back = true; FLOW.screen = 'q'; renderFlow(); focusFlow(); }

function reviewHTML() {
  const weekly = FLOW.mode === 'weekly';
  const rows = FLOW.steps.map((st, i) => {
    let lbl, val;
    if (st.kind === 'item') {
      lbl = st.it.s; val = answerLabel(st.it, curAnswer(st), weekly);
      if (!weekly && st.it.tipo === 'exercicio' && val && needsFollow(form.ans.exercicio) && typeof form.exAcima === 'boolean') val += form.exAcima ? ` · dor passou de ${corte()}` : ` · dor não passou de ${corte()}`;
    } else if (st.kind === 'pain') { lbl = 'Dor'; val = isNum(form.pain) ? `${form.pain} de 10` : null; }
    else { lbl = 'Marcadores e nota'; const parts = [...form.tags].map(t => TAG[t]).concat(form.nota ? [`“${form.nota}”`] : []); val = parts.length ? parts.join(' · ') : 'nada marcado'; }
    return `<button type="button" class="rev-row ${val ? '' : 'missing'}" onclick="goToStep(${i})"><span class="rev-lbl">${esc(lbl)}</span><span class="rev-val">${esc(val || 'não respondida')}</span></button>`;
  }).join('');
  const canSave = weekly ? Object.values(wForm.itens).some(answered) : isNum(form.pain);
  const motive = weekly ? 'Responda ao menos uma pergunta para salvar.' : 'Falta só a dor de hoje.';
  const saveLbl = weekly ? 'Salvar checagem semanal' : (recordOn(form.date) ? 'Atualizar registro' : 'Salvar registro');
  return `<div class="flow-top"><div class="flow-date">${weekly ? '<b>Checagem da semana</b>' : `Registrando <b>${dayLabel(form.date)}</b>`}</div>
      <div class="flow-progress" aria-hidden="true"><div style="width:100%"></div></div></div>
    <div class="flow-card">
      <h2 class="flow-q" id="flow-q" tabindex="-1">Confira antes de salvar.</h2>
      <p class="flow-help">Toque numa resposta para mudar.</p>
      <div class="rev-list">${rows}</div>
    </div>
    ${canSave ? '' : `<p class="save-motive" id="save-motive">${motive}</p>`}
    <button type="button" class="submit-btn" id="save-btn" ${canSave ? '' : 'disabled aria-describedby="save-motive"'} onclick="${weekly ? 'saveWeekly()' : 'saveDaily()'}">${saveLbl}</button>
    <div class="flow-nav"><button type="button" class="nav-link" onclick="FLOW.screen='q';FLOW.i=FLOW.steps.length-1;renderFlow();focusFlow()">Voltar</button>${weekly ? '<button type="button" class="nav-link" onclick="cancelWeekly()">Deixar para depois</button>' : '<span></span>'}</div>`;
}

function weeklyDue() {
  if (!weeklyItems().length) return false;
  const lw = DB.semanais.length ? DB.semanais[DB.semanais.length - 1] : null;
  return !lw || diffDays(lw.data, todayISO()) >= 7;
}
function doneHTML() {
  const weekly = FLOW.mode === 'weekly';
  const nW = weeklyItems().length;
  const offer = !weekly && weeklyDue() ? `<div class="notice notice-info" style="text-align:left"><p>Hoje também tem a checagem da semana (${nW} ${nW === 1 ? 'pergunta' : 'perguntas'}).</p>
      <div class="btn-row"><button type="button" class="export-btn export-btn-secondary" onclick="startWeekly()">Fazer agora</button><button type="button" class="link-btn" onclick="this.closest('.notice').remove()">Deixar para depois</button></div></div>` : '';
  const title = weekly ? 'Checagem semanal salva.' : FLOW.screen === 'done' ? 'Registro salvo.' : `O registro de ${form.date === todayISO() ? 'hoje' : form.date === addDays(todayISO(), -1) ? `ontem (${brShort(form.date)})` : br(form.date)} já está salvo.`;
  const sub = weekly ? 'Obrigado. Ela aparece no Histórico e no relatório.' : FLOW.screen === 'done' ? 'Obrigado por registrar, seja qual for o dia.' : 'Você pode revisar e mudar as respostas, se quiser.';
  const other = form.date === todayISO() ? addDays(todayISO(), -1) : todayISO();
  return `<div class="flow-card done-card">
      <div class="done-icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
      <h2 class="flow-q" id="flow-q" tabindex="-1">${esc(title)}</h2>
      <p class="flow-help">${sub}</p>
    </div>
    ${offer}
    <div class="btn-col">
      <button type="button" class="submit-btn" onclick="switchTab('painel')">Ver meu painel</button>
      ${weekly ? '' : `<button type="button" class="export-btn" onclick="FLOW.screen='review';renderFlow();focusFlow()">Revisar este registro</button>`}
      ${weekly ? '' : `<button type="button" class="link-btn" onclick="setFormDate('${other}');focusFlow()">${recordOn(other) ? 'Ver' : 'Registrar'} ${other === todayISO() ? 'hoje' : 'ontem'}, ${brShort(other)}</button>`}
    </div>`;
}

function saveDaily() {
  if (!isNum(form.pain)) { showToast('Falta só a dor de hoje.'); return; }
  const now = new Date();
  const retro = form.date !== todayISO() && now.getHours() >= 4;
  const prev = recordOn(form.date);
  const entry = {
    data: form.date, itens: Object.fromEntries(Object.entries(form.ans).filter(([id, v]) => ITEM[id] && answered(v))),
    dor: form.pain, tags: [...form.tags], nota: String(form.nota || '').trim().slice(0, 160), retro: prev ? (prev.retro && retro) : retro, salvoEm: now.toISOString(),
    exAcima: needsFollow(form.ans.exercicio) && typeof form.exAcima === 'boolean' ? form.exAcima : null
  };
  const backup = DB.registros.slice();
  const i = DB.registros.findIndex(r => r.data === form.date);
  if (i >= 0) DB.registros[i] = entry; else DB.registros.push(entry);
  DB.registros.sort((a, b) => a.data.localeCompare(b.data));
  if (!saveDB()) { DB.registros = backup; return; }
  askPersist();
  FLOW.screen = 'done';
  refreshAll(); renderFlow(); focusFlow();
}
function saveWeekly() {
  const itens = Object.fromEntries(Object.entries(wForm.itens).filter(([id, v]) => ITEM[id] && answered(v)));
  if (!Object.keys(itens).length) { showToast('Responda ao menos uma pergunta para salvar.'); return; }
  const t = todayISO(); const backup = DB.semanais.slice();
  DB.semanais = DB.semanais.filter(s => s.data !== t);
  DB.semanais.push({ data: t, itens, salvoEm: new Date().toISOString() });
  DB.semanais.sort((a, b) => a.data.localeCompare(b.data));
  if (!saveDB()) { DB.semanais = backup; return; }
  FLOW.screen = 'done'; refreshAll(); renderFlow(); focusFlow();
}
function renderWeekly() { /* a checagem semanal agora é oferecida na tela de conclusão */ }

/* ---------------------------------------------------------------------
   Avisos (instalação, navegador embutido, cópia de segurança, alertas)
   --------------------------------------------------------------------- */
function consistency(days = 14) {
  const t = todayISO(); let n = 0;
  for (let i = 0; i < days; i++) if (recordOn(addDays(t, -i))) n++;
  return n;
}
function backupDue() {
  if (DB.registros.length < 7) return false;
  return !DB.meta.ultimoBackup || diffDays(DB.meta.ultimoBackup.slice(0, 10), todayISO()) >= 14;
}
function clinicalAlerts() {
  const out = []; const t = todayISO();
  // usa os 3 dias mais recentes consecutivos que tenham registro
  const recent = DB.registros.slice(-3);
  const consecutive = recent.length === 3 && diffDays(recent[0].data, recent[2].data) === 2 && diffDays(recent[2].data, t) <= 1;
  if (consecutive && recent.every(r => isNum(r.dor) && r.dor >= 8)) {
    out.push(`<div class="notice notice-alert"><p><b>Sua dor ficou forte nos últimos 3 dias registrados.</b> Avise o seu fisioterapeuta, sem esperar a próxima consulta.</p>
      <p><button type="button" class="export-btn" onclick="sendToPhysio()">Avisar meu fisioterapeuta</button></p>
      <p>Se surgirem sintomas novos ou muito diferentes do habitual (por exemplo perda de força, dormência que se espalha, febre, alteração para urinar ou evacuar), procure atendimento médico.</p></div>`);
  }
  if (consecutive && recent.every(r => r.itens && r.itens.humor === 0)) {
    out.push(`<div class="notice notice-alert"><p><b>Seu humor esteve muito mal nos últimos 3 dias registrados.</b> Vale contar isso ao seu fisioterapeuta.</p>
      <p>Se você estiver se sentindo muito para baixo, procure apoio. O CVV atende de graça, 24 horas, pelo telefone <a href="tel:188">188</a> ou em cvv.org.br.</p></div>`);
  }
  return out;
}
function installNotice() {
  if (ENV.inApp) return `<div class="notice notice-warn"><p><b>Abra no ${ENV.ios ? 'Safari' : 'Chrome'} antes de começar.</b> Aqui dentro de outro aplicativo (WhatsApp, Instagram etc.), os registros podem sumir.</p><p><button type="button" class="export-btn" onclick="copyText(location.href).then(ok=>showToast(ok?'Link copiado. Cole no ${ENV.ios ? 'Safari' : 'Chrome'}.':'Copie o endereço pelo menu do aplicativo.'))">Copiar link</button></p></div>`;
  if (ENV.ios && !ENV.standalone) return `<div class="notice notice-warn"><p><b>Registre sempre pelo ícone na Tela de Início.</b> No Safari, os dados ficam separados e podem ser apagados se ele ficar 7 dias sem uso.</p><p>Como adicionar: toque em Compartilhar e depois em "Adicionar à Tela de Início".</p></div>`;
  return '';
}
function backupNotice() {
  if (!backupDue()) return '';
  return `<div class="notice notice-warn"><p><b>Faça uma cópia de segurança.</b> Seus registros só existem neste celular. Última cópia: ${DB.meta.ultimoBackup ? br(DB.meta.ultimoBackup.slice(0, 10)) : 'nunca'}.</p>
    <button type="button" class="export-btn" onclick="doBackup()">Salvar cópia</button></div>`;
}
function renderNotices() {
  // Registrar: um aviso por vez, na ordem de prioridade (alerta clínico > ambiente > cópia)
  const al = clinicalAlerts();
  const blocked = STORAGE_BLOCKED ? `<div class="notice notice-alert"><p><b>Este navegador não está deixando o app guardar dados.</b> Os registros não ficam salvos. Saia da navegação privada ou abra o link no ${ENV.ios ? 'Safari' : 'Chrome'}.</p></div>` : '';
  $('notices-registrar').innerHTML = [...al, blocked, installNotice(), backupNotice()].filter(Boolean)[0] || '';
  $('notices-painel').innerHTML = al.join('');
}

/* ---------------------------------------------------------------------
   Painel do paciente
   --------------------------------------------------------------------- */
function windowRecords(endIso, days) { const start = addDays(endIso, -(days - 1)); return DB.registros.filter(r => r.data >= start && r.data <= endIso); }
function levelWord(m) { return !isNum(m) ? 'sem dados' : m >= 2.5 ? 'muito a seu favor' : m >= 1.75 ? 'a seu favor' : m >= 1 ? 'mais difícil' : 'muito difícil'; }
function itemMean(recs, id) { return mean(recs.map(r => r.itens && r.itens[id]).filter(isNum)); }

function updateDashboard() {
  const t = todayISO(); const c14 = consistency(14);
  $('dash-consistency').textContent = `${c14} de 14`;
  $('dash-total').textContent = DB.registros.length;

  const week = windowRecords(t, 7), prev = windowRecords(addDays(t, -7), 7);

  // Foco combinado na consulta (definido pelo fisioterapeuta)
  const focos = DB.perfil.focos.filter(id => ITEM[id]);
  const ends = '<div class="bar-ends" aria-hidden="true"><span>mais difícil</span><span>mais a seu favor</span></div>';
  const barRow = (id, m, extra) => `<div class="bar-row" role="listitem" aria-label="${esc(ITEM[id].s)}: ${levelWord(m)}${extra ? ', ' + extra : ''}"><span class="bar-name">${esc(ITEM[id].s)}${extra ? ` <span class="bar-note">· ${extra}</span>` : ''}</span>
        <div class="bar-track"><div class="bar-fill dom-${ITEM[id].dom}" style="width:${isNum(m) ? Math.max(4, (m / 3) * 100) : 0}%"></div></div></div>`;
  $('dash-focus').innerHTML = focos.length ? `<div class="dash-card"><h2 class="dash-title">Seu foco combinado</h2><p class="dash-sub" style="margin-bottom:12px">Esta semana comparada com a semana anterior.</p>
    ${ends}<div class="bar-list" role="list">${focos.map(id => {
      const m = itemMean(week, id), p = itemMean(prev, id);
      const delta = isNum(m) && isNum(p) ? m - p : null;
      const msg = delta == null ? 'ainda sem comparação' : (delta > 0.25 ? 'melhorou' : delta < -0.25 ? 'ficou mais difícil' : 'parecido');
      return barRow(id, m, msg);
    }).join('')}</div></div>` : '';

  // Semana: o que esteve a favor e o que levar à consulta
  if (week.length < 3) {
    $('dash-week').innerHTML = `<div class="empty-state"><div class="empty-icon" aria-hidden="true">🌱</div><h3 class="empty-title">Seu painel aparece aqui.</h3>
      <p class="empty-desc">Depois de 3 dias registrados na semana, você começa a ver o seu padrão. Nos últimos 7 dias: <strong>${week.length}</strong>.</p>
      <button class="export-btn export-btn-secondary" onclick="switchTab('registrar')">Fazer o registro de hoje</button></div>`;
  } else {
    const means = dailyItems().map(it => ({ it, m: itemMean(week, it.id) })).filter(x => isNum(x.m)).sort((a, b) => b.m - a.m);
    const good = means.filter(x => x.m >= 2).slice(0, 3);
    const low = means.length ? means[means.length - 1] : null;
    $('dash-week').innerHTML = `
      ${good.length ? `<div class="notice notice-safe role-card"><span class="role-ico" aria-hidden="true">✓</span><p><b>O que esteve a seu favor nesta semana:</b> ${good.map(x => esc(x.it.s)).join(', ')}.</p></div>` : ''}
      ${low && low.m < 1.5 ? `<div class="notice notice-info role-card"><span class="role-ico" aria-hidden="true">💬</span><p><b>Para levar à consulta:</b> ${esc(low.it.s).toLowerCase()} esteve mais difícil nesta semana.</p></div>` : ''}
      ${exWeekHTML(week)}
      <div class="dash-card"><h2 class="dash-title">Sua semana</h2><p class="dash-sub" style="margin-bottom:14px">${week.length} registros entre ${brShort(addDays(t, -6))} e ${brShort(t)}.</p>
      ${ends}<div class="bar-list" role="list">${means.map(x => barRow(x.it.id, x.m)).join('')}</div></div>`;
  }

  renderPainTrend();

}

function exWeekHTML(week) {
  if (modoOf('exercicio') !== 'diario') return '';
  const c = { dentro: 0, menos: 0, limite: 0, nao: 0 }; let n = 0;
  week.forEach(r => { const v = r.itens.exercicio; if (isEx(v)) { c[v]++; n++; } });
  if (!n) return '';
  const msg = c.limite ? `<p>Em ${c.limite} dia(s) o exercício passou do combinado. Conte na consulta para ajustar juntos.</p>` : '';
  return `<div class="notice ${c.limite ? 'notice-warn' : c.dentro >= n / 2 ? 'notice-safe' : 'notice-info'}"><p><b>Exercício nesta semana:</b> dentro do combinado em ${c.dentro} de ${n} dia(s) respondidos${c.menos ? `, menos que o combinado em ${c.menos}` : ''}${c.nao ? `, não fez em ${c.nao}` : ''}.</p>${msg}</div>`;
}

let trendObs = null, trendLastW = 0;
function trendInnerWidth(svg) { const el = svg.parentElement; const cs = getComputedStyle(el); return Math.round(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)); }
function renderPainTrend() {
  const svg = $('pain-trend-svg'); const t = todayISO(); const N = 28;
  // Desenha na largura real do cartão: 13 no código = 13 px na tela (v2.3)
  const W = Math.max(240, trendInnerWidth(svg) || 320);
  trendLastW = W;
  const H = 210, pl = 28, pr = 12, pt = 18, pb = 30, pw = W - pl - pr, ph = H - pt - pb;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
  const days = Array.from({ length: N }, (_, i) => addDays(t, -(N - 1 - i)));
  const x = i => pl + (i / (N - 1)) * pw, y = v => pt + ph - (v / 10) * ph;
  let s = '';
  [0, 5, 10].forEach(l => { s += `<line x1="${pl}" y1="${y(l)}" x2="${W - pr}" y2="${y(l)}" stroke="#e2e8f0"/><text x="${pl - 6}" y="${y(l) + 4}" text-anchor="end" fill="#64748b" font-size="13">${l}</text>`; });
  const pts = days.map((d, i) => { const r = recordOn(d); return r && isNum(r.dor) ? { i, d, v: r.dor, r } : null; });
  for (let i = 1; i < N; i++) if (pts[i] && pts[i - 1]) s += `<line x1="${x(i - 1)}" y1="${y(pts[i - 1].v)}" x2="${x(i)}" y2="${y(pts[i].v)}" stroke="#475569" stroke-width="2.5" stroke-linecap="round"/>`;
  days.forEach((d, i) => { if (!pts[i]) s += `<line x1="${x(i)}" y1="${H - pb + 2}" x2="${x(i)}" y2="${H - pb + 6}" stroke="#94a3b8" stroke-width="1.5"/>`; });
  pts.forEach(p => {
    if (!p) return;
    s += `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="4" fill="${getPainColor(p.v)}" stroke="#0f172a" stroke-width="1.5"/>`;
    if ((p.r.tags && p.r.tags.length) || p.r.nota) s += `<text x="${x(p.i)}" y="${y(p.v) - 9}" text-anchor="middle" font-size="10" fill="#4459A0" aria-hidden="true">▲</text>`;
  });
  [0, 9, 18, 27].forEach(i => { const anchor = i === 0 ? 'start' : i === 27 ? 'end' : 'middle'; s += `<text x="${x(i)}" y="${H - 8}" text-anchor="${anchor}" fill="#64748b" font-size="13">${brShort(days[i])}</text>`; });
  s += `<g id="trend-hl"></g>`;
  if (!pts.some(Boolean)) s += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#64748b" font-size="14">Nenhum registro nas últimas 4 semanas</text>`;
  svg.innerHTML = s;
  // Resumo em texto para leitor de tela
  const vals = pts.filter(Boolean).map(p => p.v);
  svg.setAttribute('aria-label', vals.length ? `Dor nas últimas 4 semanas: ${vals.length} ${vals.length === 1 ? 'dia registrado' : 'dias registrados'}, média ${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1).replace('.', ',')}, entre ${Math.min(...vals)} e ${Math.max(...vals)}.` : 'Nenhum registro de dor nas últimas 4 semanas.');
  // Toque: mostra o dia mais próximo (alvo por coluna, não por ponto)
  const pick = ev => {
    const rect = svg.getBoundingClientRect(); const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
    const i = Math.max(0, Math.min(N - 1, Math.round((cx - pl) / pw * (N - 1)))); const p = pts[i]; const hl = $('trend-hl'); if (!hl) return;
    const wd = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(days[i] + 'T12:00:00').getDay()];
    const lbl = `${wd}, ${brShort(days[i])} · ` + (p ? `dor ${p.v}${p.r.nota ? ' · com nota' : ''}${p.r.tags && p.r.tags.length ? ' · ' + p.r.tags.join(', ') : ''}` : 'sem registro');
    hl.innerHTML = `<line x1="${x(i)}" y1="${pt}" x2="${x(i)}" y2="${H - pb}" stroke="#142c54" stroke-width="1" stroke-dasharray="3 3"/>` +
      (p ? `<circle cx="${x(i)}" cy="${y(p.v)}" r="7" fill="${getPainColor(p.v)}" stroke="#0f172a" stroke-width="2"/>` : '');
    let tip = $('trend-tip');
    if (!tip) { tip = document.createElement('p'); tip.id = 'trend-tip'; tip.setAttribute('aria-live', 'polite'); tip.style.cssText = 'margin:8px 0 0;padding:8px 12px;border-radius:10px;background:#0d1e3a;color:#fff;font-size:0.8125rem;font-weight:500;text-align:center'; svg.after(tip); }
    tip.textContent = lbl;
  };
  svg.onclick = pick; svg.ontouchmove = pick; svg.style.touchAction = 'pan-y';
  if (!trendObs && window.ResizeObserver) {
    trendObs = new ResizeObserver(() => { const w = trendInnerWidth(svg); if (w && Math.abs(w - trendLastW) > 4) renderPainTrend(); });
    trendObs.observe(svg.parentElement);
  }
}

/* ---------------------------------------------------------------------
   Histórico
   --------------------------------------------------------------------- */
function weekStart(iso) { const d = dateOf(iso); const wd = (d.getDay() + 6) % 7; return addDays(iso, -wd); } // semana de segunda a domingo
function renderHistoryList() {
  const list = $('history-list');
  const n = DB.registros.length;
  $('hist-count-label').textContent = `${n} ${n === 1 ? 'registro diário' : 'registros diários'} · ${DB.semanais.length} ${DB.semanais.length === 1 ? 'checagem semanal' : 'checagens semanais'}`;
  if (!n && !DB.semanais.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon" aria-hidden="true">📅</div><h3 class="empty-title">Nenhum registro ainda</h3><p class="empty-desc">Seus registros aparecem aqui, do mais recente para o mais antigo.</p></div>`;
    return;
  }
  const t = todayISO(), y = addDays(t, -1);
  const all = [...DB.registros.map(r => r.data), ...DB.semanais.map(r => r.data)].sort();
  const firstW = weekStart(all[0]); let ws = weekStart(all[all.length - 1] > t ? all[all.length - 1] : t);
  const groups = [];
  while (ws >= firstW) {
    const we = addDays(ws, 6);
    const ent = [...DB.registros.filter(r => r.data >= ws && r.data <= we).map(r => ({ k: 'd', r })), ...DB.semanais.filter(r => r.data >= ws && r.data <= we).map(r => ({ k: 'w', r }))]
      .sort((a, b) => b.r.data.localeCompare(a.r.data) || (a.k === 'w' ? -1 : 1));
    groups.push({ ws, we, ent }); ws = addDays(ws, -7);
  }
  list.innerHTML = groups.map(({ ws, we, ent }) => `<h3 class="week-head">Semana de ${brShort(ws)} a ${brShort(we)}</h3>` + (ent.length ? ent.map(({ k, r }) => {
    if (k === 'w') {
      const its = Object.entries(r.itens || {}).map(([id, v]) => ITEM[id] ? `${esc(ITEM[id].s)}: ${esc(answerLabel(ITEM[id], v, true) || v)}` : '').filter(Boolean);
      return `<div class="history-card weekly"><div class="history-card-header"><div class="history-date">${br(r.data)} <small class="wk-lbl">Checagem semanal</small></div></div>
        <div class="hist-weekly">${its.join(' · ')}</div></div>`;
    }
    const wd = WEEKDAYS[dateOf(r.data).getDay()];
    const bars = ITEMS.filter(it => isNum(r.itens[it.id])).map(it => `<div class="mini-bar" title="${esc(it.s)}: ${esc(answerLabel(it, r.itens[it.id], false))}"><div class="mini-bar-fill dom-${it.dom}" style="height:${Math.max(15, (r.itens[it.id] / 3) * 100)}%"></div></div>`).join('');
    const editable = r.data === t || r.data === y;
    return `<div class="history-card"><div class="history-card-header">
        <div class="history-date"><span>${br(r.data)}</span><small class="wd">${wd}</small>${r.data === t ? '<small>(Hoje)</small>' : ''}${r.retro ? '<span class="tag tag-retro">preenchido depois</span>' : ''}</div>
        <span class="pain-badge" style="background-color:${isNum(r.dor) ? getPainColor(r.dor) : '#e2e8f0'};color:${isNum(r.dor) ? painTextColor(r.dor) : '#0f172a'}">Dor ${isNum(r.dor) ? r.dor : '–'}/10</span></div>
      ${bars ? `<div class="mini-matrix" aria-hidden="true">${bars}</div>` : ''}
      ${isEx(r.itens.exercicio) ? `<span class="tag ${r.itens.exercicio === 'limite' ? 'tag-warn' : ''}">Exercício: ${EX_LABEL[r.itens.exercicio].toLowerCase()}${r.exAcima === true ? ` · dor passou de ${corte()}` : ''}</span>` : ''}
      ${(r.tags || []).map(tg => `<span class="tag">${esc(TAG[tg] || tg)}</span>`).join('')}
      ${r.nota ? `<div class="hist-note">“${esc(r.nota)}”</div>` : ''}
      ${editable ? `<div style="margin-top:10px"><button type="button" class="export-btn" onclick="switchTab('registrar');setFormDate('${r.data}');FLOW.screen='review';renderFlow();focusFlow()">Editar</button></div>` : ''}
    </div>`;
  }).join('') : '<p class="week-empty">Nenhum registro nesta semana.</p>')).join('');
}

/* ---------------------------------------------------------------------
   Arquivos: salvar, compartilhar, cópia de segurança, restauração
   --------------------------------------------------------------------- */
function fileSlug() {
  const n = (DB.perfil.nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return n ? '_' + n.slice(0, 24) : '';
}
async function saveFile(filename, blob) {
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      const dl = await window.claude.use('downloads');
      if (dl) { await dl.save({ filename, data: blob }); return true; }
    }
  } catch (e) { console.warn(e); }
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
async function shareOrSave(filename, blob, title) {
  try {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return true;
    }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  return saveFile(filename, blob);
}
function backupBlob() { return new Blob([JSON.stringify({ ...DB, exportadoEm: new Date().toISOString(), app: 'MonitoraDOR' }, null, 1)], { type: 'application/json' }); }
async function doBackup() {
  const ok = await saveFile(`MonitoraDOR${fileSlug()}_copia_${todayISO()}.json`, backupBlob());
  if (ok) { DB.meta.ultimoBackup = new Date().toISOString(); saveDB(); showToast('Cópia salva. Guarde o arquivo em local seguro.'); refreshAll(); if ($('tab-ajustes').classList.contains('active')) renderSettings(); }
}
async function sendToPhysio() {
  if (!DB.registros.length) { showToast('Registre pelo menos um dia para poder enviar.'); return; }
  const base = `MonitoraDOR${fileSlug()}_${todayISO()}`;
  const json = new File([backupBlob()], base + '.json', { type: 'application/json' });
  let pdf = null;
  try { const [a, b] = ownReportRange(); pdf = new File([reportPdf(computeReport(DB, a, b))], base + '.pdf', { type: 'application/pdf' }); } catch (e) { console.error(e); }
  const files = pdf ? [pdf, json] : [json];
  let ok = false;
  try {
    if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, title: 'MonitoraDOR' }); ok = true; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  if (!ok) { for (const f of files) await saveFile(f.name, f); ok = true; }
  DB.meta.ultimoBackup = new Date().toISOString(); saveDB(); refreshAll();
  showToast('Pronto. Esse envio também serve como cópia de segurança.');
}
function mergeInto(target, incoming) {
  let added = 0, updated = 0;
  incoming.registros.forEach(r => {
    const i = target.registros.findIndex(x => x.data === r.data);
    if (i < 0) { target.registros.push(r); added++; }
    else if ((r.salvoEm || '') > (target.registros[i].salvoEm || '')) { target.registros[i] = r; updated++; }
  });
  incoming.semanais.forEach(s => { if (!target.semanais.some(x => x.data === s.data)) { target.semanais.push(s); added++; } });
  target.registros.sort((a, b) => a.data.localeCompare(b.data)); target.semanais.sort((a, b) => a.data.localeCompare(b.data));
  ['nome', 'ultimaConsulta'].forEach(k => { if (!target.perfil[k] && incoming.perfil[k]) target.perfil[k] = incoming.perfil[k]; });
  if (!target.perfil.focos.length) target.perfil.focos = incoming.perfil.focos;
  if (!Object.keys(target.perfil.modos).length) target.perfil.modos = incoming.perfil.modos;
  if (!target.perfil.combinado.dose && incoming.perfil.combinado && incoming.perfil.combinado.dose) target.perfil.combinado = incoming.perfil.combinado;
  return { added, updated };
}
function readFileText(file) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsText(file); }); }

/* Lê um arquivo enviado pelo paciente: cópia (.json) ou planilha (.csv) desta versão */
function parsePatientFile(text) {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('{')) return normalizeDB(JSON.parse(trimmed));
  const rows = parseCSV(trimmed); if (rows.length < 2) throw new Error('Arquivo vazio');
  const head = rows[0].map(h => h.trim());
  if (head[0] !== 'Paciente') throw new Error('Formato desconhecido');
  const ix = k => head.indexOf(k); const db = blankDB();
  rows.slice(1).forEach(c => {
    const tipo = c[ix('Tipo')]; if (tipo !== 'diario' && tipo !== 'semanal') return;
    const itens = {}; ITEMS.forEach(it => { const j = ix(it.id); const v = j >= 0 ? c[j] : ''; if (v !== '' && v !== undefined) itens[it.id] = isEx(v) ? v : Number(v); });
    if (tipo === 'semanal') { db.semanais.push({ data: c[ix('Data')], itens, salvoEm: '' }); return; }
    const ea = c[ix('Exercicio_dor_acima_corte')];
    db.registros.push({ data: c[ix('Data')], itens, dor: c[ix('Dor_0_10')] === '' ? null : Number(c[ix('Dor_0_10')]), tags: (c[ix('Marcadores')] || '').split('|').filter(Boolean), nota: c[ix('Nota')] || '', retro: c[ix('Preenchido_depois')] === 'sim', salvoEm: '', exAcima: ea === 'sim' ? true : ea === 'nao' ? false : null });
    if (!db.perfil.nome) db.perfil.nome = c[0];
  });
  db.registros.sort((x, y) => x.data.localeCompare(y.data));
  return db;
}
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function exportCSV() {
  if (!DB.registros.length && !DB.semanais.length) { showToast('Registre pelo menos um dia para baixar a planilha.'); return; }
  // texto livre entre aspas; prefixo ' neutraliza fórmulas (=, +, -, @) ao abrir no Excel/Sheets
  const q = s => { let t = String(s); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const nome = DB.perfil.nome || '';
  const head = ['Paciente', 'Tipo', 'Data', 'Dia_semana', 'Dor_0_10', ...ITEMS.map(i => i.id), 'Exercicio_dor_acima_corte', 'Marcadores', 'Nota', 'Preenchido_depois'];
  const cell = v => isNum(v) ? v : isEx(v) ? v : '';
  const SEP = ';';
  const lines = [head.join(SEP)];
  DB.registros.forEach(r => lines.push([q(nome), 'diario', r.data, WEEKDAYS[dateOf(r.data).getDay()], isNum(r.dor) ? r.dor : '', ...ITEMS.map(i => cell(r.itens[i.id])), r.exAcima === true ? 'sim' : r.exAcima === false ? 'nao' : '', q((r.tags || []).join('|')), q(r.nota || ''), r.retro ? 'sim' : ''].join(SEP)));
  DB.semanais.forEach(s => lines.push([q(nome), 'semanal', s.data, WEEKDAYS[dateOf(s.data).getDay()], '', ...ITEMS.map(i => cell(s.itens[i.id])), '', '', '', ''].join(SEP)));
  saveFile(`MonitoraDOR${fileSlug()}_${todayISO()}.csv`, new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    .then(() => showToast('Planilha salva em Downloads.'));
}

/* Lembrete no calendário (.ics) */
function downloadICS() {
  const hora = DB.perfil.lembrete.hora || '21:00';
  const ancora = DB.perfil.lembrete.ancora || '';
  const [h, m] = hora.split(':');
  const start = todayISO().replace(/-/g, '') + 'T' + h.padStart(2, '0') + m.padStart(2, '0') + '00';
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const desc = 'Abra o MonitoraDOR e faça o registro do dia (menos de 1 minuto).' + (ancora ? ` Combinado: logo depois de ${ancora}.` : '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MonitoraDOR//PT-BR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:monitorador-${Date.now()}@monitorador`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
    'SUMMARY:Registrar o MonitoraDOR', `DESCRIPTION:${desc.replace(/[,;]/g, m2 => '\\' + m2)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Registrar o MonitoraDOR', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  saveFile('lembrete_MonitoraDOR.ics', new Blob([ics], { type: 'text/calendar' }))
    .then(() => showToast('Abra o arquivo baixado para adicionar o lembrete ao calendário.'));
}

/* ---------------------------------------------------------------------
   Relatório clínico (cálculo)
   --------------------------------------------------------------------- */
function computeReport(data, start, end) {
  const days = []; for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const by = {}; data.registros.forEach(r => { if (r.data >= start && r.data <= end) by[r.data] = r; });
  const recs = days.map(d => by[d]).filter(Boolean);
  const withPain = recs.filter(r => isNum(r.dor));
  let maxGap = 0, cur = 0; days.forEach(d => { if (by[d]) cur = 0; else { cur++; maxGap = Math.max(maxGap, cur); } });
  const pv = withPain.map(r => r.dor); const med = median(pv);
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    const ds = days.slice(i, i + 7); const v = ds.map(d => by[d]).filter(r => r && isNum(r.dor)).map(r => r.dor);
    weeks.push({ ini: ds[0], fim: ds[ds.length - 1], dias: ds.length, n: v.length, mean: mean(v), sd: sd(v), min: v.length ? Math.min(...v) : null, max: v.length ? Math.max(...v) : null });
  }
  const flares = pv.length >= 7 ? withPain.filter(r => r.dor >= med + 2).map(r => r.data) : [];
  const enough = withPain.length >= MIN_ASSOC;
  const ids = ITEMS.filter(it => recs.some(r => isNum(r.itens[it.id]))).map(it => it.id);
  const items = ids.map(id => {
    const vals = recs.map(r => r.itens[id]).filter(isNum);
    const o = { id, n: vals.length, mean: mean(vals), sd: sd(vals) };
    o.lowVar = vals.length >= 5 && (o.sd == null || o.sd < 0.4);
    if (enough) {
      const pairs = withPain.filter(r => isNum(r.itens[id])).map(r => [r.itens[id], r.dor]);
      const lo = pairs.filter(p => p[1] < med).map(p => p[0]), hi = pairs.filter(p => p[1] > med).map(p => p[0]);
      if (lo.length >= 3 && hi.length >= 3) { o.diff = mean(lo) - mean(hi); o.nLo = lo.length; o.nHi = hi.length; }
      if (pairs.length >= 10) { o.rho = spearman(pairs.map(p => p[0]), pairs.map(p => p[1])); o.nRho = pairs.length; }
      const lag = [];
      recs.forEach(r => { const nx = by[addDays(r.data, 1)]; if (isNum(r.itens[id]) && nx && isNum(nx.dor)) lag.push([r.itens[id], nx.dor]); });
      if (lag.length >= 10) { o.rhoLag = spearman(lag.map(p => p[0]), lag.map(p => p[1])); o.nLag = lag.length; }
    }
    return o;
  });
  const hyp = items.filter(o => !o.lowVar && ((isNum(o.rho) && Math.abs(o.rho) >= 0.3) || (isNum(o.rhoLag) && Math.abs(o.rhoLag) >= 0.3)))
    .sort((a, b) => Math.max(Math.abs(b.rho || 0), Math.abs(b.rhoLag || 0)) - Math.max(Math.abs(a.rho || 0), Math.abs(a.rhoLag || 0))).slice(0, 5);
  const weekly = data.semanais.filter(s => s.data >= start && s.data <= end);
  // Exercício: respostas, sessões acima do corte e dor do dia seguinte por resposta
  const exRecs = recs.filter(r => isEx(r.itens.exercicio));
  const ex = exRecs.length ? {
    n: exRecs.length,
    cats: EX_OPTS.map(([code, label]) => {
      const rs = exRecs.filter(r => r.itens.exercicio === code);
      const nx = rs.map(r => by[addDays(r.data, 1)]).filter(x => x && isNum(x.dor)).map(x => x.dor);
      const same = rs.filter(r => isNum(r.dor)).map(r => r.dor);
      return { code, label, n: rs.length, painSame: mean(same), painNext: mean(nx), nNext: nx.length };
    }),
    sessoes: exRecs.filter(r => ['dentro', 'menos', 'limite'].includes(r.itens.exercicio)).length,
    acima: exRecs.filter(r => r.exAcima === true).length,
    acimaInfo: exRecs.filter(r => typeof r.exAcima === 'boolean').length,
    corte: Number((data.perfil.combinado || {}).corte) || 4,
  } : null;
  const events = recs.filter(r => (r.tags && r.tags.length) || r.nota);
  return {
    start, end, days, by, nDays: days.length, nRec: recs.length, adherence: days.length ? recs.length / days.length : 0, maxGap,
    nRetro: recs.filter(r => r.retro).length, nPain: withPain.length, painMean: mean(pv), painSd: sd(pv), painMed: med,
    painMin: pv.length ? Math.min(...pv) : null, painMax: pv.length ? Math.max(...pv) : null,
    weeks, flares, enough, items, hyp, weekly, events, ex,
    perfil: data.perfil
  };
}

function rhoCell(v, n) { return isNum(v) ? `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')}<span class="n">n=${n}</span>` : '–'; }
function rhoTxt(v, n) { return isNum(v) ? `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')} (n=${n})` : '–'; }
function hypSentence(o) {
  const it = ITEM[o.id]; const parts = [];
  if (isNum(o.rho) && Math.abs(o.rho) >= 0.3) parts.push(`no mesmo dia, ${o.rho < 0 ? 'valores mais altos acompanharam dor mais baixa' : 'valores mais altos acompanharam dor mais alta'} (ρ ${rhoTxt(o.rho, o.nRho)})`);
  if (isNum(o.rhoLag) && Math.abs(o.rhoLag) >= 0.3) parts.push(`no dia seguinte, ${o.rhoLag < 0 ? 'valores mais altos precederam dor mais baixa' : 'valores mais altos precederam dor mais alta'} (ρ ${rhoTxt(o.rhoLag, o.nLag)})`);
  return `${it.s}: ${parts.join('; ')}.`;
}
const CAVEAT = `Associações calculadas dentro da própria pessoa (Spearman), só com ${MIN_ASSOC} ou mais dias com dor registrada. São hipóteses para discutir na consulta, não causas: com poucos dias e vários itens, correlações ao acaso são esperadas; a dor também pode influenciar os itens (causalidade reversa); itens com pouca variação não informam. "Dia seguinte" = item no dia D comparado com a dor no dia D+1.`;

/* ---------------------------------------------------------------------
   Relatório clínico (HTML na tela)
   --------------------------------------------------------------------- */
let proData = null;   // dados abertos na Área do profissional (ou os próprios)
let proIsOwn = false;

function openReport(data, own) {
  proData = data; proIsOwn = own;
  const last = data.registros.length ? data.registros[data.registros.length - 1].data : todayISO();
  const first = data.registros.length ? data.registros[0].data : addDays(last, -27);
  let ini = data.perfil.ultimaConsulta && data.perfil.ultimaConsulta < last ? data.perfil.ultimaConsulta : addDays(last, -27);
  if (ini < first) ini = first;
  $('pro-ini').value = ini; $('pro-fim').value = last;
  $('pro-title').textContent = own ? 'Meu relatório' : `Relatório de ${data.perfil.nome || 'paciente'}`;
  $('pro-sub').textContent = `${data.registros.length} registros diários, de ${br(first)} a ${br(last)}.`;
  switchTab('pro'); renderReport();
}
function currentReport() {
  let a = $('pro-ini').value, b = $('pro-fim').value;
  if (!a || !b) return null; if (a > b) [a, b] = [b, a];
  return computeReport(proData, a, b);
}
function renderReport() {
  const R = currentReport(); if (!R) return;
  const el = $('pro-report');
  const name = esc(R.perfil.nome || 'Paciente');
  const wRows = R.weeks.map(w => `<tr><td>${brShort(w.ini)}–${brShort(w.fim)}</td><td>${w.n}/${w.dias}</td><td>${fmt(w.mean)}</td><td>${fmt(w.sd)}</td><td>${isNum(w.min) ? w.min + '–' + w.max : '–'}</td></tr>`).join('');
  const iRows = R.items.map(o => `<tr><td>${esc(ITEM[o.id].s)}${o.lowVar ? ' <span class="tag">pouca variação</span>' : ''}</td><td>${o.n}</td><td>${fmt(o.mean)}</td><td>${fmt(o.sd)}</td>
    <td>${isNum(o.diff) ? (o.diff >= 0 ? '+' : '−') + fmt(Math.abs(o.diff)) : '–'}</td><td>${rhoCell(o.rho, o.nRho)}</td><td>${rhoCell(o.rhoLag, o.nLag)}</td></tr>`).join('');
  const wk = R.weekly.length ? `<h3>Checagens semanais</h3><div class="scroll"><table><tr><th>Data</th><th>Respostas (0–3)</th></tr>${R.weekly.map(s => `<tr><td>${br(s.data)}</td><td style="text-align:left">${[
    ...Object.entries(s.itens).map(([id, v]) => ITEM[id] ? `${esc(ITEM[id].s)} ${v}` : '')].filter(Boolean).join(' · ')}</td></tr>`).join('')}</table></div>` : '';
  const ev = R.events.length ? `<h3>Marcadores e notas do período</h3><div class="scroll"><table><tr><th>Data</th><th>Dor</th><th style="text-align:left">Marcadores / nota</th></tr>${R.events.map(r => `<tr><td>${br(r.data)}</td><td>${isNum(r.dor) ? r.dor : '–'}</td><td style="text-align:left">${(r.tags || []).map(t => esc(TAG[t] || t)).join(', ')}${r.nota ? (r.tags.length ? ' · ' : '') + '“' + esc(r.nota) + '”' : ''}</td></tr>`).join('')}</table></div>` : '';
  const focos = (R.perfil.focos || []).filter(id => ITEM[id]).map(id => ITEM[id].s);
  el.innerHTML = `
    <p><b>${name}</b> · período ${br(R.start)} a ${br(R.end)} (${R.nDays} dias)${focos.length ? ` · foco combinado: ${esc(focos.join(', '))}` : ''}</p>
    <h3>Adesão</h3>
    <p>${R.nRec} de ${R.nDays} dias registrados (${Math.round(R.adherence * 100)}%). Maior sequência sem registro: ${R.maxGap} dia(s). Preenchidos depois do dia: ${R.nRetro}.</p>
    <h3>Dor (0–10)</h3>
    <p>Média ${fmt(R.painMean)} · DP ${fmt(R.painSd)} · mediana ${fmt(R.painMed)} · amplitude ${isNum(R.painMin) ? R.painMin + '–' + R.painMax : '–'} (n=${R.nPain}).
    ${R.flares.length ? ` Dias de pico (≥ mediana + 2): ${R.flares.map(brShort).join(', ')}.` : ''}</p>
    <svg id="rep-chart" viewBox="0 0 640 220" style="width:100%;height:auto" role="img" aria-label="Linha do tempo da dor"></svg>
    <div class="scroll"><table><tr><th>Semana</th><th>Dias</th><th>Média</th><th>DP</th><th>Mín–máx</th></tr>${wRows}</table></div>
    ${exReportHTML(R)}
    <h3>Fatores (0–3) e relação com a dor</h3>
    ${R.enough ? (R.hyp.length ? `<div class="notice notice-info"><p><b>Hipóteses a explorar na consulta</b> (as 5 mais fortes com |ρ| ≥ 0,3):</p>${R.hyp.map(o => `<p>• ${esc(hypSentence(o))}</p>`).join('')}</div>` : `<p>Nenhum item mostrou associação |ρ| ≥ 0,3 com a dor neste período.</p>`)
      : `<p class="notice notice-warn">Associações com a dor aparecem a partir de ${MIN_ASSOC} dias com dor registrada no período (agora: ${R.nPain}).</p>`}
    <div class="scroll"><table class="tbl-fat"><tr><th>Item</th><th>n</th><th>Média</th><th>DP</th><th>Dif.</th><th>ρ dia</th><th>ρ D+1</th></tr>${iRows}</table></div>
    <p class="caveat"><b>Dif.</b> = média do item nos dias de dor baixa (abaixo da mediana) menos a média nos dias de dor alta. <b>ρ dia</b> = correlação com a dor do mesmo dia; <b>ρ D+1</b> = com a dor do dia seguinte; n = pares de dias usados.</p>
    <p class="caveat">${esc(CAVEAT)}</p>
    ${wk}${ev}`;
  drawReportSVG(R);
}
function exReportHTML(R) {
  if (!R.ex) return '';
  const e = R.ex;
  return `<h3>Exercício</h3>
    <p>Corte de dor durante o exercício: ${e.corte}/10. Sessões com dor acima de ${e.corte}: ${e.acima} de ${e.acimaInfo} com essa informação.</p>
    <div class="scroll"><table><tr><th>Resposta</th><th>Dias</th><th>Dor no dia</th><th>Dor no dia seguinte</th></tr>
    ${e.cats.map(c => `<tr><td>${c.label}</td><td>${c.n}</td><td>${fmt(c.painSame)}</td><td>${fmt(c.painNext)}${c.nNext ? ` (n=${c.nNext})` : ''}</td></tr>`).join('')}</table></div>
    <p class="caveat">Médias descritivas, sem teste estatístico. Útil para ver se dias acima do limite são seguidos de dor mais alta (padrão de excesso e colapso).</p>`;
}
function exReportPdf(doc, R) {
  if (!R.ex) return;
  const e = R.ex;
  doc.h2('Exercício');
  doc.para(`Corte de dor durante o exercício: ${e.corte}/10. Sessões com dor acima de ${e.corte}: ${e.acima} de ${e.acimaInfo} com essa informação.`);
  doc.table(['Resposta', 'Dias', 'Dor no dia', 'Dor no dia seguinte'], e.cats.map(c => [c.label, c.n, fmt(c.painSame), fmt(c.painNext) + (c.nNext ? ` (n=${c.nNext})` : '')]), [0.4, 0.15, 0.2, 0.25]);
  doc.para('Médias descritivas, sem teste estatístico. Útil para ver se dias acima do limite são seguidos de dor mais alta (padrão de excesso e colapso).', 11.5, '#64748b');
}
function drawReportSVG(R) {
  const svg = $('rep-chart'); if (!svg) return;
  const W = 640, H = 220, pl = 30, pr = 10, pt = 18, pb = 34, pw = W - pl - pr, ph = H - pt - pb, N = R.days.length;
  const x = i => pl + (N > 1 ? (i / (N - 1)) * pw : pw / 2), y = v => pt + ph - (v / 10) * ph;
  let s = '';
  [0, 5, 10].forEach(l => { s += `<line x1="${pl}" y1="${y(l)}" x2="${W - pr}" y2="${y(l)}" stroke="#edf2f7"/><text x="${pl - 6}" y="${y(l) + 3}" text-anchor="end" font-size="10" fill="#94a3b8">${l}</text>`; });
  if (isNum(R.painMed)) s += `<line x1="${pl}" y1="${y(R.painMed)}" x2="${W - pr}" y2="${y(R.painMed)}" stroke="#4459A0" stroke-dasharray="4,4" opacity=".5"/>`;
  const pts = R.days.map((d, i) => { const r = R.by[d]; return r && isNum(r.dor) ? { i, v: r.dor, r, d } : null; });
  R.days.forEach((d, i) => { if (!R.by[d]) s += `<rect x="${x(i) - 2}" y="${H - pb + 2}" width="4" height="4" fill="#cbd5e1"/>`; });
  for (let i = 1; i < N; i++) if (pts[i] && pts[i - 1]) s += `<line x1="${x(i - 1)}" y1="${y(pts[i - 1].v)}" x2="${x(i)}" y2="${y(pts[i].v)}" stroke="#cbd5e1" stroke-width="2.5"/>`;
  pts.forEach(p => { if (!p) return; s += `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="4" fill="${getPainColor(p.v)}"><title>${br(p.d)}: ${p.v}</title></circle>`;
    if ((p.r.tags && p.r.tags.length) || p.r.nota) s += `<text x="${x(p.i)}" y="${pt - 4}" text-anchor="middle" font-size="10" fill="#4459A0">▲</text>`; });
  const step = Math.max(1, Math.ceil(N / 8));
  R.days.forEach((d, i) => { if (i % step === 0 || i === N - 1) s += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="9.5" fill="#64748b">${brShort(d)}</text>`; });
  svg.innerHTML = s;
}

/* ---------------------------------------------------------------------
   Relatório clínico (PDF multipágina, gerado no aparelho)
   --------------------------------------------------------------------- */
function buildPdf(jpegs) {
  const enc = new TextEncoder(); const chunks = []; let off = 0; const offsets = [];
  const add = b => { chunks.push(b); off += b.length; }; const s = str => add(enc.encode(str));
  const n = jpegs.length; const obj = id => { offsets[id] = off; };
  s('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1); s('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids = jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(2); s(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`);
  jpegs.forEach((j, i) => {
    const p = 3 + i * 3, c = p + 1, im = p + 2; const content = `q\n595.28 0 0 841.89 0 0 cm\n/Im${i} Do\nQ\n`;
    obj(p); s(`${p} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${c} 0 R >>\nendobj\n`);
    obj(c); s(`${c} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);
    obj(im); s(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.bytes.length} >>\nstream\n`); add(j.bytes); s('\nendstream\nendobj\n');
  });
  const total = 3 + n * 3; const xref = off;
  s(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) s(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  s(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}

class Page {
  constructor(doc) { this.W = 1000; this.H = 1414; this.M = 48; const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; this.c = c; this.x = c.getContext('2d'); this.x.fillStyle = '#fff'; this.x.fillRect(0, 0, this.W, this.H); this.y = this.M; this.doc = doc; }
}
class PdfDoc {
  constructor(title, sub) { this.pages = []; this.title = title; this.sub = sub; this.newPage(true); }
  get p() { return this.pages[this.pages.length - 1]; }
  get ctx() { return this.p.x; }
  newPage(first) {
    const p = new Page(this); this.pages.push(p); const x = p.x;
    const hh = first ? 110 : 56;
    const g = x.createLinearGradient(0, 0, p.W, hh); g.addColorStop(0, '#091325'); g.addColorStop(0.55, '#0e2246'); g.addColorStop(1, '#18386b');
    x.fillStyle = g; x.fillRect(0, 0, p.W, hh);
    x.strokeStyle = '#10B981'; x.lineWidth = 3.5; x.lineCap = 'round';
    const ix = 46, iy = first ? 30 : 12; [[8, 0], [22, 7], [32, 13], [20, 19], [10, 26]].forEach(([h, dx]) => { x.beginPath(); x.moveTo(ix + dx, iy + 16 - h / 2); x.lineTo(ix + dx, iy + 16 + h / 2); x.stroke(); });
    x.fillStyle = '#fff'; x.font = `bold ${first ? 26 : 18}px Inter, sans-serif`; x.textAlign = 'left';
    x.fillText(this.title, 90, first ? 52 : 36);
    if (first) { x.fillStyle = 'rgba(255,255,255,0.82)'; x.font = '14px Inter, sans-serif'; x.fillText(this.sub, 90, 80); }
    p.y = hh + 30;
  }
  ensure(h) { if (this.p.y + h > this.p.H - 90) this.newPage(false); }
  font(size, weight = 400) { this.ctx.font = `${weight} ${size}px Inter, sans-serif`; }
  wrap(text, maxW) {
    const words = String(text).split(' '); const lines = []; let cur = '';
    words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (this.ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  h2(t) { this.ensure(50); this.p.y += 10; this.font(19, 700); this.ctx.fillStyle = '#0f172a'; this.ctx.fillText(t, this.p.M, this.p.y + 18); this.p.y += 34; }
  para(t, size = 14, color = '#334155', weight = 400) {
    this.font(size, weight); const lines = this.wrap(t, this.p.W - 2 * this.p.M); const lh = size * 1.45;
    lines.forEach(l => { this.ensure(lh); this.font(size, weight); this.ctx.fillStyle = color; this.ctx.fillText(l, this.p.M, this.p.y + size); this.p.y += lh; });
    this.p.y += 6;
  }
  box(lines, bg, fg) {
    this.font(14); const W = this.p.W - 2 * this.p.M - 28; const all = lines.flatMap(l => this.wrap(l, W)); const h = all.length * 20 + 24;
    this.ensure(h); const x = this.ctx; x.fillStyle = bg; x.fillRect(this.p.M, this.p.y, this.p.W - 2 * this.p.M, h);
    x.fillStyle = fg; all.forEach((l, i) => x.fillText(l, this.p.M + 14, this.p.y + 28 + i * 20)); this.p.y += h + 12;
  }
  table(head, rows, widths, opts = {}) {
    const M = this.p.M, total = this.p.W - 2 * M; const ws = widths.map(w => w * total); const rh = 24;
    const drawHead = () => { const x = this.ctx; x.fillStyle = '#f1f5f9'; x.fillRect(M, this.p.y, total, rh); this.font(12, 700); x.fillStyle = '#475569';
      let cx = M; head.forEach((h, i) => { x.textAlign = i === 0 || opts.leftCols?.includes(i) ? 'left' : 'right'; x.fillText(h, x.textAlign === 'left' ? cx + 6 : cx + ws[i] - 6, this.p.y + 16); cx += ws[i]; }); x.textAlign = 'left'; this.p.y += rh; };
    this.ensure(rh * 2); drawHead();
    rows.forEach((r, ri) => {
      this.font(12.5); const cellLines = r.map((c, i) => (i === 0 || opts.leftCols?.includes(i)) ? this.wrap(String(c), ws[i] - 12) : [String(c)]);
      const h = Math.max(1, ...cellLines.map(l => l.length)) * 17 + 8;
      if (this.p.y + h > this.p.H - 90) { this.newPage(false); drawHead(); }
      const x = this.ctx; if (ri % 2) { x.fillStyle = '#fafbfc'; x.fillRect(M, this.p.y, total, h); }
      this.font(12.5); x.fillStyle = '#1e293b'; let cx = M;
      cellLines.forEach((ls, i) => { const left = i === 0 || opts.leftCols?.includes(i); x.textAlign = left ? 'left' : 'right'; ls.forEach((l, li) => x.fillText(l, left ? cx + 6 : cx + ws[i] - 6, this.p.y + 17 + li * 17)); cx += ws[i]; });
      x.textAlign = 'left'; x.strokeStyle = '#edf2f7'; x.lineWidth = 1; x.beginPath(); x.moveTo(M, this.p.y + h); x.lineTo(M + total, this.p.y + h); x.stroke();
      this.p.y += h;
    });
    this.p.y += 12;
  }
  painChart(R) {
    const h = 300; this.ensure(h + 10); const x = this.ctx; const M = this.p.M; const top = this.p.y;
    const pl = M + 36, pr = this.p.W - M - 10, pt = top + 22, pb = top + h - 40, pw = pr - pl, ph = pb - pt, N = R.days.length;
    const X = i => pl + (N > 1 ? (i / (N - 1)) * pw : pw / 2), Y = v => pb - (v / 10) * ph;
    x.lineWidth = 1; this.font(12);
    [0, 2, 4, 6, 8, 10].forEach(l => { x.strokeStyle = '#edf2f7'; x.beginPath(); x.moveTo(pl, Y(l)); x.lineTo(pr, Y(l)); x.stroke(); x.fillStyle = '#94a3b8'; x.textAlign = 'right'; x.fillText(l, pl - 8, Y(l) + 4); });
    if (isNum(R.painMed)) { x.setLineDash([6, 6]); x.strokeStyle = 'rgba(68,89,160,0.55)'; x.beginPath(); x.moveTo(pl, Y(R.painMed)); x.lineTo(pr, Y(R.painMed)); x.stroke(); x.setLineDash([]); }
    const pts = R.days.map((d, i) => { const r = R.by[d]; return r && isNum(r.dor) ? { i, v: r.dor, r } : null; });
    R.days.forEach((d, i) => { if (!R.by[d]) { x.fillStyle = '#cbd5e1'; x.fillRect(X(i) - 3, pb + 6, 6, 6); } });
    x.strokeStyle = '#cbd5e1'; x.lineWidth = 3;
    for (let i = 1; i < N; i++) if (pts[i] && pts[i - 1]) { x.beginPath(); x.moveTo(X(i - 1), Y(pts[i - 1].v)); x.lineTo(X(i), Y(pts[i].v)); x.stroke(); }
    pts.forEach(p => { if (!p) return; x.fillStyle = getPainColor(p.v); x.beginPath(); x.arc(X(p.i), Y(p.v), 5.5, 0, Math.PI * 2); x.fill();
      if ((p.r.tags && p.r.tags.length) || p.r.nota) { x.fillStyle = '#4459A0'; x.textAlign = 'center'; this.font(12); x.fillText('▲', X(p.i), pt - 6); } });
    const step = Math.max(1, Math.ceil(N / 10)); x.fillStyle = '#64748b'; x.textAlign = 'center'; this.font(11.5);
    R.days.forEach((d, i) => { if (i % step === 0 || i === N - 1) x.fillText(brShort(d), X(i), pb + 30); });
    x.textAlign = 'left'; this.p.y = top + h;
    this.para('Linha tracejada = mediana do período · quadrados cinza = dias sem registro · ▲ = dia com marcador ou nota.', 11.5, '#64748b');
  }
  finish(footer) {
    const n = this.pages.length;
    this.pages.forEach((p, i) => { const x = p.x; x.font = '11px Inter, sans-serif'; x.fillStyle = '#94a3b8'; x.textAlign = 'center';
      footer.forEach((l, li) => x.fillText(l, p.W / 2, p.H - 52 + li * 15)); x.fillText(`Página ${i + 1} de ${n}`, p.W / 2, p.H - 52 + footer.length * 15); x.textAlign = 'left'; });
    return this.pages.map(p => { const url = p.c.toDataURL('image/jpeg', 0.9); const bin = atob(url.split(',')[1]); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return { bytes, w: p.W, h: p.H }; });
  }
}

function reportPdf(R) {
  const nome = R.perfil.nome || 'Paciente';
  const doc = new PdfDoc('MonitoraDOR · Relatório para a consulta', `${nome} · ${br(R.start)} a ${br(R.end)} · emitido em ${br(todayISO())}`);
  const focos = (R.perfil.focos || []).filter(id => ITEM[id]).map(id => ITEM[id].s);
  doc.h2('Adesão');
  doc.para(`${R.nRec} de ${R.nDays} dias registrados (${Math.round(R.adherence * 100)}%). Maior sequência sem registro: ${R.maxGap} dia(s). Preenchidos depois do dia: ${R.nRetro}.${focos.length ? ' Foco combinado: ' + focos.join(', ') + '.' : ''}`);
  doc.h2('Dor (0–10)');
  doc.para(`Média ${fmt(R.painMean)} · DP ${fmt(R.painSd)} · mediana ${fmt(R.painMed)} · amplitude ${isNum(R.painMin) ? R.painMin + '–' + R.painMax : '–'} (n=${R.nPain}).${R.flares.length ? ' Dias de pico (≥ mediana + 2): ' + R.flares.map(brShort).join(', ') + '.' : ''}`);
  doc.painChart(R);
  doc.table(['Semana', 'Dias', 'Média', 'DP', 'Mín–máx'], R.weeks.map(w => [`${brShort(w.ini)}–${brShort(w.fim)}`, `${w.n}/${w.dias}`, fmt(w.mean), fmt(w.sd), isNum(w.min) ? `${w.min}–${w.max}` : '–']), [0.36, 0.16, 0.16, 0.16, 0.16]);
  exReportPdf(doc, R);
  doc.h2('Fatores (0–3) e relação com a dor');
  if (R.enough) {
    if (R.hyp.length) doc.box(['Hipóteses a explorar na consulta (as 5 mais fortes com |ρ| ≥ 0,3):', ...R.hyp.map(o => '• ' + hypSentence(o))], '#eff6ff', '#1e3a8a');
    else doc.para('Nenhum item mostrou associação |ρ| ≥ 0,3 com a dor neste período.');
  } else doc.box([`Associações com a dor aparecem a partir de ${MIN_ASSOC} dias com dor registrada no período (agora: ${R.nPain}).`], '#fffbeb', '#78350f');
  doc.table(['Item', 'n', 'Média', 'DP', 'Baixa − alta dor', 'ρ mesmo dia', 'ρ dia seguinte'],
    R.items.map(o => [ITEM[o.id].s + (o.lowVar ? ' (pouca variação)' : ''), o.n, fmt(o.mean), fmt(o.sd), isNum(o.diff) ? (o.diff >= 0 ? '+' : '−') + fmt(Math.abs(o.diff)) : '–', rhoTxt(o.rho, o.nRho), rhoTxt(o.rhoLag, o.nLag)]),
    [0.27, 0.06, 0.09, 0.08, 0.15, 0.175, 0.175]);
  doc.para(CAVEAT, 11.5, '#64748b');
  if (R.weekly.length) {
    doc.h2('Checagens semanais');
    doc.table(['Data', 'Respostas (0–3)'], R.weekly.map(s => [br(s.data), [...Object.entries(s.itens).map(([id, v]) => ITEM[id] ? `${ITEM[id].s} ${v}` : '')].filter(Boolean).join(' · ')]), [0.18, 0.82], { leftCols: [1] });
  }
  if (R.events.length) {
    doc.h2('Marcadores e notas');
    doc.table(['Data', 'Dor', 'Marcadores / nota'], R.events.map(r => [br(r.data), isNum(r.dor) ? r.dor : '–', [(r.tags || []).map(t => TAG[t] || t).join(', '), r.nota ? `“${r.nota}”` : ''].filter(Boolean).join(' · ')]), [0.16, 0.08, 0.76], { leftCols: [2] });
  }
  const pages = doc.finish(['Ferramenta complementar de acompanhamento. Não substitui avaliação, diagnóstico ou tratamento profissional.', 'MonitoraDOR · Tiago Batschauer, MSc · CREFITO 395.368-F · @combatedor']);
  return buildPdf(pages);
}
async function downloadReportPdf(data, start, end) {
  const R = computeReport(data, start, end);
  showToast('Gerando o relatório em PDF...');
  await new Promise(r => setTimeout(r, 60));
  try {
    const blob = reportPdf(R);
    const slug = (data.perfil.nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').slice(0, 24);
    await shareOrSave(`MonitoraDOR_Relatorio${slug ? '_' + slug : ''}_${todayISO()}.pdf`, blob, 'Relatório MonitoraDOR');
  } catch (e) { console.error(e); showToast('Não foi possível gerar o PDF. Tente novamente.'); }
}
function ownReportRange() {
  const last = DB.registros.length ? DB.registros[DB.registros.length - 1].data : todayISO();
  const first = DB.registros.length ? DB.registros[0].data : last;
  let ini = DB.perfil.ultimaConsulta && DB.perfil.ultimaConsulta < last ? DB.perfil.ultimaConsulta : addDays(last, -27);
  if (ini < first) ini = first;
  return [ini, last];
}

/* ---------------------------------------------------------------------
   Ajustes
   --------------------------------------------------------------------- */
function renderSettings() {
  const P = DB.perfil;
  $('cfg-nome').value = P.nome || '';
  $('cfg-hora').value = P.lembrete.hora || '21:00'; $('cfg-ancora').value = P.lembrete.ancora || '';
  renderStorageStatus();
}
function renderStorageStatus() {
  let cls = 'notice-safe', msg;
  const last = DB.meta.ultimoBackup ? br(DB.meta.ultimoBackup.slice(0, 10)) : null;
  if (ENV.inApp) { cls = 'notice-warn'; msg = `<b>Abra no ${ENV.ios ? 'Safari' : 'Chrome'} antes de começar.</b> Aqui dentro de outro aplicativo (WhatsApp, Instagram etc.), os registros podem sumir.`; }
  else if (ENV.ios && !ENV.standalone) { cls = 'notice-warn'; msg = '<b>Registre sempre pelo ícone na Tela de Início.</b> No Safari, os dados ficam separados e podem ser apagados se ele ficar 7 dias sem uso.'; }
  else if (!last || diffDays(DB.meta.ultimoBackup.slice(0, 10), todayISO()) >= 14) { cls = 'notice-warn'; msg = `<b>Faça uma cópia de segurança.</b> Seus registros só existem neste celular. Última cópia: ${last || 'nunca'}.`; }
  else msg = `<b>Cópia de segurança em dia</b> (${last}).`;
  $('storage-status').innerHTML = `<div class="notice ${cls}" style="margin-bottom:12px"><p>${msg}</p></div>`;
}

/* ---- Área do fisioterapeuta (protegida por código) ---- */
let fisioUnlocked = false;
function openFisio() {
  switchTab('fisio');
}
function renderFisio() {
  $('fisio-lock').style.display = fisioUnlocked ? 'none' : 'block';
  $('fisio-body').style.display = fisioUnlocked ? 'block' : 'none';
  if (!fisioUnlocked) { $('fisio-pin').value = ''; setTimeout(() => $('fisio-pin').focus(), 50); return; }
  const P = DB.perfil, C = P.combinado;
  $('cfg-consulta').value = P.ultimaConsulta || '';
  $('cfg-corte').value = corte(); void C;
  $('cfg-focos').innerHTML = ITEMS.filter(i => modoOf(i.id) === 'diario' && i.tipo !== 'exercicio').map(i => `<button type="button" class="chip ${P.focos.includes(i.id) ? 'selected' : ''}" aria-pressed="${P.focos.includes(i.id)}" onclick="toggleFoco('${i.id}')">${esc(i.s)}</button>`).join('');
  $('cfg-modos').innerHTML = ITEMS.map(i => {
    const opts = i.tipo === 'exercicio' ? [['diario', 'Todo dia'], ['off', 'Não perguntar']] : [['diario', 'Todo dia'], ['semanal', 'Uma vez por semana'], ['off', 'Não perguntar']];
    return `<div class="set-row"><span>${esc(i.s)} <span style="color:${DOMAINS[i.dom].color};font-size:0.72rem;font-weight:700">${DOMAINS[i.dom].short}</span></span>
    <select class="select-input" onchange="setModo('${i.id}', this.value)">${opts.map(([v, l]) => `<option value="${v}" ${modoOf(i.id) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
  }).join('');
  $('cfg-code-out').value = '';
}
function tryUnlock() {
  if ($('fisio-pin').value.trim() === PIN) { fisioUnlocked = true; renderFisio(); }
  else { showToast('Código incorreto.'); $('fisio-pin').value = ''; }
}
function lockFisio() { fisioUnlocked = false; switchTab('ajustes'); }
function toggleFoco(id) {
  const f = DB.perfil.focos; const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else { if (f.length >= 2) { showToast('Escolha no máximo 2 focos.'); return; } f.push(id); }
  saveDB(); renderFisio();
}
function setModo(id, v) {
  const prev = modoOf(id); DB.perfil.modos[id] = v;
  if (!dailyItems().length) { DB.perfil.modos[id] = prev; showToast('Deixe pelo menos um item para todo dia.'); renderFisio(); return; }
  if (v !== 'diario') DB.perfil.focos = DB.perfil.focos.filter(f => f !== id);
  saveDB(); renderFisio(); loadFormFor(form.date || defaultFormDate()); renderWeekly();
}

/* Código de configuração: leva o "combinado" do celular do fisioterapeuta para o do paciente, colado como texto */
function b64e(str) { const b = new TextEncoder().encode(str); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }
function b64d(str) { const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new TextDecoder().decode(b); }
function makeConfigCode() {
  const P = DB.perfil;
  const cfg = { v: 1, u: P.ultimaConsulta || '', c: P.combinado, f: P.focos, m: P.modos };
  return 'MDOR-' + b64e(JSON.stringify(cfg));
}
function applyConfigCode(code) {
  const m = String(code || '').replace(/\s+/g, '').match(/MDOR-([A-Za-z0-9+/=]+)/);
  if (!m) throw new Error('código inválido');
  const cfg = JSON.parse(b64d(m[1]));
  const P = DB.perfil;
  if (cfg.u !== undefined) P.ultimaConsulta = cfg.u;
  if (cfg.c) P.combinado = { dose: String(cfg.c.dose || '').slice(0, 120), corte: Number(cfg.c.corte) || 4, ajuste: String(cfg.c.ajuste || '').slice(0, 120) };
  if (Array.isArray(cfg.f)) P.focos = cfg.f.filter(id => ITEM[id]).slice(0, 2);
  if (cfg.m && typeof cfg.m === 'object') { P.modos = {}; Object.entries(cfg.m).forEach(([id, v]) => { if (ITEM[id] && ['diario', 'semanal', 'off'].includes(v)) P.modos[id] = v; }); }
  if (!dailyItems().length) P.modos = {};
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
}

function bindSettings() {
  const P = () => DB.perfil;
  $('cfg-nome').addEventListener('change', e => { P().nome = e.target.value.trim(); saveDB(); });
  $('cfg-hora').addEventListener('change', e => { P().lembrete.hora = e.target.value; saveDB(); });
  $('cfg-ancora').addEventListener('change', e => { P().lembrete.ancora = e.target.value.trim(); saveDB(); });
  $('ics-btn').addEventListener('click', downloadICS);
  $('backup-btn').addEventListener('click', doBackup);
  $('restore-input').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const inc = parsePatientFile(await readFileText(f));
      const { added, updated } = mergeInto(DB, inc);
      if (saveDB()) { showToast(`Cópia restaurada. ${added} ${added === 1 ? 'registro foi adicionado' : 'registros foram adicionados'}${updated ? ` e ${updated} atualizado(s)` : ''}. Nada foi apagado.`); refreshAll(); renderSettings(); loadFormFor(form.date); }
    } catch (err) { console.error(err); showToast('Não consegui ler este arquivo.'); }
  });
  $('code-apply-btn').addEventListener('click', () => {
    try { applyConfigCode($('code-in').value); saveDB(); $('code-in').value = ''; loadFormFor(form.date || defaultFormDate()); refreshAll(); showToast('Configuração aplicada.'); }
    catch (err) { showToast('Esse código não funcionou. Copie a mensagem inteira, do MDOR até o fim.'); }
  });
  $('fisio-open-btn').addEventListener('click', openFisio);
  $('fisio-unlock-btn').addEventListener('click', tryUnlock);
  $('fisio-pin').addEventListener('keydown', e => { if (e.key === 'Enter') tryUnlock(); });
  $('cfg-consulta').addEventListener('change', e => { P().ultimaConsulta = e.target.value; saveDB(); });
  $('cfg-corte').addEventListener('change', e => { const v = Math.max(1, Math.min(9, Math.round(Number(e.target.value) || 4))); e.target.value = v; P().combinado.corte = v; saveDB(); loadFormFor(form.date); });
  $('code-make-btn').addEventListener('click', async () => {
    const code = makeConfigCode(); $('cfg-code-out').value = code;
    showToast(await copyText(code) ? 'Código copiado. Cole na conversa com o paciente.' : 'Código gerado. Selecione e copie o texto.');
  });
  $('pro-input').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const data = parsePatientFile(await readFileText(f)); if (!data.registros.length) throw new Error('vazio'); if (!data.perfil.nome) data.perfil.nome = f.name.replace(/\.(csv|json)$/i, ''); openReport(data, false); }
    catch (err) { console.error(err); showToast('Não consegui ler este arquivo de paciente.'); }
  });
  $('own-report-btn').addEventListener('click', () => { if (!DB.registros.length) { showToast('Ainda não há registros neste celular.'); return; } openReport(DB, true); });
  $('pro-ini').addEventListener('change', renderReport); $('pro-fim').addEventListener('change', renderReport);
  $('pro-pdf-btn').addEventListener('click', () => { const R = currentReport(); if (R) downloadReportPdf(proData, R.start, R.end); });
}

/* ---------------------------------------------------------------------
   Navegação, modais, inicialização
   --------------------------------------------------------------------- */
function switchTab(tab) {
  document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
  const map = { registrar: 'nav-reg', painel: 'nav-painel', historico: 'nav-hist', ajustes: 'nav-aj', pro: 'nav-aj', fisio: 'nav-aj' };
  $('tab-' + tab).classList.add('active'); $(map[tab]).classList.add('active');
  if (tab === 'registrar') { renderNotices(); renderWeekly(); }
  if (tab === 'painel') { renderNotices(); updateDashboard(); }
  if (tab === 'historico') renderHistoryList();
  if (tab === 'ajustes') renderSettings();
  if (tab === 'fisio') renderFisio();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function refreshAll() {
  $('header-consistency').textContent = `${consistency(14)}/14 dias`;
  renderNotices(); renderWeekly();
  if ($('tab-painel').classList.contains('active')) updateDashboard();
  if ($('tab-historico').classList.contains('active')) renderHistoryList();
}
/* Modais acessíveis: foco preso, Esc fecha (quando permitido), foco volta ao botão de origem */
let modalReturn = null, activeModal = null;
function focusables(root) { return [...root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null || el === document.activeElement); }
function openModalEl(id, first) {
  modalReturn = document.activeElement; activeModal = $(id);
  activeModal.classList.add('show'); document.body.style.overflow = 'hidden';
  document.querySelectorAll('main, nav.bottom-nav, header.app-header').forEach(el => el.setAttribute('aria-hidden', 'true'));
  setTimeout(() => { const f = first ? $(first) : focusables(activeModal)[0]; if (f) f.focus(); }, 40);
}
function closeModalEl() {
  if (!activeModal) return;
  activeModal.classList.remove('show'); activeModal = null; document.body.style.overflow = '';
  document.querySelectorAll('main, nav.bottom-nav, header.app-header').forEach(el => el.removeAttribute('aria-hidden'));
  if (modalReturn && document.contains(modalReturn)) modalReturn.focus();
}
document.addEventListener('keydown', e => {
  if (!activeModal) return;
  if (e.key === 'Escape' && activeModal.id === 'app-modal') { e.preventDefault(); closeModalEl(); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(activeModal); if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
function openDeleteModal() {
  const n = DB.registros.length;
  $('modal-desc').innerHTML = `Isso apaga <b>${n} ${n === 1 ? 'dia' : 'dias'} de registro</b> deste celular${DB.semanais.length ? ` e ${DB.semanais.length} ${DB.semanais.length === 1 ? 'checagem semanal' : 'checagens semanais'}` : ''}. Sem uma cópia de segurança, não dá para recuperar.`;
  $('del-check').checked = false; $('del-confirm-btn').disabled = true;
  openModalEl('app-modal', 'del-backup-btn');
}
function closeModal() { closeModalEl(); }
let undoSnap = null, undoTimer = null, undoLeft = 0;
function confirmDeleteAllData() {
  if (!$('del-check').checked) return;
  undoSnap = JSON.stringify(DB);
  DB = blankDB(); DB.perfil = JSON.parse(undoSnap).perfil;   // mantém nome, lembrete e configuração do fisioterapeuta
  if (!saveDB()) { DB = normalizeDB(JSON.parse(undoSnap)); undoSnap = null; return; }
  closeModalEl(); loadFormFor(defaultFormDate()); refreshAll(); renderSettings();
  undoLeft = 10; $('undo-msg').textContent = 'Registros apagados.'; $('undo-count').textContent = undoLeft; $('undo-btn').hidden = false; $('undo-bar').hidden = false;
  clearInterval(undoTimer);
  undoTimer = setInterval(() => {
    undoLeft--; $('undo-count').textContent = undoLeft;
    if (undoLeft <= 0) { clearInterval(undoTimer); undoSnap = null; $('undo-btn').hidden = true; $('undo-msg').textContent = 'Tudo apagado. Você pode recomeçar quando quiser.'; setTimeout(() => { $('undo-bar').hidden = true; }, 3500); }
  }, 1000);
}
function undoDelete() {
  if (!undoSnap) return;
  clearInterval(undoTimer); DB = normalizeDB(JSON.parse(undoSnap)); undoSnap = null;
  if (saveDB()) { $('undo-bar').hidden = true; loadFormFor(defaultFormDate()); refreshAll(); renderSettings(); showToast('Registros restaurados.'); }
}
function showOnboarding() {
  let seen = false; try { seen = localStorage.getItem(ONB_KEY) === 'true'; } catch (e) { }
  if (seen) return;
  $('onb-nome').value = DB.perfil.nome || ''; $('onb-hora').value = DB.perfil.lembrete.hora || '21:00'; $('onb-ancora').value = DB.perfil.lembrete.ancora || '';
  const n = installNotice(); if (n) { const el = $('onb-install'); el.innerHTML = n.replace(/^<div class="notice notice-warn">|<\/div>$/g, ''); el.style.display = 'block'; }
  openModalEl('onboarding-modal', 'onb-nome');
}
function storeOnboardingFields() {
  DB.perfil.nome = $('onb-nome').value.trim(); DB.perfil.lembrete.hora = $('onb-hora').value || '21:00'; DB.perfil.lembrete.ancora = $('onb-ancora').value.trim(); saveDB();
}
function acceptOnboarding() {
  storeOnboardingFields();
  try { localStorage.setItem(ONB_KEY, 'true'); } catch (e) { }
  closeModalEl(); refreshAll(); loadFormFor(form.date || defaultFormDate());
}

/* App retomado do segundo plano (PWA): se o dia mudou, reabre o formulário no dia certo.
   Só troca quando não há respostas em andamento, para não descartar nada que o paciente esteja digitando. */
let lastDefaultDate = null;
function onResume() {
  if (document.visibilityState && document.visibilityState !== 'visible') return;
  const d = defaultFormDate();
  if (d === lastDefaultDate) return;
  lastDefaultDate = d;
  const inProgress = FLOW.mode === 'weekly' ? Object.keys(wForm.itens).length > 0
    : FLOW.screen === 'q' && !recordOn(form.date) && (Object.keys(form.ans).length > 0 || isNum(form.pain) || form.tags.size > 0 || (form.nota || '').trim());
  if (!inProgress && form.date !== d) loadFormFor(d);
  else renderFlow();
  refreshAll();
}
document.addEventListener('visibilitychange', onResume);
window.addEventListener('focus', onResume);
window.addEventListener('pageshow', onResume);

document.addEventListener('DOMContentLoaded', () => {
  $('send-btn').addEventListener('click', sendToPhysio);
  $('export-csv-btn').addEventListener('click', exportCSV);
  $('hist-backup-btn').addEventListener('click', doBackup);
  $('open-delete-btn').addEventListener('click', openDeleteModal);
  $('del-check').addEventListener('change', e => { $('del-confirm-btn').disabled = !e.target.checked; });
  $('del-confirm-btn').addEventListener('click', confirmDeleteAllData);
  $('del-backup-btn').addEventListener('click', () => { closeModalEl(); doBackup(); });
  $('del-cancel-btn').addEventListener('click', closeModalEl);
  $('app-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeModalEl(); });
  $('undo-btn').addEventListener('click', undoDelete);
  $('onb-ics').addEventListener('click', () => { storeOnboardingFields(); downloadICS(); });
  bindSettings();
  lastDefaultDate = defaultFormDate();
  loadFormFor(lastDefaultDate);
  refreshAll();
  showOnboarding();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
});
