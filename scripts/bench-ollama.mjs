#!/usr/bin/env node
// Benchmark de modelos do Ollama para o workflow "Gerar Carrossel com IA" do Studio.
// Usa o MESMO prompt do nó "Montar Prompt" e confere se a resposta é um carrossel utilizável
// (JSON válido, número certo de slides, capa no início, chamada final no fim, título preenchido).
// Só lê e chama a API do Ollama; não altera n8n nem o Studio. Descarrega cada modelo no fim.
//
//   OLLAMA_URL=http://localhost:11434 node scripts/bench-ollama.mjs
//   node scripts/bench-ollama.mjs --models qwen3:4b-instruct-2507-q4_K_M,qwen3:8b --runs 3 --ctx 4096
//
// Com o Ollama no cluster:  kubectl -n development port-forward svc/ollama 11434:11434
// Pare o n8n/Studio de usar o Ollama durante o teste: os tempos só fazem sentido com a GPU livre.

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const URL_BASE = (process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '');
const RUNS = Number(args.runs) || 2;
const CTX = Number(args.ctx) || 4096;
const TIMEOUT_MS = (Number(args.timeout) || 240) * 1000;
const MODELS = (args.models || [
  'qwen3-vl:8b-instruct', // o atual: multimodal (visão desperdiçada aqui) e não cabe inteiro na GPU de 8GB
  'qwen3:4b-instruct-2507-q4_K_M', // mesma família, só texto, ~2,5GB: cabe inteiro na GPU
  'qwen3:8b', // texto, ~5GB (use think:false, já aplicado abaixo)
  'qwen2.5:7b-instruct', // muito bom em JSON e em português, ~4,7GB
  'gemma3:4b', // ~3,3GB, boa escrita em português
].join(',')).split(',').map((m) => m.trim()).filter(Boolean);

// ---- mesmo prompt do nó "Montar Prompt" (workflow jfuHVdEBAB7U8GQt)
const SYSTEM = 'Você é um redator de carrosséis para Instagram e LinkedIn sobre tecnologia/cloud/eventos de comunidade. Responda sempre no formato JSON definido, sem texto fora do JSON.';
function buildPrompt(mode, topic, numSlides) {
  const structure = mode === 'event'
    ? 'O primeiro slide deve ser do tipo "cover" e o último do tipo "backcover". Entre eles, use os tipos "speaker" (palestrante), "agenda" (programação) e "sponsors" (apoiadores) conforme fizer sentido para o evento, totalizando ' + numSlides + ' slides.'
    : 'O primeiro slide deve ser do tipo "cover" e o último do tipo "backcover". Todos os slides do meio devem ser do tipo "content", um tópico por slide, totalizando ' + numSlides + ' slides.';
  const fieldGuide = 'Campos por tipo de slide: "cover", "content", "sponsors" e "backcover" usam title + content; "speaker" usa title + speakerName + speakerRole; "agenda" usa title + agendaText. Deixe os campos que não se aplicam ao tipo do slide como string vazia.';
  return 'Você é um redator especialista em carrosséis para Instagram e LinkedIn sobre tecnologia/cloud/eventos de comunidade.\n\n' +
    'Crie o conteúdo de um carrossel em português do Brasil sobre o seguinte tema:\n"' + topic + '"\n\n' +
    structure + '\n\n' + fieldGuide + '\n\n' +
    'Escreva de forma direta, com frases curtas e linguagem natural (nada de clichês genéricos de IA). Não invente nomes de pessoas reais nem datas específicas — use placeholders como "Nome do Palestrante" ou "A definir" quando a informação não foi fornecida.';
}

const TYPES = ['cover', 'content', 'speaker', 'agenda', 'sponsors', 'backcover'];
const str = { type: 'string' };
const SCHEMA = {
  type: 'object',
  properties: {
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: TYPES }, title: str, content: str, date: str, location: str, tags: str,
          speakerName: str, speakerRole: str, agendaText: str,
        },
        required: ['type', 'title', 'tags'],
      },
    },
  },
  required: ['slides'],
};

const CASES = [
  { mode: 'content', topic: 'cria um slide sobre o EC2', numSlides: 5 },
  { mode: 'event', topic: 'Meetup AWS SBG sobre IA generativa com Amazon Bedrock', numSlides: 6 },
];

/** Nota de qualidade: o que o Studio precisa para montar os slides sem retrabalho */
function check({ mode, numSlides }, text) {
  const problems = [];
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, problems: ['JSON inválido'] }; }
  const slides = data?.slides;
  if (!Array.isArray(slides)) return { ok: false, problems: ['sem "slides"'] };
  if (slides.length !== numSlides) problems.push(`${slides.length} slides (pedido: ${numSlides})`);
  if (slides[0]?.type !== 'cover') problems.push('não começa com cover');
  if (slides.at(-1)?.type !== 'backcover') problems.push('não termina com backcover');
  if (mode === 'content' && slides.slice(1, -1).some((s) => s.type !== 'content')) problems.push('miolo não é só "content"');
  if (slides.some((s) => !s.title?.trim())) problems.push('título vazio');
  if (slides.some((s) => s.type === 'content' && !s.content?.trim())) problems.push('content vazio');
  if (slides.some((s) => s.type === 'speaker' && /^[A-ZÁ-Ú][a-zá-ú]+ [A-ZÁ-Ú][a-zá-ú]+$/.test(s.speakerName || '') && !/palestrante|a definir/i.test(s.speakerName))) problems.push('inventou nome de pessoa');
  return { ok: problems.length === 0, problems };
}

