# Formato dei contenuti del corso (app "Percorso certificazioni Claude")

Ogni modulo è un file JSON `content/ccdv-f/mNN.json` (es. `m01.json`), UTF-8, che deve passare `python3 -m json.tool`.

```json
{
  "id": "m01",
  "numero": 1,
  "titolo": "Agenti e workflow",
  "domini": ["d1"],
  "intro": "2-3 frasi: cosa impari e perché conta all'esame (cita il peso del dominio).",
  "lezioni": [
    {
      "id": "m01-l1",
      "titolo": "Workflow o agente?",
      "minuti": 20,
      "fonte": "https://github.com/preporato/claude-certification-guide/blob/main/ccdv-f/guide.md#11-workflow-versus-agent",
      "corpo": "Markdown (vedi sotto)",
      "punti_chiave": ["3-6 frasi brevi da ricordare"],
      "quiz": [ /* 3-4 domande */ ]
    }
  ],
  "flashcard": [ { "fronte": "domanda/termine", "retro": "risposta in 1-3 frasi" } ],
  "quiz_modulo": [ /* 8-10 domande che mescolano le lezioni del modulo */ ]
}
```

Domanda:
```json
{
  "id": "m01-l1-q1",
  "dominio": "d1",
  "tipo": "singola",            // "singola" oppure "multipla"
  "domanda": "Testo, anche con scenario. Per 'multipla' scrivi nel testo 'Scegli 2 risposte.'",
  "opzioni": ["...", "...", "...", "..."],   // 4 opzioni (5 per le multiple)
  "corrette": [0],               // indici 0-based; per 'multipla' 2 indici
  "spiegazione": "Perché la giusta è giusta e perché ogni distrattore è sbagliato."
}
```

Domini CCDV-F: d1 Agents and Workflows (17%), d2 Applications and Integration (20%), d3 Claude Code (8%), d4 Eval, Testing, and Debugging (10%), d5 Model Selection and Optimization (12%), d6 Prompt and Context Engineering (15%), d7 Security and Safety (8%), d8 Tools and MCP (10%).

## Markdown supportato nel campo `corpo`
`##` e `###` (niente `#`), paragrafi, **grassetto**, *corsivo*, `codice inline`, blocchi ```python / ```json / ```bash, elenchi `-` e `1.`, tabelle GitHub (`| a | b |` con riga `|---|---|`), `> citazione`, link `[testo](url)`. Box speciali: una riga che inizia con `> 💡 ` (consiglio), `> ⚠️ ` (trappola d'esame), `> 🔧 ` (prova pratica). Niente HTML, niente immagini.

## Regole di scrittura
- Italiano chiaro, da insegnante: spiega il perché, usa esempi concreti (l'utente ha costruito un agente mail→calendario in Python e un agente finanza: usali come esempi quando calzano). Seconda persona singolare.
- I termini tecnici restano in inglese, come all'esame (stop_reason, tool_use, prompt caching, batch, hook, subagent...), spiegati alla prima occorrenza. L'esame è in inglese: in ogni lezione aggiungi in fondo una mini tabella "Glossario d'esame" termine inglese → significato.
- Scrivi con parole tue: è un corso nuovo basato sulla guida, NON una traduzione. Non copiare frasi della guida né le sue domande d'esempio; le domande dei quiz sono originali. Brevi snippet di codice/API (nomi di campi, eventi, parametri) vanno bene.
- Fedeltà ai fatti: non inventare campi API, eventi, flag, prezzi o limiti. Se la guida è ambigua o ti serve conferma, verifica nei docs ufficiali (tool mcp__plugin_claude-platform_docs__search_docs / get_doc, oppure https://platform.claude.com/docs e https://code.claude.com/docs). Nel dubbio ometti.
- Lunghezza: ogni lezione = una sessione da ~30 minuti (15-20 di lettura, il resto quiz). Circa 600-1100 parole di `corpo`.
- Quiz in stile esame: scenari, distrattori plausibili (usa le "trap answers": agent-by-default, prompt-guarantee, cache-the-volatile, batch-for-interactive, everything-through-MCP, more-tools, shared-credential, personal-config, retry-everything, flagship-everywhere). Distribuisci la posizione della risposta corretta (non sempre la prima). Almeno 2 domande "multipla" per quiz_modulo. Opzioni di lunghezza simile.
- 6-10 flashcard per modulo.
