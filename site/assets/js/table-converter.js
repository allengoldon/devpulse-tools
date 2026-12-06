/* DevPulse Tools — CSV / TSV / JSON / GFM Markdown Bidirectional Table Converter
 * 100% client-side engine. Zero external dependencies, zero uploads.
 */
(function (root) {
  "use strict";

  function parseDelimited(text, delimiter) {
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
        } else if (ch === delimiter) {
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

  function serializeDelimited(rows, delimiter) {
    if (!rows || rows.length === 0) {
      return "";
    }
    var quotePattern = new RegExp('["\\r\\n' + (delimiter === "\t" ? "\\t" : delimiter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) + "]");
    return rows.map(function (row) {
      return row.map(function (val) {
        var str = String(val == null ? "" : val);
        if (quotePattern.test(str)) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      }).join(delimiter);
    }).join("\n");
  }

  function splitMarkdownRow(line) {
    var trimmed = line.trim();
    if (trimmed.indexOf("|") === 0) {
      trimmed = trimmed.slice(1);
    }
    if (trimmed.length > 0 && trimmed[trimmed.length - 1] === "|" && (trimmed.length < 2 || trimmed[trimmed.length - 2] !== "\\")) {
      trimmed = trimmed.slice(0, -1);
    }
    var cells = [];
    var current = "";
    for (var i = 0; i < trimmed.length; i++) {
      var ch = trimmed[i];
      if (ch === "\\" && i + 1 < trimmed.length && trimmed[i + 1] === "|") {
        current += "|";
        i++;
      } else if (ch === "|") {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  }

  function isMarkdownSeparatorRow(cells) {
    if (!cells || cells.length === 0) {
      return false;
    }
    for (var i = 0; i < cells.length; i++) {
      if (!/^:?-{3,}:?$/.test(cells[i].trim())) {
        return false;
      }
    }
    return true;
  }

  function parseMarkdownTable(text) {
    var lines = String(text == null ? "" : text).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    var nonEmpty = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.length > 0 && line.indexOf("|") !== -1) {
        nonEmpty.push(line);
      }
    }
    if (nonEmpty.length === 0) {
      return [];
    }
    var rows = [];
    for (var j = 0; j < nonEmpty.length; j++) {
      var parsed = splitMarkdownRow(nonEmpty[j]);
      if (j === 1 && isMarkdownSeparatorRow(parsed)) {
        continue;
      }
      rows.push(parsed);
    }
    return rows;
  }

  function normalizeMatrix(rows) {
    var maxCols = 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].length > maxCols) {
        maxCols = rows[i].length;
      }
    }
    return rows.map(function (row) {
      var copy = [];
      for (var c = 0; c < maxCols; c++) {
        copy.push(c < row.length && row[c] != null ? String(row[c]) : "");
      }
      return copy;
    });
  }

  function serializeMarkdownTable(rows, align) {
    if (!rows || rows.length === 0) {
      return "";
    }
    var matrix = normalizeMatrix(rows);
    var colCount = matrix[0].length;
    if (colCount === 0) {
      return "";
    }
    var escaped = matrix.map(function (row) {
      return row.map(function (cell) {
        return String(cell).replace(/\r?\n/g, "<br>").replace(/\|/g, "\\|");
      });
    });

    var widths = [];
    for (var c = 0; c < colCount; c++) {
      var w = 3;
      for (var r = 0; r < escaped.length; r++) {
        if (escaped[r][c].length > w) {
          w = escaped[r][c].length;
        }
      }
      widths.push(w);
    }

    function pad(str, width) {
      var diff = width - str.length;
      return diff > 0 ? str + new Array(diff + 1).join(" ") : str;
    }

    function sepCell(width) {
      var dashes = new Array(Math.max(3, width) + 1).join("-");
      if (align === "center") {
        return ":" + dashes.slice(2 > dashes.length ? 0 : 1, Math.max(2, dashes.length - 1)) + ":";
      }
      if (align === "right") {
        return dashes.slice(0, Math.max(2, dashes.length - 1)) + ":";
      }
      return dashes;
    }

    var out = [];
    out.push("| " + escaped[0].map(function (cell, idx) { return pad(cell, widths[idx]); }).join(" | ") + " |");
    out.push("| " + widths.map(function (w) { return sepCell(w); }).join(" | ") + " |");
    for (var r2 = 1; r2 < escaped.length; r2++) {
      out.push("| " + escaped[r2].map(function (cell, idx) { return pad(cell, widths[idx]); }).join(" | ") + " |");
    }
    return out.join("\n");
  }

  function parseJsonTable(text) {
    var parsed;
    try {
      parsed = JSON.parse(String(text == null ? "" : text));
    } catch (err) {
      throw new Error("Invalid JSON input: " + err.message);
    }
    if (!Array.isArray(parsed)) {
      throw new Error("JSON root must be an array of objects or an array of arrays.");
    }
    if (parsed.length === 0) {
      return [];
    }
    if (Array.isArray(parsed[0])) {
      return parsed.map(function (row) {
        if (!Array.isArray(row)) {
          return [typeof row === "object" && row !== null ? JSON.stringify(row) : String(row == null ? "" : row)];
        }
        return row.map(function (cell) {
          if (cell == null) {
            return "";
          }
          return typeof cell === "object" ? JSON.stringify(cell) : String(cell);
        });
      });
    }

    var headers = [];
    var headerSet = {};
    for (var i = 0; i < parsed.length; i++) {
      var item = parsed[i];
      if (item && typeof item === "object" && !Array.isArray(item)) {
        var keys = Object.keys(item);
        for (var k = 0; k < keys.length; k++) {
          if (!headerSet[keys[k]]) {
            headerSet[keys[k]] = true;
            headers.push(keys[k]);
          }
        }
      }
    }
    if (headers.length === 0) {
      throw new Error("JSON array items must be objects or arrays.");
    }

    var rows = [headers];
    for (var j = 0; j < parsed.length; j++) {
      var obj = parsed[j] || {};
      var row = [];
      for (var h = 0; h < headers.length; h++) {
        var v = obj[headers[h]];
        if (v == null) {
          row.push("");
        } else if (typeof v === "object") {
          row.push(JSON.stringify(v));
        } else {
          row.push(String(v));
        }
      }
      rows.push(row);
    }
    return rows;
  }

  function serializeJsonTable(rows, options) {
    var opts = options || {};
    var indent = opts.minify ? 0 : 2;
    if (!rows || rows.length === 0) {
      return "[]";
    }
    var matrix = normalizeMatrix(rows);
    if (opts.jsonAsArrays) {
      return JSON.stringify(matrix, null, indent);
    }
    var rawHeaders = matrix[0];
    var headers = [];
    var used = {};
    for (var c = 0; c < rawHeaders.length; c++) {
      var base = rawHeaders[c].trim() || ("col_" + (c + 1));
      var name = base;
      var suffix = 2;
      while (used[name]) {
        name = base + "_" + suffix;
        suffix++;
      }
      used[name] = true;
      headers.push(name);
    }

    var objects = [];
    for (var r = 1; r < matrix.length; r++) {
      var obj = {};
      for (var col = 0; col < headers.length; col++) {
        obj[headers[col]] = matrix[r][col];
      }
      objects.push(obj);
    }
    return JSON.stringify(objects, null, indent);
  }

  function transposeRows(rows) {
    if (!rows || rows.length === 0) {
      return [];
    }
    var matrix = normalizeMatrix(rows);
    var rowCount = matrix.length;
    var colCount = matrix[0].length;
    var result = [];
    for (var c = 0; c < colCount; c++) {
      var newRow = [];
      for (var r = 0; r < rowCount; r++) {
        newRow.push(matrix[r][c]);
      }
      result.push(newRow);
    }
    return result;
  }

  function parseTable(text, format) {
    if (format === "csv") {
      return parseDelimited(text, ",");
    }
    if (format === "tsv") {
      return parseDelimited(text, "\t");
    }
    if (format === "markdown") {
      return parseMarkdownTable(text);
    }
    if (format === "json") {
      return parseJsonTable(text);
    }
    throw new Error("Unsupported input format: " + format);
  }

  function serializeTable(rows, format, options) {
    var opts = options || {};
    if (format === "csv") {
      return serializeDelimited(rows, ",");
    }
    if (format === "tsv") {
      return serializeDelimited(rows, "\t");
    }
    if (format === "markdown") {
      return serializeMarkdownTable(rows, opts.align || "left");
    }
    if (format === "json") {
      return serializeJsonTable(rows, opts);
    }
    throw new Error("Unsupported output format: " + format);
  }

  function convertTable(inputText, fromFormat, toFormat, options) {
    var opts = options || {};
    var rows = parseTable(inputText, fromFormat);
    if (opts.trimCells) {
      rows = rows.map(function (r) {
        return r.map(function (c) { return String(c).trim(); });
      });
    }
    if (opts.transpose) {
      rows = transposeRows(rows);
    }
    var output = serializeTable(rows, toFormat, opts);
    return {
      rows: rows,
      rowCount: rows.length,
      colCount: rows.length > 0 ? rows[0].length : 0,
      output: output
    };
  }

  var SAMPLE_CSV = [
    'sku,product_name,region,unit_price,notes',
    'DP-101,"USB-C Hub, 7-in-1",US,39.99,"Best seller, aluminum shell"',
    'DP-102,"Mechanical Keycap Set ""Nordic""",EU,29.50,"ISO layout | PBT"',
    'DP-103,"Desk Cable Tray",JP,24.00,"No-drill clamp"'
  ].join("\n");

  var api = {
    parseDelimited: parseDelimited,
    serializeDelimited: serializeDelimited,
    parseMarkdownTable: parseMarkdownTable,
    serializeMarkdownTable: serializeMarkdownTable,
    parseJsonTable: parseJsonTable,
    serializeJsonTable: serializeJsonTable,
    transposeRows: transposeRows,
    parseTable: parseTable,
    serializeTable: serializeTable,
    convertTable: convertTable,
    SAMPLE_CSV: SAMPLE_CSV
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevPulseTableConverter = api;
  }

  /* Browser UI binding */
  if (typeof document !== "undefined") {
    function el(id) {
      return document.getElementById(id);
    }

    function runConvert() {
      var input = el("tbl-input").value;
      var fromFmt = el("tbl-from").value;
      var toFmt = el("tbl-to").value;
      var status = el("tbl-status");
      var outEl = el("tbl-output");
      var previewWrap = el("tbl-preview");

      try {
        var result = convertTable(input, fromFmt, toFmt, {
          align: el("opt-align").value,
          trimCells: el("opt-trim").checked,
          transpose: el("opt-transpose").checked,
          minify: el("opt-minify").checked,
          jsonAsArrays: el("opt-arrays").checked
        });
        outEl.value = result.output;
        status.className = "status-bar status-ok";
        status.textContent = "Converted " + result.rowCount + " rows x " + result.colCount + " columns (" + fromFmt.toUpperCase() + " -> " + toFmt.toUpperCase() + ").";
        renderPreview(result.rows, previewWrap);
      } catch (err) {
        outEl.value = "";
        status.className = "status-bar status-error";
        status.textContent = err.message;
        previewWrap.innerHTML = "";
      }
    }

    function renderPreview(rows, container) {
      container.innerHTML = "";
      if (!rows || rows.length === 0) {
        return;
      }
      var matrix = normalizeMatrix(rows);
      var table = document.createElement("table");
      var thead = document.createElement("thead");
      var headTr = document.createElement("tr");
      for (var c = 0; c < matrix[0].length; c++) {
        var th = document.createElement("th");
        th.textContent = matrix[0][c];
        headTr.appendChild(th);
      }
      thead.appendChild(headTr);
      table.appendChild(thead);

      var tbody = document.createElement("tbody");
      var limit = Math.min(matrix.length, 51);
      for (var r = 1; r < limit; r++) {
        var tr = document.createElement("tr");
        for (var col = 0; col < matrix[r].length; col++) {
          var td = document.createElement("td");
          td.textContent = matrix[r][col];
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      container.appendChild(table);
    }

    function init() {
      if (!el("tbl-input")) {
        return;
      }
      el("tbl-input").value = SAMPLE_CSV;

      var controls = ["tbl-input", "tbl-from", "tbl-to", "opt-align", "opt-trim", "opt-transpose", "opt-minify", "opt-arrays"];
      for (var i = 0; i < controls.length; i++) {
        el(controls[i]).addEventListener("input", runConvert);
        el(controls[i]).addEventListener("change", runConvert);
      }

      el("btn-sample").addEventListener("click", function () {
        el("tbl-from").value = "csv";
        el("tbl-to").value = "markdown";
        el("tbl-input").value = SAMPLE_CSV;
        runConvert();
      });

      el("btn-swap").addEventListener("click", function () {
        var fromFmt = el("tbl-from").value;
        var toFmt = el("tbl-to").value;
        var outText = el("tbl-output").value;
        if (!outText) {
          return;
        }
        el("tbl-from").value = toFmt;
        el("tbl-to").value = fromFmt;
        el("tbl-input").value = outText;
        runConvert();
      });

      el("btn-copy").addEventListener("click", function () {
        var outText = el("tbl-output").value;
        var status = el("tbl-status");
        if (!outText) {
          return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(outText).then(function () {
            status.className = "status-bar status-ok";
            status.textContent = "Copied converted output to clipboard.";
          });
        } else {
          el("tbl-output").select();
          document.execCommand("copy");
          status.className = "status-bar status-ok";
          status.textContent = "Copied converted output to clipboard.";
        }
      });

      el("btn-download").addEventListener("click", function () {
        var outText = el("tbl-output").value;
        if (!outText) {
          return;
        }
        var toFmt = el("tbl-to").value;
        var extMap = { csv: "csv", tsv: "tsv", json: "json", markdown: "md" };
        var mimeMap = { csv: "text/csv", tsv: "text/tab-separated-values", json: "application/json", markdown: "text/markdown" };
        var blob = new Blob([outText], { type: (mimeMap[toFmt] || "text/plain") + ";charset=utf-8;" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "devpulse-table." + (extMap[toFmt] || "txt");
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });

      runConvert();
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
