/* Automated JavaScriptCore (jsc) unit test suite for all 4 DevPulse Tools engines.
 * Run with working directory set to the devpulse-tools-hub root:
 *   jsc tests/test_js_logic.js
 */
"use strict";

load("site/assets/js/ecommerce-calc.js");
load("site/assets/js/table-converter.js");
load("site/assets/js/csv-audit.js");
load("site/assets/js/cron-regex.js");

var passed = 0;

function assert(cond, msg) {
  if (!cond) {
    throw new Error("ASSERTION FAILED: " + msg);
  }
  passed++;
}

function assertClose(actual, expected, tol, msg) {
  var diff = Math.abs(actual - expected);
  if (!(diff <= tol)) {
    throw new Error("ASSERTION FAILED: " + msg + " (actual=" + actual + ", expected=" + expected + ", diff=" + diff + ")");
  }
  passed++;
}

function assertThrows(fn, msg) {
  var threw = false;
  try {
    fn();
  } catch (_) {
    threw = true;
  }
  if (!threw) {
    throw new Error("ASSERTION FAILED (expected throw): " + msg);
  }
  passed++;
}

/* ============================================================
 * 1. E-Commerce Landed Cost, Margin & VAT/Tariff Calculator
 * ============================================================ */
(function testEcommerceCalc() {
  var E = globalThis.DevPulseEcomCalc;
  assert(E && typeof E.calculateMargin === "function", "DevPulseEcomCalc exported");

  /* Verify all 5 presets exist */
  var presetIds = ["us_fba", "eu_de", "uk_vat", "jp_tax", "shopify_direct"];
  for (var i = 0; i < presetIds.length; i++) {
    assert(!!E.PRESETS[presetIds[i]], "Preset exists: " + presetIds[i]);
  }

  /* Verify EN / JA / DE i18n parity */
  var enKeys = Object.keys(E.I18N.en).sort();
  var jaKeys = Object.keys(E.I18N.ja).sort();
  var deKeys = Object.keys(E.I18N.de).sort();
  assert(enKeys.length > 40, "EN dictionary populated");
  assert(JSON.stringify(enKeys) === JSON.stringify(jaKeys), "JA keys match EN keys");
  assert(JSON.stringify(enKeys) === JSON.stringify(deKeys), "DE keys match EN keys");
  for (var k = 0; k < enKeys.length; k++) {
    assert(E.I18N.ja[enKeys[k]].length > 0, "JA string non-empty: " + enKeys[k]);
    assert(E.I18N.de[enKeys[k]].length > 0, "DE string non-empty: " + enKeys[k]);
  }

  /* Test US Amazon FBA exact math */
  var us = E.calculateMargin(E.PRESETS.us_fba);
  /* FOB tariff = 9.5 * 7.5% = 0.7125; landed = 9.5 + 2.5 + 0.7125 = 12.7125 */
  assertClose(us.tariffAmount, 0.7125, 1e-6, "US FBA tariff");
  assertClose(us.landedCost, 12.7125, 1e-6, "US FBA landed cost");
  assertClose(us.vatAmount, 0, 1e-6, "US FBA VAT");
  assertClose(us.netRevenue, 39.99, 1e-6, "US FBA net revenue");
  assertClose(us.platformFee, 5.9985, 1e-6, "US FBA platform fee");
  assertClose(us.adCost, 7.1982, 1e-6, "US FBA ad cost");
  assertClose(us.returnCost, 1.5996, 1e-6, "US FBA return reserve");
  assertClose(us.netProfit, 7.0812, 1e-4, "US FBA net profit");
  assertClose(us.netMarginPct, (7.0812 / 39.99) * 100, 1e-3, "US FBA net margin %");
  assertClose(us.roiPct, (7.0812 / 12.7125) * 100, 1e-3, "US FBA ROI %");
  assertClose(us.breakEvenRoas, 39.99 / 14.2794, 1e-4, "US FBA break-even ROAS");

  /* Break-even identity: plugging breakEvenAcosPct into acosPct yields 0 netProfit */
  var usBeInput = Object.assign({}, E.PRESETS.us_fba, { acosPct: us.breakEvenAcosPct });
  var usBe = E.calculateMargin(usBeInput);
  assertClose(usBe.netProfit, 0, 1e-6, "Break-even ACOS produces exactly zero profit");

  /* Test EU Germany 19% VAT inclusive + CIF duty */
  var de = E.calculateMargin(E.PRESETS.eu_de);
  var expectedNetRevDe = 39.99 / 1.19;
  assertClose(de.netRevenue, expectedNetRevDe, 1e-6, "EU DE net revenue ex-19% VAT");
  assertClose(de.vatAmount, 39.99 - expectedNetRevDe, 1e-6, "EU DE VAT amount");
  assertClose(de.tariffAmount, (8.5 + 2.2) * 0.045, 1e-6, "EU DE CIF tariff");
  assertClose(de.landedCost, 8.5 + 2.2 + 0.4815, 1e-6, "EU DE landed cost");
  assert(de.netProfit > 0, "EU DE preset profitable");

  /* Test UK 20% VAT inclusive */
  var uk = E.calculateMargin(E.PRESETS.uk_vat);
  assertClose(uk.netRevenue, 34.99 / 1.2, 1e-6, "UK net revenue ex-20% VAT");
  assertClose(uk.vatAmount, 34.99 - 34.99 / 1.2, 1e-6, "UK VAT amount");

  /* Test Japan 10% consumption tax inclusive */
  var jp = E.calculateMargin(E.PRESETS.jp_tax);
  assertClose(jp.netRevenue, 4980 / 1.1, 1e-6, "JP net revenue ex-10% JCT");
  assertClose(jp.vatAmount, 4980 - 4980 / 1.1, 1e-6, "JP JCT amount");
  assert(jp.netProfit > 0, "JP preset profitable");

  /* Test Shopify Direct */
  var sh = E.calculateMargin(E.PRESETS.shopify_direct);
  assertClose(sh.platformFee, 48 * 0.035, 1e-6, "Shopify platform fee");
  assert(sh.netProfit > 0, "Shopify preset profitable");

  /* Unprofitable scenario returns null breakEvenRoas */
  var loss = E.calculateMargin({ sellingPrice: 10, unitCost: 12, inboundFreight: 2, tariffPct: 0, vatPct: 0, platformFeePct: 15, fulfillmentFee: 3, acosPct: 10, returnRatePct: 0 });
  assert(loss.netProfit < 0, "Loss scenario has negative profit");
  assert(loss.breakEvenRoas === null, "Unprofitable pre-ad scenario returns null Break-Even ROAS");

  /* CSV generation */
  var csvEn = E.buildCsv(E.PRESETS.us_fba, us, "en");
  var csvJa = E.buildCsv(E.PRESETS.jp_tax, jp, "ja");
  var csvDe = E.buildCsv(E.PRESETS.eu_de, de, "de");
  assert(csvEn.indexOf("Line Item,") === 0, "EN CSV header present");
  assert(csvEn.indexOf("$12.71") !== -1, "EN CSV includes landed cost");
  assert(csvJa.indexOf("4,980") !== -1, "JA CSV includes JPY formatted price");
  assert(csvDe.indexOf("Einstandspreis") !== -1, "DE CSV includes German label");
})();

