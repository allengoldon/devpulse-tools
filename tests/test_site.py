import os
import re
import subprocess
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from typing import List, Tuple

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SITE_DIR = PROJECT_ROOT / "site"
JSC_BIN = Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc")
CANONICAL_BASE = "https://allengoldon.github.io/devpulse-tools/"

REQUIRED_FILES = [
    "README.md",
    ".gitignore",
    "site/.nojekyll",
    "site/robots.txt",
    "site/sitemap.xml",
    "site/llms.txt",
    "site/index.html",
    "site/assets/css/styles.css",
    "site/assets/js/theme.js",
    "site/assets/js/ecommerce-calc.js",
    "site/assets/js/table-converter.js",
    "site/assets/js/csv-audit.js",
    "site/assets/js/cron-regex.js",
    "site/assets/js/llm-cost-calc.js",
    "site/tools/ecommerce-margin-calculator.html",
    "site/tools/table-json-markdown.html",
    "site/tools/csv-quick-audit.html",
    "site/tools/cron-regex-lab.html",
    "site/tools/llm-token-cost-calculator.html",
    "site/privacy/local-csv-invoice-auditor.html",
    "site/privacy/web-table-docs-clipper.html",
    "tests/test_js_logic.js",
]

ALLOWED_EXTERNAL_PREFIXES = (
    "https://apify.com/devpulse_labs",
    "https://chromewebstore.google.com/detail/oihceabclgljfcekfmjddbachfbaefff",
    "https://chromewebstore.google.com/detail/iabcpmmggiiejbmjjgjikamngcgpbdko",
    "https://github.com/allengoldon/",
    "https://github.com/marketplace/actions/devpulse-ai-ready-pr-gate",
    "https://github.com/TensorBlock/awesome-mcp-servers",
    "https://github.com/toolsdk-ai/toolsdk-mcp-registry",
    "https://allengoldon.github.io/",
    "https://havsoul.gumroad.com/",
    CANONICAL_BASE,
)

FORBIDDEN_CDN_OR_TRACKER_PATTERNS = [
    r"googletagmanager\.com",
    r"google-analytics\.com",
    r"\bgtag\s*\(",
    r"cdn\.jsdelivr\.net",
    r"unpkg\.com",
    r"cdnjs\.cloudflare\.com",
    r"fonts\.googleapis\.com",
    r"fonts\.gstatic\.com",
    r"mixpanel",
    r"hotjar",
    r"connect\.facebook\.net",
]

# Dynamic patterns so the test file itself never embeds forbidden literal paths
FORBIDDEN_LEAK_PATTERNS = [
    re.compile(r"/" + r"Volumes/"),
    re.compile(r"/" + r"Users/[A-Za-z0-9_.-]+/"),
    re.compile(r"Backtest" + r"-2TB"),
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"ghp_[A-Za-z0-9]{20,}"),
]

CJK_RE = re.compile(r"[\u4e00-\u9fff]")

# Files allowed to contain Japanese locale text for trilingual EN / JA / DE calculators
JAPANESE_LOCALE_FILES = {
    "site/tools/ecommerce-margin-calculator.html",
    "site/assets/js/ecommerce-calc.js",
    "site/tools/llm-token-cost-calculator.html",
    "site/assets/js/llm-cost-calc.js",
}


class AssetLinkCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: List[Tuple[str, str, str]] = []  # (tag, attr, value)
        self.external_resources: List[Tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, str]]) -> None:
        attr_map = dict(attrs)
        if "href" in attr_map and attr_map["href"] is not None:
            href = attr_map["href"].strip()
            rel = (attr_map.get("rel") or "").strip().lower()
            if tag == "link" and rel == "canonical":
                self.links.append((tag, "canonical", href))
            else:
                self.links.append((tag, "href", href))
                if tag == "link" and href.startswith(("http://", "https://", "//")):
                    self.external_resources.append((tag, href))
        if "src" in attr_map and attr_map["src"] is not None:
            src = attr_map["src"].strip()
            self.links.append((tag, "src", src))
            if src.startswith(("http://", "https://", "//")):
                self.external_resources.append((tag, src))


