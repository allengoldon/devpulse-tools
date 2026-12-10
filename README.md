# DevPulse Tools

**100% In-Browser Privacy-First Utility Suite & Chrome Web Store Privacy Hub**

DevPulse Tools is a zero-upload, zero-tracker, zero-CDN static web suite designed for GitHub Pages (`https://allengoldon.github.io/devpulse-tools/`) and Cloudflare Pages deployment at `$0` hosting cost.

## Included Static Pages

- `site/index.html` — Hub homepage linking all 5 browser utilities, all 22 `v0.1.0` zero-clone `uvx` MCP servers (21 merged external MCP directory listings across TensorBlock & ToolSDK + 10 live Apify Store actors), the `$99` Solo / `$149` Agency All-Access Bundle & live Gumroad packs, all 14 zero-upload DevPulse free web suites (including OpenAPI Diff Studio, JSON Schema/Zod/Pydantic Studio, CSP & Security Headers Studio, n8n Workflow JSON Auditor Studio, SaaS SLA & Statuspage Studio, LLM Pricing & FinOps Calculator Studio & EU/DE & JP E-Invoice Compliance Studio), and our live Chrome Web Store extensions (**Local CSV & Invoice Instant Auditor** & **Web Table & Docs Clipper**).
- `site/tools/ecommerce-margin-calculator.html` — Cross-Border E-Commerce Landed Cost, Margin & VAT/Tariff Calculator with live **EN / JA / DE** UI switching, real market presets (US Amazon FBA, EU Germany 19% VAT, UK 20% VAT, Japan 10% Consumption Tax, Shopify Direct), Break-Even ROAS, and one-click CSV export.
- `site/tools/table-json-markdown.html` — Bidirectional CSV, TSV, JSON, and GitHub-Flavored Markdown table converter & formatter.
- `site/tools/csv-quick-audit.html` — Local CSV & invoice anomaly detector (duplicate rows, missing fields, column mismatches, negative amounts, statistical outliers) with one-click cleaned CSV export and live Chrome Web Store extension link.
- `site/tools/cron-regex-lab.html` — 5-field POSIX Cron schedule explainer with next 5 execution timestamps and live ECMAScript regex matcher with capture group inspection.
- `site/tools/llm-token-cost-calculator.html` — Trilingual (**EN / JA / DE**) LLM Token & AI API Cost Calculator with real-time English/code/JSON/Markdown and CJK token estimation, prompt caching savings modeling, editable GPT/Claude/Gemini/DeepSeek reference rates, and one-click CSV budget export.
- `site/privacy/local-csv-invoice-auditor.html` — Official Chrome Web Store privacy policy for **Local CSV & Invoice Auditor**.
- `site/privacy/web-table-docs-clipper.html` — Official Chrome Web Store privacy policy for **Web Table & Docs Clipper**.

## Privacy & Architecture Principles

- **100% Client-Side Execution:** Every calculation, parser, and audit runs locally in the browser; zero user input leaves the device.
- **Zero External Scripts or CDNs:** Pure local CSS and vanilla JavaScript with system font stacks and zero analytics/tracking tags.
- **Relative Path Portability:** All internal links use relative `./` and `../` paths so the `site/` root works seamlessly at both domain roots and GitHub Pages subpaths (`/devpulse-tools/`).

## Local Preview

```bash
python3 -m http.server 8080 --directory site
```

## Automated Verification

```bash
python3 -B -m unittest discover -s tests -v
```

The test suite verifies file presence, relative link integrity (zero 404s and zero root-absolute links), zero external CDN/tracking references, valid `sitemap.xml` / `robots.txt`, Chrome privacy policy disclosures, and executes all JavaScript engines directly via macOS JavaScriptCore (`jsc`).