/* ============================================================
 * 2. Table / JSON / Markdown Bidirectional Converter
 * ============================================================ */
(function testTableConverter() {
  var T = globalThis.DevPulseTableConverter;
  assert(T && typeof T.convertTable === "function", "DevPulseTableConverter exported");

  /* CSV with quoted commas, escaped quotes, pipes -> Markdown -> CSV */
  var mdRes = T.convertTable(T.SAMPLE_CSV, "csv", "markdown", { align: "left", trimCells: true });
  assert(mdRes.rowCount === 4 && mdRes.colCount === 5, "Sample CSV parsed 4x5");
  assert(mdRes.output.indexOf("ISO layout \\| PBT") !== -1, "Pipe escaped in Markdown");

  var backToJson = T.convertTable(mdRes.output, "markdown", "json", { trimCells: true });
  var parsedJson = JSON.parse(backToJson.output);
  assert(parsedJson.length === 3, "Markdown->JSON produces 3 objects");
  assert(parsedJson[0].product_name === "USB-C Hub, 7-in-1", "Comma inside CSV cell preserved through MD->JSON");
  assert(parsedJson[1].notes === "ISO layout | PBT", "Escaped pipe restored from Markdown");
  assert(parsedJson[1].product_name === 'Mechanical Keycap Set "Nordic"', "Escaped quotes preserved");

  /* JSON -> TSV -> CSV round-trip */
  var toTsv = T.convertTable(backToJson.output, "json", "tsv", {});
  assert(toTsv.output.indexOf("\t") !== -1, "TSV uses tabs");
  var backToCsv = T.convertTable(toTsv.output, "tsv", "csv", {});
  assert(backToCsv.rowCount === 4, "TSV->CSV preserves row count");

  /* Transpose */
  var transposed = T.convertTable("a,b\n1,2\n3,4", "csv", "json", { transpose: true, jsonAsArrays: true });
  var tArr = JSON.parse(transposed.output);
  assert(tArr.length === 2 && tArr[0].length === 3 && tArr[1][2] === "4", "Transpose works correctly");

  /* Invalid JSON throws clear error */
  assertThrows(function () {
    T.convertTable("{bad json", "json", "csv", {});
  }, "Malformed JSON throws");
  assertThrows(function () {
    T.convertTable('{"not":"array"}', "json", "csv", {});
  }, "Non-array JSON throws");
})();