class DevPulseSiteTests(unittest.TestCase):
    def test_required_files_exist(self) -> None:
        for rel in REQUIRED_FILES:
            path = PROJECT_ROOT / rel
            self.assertTrue(path.is_file(), f"Missing required file: {rel}")

    def test_relative_links_and_zero_404(self) -> None:
        html_files = sorted(SITE_DIR.rglob("*.html"))
        self.assertEqual(len(html_files), 8, "Expected exactly 8 HTML pages in site/")

        for html_file in html_files:
            parser = AssetLinkCollector()
            parser.feed(html_file.read_text(encoding="utf-8"))

            for tag, attr, target in parser.links:
                if attr == "canonical":
                    self.assertTrue(
                        target.startswith(CANONICAL_BASE),
                        f"{html_file.name}: canonical must start with {CANONICAL_BASE}, got {target}",
                    )
                    continue

                if not target or target.startswith("#"):
                    continue

                if target.startswith(("http://", "https://")):
                    self.assertTrue(
                        any(target.startswith(prefix) for prefix in ALLOWED_EXTERNAL_PREFIXES),
                        f"{html_file.name}: unexpected external URL {target}",
                    )
                    continue

                # Subpath deployment safety: forbid root-absolute links like /tools/...
                self.assertFalse(
                    target.startswith("/"),
                    f"{html_file.name}: root-absolute link forbidden for GitHub Pages subpath: {target}",
                )

                clean_path = target.split("#", 1)[0].split("?", 1)[0]
                if not clean_path:
                    continue
                resolved = (html_file.parent / clean_path).resolve()
                self.assertTrue(
                    str(resolved).startswith(str(SITE_DIR.resolve())),
                    f"{html_file.name}: link escapes site/ root: {target}",
                )
                self.assertTrue(
                    resolved.is_file(),
                    f"{html_file.name}: broken relative link {target} -> {resolved}",
                )

    def test_zero_external_trackers_or_cdn(self) -> None:
        site_files = [
            p for p in SITE_DIR.rglob("*")
            if p.is_file() and p.suffix in {".html", ".css", ".js", ".xml", ".txt"}
        ]
        for path in site_files:
            content = path.read_text(encoding="utf-8")
            for pattern in FORBIDDEN_CDN_OR_TRACKER_PATTERNS:
                self.assertIsNone(
                    re.search(pattern, content, re.IGNORECASE),
                    f"Forbidden tracker/CDN pattern '{pattern}' found in {path.relative_to(PROJECT_ROOT)}",
                )
            if path.suffix == ".html":
                parser = AssetLinkCollector()
                parser.feed(content)
                self.assertEqual(
                    parser.external_resources,
                    [],
                    f"External script/stylesheet CDN resources forbidden in {path.name}: {parser.external_resources}",
                )

    def test_no_leaks_or_chinese_characters(self) -> None:
        public_files = [
            p for p in PROJECT_ROOT.rglob("*")
            if p.is_file()
            and p.suffix in {".html", ".css", ".js", ".xml", ".txt", ".md"}
            and ".git" not in p.parts
        ]
        for path in public_files:
            rel = path.relative_to(PROJECT_ROOT).as_posix()
            content = path.read_text(encoding="utf-8")

            for pattern in FORBIDDEN_LEAK_PATTERNS:
                self.assertIsNone(
                    pattern.search(content),
                    f"Forbidden path/secret pattern matched in {rel}",
                )

            if rel not in JAPANESE_LOCALE_FILES:
                self.assertIsNone(
                    CJK_RE.search(content),
                    f"Unexpected CJK character found in non-Japanese file {rel}",
                )
            else:
                # Ensure CJK in ecommerce calculator only appears in Japanese UI (hiragana/katakana present or switcher button)
                if rel.endswith(".html"):
                    matches = CJK_RE.findall(content)
                    # Only the Japanese language switcher label should contain Kanji in HTML
                    self.assertLessEqual(
                        len(matches),
                        5,
                        f"Unexpected extra CJK characters in {rel}: {matches}",
                    )
                else:
                    # In ecommerce-calc.js, verify CJK only appears inside the `ja: { ... }` block
                    ja_start = content.find("    ja: {")
                    de_start = content.find("    de: {")
                    self.assertGreater(ja_start, 0, "Expected ja locale block")
                    self.assertGreater(de_start, ja_start, "Expected de locale block after ja")
                    outside_ja = content[:ja_start] + content[de_start:]
                    self.assertIsNone(
                        CJK_RE.search(outside_ja),
                        f"CJK characters found outside ja locale block in {rel}",
                    )

    def test_sitemap_and_robots_valid(self) -> None:
        robots = (SITE_DIR / "robots.txt").read_text(encoding="utf-8")
        self.assertIn(f"Sitemap: {CANONICAL_BASE}sitemap.xml", robots)
        self.assertIn(f"{CANONICAL_BASE}llms.txt", robots)
        for bot in ("OAI-SearchBot", "PerplexityBot", "Claude-SearchBot", "GPTBot", "ClaudeBot"):
            self.assertIn(bot, robots)

        llms_txt = (SITE_DIR / "llms.txt").read_text(encoding="utf-8")
        self.assertIn("container-image-osv-dockerhub-radar-mcp", llms_txt)
        self.assertIn("us-regulatory-sec-federal-register-pack", llms_txt)
        self.assertIn("eu-xrechnung-japan-einvoice-compliance-pack", llms_txt)
        self.assertIn("devpulse-mcp-openapi-guardian-pro", llms_txt)
        self.assertIn("oihceabclgljfcekfmjddbachfbaefff", llms_txt)
        self.assertIn("iabcpmmggiiejbmjjgjikamngcgpbdko", llms_txt)
        self.assertIn("devpulse-ai-ready-pr-gate", llms_txt)

        tree = ET.parse(SITE_DIR / "sitemap.xml")
        root = tree.getroot()
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [el.text.strip() for el in root.findall("sm:url/sm:loc", ns) if el.text]
        self.assertEqual(len(locs), 8, "Sitemap should list all 8 public HTML pages")
        self.assertIn(
            f"{CANONICAL_BASE}tools/llm-token-cost-calculator.html",
            locs,
            "Sitemap must include the LLM Token & AI API Cost Calculator page",
        )

        for loc in locs:
            self.assertTrue(loc.startswith(CANONICAL_BASE), f"Invalid sitemap URL: {loc}")
            suffix = loc[len(CANONICAL_BASE):]
            target_file = SITE_DIR / ("index.html" if suffix == "" else suffix)
            self.assertTrue(target_file.is_file(), f"Sitemap URL points to missing file: {loc}")

    def test_privacy_policies_chrome_store_compliance(self) -> None:
        auditor_policy = (SITE_DIR / "privacy/local-csv-invoice-auditor.html").read_text(encoding="utf-8")
        clipper_policy = (SITE_DIR / "privacy/web-table-docs-clipper.html").read_text(encoding="utf-8")

        for name, html in [("auditor", auditor_policy), ("clipper", clipper_policy)]:
            self.assertIn("Chrome Web Store User Data Policy", html, f"{name}: missing CWS policy declaration")
            self.assertIn("Limited Use", html, f"{name}: missing Limited Use declaration")
            self.assertIn("github.com/allengoldon/devpulse-tools/issues", html, f"{name}: missing GitHub Issues support link")
            expected_phrase = "Zero Data Collection" if name == "auditor" else "Zero Tracking"
            self.assertIn(expected_phrase, html, f"{name}: missing privacy summary")

        for perm in ("activeTab", "scripting", "storage", "clipboardWrite"):
            self.assertIn(perm, clipper_policy, f"clipper policy missing permission explanation: {perm}")

    def test_live_store_links_and_llm_calculator_page(self) -> None:
        cws_url = "https://chromewebstore.google.com/detail/oihceabclgljfcekfmjddbachfbaefff"
        tender_actor_url = "https://apify.com/devpulse_labs/global-tender-radar-mcp"

        index_html = (SITE_DIR / "index.html").read_text(encoding="utf-8")
        csv_html = (SITE_DIR / "tools/csv-quick-audit.html").read_text(encoding="utf-8")
        llm_html = (SITE_DIR / "tools/llm-token-cost-calculator.html").read_text(encoding="utf-8")

        self.assertIn(cws_url, index_html, "index.html must link to live Chrome Web Store extension")
        self.assertIn("Live on Chrome Web Store", index_html)
        self.assertIn(tender_actor_url, index_html, "index.html must include Global Tender Radar MCP card")
        self.assertIn("./tools/llm-token-cost-calculator.html", index_html)

        self.assertIn(cws_url, csv_html, "csv-quick-audit.html must link to live Chrome Web Store extension")
        self.assertIn("Live on Chrome Web Store", csv_html)

        self.assertIn('data-lang="en"', llm_html)
        self.assertIn('data-lang="ja"', llm_html)
        self.assertIn('data-lang="de"', llm_html)
        self.assertIn("Editable Reference Rates", llm_html)
        self.assertIn("../assets/js/llm-cost-calc.js", llm_html)
        self.assertIn("btn-export-budget", llm_html)

    def test_full_ecosystem_portal_coverage(self) -> None:
        index_html = (SITE_DIR / "index.html").read_text(encoding="utf-8")
        expected_mcp_repos = [
            "api-changelog-breaking-monitor",
            "rd-topic-radar-mcp",
            "global-tender-radar-mcp",
            "ai-site-seo-llms-audit-mcp",
            "us-startup-funding-radar-mcp",
            "package-supply-chain-intel-mcp",
            "hn-signal-radar-mcp",
            "ofac-sanctions-kyb-radar-mcp",
            "domain-tls-dns-security-mcp",
            "cisa-kev-nvd-radar-mcp",
            "clinical-trials-biotech-radar-mcp",
            "podcast-rss-intel-mcp",
            "grants-gov-funding-radar-mcp",
            "sec-edgar-13f-8k-radar-mcp",
            "openfda-regulatory-radar-mcp",
            "federal-register-rulemaking-radar-mcp",
            "website-tech-stack-headers-mcp",
            "saas-ai-statuspage-incident-radar-mcp",
            "github-repo-adoption-health-mcp",
            "llm-api-pricing-context-radar-mcp",
            "worldbank-macro-fx-country-radar-mcp",
            "scholarly-openalex-crossref-radar-mcp",
            "rdap-asn-bgp-whois-radar-mcp",
            "container-image-osv-dockerhub-radar-mcp",
        ]
        for repo in expected_mcp_repos:
            self.assertIn(
                f"https://github.com/allengoldon/{repo}",
                index_html,
                f"index.html missing MCP repo link for {repo}",
            )

        self.assertIn("$99", index_html)
        self.assertIn("$149", index_html)
        self.assertIn("All-Access Bundle", index_html)
        self.assertIn("https://havsoul.gumroad.com/", index_html)

        expected_free_sites = [
            "https://allengoldon.github.io/devpulse-tools/",
            "https://allengoldon.github.io/zeroupload-micro-tools/",
            "https://allengoldon.github.io/marginledger-tools/",
            "https://allengoldon.github.io/jp-de-freelance-tools/",
            "https://allengoldon.github.io/devpulse-privacy-pages/",
            "https://allengoldon.github.io/llms-txt-geo-tools/",
            "https://allengoldon.github.io/mcp-config-studio/",
            "https://allengoldon.github.io/openapi-diff-studio/",
            "https://allengoldon.github.io/json-schema-zod-studio/",
            "https://allengoldon.github.io/csp-security-headers-studio/",
            "https://allengoldon.github.io/n8n-workflow-json-auditor-studio/",
            "https://allengoldon.github.io/saas-sla-statuspage-studio/",
            "https://allengoldon.github.io/llm-pricing-finops-calculator/",
            "https://allengoldon.github.io/eu-de-jp-einvoice-validator-studio/",
            "https://allengoldon.github.io/mcp-client-sandbox-tester/",
            "https://allengoldon.github.io/mcp-github-action-pr-gate-studio/",
        ]
        for site_url in expected_free_sites:
            self.assertIn(site_url, index_html, f"index.html missing free web suite {site_url}")

        expected_live_apify = [
            "api-changelog-breaking-monitor",
            "rd-topic-radar-mcp",
            "global-tender-radar-mcp",
            "ai-site-seo-llms-audit-mcp",
            "us-startup-funding-radar-mcp",
            "package-supply-chain-intel-mcp",
            "hn-signal-radar-mcp",
            "ofac-sanctions-kyb-radar-mcp",
            "domain-tls-dns-security-mcp",
            "cisa-kev-nvd-radar-mcp",
            "clinical-trials-biotech-radar-mcp",
            "podcast-rss-intel-mcp",
            "grants-gov-funding-radar-mcp",
            "sec-edgar-13f-8k-radar-mcp",
            "openfda-regulatory-radar-mcp",
            "website-tech-stack-headers-mcp",
            "github-repo-adoption-health-mcp",
            "llm-api-pricing-context-radar-mcp",
        ]
        for actor in expected_live_apify:
            self.assertIn(f"https://apify.com/devpulse_labs/{actor}", index_html)

        expected_live_gumroad = [
            "devpulse-all-access-bundle",
            "devpulse-mcp-openapi-guardian-pro",
            "eu-xrechnung-japan-einvoice-compliance-pack",
            "ai-finops-provider-sla-control-pack",
            "us-regulatory-sec-federal-register-pack",
            "n8n-b2b-compliance-automation-pack",
            "mcp-production-starter-kit",
            "opsguard-automation-pack",
            "local-csv-invoice-auditor-pro",
            "web-table-docs-clipper-pro",
            "ai-geo-audit-agency-kit",
            "devsecops-evidence-pack",
            "ai-geo-schema-inspector-pro",
        ]
        for slug in expected_live_gumroad:
            self.assertIn(f"https://havsoul.gumroad.com/l/{slug}", index_html)
        for dead_slug in (
            "competitor-changelog-monitor-kit",
            "openapi-payload-diff-inspector-pro",
            "gov-grants-toolkit",
            "fda-medtech-regulatory-kit",
        ):
            self.assertNotIn(dead_slug, index_html)

        self.assertIn("https://github.com/allengoldon/devpulse-ai-ready-pr-gate", index_html)
        self.assertIn("https://github.com/TensorBlock/awesome-mcp-servers", index_html)
        self.assertIn("https://github.com/toolsdk-ai/toolsdk-mcp-registry", index_html)
        self.assertIn("21 merged directory PRs", index_html)
        self.assertIn("23 Live Apify", index_html)
        self.assertNotIn("18 Live Apify", index_html)
        self.assertNotIn("18 live Pay-Per-Event", index_html)
        self.assertIn("https://allengoldon.github.io/demos/devsecops-dockerfile-kev-sandbox.html", index_html)
        self.assertIn("https://allengoldon.github.io/demos/local-csv-invoice-auditor-sandbox.html", index_html)
        self.assertIn("https://allengoldon.github.io/guides/index.html", index_html)
        self.assertIn("connect-src 'none'", index_html)
        self.assertIn('"@type":"SoftwareApplication"', index_html)
        self.assertIn('"@type":"FAQPage"', index_html)

        for tool_html_path in sorted((SITE_DIR / "tools").glob("*.html")):
            tool_html = tool_html_path.read_text(encoding="utf-8")
            self.assertIn("dp-compare-strip", tool_html, f"Missing compare strip in {tool_html_path.name}")
            self.assertIn("connect-src 'none'", tool_html, f"Missing connect-src none CSP in {tool_html_path.name}")
            self.assertIn('"@type":"SoftwareApplication"', tool_html, f"Missing SoftwareApplication LD in {tool_html_path.name}")
            self.assertIn('"@type":"FAQPage"', tool_html, f"Missing FAQPage LD in {tool_html_path.name}")
            self.assertIn("https://havsoul.gumroad.com/l/devpulse-all-access-bundle", tool_html)
            self.assertIn("https://allengoldon.github.io/guides/index.html", tool_html)

    def test_jsc_core_logic_suite(self) -> None:
        self.assertTrue(JSC_BIN.is_file(), f"macOS JavaScriptCore binary missing at {JSC_BIN}")
        proc = subprocess.run(
            [str(JSC_BIN), "tests/test_js_logic.js"],
            cwd=str(PROJECT_ROOT),
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        self.assertEqual(
            proc.returncode,
            0,
            f"jsc test suite failed (rc={proc.returncode}):\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
        )
        self.assertIn("ALL JS LOGIC TESTS PASSED", proc.stdout)


if __name__ == "__main__":
    unittest.main()
