/* DevPulse Tools — LLM Token & AI API Cost Calculator
 * 100% client-side deterministic engine. Zero external dependencies, zero uploads.
 */
(function (root) {
  "use strict";

  var DEFAULT_MODELS = [
    {
      id: "gpt-4.1",
      provider: "OpenAI",
      name: "GPT-4.1",
      tier: "Flagship",
      inputPer1M: 2.0,
      cachedInputPer1M: 0.5,
      outputPer1M: 8.0
    },
    {
      id: "gpt-4.1-mini",
      provider: "OpenAI",
      name: "GPT-4.1 mini",
      tier: "Balanced",
      inputPer1M: 0.4,
      cachedInputPer1M: 0.1,
      outputPer1M: 1.6
    },
    {
      id: "claude-sonnet-4",
      provider: "Anthropic",
      name: "Claude Sonnet 4",
      tier: "Flagship",
      inputPer1M: 3.0,
      cachedInputPer1M: 0.3,
      outputPer1M: 15.0
    },
    {
      id: "claude-haiku-3.5",
      provider: "Anthropic",
      name: "Claude Haiku 3.5",
      tier: "Fast",
      inputPer1M: 0.8,
      cachedInputPer1M: 0.08,
      outputPer1M: 4.0
    },
    {
      id: "gemini-2.5-pro",
      provider: "Google",
      name: "Gemini 2.5 Pro",
      tier: "Reasoning",
      inputPer1M: 1.25,
      cachedInputPer1M: 0.3125,
      outputPer1M: 10.0
    },
    {
      id: "gemini-2.5-flash",
      provider: "Google",
      name: "Gemini 2.5 Flash",
      tier: "Fast",
      inputPer1M: 0.3,
      cachedInputPer1M: 0.075,
      outputPer1M: 2.5
    },
    {
      id: "deepseek-v3",
      provider: "DeepSeek",
      name: "DeepSeek-V3 (Chat)",
      tier: "Value",
      inputPer1M: 0.27,
      cachedInputPer1M: 0.07,
      outputPer1M: 1.1
    },
    {
      id: "deepseek-r1",
      provider: "DeepSeek",
      name: "DeepSeek-R1 (Reasoner)",
      tier: "Reasoning",
      inputPer1M: 0.55,
      cachedInputPer1M: 0.14,
      outputPer1M: 2.19
    },
    {
      id: "custom-model",
      provider: "Custom",
      name: "Custom / Self-Hosted Tier",
      tier: "Editable",
      inputPer1M: 1.0,
      cachedInputPer1M: 0.25,
      outputPer1M: 4.0
    }
  ];

  var WORKLOAD_PRESETS = {
    prototype: {
      id: "prototype",
      inputTokens: 1200,
      outputTokens: 450,
      dailyCalls: 200,
      cacheHitPct: 20,
      daysPerMonth: 30
    },
    saas_prod: {
      id: "saas_prod",
      inputTokens: 3500,
      outputTokens: 800,
      dailyCalls: 2500,
      cacheHitPct: 50,
      daysPerMonth: 30
    },
    agent_loop: {
      id: "agent_loop",
      inputTokens: 12000,
      outputTokens: 1500,
      dailyCalls: 1500,
      cacheHitPct: 75,
      daysPerMonth: 30
    },
    rag_batch: {
      id: "rag_batch",
      inputTokens: 24000,
      outputTokens: 600,
      dailyCalls: 1000,
      cacheHitPct: 60,
      daysPerMonth: 30
    }
  };

  var SAMPLE_PROMPTS = {
    system_prompt: [
      "# Role: Production Release Risk Auditor",
      "Analyze incoming OpenAPI diffs and service release notes.",
      "Classify each finding into BREAKING, SECURITY, DEPRECATION, or INFO.",
      "Return strict JSON matching {\"severity\": string, \"summary\": string, \"action\": string}.",
      "Never fabricate endpoints, parameters, or CVE identifiers."
    ].join("\n"),
    json_payload: JSON.stringify(
      {
        workflow: "api-breaking-change-watchdog",
        targets: [
          { name: "Payments OpenAPI v3", sourceType: "openapi", strict: true },
          { name: "SDK Releases", sourceType: "github_releases", maxEntries: 25 }
        ],
        thresholds: { failOnBreaking: true, dedupeWindowHours: 72 },
        metadata: { region: "eu-central-1", environment: "production" }
      },
      null,
      2
    ),
    markdown_spec: [
      "## Weekly AI Operations Digest Spec",
      "",
      "| Metric | Target | Notes |",
      "| --- | --- | --- |",
      "| Cache Hit Rate | >= 60% | Keep static system prompt prefix stable |",
      "| Latency P95 | < 2.5s | Route simple extraction to Flash/mini models |",
      "| Budget Ceiling | $150/mo | Trigger webhook alert at 80% utilization |"
    ].join("\n")
  };

  var I18N = {
    en: {
      badgeLocal: "100% In-Browser · Zero Upload",
      badgeMode: "Trilingual EN / JA / DE",
      badgeRates: "Editable Reference Rates",
      heroTitle: "LLM Token & AI API Cost Calculator",
      heroLead: "Estimate prompt tokens locally for English, code, JSON, Markdown, and CJK text, then model daily, monthly, and annual AI API costs with prompt caching across GPT, Claude, Gemini, and DeepSeek.",
      promptHeading: "1. Paste Prompt, JSON, or Markdown (Local Token Estimator)",
      btnSamplePrompt: "System Prompt",
      btnSampleJson: "JSON Payload",
      btnSampleMd: "Markdown Spec",
      btnClearText: "Clear",
      promptPlaceholder: "Paste any system prompt, JSON schema, Markdown document, or multilingual text here...",
      syncLabel: "Auto-sync estimated tokens to Input Tokens / Call",
      kpiEstTokens: "Estimated Input Tokens",
      kpiLatinTokens: "Latin / Code Tokens",
      kpiCjkTokens: "CJK Tokens",
      kpiCharsWords: "Chars / Words",
      workloadHeading: "2. Workload & Prompt Caching Parameters",
      preset_prototype: "Starter Prototype",
      preset_saas_prod: "SaaS Production",
      preset_agent_loop: "Agentic Loop",
      preset_rag_batch: "Long-Context RAG",
      lblInputTokens: "Input Tokens / Call",
      lblOutputTokens: "Output Tokens / Call",
      lblDailyCalls: "Daily API Calls",
      lblCacheHit: "Prompt Cache Hit Rate (%)",
      lblDaysMonth: "Billing Days / Month",
      hintCache: "Portion of input tokens billed at each model's cached input rate.",
      hintInputSync: "Typing in the prompt box updates this automatically when sync is enabled.",
      comparisonHeading: "3. Multi-Model Cost Comparison (Editable Reference Rates)",
      ratesNotice: "Public reference tiers (USD per 1M tokens) — click any rate cell below to override with your negotiated or latest pricing.",
      btnResetRates: "Reset Reference Rates",
      btnExportCsv: "Export CSV Budget Sheet",
      kpiLowestMonthly: "Lowest Monthly Cost",
      kpiHighestMonthly: "Highest Monthly Cost",
      kpiAvgCacheSavings: "Avg Monthly Cache Savings",
      kpiMonthlyTokens: "Monthly Token Volume",
      thModel: "Model / Provider",
      thInputRate: "Input $/1M",
      thCachedRate: "Cached $/1M",
      thOutputRate: "Output $/1M",
      thPerCall: "Per Call",
      thDaily: "Daily Cost",
      thMonthly: "Monthly Cost",
      thAnnual: "Annual (365d)",
      thCacheSave: "Cache Saved/Mo",
      badgeLowest: "Lowest",
      statusExported: "CSV AI API budget sheet exported locally.",
      statusRatesReset: "Reference rates restored to defaults.",
      csvTitle: "DevPulse LLM API Cost Budget",
      csvParam: "Parameter",
      csvValue: "Value"
    },
    ja: {
      badgeLocal: "ブラウザ完結・データ送信なし",
      badgeMode: "3言語対応 EN / 日本語 / DE",
      badgeRates: "編集可能な参考単価",
      heroTitle: "LLM トークン数 & AI API コスト計算シミュレーター",
      heroLead: "プロンプト・JSON・Markdown・日本語テキストのトークン数をローカル推定し、Prompt Caching ヒット率を含めた GPT / Claude / Gemini / DeepSeek の日次・月次・年次 API コストを比較できます。",
      promptHeading: "1. プロンプト / JSON / Markdown 貼り付け（ローカル推定）",
      btnSamplePrompt: "システム指示",
      btnSampleJson: "JSON 例",
      btnSampleMd: "Markdown 例",
      btnClearText: "クリア",
      promptPlaceholder: "システムプロンプト、JSON スキーマ、Markdown、日本語テキストを貼り付けてください...",
      syncLabel: "推定トークン数を 1回あたり入力トークン数へ自動反映",
      kpiEstTokens: "推定入力トークン数",
      kpiLatinTokens: "英数字・記号トークン",
      kpiCjkTokens: "日本語・CJK トークン",
      kpiCharsWords: "文字数 / 単語数",
      workloadHeading: "2. 呼び出し量 & Prompt Caching 設定",
      preset_prototype: "試作・小規模",
      preset_saas_prod: "SaaS 本番運用",
      preset_agent_loop: "エージェント循環",
      preset_rag_batch: "長文 RAG 処理",
      lblInputTokens: "1回あたり入力トークン数",
      lblOutputTokens: "1回あたり出力トークン数",
      lblDailyCalls: "1日の API 呼び出し回数",
      lblCacheHit: "Prompt Cache ヒット率 (%)",
      lblDaysMonth: "月間稼働日数 (日/月)",
      hintCache: "入力トークンのうちキャッシュ単価が適用される割合です。",
      hintInputSync: "同期オン時は上のテキスト編集に合わせて自動更新されます。",
      comparisonHeading: "3. モデル別コスト並列比較（編集可能な参考単価）",
      ratesNotice: "公開参考単価（100万トークンあたり USD）です。各セルを直接編集して最新単価や契約単価で試算できます。",
      btnResetRates: "参考単価をリセット",
      btnExportCsv: "CSV 予算表を出力",
      kpiLowestMonthly: "最安 月額コスト",
      kpiHighestMonthly: "最高 月額コスト",
      kpiAvgCacheSavings: "平均 月間キャッシュ削減額",
      kpiMonthlyTokens: "月間総トークン量",
      thModel: "モデル / 提供元",
      thInputRate: "入力 $/1M",
      thCachedRate: "キャッシュ $/1M",
      thOutputRate: "出力 $/1M",
      thPerCall: "1回あたり",
      thDaily: "日額",
      thMonthly: "月額",
      thAnnual: "年額 (365日)",
      thCacheSave: "月間削減額",
      badgeLowest: "最安",
      statusExported: "AI API 予算比較 CSV をローカル出力しました。",
      statusRatesReset: "参考単価を初期値に戻しました。",
      csvTitle: "DevPulse LLM API コスト予算表",
      csvParam: "設定項目",
      csvValue: "設定値"
    },
    de: {
      badgeLocal: "100% im Browser · Kein Upload",
      badgeMode: "Dreisprachig EN / JA / DE",
      badgeRates: "Editierbare Referenzpreise",
      heroTitle: "LLM-Token- & KI-API-Kostenrechner",
      heroLead: "Schätzen Sie Prompt-Tokens lokal für Englisch, Code, JSON, Markdown und CJK-Text und vergleichen Sie tägliche, monatliche und jährliche API-Kosten inklusive Prompt Caching für GPT, Claude, Gemini und DeepSeek.",
      promptHeading: "1. Prompt, JSON oder Markdown einfügen (Lokale Token-Schätzung)",
      btnSamplePrompt: "System-Prompt",
      btnSampleJson: "JSON-Beispiel",
      btnSampleMd: "Markdown-Spezifikation",
      btnClearText: "Leeren",
      promptPlaceholder: "System-Prompt, JSON-Schema, Markdown oder mehrsprachigen Text hier einfügen...",
      syncLabel: "Geschätzte Tokens automatisch als Input-Tokens / Aufruf übernehmen",
      kpiEstTokens: "Geschätzte Input-Tokens",
      kpiLatinTokens: "Latein / Code-Tokens",
      kpiCjkTokens: "CJK-Tokens",
      kpiCharsWords: "Zeichen / Wörter",
      workloadHeading: "2. Lastprofil & Prompt-Caching-Parameter",
      preset_prototype: "Prototyp",
      preset_saas_prod: "SaaS Produktion",
      preset_agent_loop: "Agenten-Workflow",
      preset_rag_batch: "Langkontext-RAG",
      lblInputTokens: "Input-Tokens / Aufruf",
      lblOutputTokens: "Output-Tokens / Aufruf",
      lblDailyCalls: "API-Aufrufe pro Tag",
      lblCacheHit: "Prompt-Cache-Trefferquote (%)",
      lblDaysMonth: "Tage pro Monat",
      hintCache: "Anteil der Input-Tokens zum reduzierten Cached-Input-Tarif.",
      hintInputSync: "Bei aktiver Synchronisierung wird dieser Wert automatisch aktualisiert.",
      comparisonHeading: "3. Modellvergleich (Editierbare Referenzpreise)",
      ratesNotice: "Öffentliche Referenzpreise (USD pro 1 Mio. Tokens) — klicken Sie auf ein Preisfeld, um eigene Tarife einzutragen.",
      btnResetRates: "Referenzpreise zurücksetzen",
      btnExportCsv: "CSV-Budgettabelle exportieren",
      kpiLowestMonthly: "Günstigste Monatskosten",
      kpiHighestMonthly: "Höchste Monatskosten",
      kpiAvgCacheSavings: "Ø Cache-Ersparnis / Monat",
      kpiMonthlyTokens: "Monatliches Token-Volumen",
      thModel: "Modell / Anbieter",
      thInputRate: "Input $/1M",
      thCachedRate: "Cached $/1M",
      thOutputRate: "Output $/1M",
      thPerCall: "Pro Aufruf",
      thDaily: "Täglich",
      thMonthly: "Monatlich",
      thAnnual: "Jährlich (365T)",
      thCacheSave: "Ersparnis/Mo",
      badgeLowest: "Günstigst",
      statusExported: "CSV-Kostenübersicht lokal exportiert.",
      statusRatesReset: "Referenzpreise auf Standardwerte zurückgesetzt.",
      csvTitle: "DevPulse LLM-API-Kostenbudget",
      csvParam: "Parameter",
      csvValue: "Wert"
    }
  };

  /* Unicode ranges via escapes only so non-JA source regions remain 100% ASCII-safe */
  var CJK_HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
  var CJK_KANA_HANGUL_RE = /[\u3040-\u30ff\u31f0-\u31ff\uac00-\ud7af]/;
  var CJK_PUNCT_RE = /[\u3000-\u303f\uff00-\uffef]/;

  function toNonNegative(val, fallback) {
    var n = Number(val);
    if (!isFinite(n) || n < 0) {
      return fallback !== undefined ? fallback : 0;
    }
    return n;
  }

  function clamp(val, min, max) {
    var n = Number(val);
    if (!isFinite(n)) {
      return min;
    }
    if (n < min) {
      return min;
    }
    if (n > max) {
      return max;
    }
    return n;
  }

  /**
   * Deterministic local token estimator separating Latin/code/JSON runs from CJK scripts.
   * Uses heuristic BPE ratios calibrated for modern GPT/Claude/Gemini tokenizers.
   */
  function estimateTokens(text) {
    var src = typeof text === "string" ? text : "";
    var totalChars = src.length;
    if (totalChars === 0) {
      return {
        totalTokens: 0,
        latinTokens: 0,
        cjkTokens: 0,
        totalChars: 0,
        cjkChars: 0,
        latinChars: 0,
        wordCount: 0,
        lineCount: 0
      };
    }

    var hanCount = 0;
    var kanaHangulCount = 0;
    var cjkPunctCount = 0;
    var nonCjkBuffer = [];

    for (var i = 0; i < src.length; i++) {
      var ch = src.charAt(i);
      if (CJK_HAN_RE.test(ch)) {
        hanCount += 1;
        nonCjkBuffer.push(" ");
      } else if (CJK_KANA_HANGUL_RE.test(ch)) {
        kanaHangulCount += 1;
        nonCjkBuffer.push(" ");
      } else if (CJK_PUNCT_RE.test(ch)) {
        cjkPunctCount += 1;
        nonCjkBuffer.push(" ");
      } else {
        nonCjkBuffer.push(ch);
      }
    }

    var cjkChars = hanCount + kanaHangulCount + cjkPunctCount;
    var cjkTokens = Math.ceil(hanCount * 1.45 + kanaHangulCount * 1.15 + cjkPunctCount * 0.9);

    var nonCjkText = nonCjkBuffer.join("");
    var latinChunks = nonCjkText.match(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]+/g) || [];
    var latinTokenFloat = 0;
    var wordCount = 0;

    for (var j = 0; j < latinChunks.length; j++) {
      var chunk = latinChunks[j];
      if (/^[A-Za-z]+$/.test(chunk)) {
        wordCount += 1;
        latinTokenFloat += chunk.length <= 4 ? 1 : Math.ceil(chunk.length / 4);
      } else if (/^[0-9]+$/.test(chunk)) {
        wordCount += 1;
        latinTokenFloat += Math.ceil(chunk.length / 3);
      } else if (/^[A-Za-z0-9_]+$/.test(chunk)) {
        wordCount += 1;
        latinTokenFloat += Math.ceil(chunk.length / 3.5);
      } else {
        /* Punctuation, JSON braces, Markdown pipes, operators */
        latinTokenFloat += Math.ceil(chunk.length * 0.75);
      }
    }

    var newlines = (src.match(/\n/g) || []).length;
    if (newlines > 0) {
      latinTokenFloat += newlines * 0.5;
    }

    var latinTokens = Math.ceil(latinTokenFloat);
    var totalTokens = latinTokens + cjkTokens;
    var latinChars = totalChars - cjkChars;
    var lineCount = newlines + 1;

    return {
      totalTokens: totalTokens,
      latinTokens: latinTokens,
      cjkTokens: cjkTokens,
      totalChars: totalChars,
      cjkChars: cjkChars,
      latinChars: latinChars,
      wordCount: wordCount + hanCount + kanaHangulCount,
      lineCount: lineCount
    };
  }

  function calculateModelCost(model, workload) {
    var inputTokens = toNonNegative(workload.inputTokens, 0);
    var outputTokens = toNonNegative(workload.outputTokens, 0);
    var dailyCalls = toNonNegative(workload.dailyCalls, 0);
    var cacheHitPct = clamp(workload.cacheHitPct, 0, 100);
    var daysPerMonth = clamp(workload.daysPerMonth !== undefined ? workload.daysPerMonth : 30, 1, 31);

    var inputRate = toNonNegative(model.inputPer1M, 0);
    var cachedRate = toNonNegative(model.cachedInputPer1M !== undefined ? model.cachedInputPer1M : inputRate, 0);
    var outputRate = toNonNegative(model.outputPer1M, 0);

    var cacheRatio = cacheHitPct / 100;
    var cachedInputTokens = inputTokens * cacheRatio;
    var uncachedInputTokens = inputTokens - cachedInputTokens;

    var inputCostPerCall = (uncachedInputTokens * inputRate + cachedInputTokens * cachedRate) / 1000000;
    var uncachedInputCostPerCall = (inputTokens * inputRate) / 1000000;
    var outputCostPerCall = (outputTokens * outputRate) / 1000000;

    var costPerCall = inputCostPerCall + outputCostPerCall;
    var uncachedCostPerCall = uncachedInputCostPerCall + outputCostPerCall;

    var dailyCost = costPerCall * dailyCalls;
    var monthlyCost = dailyCost * daysPerMonth;
    var annualCost = dailyCost * 365;

    var monthlyUncachedCost = uncachedCostPerCall * dailyCalls * daysPerMonth;
    var monthlyCacheSavings = Math.max(0, monthlyUncachedCost - monthlyCost);

    return {
      id: model.id,
      provider: model.provider,
      name: model.name,
      tier: model.tier || "",
      inputPer1M: inputRate,
      cachedInputPer1M: cachedRate,
      outputPer1M: outputRate,
      costPerCall: costPerCall,
      dailyCost: dailyCost,
      monthlyCost: monthlyCost,
      annualCost: annualCost,
      monthlyCacheSavings: monthlyCacheSavings
    };
  }

  function compareModels(models, workload) {
    var list = Array.isArray(models) && models.length > 0 ? models : DEFAULT_MODELS;
    var rows = [];
    var lowest = null;
    var highest = null;
    var totalSavings = 0;

    for (var i = 0; i < list.length; i++) {
      var res = calculateModelCost(list[i], workload);
      rows.push(res);
      totalSavings += res.monthlyCacheSavings;
      if (!lowest || res.monthlyCost < lowest.monthlyCost) {
        lowest = res;
      }
      if (!highest || res.monthlyCost > highest.monthlyCost) {
        highest = res;
      }
    }

    var inputTokens = toNonNegative(workload.inputTokens, 0);
    var outputTokens = toNonNegative(workload.outputTokens, 0);
    var dailyCalls = toNonNegative(workload.dailyCalls, 0);
    var daysPerMonth = clamp(workload.daysPerMonth !== undefined ? workload.daysPerMonth : 30, 1, 31);
    var monthlyTokens = (inputTokens + outputTokens) * dailyCalls * daysPerMonth;

    return {
      rows: rows,
      lowest: lowest,
      highest: highest,
      avgMonthlyCacheSavings: rows.length > 0 ? totalSavings / rows.length : 0,
      monthlyTokens: monthlyTokens,
      daysPerMonth: daysPerMonth
    };
  }

  function formatUsd(value, decimals) {
    var n = isFinite(value) ? value : 0;
    var d = decimals !== undefined ? decimals : (n > 0 && n < 0.01 ? 5 : 2);
    var fixed = Math.abs(n).toFixed(d);
    var parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (n < 0 ? "-$" : "$") + parts.join(".");
  }

  function formatCompactInt(value) {
    var n = Math.round(toNonNegative(value, 0));
    if (n >= 1000000000) {
      return (n / 1000000000).toFixed(2) + "B";
    }
    if (n >= 1000000) {
      return (n / 1000000).toFixed(2) + "M";
    }
    if (n >= 1000) {
      return (n / 1000).toFixed(1) + "K";
    }
    return String(n);
  }

  function escapeCsvCell(value) {
    var str = String(value === undefined || value === null ? "" : value);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function buildBudgetCsv(workload, comparison, lang) {
    var dict = I18N[lang] || I18N.en;
    var lines = [
      [dict.csvTitle, ""],
      [dict.csvParam, dict.csvValue],
      [dict.lblInputTokens, String(toNonNegative(workload.inputTokens, 0))],
      [dict.lblOutputTokens, String(toNonNegative(workload.outputTokens, 0))],
      [dict.lblDailyCalls, String(toNonNegative(workload.dailyCalls, 0))],
      [dict.lblCacheHit, String(clamp(workload.cacheHitPct, 0, 100)) + "%"],
      [dict.lblDaysMonth, String(comparison.daysPerMonth)],
      [],
      [
        dict.thModel,
        "Provider",
        dict.thInputRate,
        dict.thCachedRate,
        dict.thOutputRate,
        dict.thPerCall,
        dict.thDaily,
        dict.thMonthly,
        dict.thAnnual,
        dict.thCacheSave
      ]
    ];

    for (var i = 0; i < comparison.rows.length; i++) {
      var r = comparison.rows[i];
      lines.push([
        r.name,
        r.provider,
        r.inputPer1M.toFixed(4),
        r.cachedInputPer1M.toFixed(4),
        r.outputPer1M.toFixed(4),
        r.costPerCall.toFixed(6),
        r.dailyCost.toFixed(2),
        r.monthlyCost.toFixed(2),
        r.annualCost.toFixed(2),
        r.monthlyCacheSavings.toFixed(2)
      ]);
    }

    return lines
      .map(function (row) {
        return row.map(escapeCsvCell).join(",");
      })
      .join("\r\n");
  }

  function cloneDefaultModels() {
    return DEFAULT_MODELS.map(function (m) {
      return Object.assign({}, m);
    });
  }

  var api = {
    DEFAULT_MODELS: DEFAULT_MODELS,
    WORKLOAD_PRESETS: WORKLOAD_PRESETS,
    SAMPLE_PROMPTS: SAMPLE_PROMPTS,
    I18N: I18N,
    estimateTokens: estimateTokens,
    calculateModelCost: calculateModelCost,
    compareModels: compareModels,
    formatUsd: formatUsd,
    formatCompactInt: formatCompactInt,
    buildBudgetCsv: buildBudgetCsv
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevPulseLlmCostCalc = api;
  }

  /* Browser UI binding */
  if (typeof document !== "undefined") {
    var state = {
      lang: "en",
      models: cloneDefaultModels(),
      activePreset: "saas_prod"
    };

    function el(id) {
      return document.getElementById(id);
    }

    function readWorkload() {
      return {
        inputTokens: toNonNegative(el("in-input-tokens").value, 0),
        outputTokens: toNonNegative(el("in-output-tokens").value, 0),
        dailyCalls: toNonNegative(el("in-daily-calls").value, 0),
        cacheHitPct: clamp(el("in-cache-hit").value, 0, 100),
        daysPerMonth: clamp(el("in-days-month").value, 1, 31)
      };
    }

    function updateTokenPanel(syncToInput) {
      var text = el("prompt-input").value || "";
      var est = estimateTokens(text);
      el("kpi-est-tokens").textContent = est.totalTokens.toLocaleString("en-US");
      el("kpi-latin-tokens").textContent = est.latinTokens.toLocaleString("en-US");
      el("kpi-cjk-tokens").textContent = est.cjkTokens.toLocaleString("en-US");
      el("kpi-chars-words").textContent = est.totalChars.toLocaleString("en-US") + " / " + est.wordCount.toLocaleString("en-US");

      if (syncToInput && el("opt-sync-tokens").checked && est.totalTokens > 0) {
        el("in-input-tokens").value = est.totalTokens;
      }
    }

    function buildModelTable() {
      var tbody = el("models-tbody");
      tbody.innerHTML = "";
      for (var i = 0; i < state.models.length; i++) {
        var m = state.models[i];
        var tr = document.createElement("tr");
        tr.setAttribute("data-model-id", m.id);

        var tdName = document.createElement("td");
        var strong = document.createElement("strong");
        strong.textContent = m.name;
        tdName.appendChild(strong);
        var meta = document.createElement("div");
        meta.className = "field-hint";
        meta.textContent = m.provider + " · " + m.tier;
        tdName.appendChild(meta);
        var lowBadge = document.createElement("span");
        lowBadge.className = "badge badge-success";
        lowBadge.style.display = "none";
        lowBadge.style.marginTop = "4px";
        lowBadge.setAttribute("data-lowest-badge", m.id);
        tdName.appendChild(lowBadge);
        tr.appendChild(tdName);

        var rateFields = [
          { key: "inputPer1M", val: m.inputPer1M },
          { key: "cachedInputPer1M", val: m.cachedInputPer1M },
          { key: "outputPer1M", val: m.outputPer1M }
        ];

        for (var r = 0; r < rateFields.length; r++) {
          var tdRate = document.createElement("td");
          tdRate.className = "num";
          var inp = document.createElement("input");
          inp.type = "number";
          inp.min = "0";
          inp.step = "0.01";
          inp.value = String(rateFields[r].val);
          inp.style.width = "88px";
          inp.style.textAlign = "right";
          inp.style.padding = "5px 7px";
          inp.setAttribute("data-rate-idx", String(i));
          inp.setAttribute("data-rate-key", rateFields[r].key);
          inp.setAttribute("aria-label", m.name + " " + rateFields[r].key);
          inp.addEventListener("input", function () {
            var idx = Number(this.getAttribute("data-rate-idx"));
            var key = this.getAttribute("data-rate-key");
            state.models[idx][key] = toNonNegative(this.value, 0);
            renderCosts();
          });
          tdRate.appendChild(inp);
          tr.appendChild(tdRate);
        }

        var cellKeys = ["perCall", "daily", "monthly", "annual", "cacheSave"];
        for (var c = 0; c < cellKeys.length; c++) {
          var tdVal = document.createElement("td");
          tdVal.className = "num";
          if (cellKeys[c] === "monthly") {
            tdVal.style.fontWeight = "700";
          }
          tdVal.setAttribute("data-out-idx", String(i));
          tdVal.setAttribute("data-out-key", cellKeys[c]);
          tr.appendChild(tdVal);
        }

        tbody.appendChild(tr);
      }
    }

    function renderCosts() {
      var dict = I18N[state.lang] || I18N.en;
      var workload = readWorkload();
      var cmp = compareModels(state.models, workload);

      el("kpi-lowest-monthly").textContent = cmp.lowest ? formatUsd(cmp.lowest.monthlyCost, 2) : "$0.00";
      el("kpi-lowest-name").textContent = cmp.lowest ? cmp.lowest.name : "—";
      el("kpi-highest-monthly").textContent = cmp.highest ? formatUsd(cmp.highest.monthlyCost, 2) : "$0.00";
      el("kpi-highest-name").textContent = cmp.highest ? cmp.highest.name : "—";
      el("kpi-avg-savings").textContent = formatUsd(cmp.avgMonthlyCacheSavings, 2);
      el("kpi-monthly-tokens").textContent = formatCompactInt(cmp.monthlyTokens);

      for (var i = 0; i < cmp.rows.length; i++) {
        var row = cmp.rows[i];
        var tr = el("models-tbody").querySelector('tr[data-model-id="' + row.id + '"]');
        if (!tr) {
          continue;
        }
        var isLowest = cmp.lowest && cmp.lowest.id === row.id && cmp.lowest.monthlyCost > 0;
        tr.style.background = isLowest ? "var(--success-soft)" : "";
        var badge = tr.querySelector('[data-lowest-badge="' + row.id + '"]');
        if (badge) {
          badge.style.display = isLowest ? "inline-flex" : "none";
          badge.textContent = dict.badgeLowest;
        }
        tr.querySelector('[data-out-key="perCall"]').textContent = formatUsd(row.costPerCall, 5);
        tr.querySelector('[data-out-key="daily"]').textContent = formatUsd(row.dailyCost, 2);
        tr.querySelector('[data-out-key="monthly"]').textContent = formatUsd(row.monthlyCost, 2);
        tr.querySelector('[data-out-key="annual"]').textContent = formatUsd(row.annualCost, 2);
        tr.querySelector('[data-out-key="cacheSave"]').textContent = formatUsd(row.monthlyCacheSavings, 2);
      }
    }

    function applyWorkloadPreset(presetId) {
      var p = WORKLOAD_PRESETS[presetId] || WORKLOAD_PRESETS.saas_prod;
      state.activePreset = p.id;
      el("in-input-tokens").value = p.inputTokens;
      el("in-output-tokens").value = p.outputTokens;
      el("in-daily-calls").value = p.dailyCalls;
      el("in-cache-hit").value = p.cacheHitPct;
      el("in-days-month").value = p.daysPerMonth;

      var btns = document.querySelectorAll("[data-workload-preset]");
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle("active", btns[i].getAttribute("data-workload-preset") === p.id);
      }
      renderCosts();
    }

    function applyLanguage(lang) {
      if (!I18N[lang]) {
        lang = "en";
      }
      state.lang = lang;
      document.documentElement.lang = lang;
      var dict = I18N[lang];
      var nodes = document.querySelectorAll("[data-i18n]");
      for (var i = 0; i < nodes.length; i++) {
        var key = nodes[i].getAttribute("data-i18n");
        if (dict[key] !== undefined) {
          nodes[i].textContent = dict[key];
        }
      }
      var promptEl = el("prompt-input");
      if (promptEl && dict.promptPlaceholder) {
        promptEl.placeholder = dict.promptPlaceholder;
      }
      var langBtns = document.querySelectorAll("[data-lang]");
      for (var j = 0; j < langBtns.length; j++) {
        langBtns[j].classList.toggle("active", langBtns[j].getAttribute("data-lang") === lang);
      }
      renderCosts();
    }

    function exportCsv() {
      var workload = readWorkload();
      var cmp = compareModels(state.models, workload);
      var csv = "\uFEFF" + buildBudgetCsv(workload, cmp, state.lang);
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "devpulse-llm-api-cost-budget.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      var status = el("llm-status");
      if (status) {
        status.className = "status-bar status-ok";
        status.textContent = (I18N[state.lang] || I18N.en).statusExported;
      }
    }

    function init() {
      if (!el("llm-workload-form")) {
        return;
      }
      buildModelTable();

      el("prompt-input").value = SAMPLE_PROMPTS.system_prompt;
      el("prompt-input").addEventListener("input", function () {
        updateTokenPanel(true);
        renderCosts();
      });

      var sampleBtns = document.querySelectorAll("[data-sample]");
      for (var s = 0; s < sampleBtns.length; s++) {
        sampleBtns[s].addEventListener("click", function () {
          var key = this.getAttribute("data-sample");
          el("prompt-input").value = SAMPLE_PROMPTS[key] || "";
          updateTokenPanel(true);
          renderCosts();
        });
      }

      el("btn-clear-prompt").addEventListener("click", function () {
        el("prompt-input").value = "";
        updateTokenPanel(false);
      });

      var presetBtns = document.querySelectorAll("[data-workload-preset]");
      for (var p = 0; p < presetBtns.length; p++) {
        presetBtns[p].addEventListener("click", function () {
          applyWorkloadPreset(this.getAttribute("data-workload-preset"));
        });
      }

      var inputs = el("llm-workload-form").querySelectorAll("input");
      for (var k = 0; k < inputs.length; k++) {
        inputs[k].addEventListener("input", renderCosts);
        inputs[k].addEventListener("change", renderCosts);
      }

      el("btn-reset-rates").addEventListener("click", function () {
        state.models = cloneDefaultModels();
        buildModelTable();
        renderCosts();
        var status = el("llm-status");
        if (status) {
          status.className = "status-bar status-ok";
          status.textContent = (I18N[state.lang] || I18N.en).statusRatesReset;
        }
      });

      el("btn-export-budget").addEventListener("click", exportCsv);

      var langBtns = document.querySelectorAll("[data-lang]");
      for (var j = 0; j < langBtns.length; j++) {
        langBtns[j].addEventListener("click", function () {
          applyLanguage(this.getAttribute("data-lang"));
        });
      }

      applyWorkloadPreset("saas_prod");
      updateTokenPanel(false);
      applyLanguage("en");
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