/* ============================================================
 * 3. Local CSV & Invoice Quick Auditor
 * ============================================================ */
(function testCsvAudit() {
  var A = globalThis.DevPulseCsvAudit;
  assert(A && typeof A.auditCsv === "function", "DevPulseCsvAudit exported");

  var audit = A.auditCsv(A.SAMPLE_INVOICE_CSV);
  assert(audit.totalRows === 8, "Sample invoice CSV has 8 data rows");
  assert(audit.columnCount === 6, "Sample invoice CSV has 6 columns");
  assert(audit.counts.duplicates === 1, "Detects 1 duplicate row");
  assert(audit.counts.missingFields === 2, "Detects 2 missing fields (empty vendor + missing trailing col on malformed row)");
  assert(audit.counts.columnMismatches === 1, "Detects 1 column count mismatch");
  assert(audit.counts.negativeAmounts === 1, "Detects 1 negative amount (-$320.00)");
  assert(audit.counts.outliers === 1, "Detects 1 statistical outlier ($49800.00)");

  /* Accounting parentheses and leading/trailing negative currency parsing */
  assertClose(A.parseNumericValue("($1,250.75)"), -1250.75, 1e-6, "Parses accounting parentheses negative currency");
  assertClose(A.parseNumericValue("-$320.00"), -320, 1e-6, "Parses leading minus before currency symbol");
  assertClose(A.parseNumericValue("$-320.00"), -320, 1e-6, "Parses minus after currency symbol");
  assertClose(A.parseNumericValue("€45.50"), 45.5, 1e-6, "Parses Euro currency amount");
  assert(A.parseNumericValue("2026-11-01") === null, "Rejects ISO date as numeric");
  assert(A.parseNumericValue("INV-2026-001") === null, "Rejects invoice ID as numeric");

  /* Identical-baseline spike outlier detection (IQR == 0) */
  var spikeCsv = [
    "id,amount",
    "1,100",
    "2,100",
    "3,100",
    "4,100",
    "5,100",
    "6,9999"
  ].join("\n");
  var spikeAudit = A.auditCsv(spikeCsv);
  assert(spikeAudit.counts.outliers === 1, "Detects spike outlier when IQR is 0");

  /* Clean CSV drops duplicate and normalizes short row */
  var cleaned = A.cleanCsv(A.SAMPLE_INVOICE_CSV, {
    removeDuplicates: true,
    trimCells: true,
    fixColumnMismatch: true
  });
  assert(cleaned.removedDuplicates === 1, "Cleaned CSV removed 1 duplicate");
  assert(cleaned.fixedMismatches === 1, "Cleaned CSV normalized 1 malformed row");
  assert(cleaned.cleanedDataRows === 7, "Cleaned CSV retains 7 data rows");

  var reAudit = A.auditCsv(cleaned.csv);
  assert(reAudit.counts.duplicates === 0, "Re-audit confirms 0 duplicates");
  assert(reAudit.counts.columnMismatches === 0, "Re-audit confirms 0 column mismatches");
})();

/* ============================================================
 * 4. Cron Expression Explainer & Regex Lab
 * ============================================================ */
