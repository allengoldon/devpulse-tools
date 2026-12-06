/* DevPulse Tools — Local CSV & Invoice Quick Auditor
 * 100% client-side spreadsheet QA & cleaning engine. Zero uploads.
 */
(function (root) {
  "use strict";

  var NUMERIC_HEADER_RE = /(amount|total|price|cost|subtotal|tax|vat|fee|net|gross|balance|sum|qty|quantity|charge|credit|debit|payout|invoice)/i;

  function parseCsvRows(text, delimiter) {
    var sep = delimiter || ",";
    var src = String(text == null ? "" : text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (!src.trim()) {
      return [];
    }
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;

    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < src.length && src[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"' && cell.length === 0) {
          inQuotes = true;
        } else if (ch === sep) {
          row.push(cell);
          cell = "";
        } else if (ch === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }

    while (rows.length > 0 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === "") {
      rows.pop();
    }
    return rows;
  }

  function serializeCsvRows(rows, delimiter) {
    var sep = delimiter || ",";
    return rows.map(function (row) {
      return row.map(function (val) {
        var str = String(val == null ? "" : val);
        if (str.indexOf(sep) !== -1 || /[",\r\n]/.test(str)) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      }).join(sep);
    }).join("\r\n");
  }

  function parseNumericValue(raw) {
    if (raw == null) {
      return null;
    }
    var s = String(raw).trim();
    if (!s) {
      return null;
    }
    var sign = 1;
    if (s.charAt(0) === "(" && s.charAt(s.length - 1) === ")") {
      sign = -1;
      s = s.slice(1, -1).trim();
    }
    if (s.charAt(0) === "-") {
      sign = -sign;
      s = s.slice(1).trim();
    } else if (s.charAt(0) === "+") {
      s = s.slice(1).trim();
    }
    s = s.replace(/^[$€£¥]\s*/, "").replace(/\s*[$€£¥]$/, "");
    if (s.charAt(0) === "-") {
      sign = -sign;
      s = s.slice(1).trim();
    } else if (s.charAt(0) === "+") {
      s = s.slice(1).trim();
    }
    s = s.replace(/,/g, "");
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(s)) {
      return null;
    }
    var num = Number(s);
    if (!isFinite(num)) {
      return null;
    }
    return sign * num;
  }

  function quantile(sorted, q) {
    if (sorted.length === 0) {
      return 0;
    }
    if (sorted.length === 1) {
      return sorted[0];
    }
    var pos = (sorted.length - 1) * q;
    var base = Math.floor(pos);
    var rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  }

  function auditCsv(csvText, options) {
    var opts = options || {};
    var delimiter = opts.delimiter || ",";
    var outlierMultiplier = typeof opts.outlierMultiplier === "number" && opts.outlierMultiplier > 0 ? opts.outlierMultiplier : 3;
    var maxThreshold = (opts.maxAmountThreshold !== undefined && opts.maxAmountThreshold !== null && opts.maxAmountThreshold !== "" && isFinite(Number(opts.maxAmountThreshold)) && Number(opts.maxAmountThreshold) > 0)
      ? Number(opts.maxAmountThreshold)
      : null;

    var rows = parseCsvRows(csvText, delimiter);
    if (rows.length === 0) {
      return {
        headers: [],
        totalRows: 0,
        columnCount: 0,
        numericColumns: [],
        counts: {
          duplicates: 0,
          missingFields: 0,
          columnMismatches: 0,
          negativeAmounts: 0,
          outliers: 0,
          totalFindings: 0
        },
        findings: [],
        rows: []
      };
    }

    var headers = rows[0].map(function (h, idx) {
      var trimmed = String(h).trim();
      return trimmed || ("Column_" + (idx + 1));
    });
    var expectedCols = headers.length;
    var dataRows = rows.slice(1);
    var findings = [];
    var counts = {
      duplicates: 0,
      missingFields: 0,
      columnMismatches: 0,
      negativeAmounts: 0,
      outliers: 0,
      totalFindings: 0
    };

    var seenRowMap = {};
    var colStats = [];
    for (var c = 0; c < expectedCols; c++) {
      colStats.push({
        index: c,
        name: headers[c],
        nonEmpty: 0,
        entries: []
      });
    }

    for (var r = 0; r < dataRows.length; r++) {
      var row = dataRows[r];
      var lineNum = r + 2; /* 1-based line number including header */

      /* 1. Column count mismatch */
      if (row.length !== expectedCols) {
        counts.columnMismatches++;
        findings.push({
          type: "column_mismatch",
          severity: "error",
          rowNumber: lineNum,
          column: "—",
          value: row.length + " cols",
          message: "Expected " + expectedCols + " columns, found " + row.length + "."
        });
      }

      /* 2. Duplicate row check */
      var signature = row.map(function (cell) { return String(cell).trim(); }).join("\u001F");
      if (seenRowMap[signature] !== undefined) {
        counts.duplicates++;
        findings.push({
          type: "duplicate_row",
          severity: "warning",
          rowNumber: lineNum,
          column: "Full Row",
          value: "Matches row " + seenRowMap[signature],
          message: "Duplicate of row " + seenRowMap[signature] + "."
        });
      } else {
        seenRowMap[signature] = lineNum;
      }

      /* 3. Missing fields & numeric extraction */
      for (var col = 0; col < expectedCols; col++) {
        var rawVal = col < row.length ? String(row[col]).trim() : "";
        if (rawVal === "") {
          counts.missingFields++;
          findings.push({
            type: "missing_field",
            severity: "warning",
            rowNumber: lineNum,
            column: headers[col],
            value: "(empty)",
            message: 'Missing value in column "' + headers[col] + '".'
          });
        } else {
          colStats[col].nonEmpty++;
          var numVal = parseNumericValue(rawVal);
          if (numVal !== null) {
            colStats[col].entries.push({
              rowNumber: lineNum,
              raw: rawVal,
              value: numVal
            });
          }
        }
      }
    }

    /* 4. Numeric column anomaly detection */
    var numericColumns = [];
    for (var ci = 0; ci < colStats.length; ci++) {
      var st = colStats[ci];
      var isNumericHeader = NUMERIC_HEADER_RE.test(st.name);
      var ratio = st.nonEmpty > 0 ? st.entries.length / st.nonEmpty : 0;
      var qualify = (st.entries.length >= 2 && ratio >= 0.7) || (isNumericHeader && st.entries.length >= 1);
      if (!qualify) {
        continue;
      }

      var values = st.entries.map(function (e) { return e.value; });
      var sorted = values.slice().sort(function (a, b) { return a - b; });
      var sum = values.reduce(function (acc, v) { return acc + v; }, 0);
      var positiveSorted = sorted.filter(function (v) { return v >= 0; });
      var q1 = quantile(positiveSorted, 0.25);
      var med = quantile(positiveSorted, 0.5);
      var q3 = quantile(positiveSorted, 0.75);
      var iqr = q3 - q1;

      numericColumns.push({
        name: st.name,
        count: values.length,
        min: sorted[0],
        median: quantile(sorted, 0.5),
        max: sorted[sorted.length - 1],
        sum: sum
      });

      for (var ei = 0; ei < st.entries.length; ei++) {
        var entry = st.entries[ei];
        if (entry.value < 0) {
          counts.negativeAmounts++;
          findings.push({
            type: "negative_amount",
            severity: "error",
            rowNumber: entry.rowNumber,
            column: st.name,
            value: entry.raw,
            message: 'Negative amount (' + entry.value + ') in "' + st.name + '".'
          });
          continue;
        }

        var isOutlier = false;
        var reason = "";
        if (maxThreshold !== null && entry.value > maxThreshold) {
          isOutlier = true;
          reason = "Exceeds max threshold (" + maxThreshold + ").";
        } else if (positiveSorted.length >= 4) {
          if (iqr > 0 && entry.value > q3 + outlierMultiplier * iqr) {
            isOutlier = true;
            reason = "Statistical high outlier (above Q3 + " + outlierMultiplier + "x IQR = " + (q3 + outlierMultiplier * iqr).toFixed(2) + ").";
          } else if (iqr === 0 && med > 0 && entry.value > med * 5) {
            isOutlier = true;
            reason = "Spike outlier (> 5x column median of " + med.toFixed(2) + ").";
          }
        }

        if (isOutlier) {
          counts.outliers++;
          findings.push({
            type: "amount_outlier",
            severity: "warning",
            rowNumber: entry.rowNumber,
            column: st.name,
            value: entry.raw,
            message: 'Unusually large value in "' + st.name + '": ' + reason
          });
        }
      }
    }

    findings.sort(function (a, b) {
      if (a.rowNumber !== b.rowNumber) {
        return a.rowNumber - b.rowNumber;
      }
      return a.severity === b.severity ? 0 : (a.severity === "error" ? -1 : 1);
    });

    counts.totalFindings = findings.length;

    return {
      headers: headers,
      totalRows: dataRows.length,
      columnCount: expectedCols,
      numericColumns: numericColumns,
      counts: counts,
      findings: findings,
      rows: rows
    };
  }

  function cleanCsv(csvText, options) {
    var opts = options || {};
    var delimiter = opts.delimiter || ",";
    var removeDuplicates = opts.removeDuplicates !== false;
    var trimCells = opts.trimCells !== false;
    var fixColumnMismatch = opts.fixColumnMismatch !== false;
    var dropEmptyRows = opts.dropEmptyRows !== false;

    var rows = parseCsvRows(csvText, delimiter);
    if (rows.length === 0) {
      return {
        csv: "",
        originalDataRows: 0,
        cleanedDataRows: 0,
        removedDuplicates: 0,
        fixedMismatches: 0,
        removedBlankRows: 0
      };
    }

    var headerRow = trimCells ? rows[0].map(function (c) { return String(c).trim(); }) : rows[0].slice();
    var expectedCols = headerRow.length;
    var outRows = [headerRow];
    var seen = {};
    var removedDuplicates = 0;
    var fixedMismatches = 0;
    var removedBlankRows = 0;

    for (var i = 1; i < rows.length; i++) {
      var row = trimCells ? rows[i].map(function (c) { return String(c).trim(); }) : rows[i].slice();

      var allBlank = row.every(function (c) { return String(c).trim() === ""; });
      if (dropEmptyRows && allBlank) {
        removedBlankRows++;
        continue;
      }

      if (fixColumnMismatch && row.length !== expectedCols) {
        fixedMismatches++;
        if (row.length < expectedCols) {
          while (row.length < expectedCols) {
            row.push("");
          }
        } else {
          row = row.slice(0, expectedCols);
        }
      }

      var sig = row.map(function (c) { return String(c).trim(); }).join("\u001F");
      if (removeDuplicates && seen[sig]) {
        removedDuplicates++;
        continue;
      }
      seen[sig] = true;
      outRows.push(row);
    }

    return {
      csv: serializeCsvRows(outRows, delimiter),
      originalDataRows: rows.length - 1,
      cleanedDataRows: outRows.length - 1,
      removedDuplicates: removedDuplicates,
      fixedMismatches: fixedMismatches,
      removedBlankRows: removedBlankRows
    };
  }

  var SAMPLE_INVOICE_CSV = [
    "invoice_id,date,vendor,category,amount,currency",
    "INV-2026-001,2026-11-01,Northstar Logistics,Freight,$1240.00,USD",
    "INV-2026-002,2026-11-02,Apex Packaging,Supplies,$415.50,USD",
    "INV-2026-002,2026-11-02,Apex Packaging,Supplies,$415.50,USD",
    "INV-2026-003,2026-11-04,,Fulfillment,$890.00,USD",
    "INV-2026-004,2026-11-05,Harbor Customs,Duty,-$320.00,USD",
    "INV-2026-005,2026-11-06,Cloud Warehouse,Storage,$985.00,USD",
    "INV-2026-006,2026-11-07,Metro Freight,Freight,$49800.00,USD",
    "INV-2026-007,2026-11-08,Swift Label Co,Supplies,$510.00"
  ].join("\n");

  var api = {
    parseCsvRows: parseCsvRows,
    serializeCsvRows: serializeCsvRows,
    parseNumericValue: parseNumericValue,
    auditCsv: auditCsv,
    cleanCsv: cleanCsv,
    SAMPLE_INVOICE_CSV: SAMPLE_INVOICE_CSV
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevPulseCsvAudit = api;
  }

  /* Browser UI binding */
  if (typeof document !== "undefined") {
    function el(id) {
      return document.getElementById(id);
    }

    function runAudit() {
      var text = el("audit-input").value;
      var maxThreshRaw = el("audit-threshold").value;
      var result = auditCsv(text, {
        maxAmountThreshold: maxThreshRaw ? Number(maxThreshRaw) : null
      });

      el("stat-rows").textContent = String(result.totalRows);
      el("stat-dups").textContent = String(result.counts.duplicates);
      el("stat-missing").textContent = String(result.counts.missingFields);
      el("stat-mismatch").textContent = String(result.counts.columnMismatches);
      el("stat-anomalies").textContent = String(result.counts.negativeAmounts + result.counts.outliers);

      var tbody = el("findings-tbody");
      tbody.innerHTML = "";
      if (result.findings.length === 0) {
        var emptyTr = document.createElement("tr");
        var emptyTd = document.createElement("td");
        emptyTd.colSpan = 5;
        emptyTd.textContent = result.totalRows > 0
          ? "No anomalies detected across " + result.totalRows + " data rows."
          : "Paste or drop a CSV file above to start auditing locally.";
        emptyTr.appendChild(emptyTd);
        tbody.appendChild(emptyTr);
      } else {
        for (var i = 0; i < result.findings.length; i++) {
          var f = result.findings[i];
          var tr = document.createElement("tr");

          var tdSev = document.createElement("td");
          var badge = document.createElement("span");
          badge.className = "badge " + (f.severity === "error" ? "badge-danger" : "badge-warning");
          badge.textContent = f.severity.toUpperCase();
          tdSev.appendChild(badge);

          var tdRow = document.createElement("td");
          tdRow.className = "mono";
          tdRow.textContent = "Row " + f.rowNumber;

          var tdCol = document.createElement("td");
          tdCol.textContent = f.column;

          var tdVal = document.createElement("td");
          tdVal.className = "mono";
          tdVal.textContent = f.value;

          var tdMsg = document.createElement("td");
          tdMsg.textContent = f.message;

          tr.appendChild(tdSev);
          tr.appendChild(tdRow);
          tr.appendChild(tdCol);
          tr.appendChild(tdVal);
          tr.appendChild(tdMsg);
          tbody.appendChild(tr);
        }
      }

      var status = el("audit-status");
      status.className = "status-bar " + (result.counts.totalFindings === 0 ? "status-ok" : "");
      status.textContent = "Audited " + result.totalRows + " data rows x " + result.columnCount + " columns (" + result.counts.totalFindings + " findings).";
    }

    function downloadClean() {
      var text = el("audit-input").value;
      var cleaned = cleanCsv(text, {
        removeDuplicates: el("clean-dups").checked,
        trimCells: el("clean-trim").checked,
        fixColumnMismatch: el("clean-cols").checked,
        dropEmptyRows: true
      });
      if (!cleaned.csv) {
        return;
      }
      var blob = new Blob(["\uFEFF" + cleaned.csv], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "devpulse-cleaned-audit.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      var status = el("audit-status");
      status.className = "status-bar status-ok";
      status.textContent = "Downloaded cleaned CSV (" + cleaned.cleanedDataRows + " rows kept, " + cleaned.removedDuplicates + " duplicates removed, " + cleaned.fixedMismatches + " column shifts normalized).";
    }

    function loadFile(file) {
      if (!file) {
        return;
      }
      var reader = new FileReader();
      reader.onload = function (evt) {
        el("audit-input").value = String(evt.target.result || "");
        runAudit();
      };
      reader.readAsText(file);
    }

    function init() {
      if (!el("audit-input")) {
        return;
      }
      el("audit-input").value = SAMPLE_INVOICE_CSV;
      el("audit-input").addEventListener("input", runAudit);
      el("audit-threshold").addEventListener("input", runAudit);

      el("btn-load-sample").addEventListener("click", function () {
        el("audit-input").value = SAMPLE_INVOICE_CSV;
        el("audit-threshold").value = "";
        runAudit();
      });

      el("btn-clear-csv").addEventListener("click", function () {
        el("audit-input").value = "";
        runAudit();
      });

      el("btn-download-clean").addEventListener("click", downloadClean);

      var dropzone = el("csv-dropzone");
      var fileInput = el("csv-file-input");

      dropzone.addEventListener("click", function () {
        fileInput.click();
      });
      fileInput.addEventListener("change", function () {
        if (fileInput.files && fileInput.files[0]) {
          loadFile(fileInput.files[0]);
        }
      });
      dropzone.addEventListener("dragover", function (e) {
        e.preventDefault();
        dropzone.classList.add("drag-over");
      });
      dropzone.addEventListener("dragleave", function () {
        dropzone.classList.remove("drag-over");
      });
      dropzone.addEventListener("drop", function (e) {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          loadFile(e.dataTransfer.files[0]);
        }
      });

      runAudit();
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