async function api(path, body, signal) {
  const res = await fetch(URL_BASE + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function generate(model, testCase) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await api('/api/chat', {
      model, stream: false, think: false, format: SCHEMA, keep_alive: '5m',
      options: { num_ctx: CTX, temperature: 0.3 },
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: buildPrompt(testCase.mode, testCase.topic, testCase.numSlides) }],
    }, ctl.signal);
  } finally {
    clearTimeout(timer);
  }
}

const sec = (ns) => (ns / 1e9);
const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '-');

async function benchModel(model, installed) {
  if (!installed.has(model)) return { model, skipped: `não instalado (ollama pull ${model})` };
  const row = { model, runs: 0, ok: 0, totals: [], tps: [], problems: new Set(), thinking: false };
  try {
    // Aquecimento: carrega o modelo e mede o carregamento à parte (a 1ª chamada real do dia paga isso)
    const t0 = Date.now();
    const warm = await generate(model, { mode: 'content', topic: 'teste', numSlides: 2 });
    row.loadS = Math.max(sec(warm.load_duration ?? 0), 0);
    row.warmS = (Date.now() - t0) / 1000;
    const ps = (await api('/api/ps')).models?.find((m) => m.name === model || m.model === model);
    row.gpu = ps ? Math.round((ps.size_vram / ps.size) * 100) : NaN;
    row.vramGB = ps ? ps.size / 1e9 : NaN;

    for (const c of CASES) {
      for (let i = 0; i < RUNS; i++) {
        row.runs++;
        const start = Date.now();
        let res;
        try { res = await generate(model, c); } catch (e) { row.problems.add(e.name === 'AbortError' ? `estourou ${TIMEOUT_MS / 1000}s` : e.message.slice(0, 60)); continue; }
        row.totals.push((Date.now() - start) / 1000);
        if (res.eval_count && res.eval_duration) row.tps.push(res.eval_count / sec(res.eval_duration));
        if (res.message?.thinking) row.thinking = true;
        const v = check(c, res.message?.content ?? '');
        if (v.ok) row.ok++; else v.problems.forEach((p) => row.problems.add(p));
      }
    }
  } catch (e) {
    row.error = e.message.slice(0, 120);
  } finally {
    await api('/api/generate', { model, keep_alive: 0 }).catch(() => {});
  }
  return row;
}

const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
let installed;
try {
  installed = new Set((await api('/api/tags')).models.map((m) => m.name));
} catch (e) {
  console.error(`Não consegui falar com o Ollama em ${URL_BASE} (${e.cause?.code || e.message}).\nCom o Ollama no cluster: kubectl -n development port-forward svc/ollama 11434:11434`);
  process.exit(1);
}
console.log(`Ollama: ${URL_BASE} | contexto ${CTX} | ${RUNS} rodada(s) × ${CASES.length} cenários | limite ${TIMEOUT_MS / 1000}s por chamada\n`);

const rows = [];
for (const m of MODELS) {
  process.stdout.write(`→ ${m} ... `);
  const r = await benchModel(m, installed);
  rows.push(r);
  console.log(r.skipped ? `pulado (${r.skipped})` : r.error ? `erro: ${r.error}` : `${r.ok}/${r.runs} utilizáveis`);
}

console.log('\nModelo'.padEnd(34) + 'GPU%'.padStart(6) + 'VRAM'.padStart(7) + 'carga'.padStart(8) + 'tok/s'.padStart(8) + 'tempo'.padStart(8) + '  utilizáveis  problemas');
for (const r of rows) {
  if (r.skipped || r.error) { console.log(r.model.padEnd(33) + ' ' + (r.skipped || r.error)); continue; }
  console.log(
    r.model.padEnd(33) + ' ' + fmt(r.gpu, 0).padStart(5) + fmt(r.vramGB).padStart(6) + 'G' + fmt(r.loadS).padStart(7) + 's' +
    fmt(avg(r.tps)).padStart(8) + fmt(avg(r.totals)).padStart(7) + 's' + `  ${r.ok}/${r.runs}`.padEnd(14) + [...r.problems].join('; ') + (r.thinking ? ' [gerou thinking]' : ''),
  );
}
console.log('\nComo ler: GPU% < 100 = parte do modelo roda na CPU (lento). "tempo" é o que o usuário espera no Studio; procure < 30s com 100% de GPU e 100% utilizável.');