(function testCronRegex() {
  var C = globalThis.DevPulseCronRegex;
  assert(C && typeof C.parseCron === "function", "DevPulseCronRegex exported");

  /* Deterministic next 5 runs in UTC:
   * Base: 2026-12-04 16:40:00 UTC (Friday)
   * Cron: "*\/15 9-17 * * 1-5"
   * Expected next 5:
   *   2026-12-04 16:45 UTC (Fri)
   *   2026-12-04 17:00 UTC (Fri)
   *   2026-12-04 17:15 UTC (Fri)
   *   2026-12-04 17:30 UTC (Fri)
   *   2026-12-04 17:45 UTC (Fri)
   */
  var baseDate = new Date(Date.UTC(2026, 11, 4, 16, 40, 0));
  var res = C.getNextRuns("*/15 9-17 * * 1-5", 5, baseDate, true);
  assert(res.runs.length === 5, "Computes 5 runs");
  assert(res.runs[0].toISOString() === "2026-12-04T16:45:00.000Z", "Run #1 exact UTC");
  assert(res.runs[1].toISOString() === "2026-12-04T17:00:00.000Z", "Run #2 exact UTC");
  assert(res.runs[4].toISOString() === "2026-12-04T17:45:00.000Z", "Run #5 exact UTC");
  assert(res.parsed.description.indexOf("Every 15 minutes") !== -1, "Cron description contains step");
  assert(res.parsed.description.indexOf("Monday through Friday") !== -1, "Cron description contains weekdays");

  /* Skipping weekend from Friday 17:50 UTC -> Monday 09:00 UTC */
  var friLate = new Date(Date.UTC(2026, 11, 4, 17, 50, 0));
  var skipWknd = C.getNextRuns("0 9 * * 1-5", 2, friLate, true);
  assert(skipWknd.runs[0].toISOString() === "2026-12-07T09:00:00.000Z", "Skips Sat/Sun to Monday 09:00 UTC");
  assert(skipWknd.runs[1].toISOString() === "2026-12-08T09:00:00.000Z", "Next is Tuesday 09:00 UTC");

  /* Macros and named weekday */
  var daily = C.getNextRuns("@daily", 1, new Date(Date.UTC(2026, 11, 6, 12, 0, 0)), true);
  assert(daily.runs[0].toISOString() === "2026-12-07T00:00:00.000Z", "@daily resolves to next midnight");

  var sun = C.parseCron("30 3 * * SUN");
  assert(sun.fields.dow.values.length === 1 && sun.fields.dow.values[0] === 0, "SUN maps to 0");

  /* Invalid cron rejected */
  assertThrows(function () { C.parseCron("* * *"); }, "3-field cron throws");
  assertThrows(function () { C.parseCron("61 * * * *"); }, "Minute 61 throws");
  assertThrows(function () { C.getNextRuns("0 0 31 2 *", 1, baseDate, true); }, "Impossible Feb 31 throws");

  /* Regex matching, named capture groups, XSS escaping, zero-length safety */
  var rx = C.runRegex("(?<id>INV-\\d{4}-\\d{3})\\s+\\$(?<amt>\\d+\\.\\d{2})", "g", "A INV-2026-001 $12.50 <script> INV-2026-002 $99.00");
  assert(rx.valid === true, "Valid regex compiles");
  assert(rx.matches.length === 2, "Finds 2 invoice matches");
  assert(rx.matches[0].namedGroups.id === "INV-2026-001", "Named group id extracted");
  assert(rx.matches[1].namedGroups.amt === "99.00", "Named group amt extracted");
  assert(rx.highlightedHtml.indexOf("&lt;script&gt;") !== -1 && rx.highlightedHtml.indexOf("<script>") === -1, "HTML escaped safely");

  /* Zero-length regex does not hang */
  var zeroLen = C.runRegex("^", "gm", "line1\nline2");
  assert(zeroLen.valid === true && zeroLen.matches.length === 2, "Zero-length regex terminates safely");

  /* Invalid regex handled gracefully */
  var badRx = C.runRegex("[unclosed", "g", "test");
  assert(badRx.valid === false && typeof badRx.error === "string", "Invalid regex returns structured error");
})();

print("ALL JS LOGIC TESTS PASSED (" + passed + " assertions)");
