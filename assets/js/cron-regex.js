/* DevPulse Tools — 5-Field Cron Expression Explainer & Live Regex Workbench
 * 100% client-side deterministic engine. Zero external dependencies, zero uploads.
 */
(function (root) {
  "use strict";

  var MACROS = {
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *"
  };

  var MONTH_NAMES = {
    JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
    JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12
  };
  var MONTH_LABELS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  var DOW_NAMES = {
    SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6
  };
  var DOW_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function replaceNames(str, nameMap) {
    if (!nameMap) {
      return str;
    }
    return str.toUpperCase().replace(/[A-Z]{3}/g, function (tok) {
      return nameMap[tok] !== undefined ? String(nameMap[tok]) : tok;
    });
  }

  function parseCronField(rawToken, min, max, nameMap, isDow) {
    var token = replaceNames(String(rawToken || "").trim(), nameMap);
    if (!token) {
      throw new Error("Empty cron field.");
    }
    var isWildcard = token === "*";
    var valueSet = {};
    var parts = token.split(",");

    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].trim();
      if (!part) {
        throw new Error('Invalid empty list segment in "' + rawToken + '".');
      }
      var stepSplit = part.split("/");
      if (stepSplit.length > 2) {
        throw new Error('Invalid step syntax "' + part + '".');
      }
      var rangeExpr = stepSplit[0];
      var step = 1;
      if (stepSplit.length === 2) {
        if (!/^\d+$/.test(stepSplit[1])) {
          throw new Error('Invalid step value "' + stepSplit[1] + '".');
        }
        step = parseInt(stepSplit[1], 10);
        if (step <= 0) {
          throw new Error("Step value must be greater than zero.");
        }
      }

      var start;
      var end;
      if (rangeExpr === "*") {
        start = min;
        end = max;
      } else if (rangeExpr.indexOf("-") !== -1) {
        var bounds = rangeExpr.split("-");
        if (bounds.length !== 2 || !/^\d+$/.test(bounds[0]) || !/^\d+$/.test(bounds[1])) {
          throw new Error('Invalid range "' + rangeExpr + '".');
        }
        start = parseInt(bounds[0], 10);
        end = parseInt(bounds[1], 10);
        if (isDow && end === 7) {
          /* Allow e.g. 5-7 meaning Fri-Sun */
          if (start < 0 || start > 7) {
            throw new Error('Value out of bounds in "' + rangeExpr + '".');
          }
          for (var d = start; d <= 7; d += step) {
            valueSet[d === 7 ? 0 : d] = true;
          }
          continue;
        }
        if (isDow && start === 7) {
          start = 0;
        }
        if (start < min || end > max || start > end) {
          throw new Error('Range "' + rangeExpr + '" is out of bounds (' + min + "-" + max + ").");
        }
      } else {
        if (!/^\d+$/.test(rangeExpr)) {
          throw new Error('Invalid cron token "' + rangeExpr + '".');
        }
        start = parseInt(rangeExpr, 10);
        if (isDow && start === 7) {
          start = 0;
        }
        if (start < min || start > max) {
          throw new Error('Value "' + start + '" is out of bounds (' + min + "-" + max + ").");
        }
        end = stepSplit.length === 2 ? max : start;
      }

      for (var v = start; v <= end; v += step) {
        valueSet[v] = true;
      }
    }

    var values = Object.keys(valueSet).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; });
    if (values.length === 0) {
      throw new Error('Cron field "' + rawToken + '" matched no values.');
    }
    return {
      raw: rawToken,
      isWildcard: isWildcard,
      values: values,
      lookup: valueSet
    };
  }

  function describeCron(fields) {
    var m = fields.minute;
    var h = fields.hour;
    var dom = fields.dom;
    var mon = fields.month;
    var dow = fields.dow;
    var clauses = [];

    /* Time clause */
    if (m.isWildcard && h.isWildcard) {
      clauses.push("Every minute");
    } else if (/^\*\/(\d+)$/.test(m.raw) && h.isWildcard) {
      clauses.push("Every " + m.raw.slice(2) + " minutes");
    } else if (m.values.length === 1 && h.values.length === 1) {
      clauses.push("At " + pad2(h.values[0]) + ":" + pad2(m.values[0]));
    } else if (m.values.length === 1 && h.isWildcard) {
      clauses.push("At minute :" + pad2(m.values[0]) + " of every hour");
    } else {
      var minPart = m.isWildcard
        ? "Every minute"
        : (/^\*\/(\d+)$/.test(m.raw) ? "Every " + m.raw.slice(2) + " minutes" : "At minute(s) " + m.values.map(pad2).join(", "));
      var hrPart = h.isWildcard
        ? ""
        : (/^(\d+)-(\d+)$/.test(h.raw)
          ? "between " + pad2(h.values[0]) + ":00 and " + pad2(h.values[h.values.length - 1]) + ":59"
          : "during hour(s) " + h.values.map(pad2).join(", "));
      clauses.push(hrPart ? (minPart + ", " + hrPart) : minPart);
    }

    /* Day of month / Day of week */
    if (!dom.isWildcard && !dow.isWildcard) {
      clauses.push("on day(s) " + dom.values.join(", ") + " of the month, or on " + dow.values.map(function (d) { return DOW_LABELS[d]; }).join(", "));
    } else if (!dom.isWildcard) {
      clauses.push("on day(s) " + dom.values.join(", ") + " of the month");
    } else if (!dow.isWildcard) {
      if (dow.values.length === 5 && dow.values[0] === 1 && dow.values[4] === 5) {
        clauses.push("Monday through Friday");
      } else if (dow.values.length === 2 && dow.values[0] === 0 && dow.values[1] === 6) {
        clauses.push("on weekends (Saturday and Sunday)");
      } else {
        clauses.push("on " + dow.values.map(function (d) { return DOW_LABELS[d]; }).join(", "));
      }
    }

    /* Month */
    if (!mon.isWildcard) {
      clauses.push("in " + mon.values.map(function (mo) { return MONTH_LABELS[mo]; }).join(", "));
    }

    return clauses.join(", ");
  }

  function parseCron(expression) {
    var trimmed = String(expression || "").trim();
    if (!trimmed) {
      throw new Error("Please enter a 5-field cron expression.");
    }
    var expanded = MACROS[trimmed.toLowerCase()] || trimmed;
    var tokens = expanded.split(/\s+/);
    if (tokens.length !== 5) {
      throw new Error("Expected 5 space-separated fields (minute hour day-of-month month day-of-week), found " + tokens.length + ".");
    }

    var fields = {
      minute: parseCronField(tokens[0], 0, 59, null, false),
      hour: parseCronField(tokens[1], 0, 23, null, false),
      dom: parseCronField(tokens[2], 1, 31, null, false),
      month: parseCronField(tokens[3], 1, 12, MONTH_NAMES, false),
      dow: parseCronField(tokens[4], 0, 6, DOW_NAMES, true)
    };

    return {
      original: trimmed,
      normalized: expanded,
      fields: fields,
      description: describeCron(fields)
    };
  }

  function dayMatches(fields, domVal, dowVal) {
    var domMatch = !!fields.dom.lookup[domVal];
    var dowMatch = !!fields.dow.lookup[dowVal];
    if (!fields.dom.isWildcard && !fields.dow.isWildcard) {
      return domMatch || dowMatch;
    }
    return domMatch && dowMatch;
  }

  function formatDateTimestamp(date, useUtc) {
    var y = useUtc ? date.getUTCFullYear() : date.getFullYear();
    var m = (useUtc ? date.getUTCMonth() : date.getMonth()) + 1;
    var d = useUtc ? date.getUTCDate() : date.getDate();
    var hh = useUtc ? date.getUTCHours() : date.getHours();
    var mm = useUtc ? date.getUTCMinutes() : date.getMinutes();
    var dow = useUtc ? date.getUTCDay() : date.getDay();
    return y + "-" + pad2(m) + "-" + pad2(d) + " " + pad2(hh) + ":" + pad2(mm) + " (" + DOW_LABELS[dow].slice(0, 3) + (useUtc ? " UTC" : " Local") + ")";
  }

  function getNextRuns(expression, count, fromDate, useUtc) {
    var parsed = typeof expression === "string" ? parseCron(expression) : expression;
    var fields = parsed.fields;
    var targetCount = typeof count === "number" && count > 0 ? Math.min(count, 50) : 5;
    var base = fromDate instanceof Date ? new Date(fromDate.getTime()) : new Date();
    var utc = !!useUtc;

    /* Start on the next whole minute */
    if (utc) {
      base.setUTCSeconds(0, 0);
      base.setUTCMinutes(base.getUTCMinutes() + 1);
    } else {
      base.setSeconds(0, 0);
      base.setMinutes(base.getMinutes() + 1);
    }

    var startYear = utc ? base.getUTCFullYear() : base.getFullYear();
    var maxYear = startYear + 8;
    var results = [];
    var guard = 0;

    while (results.length < targetCount && guard < 500000) {
      guard++;
      var year = utc ? base.getUTCFullYear() : base.getFullYear();
      if (year > maxYear) {
        break;
      }
      var month = (utc ? base.getUTCMonth() : base.getMonth()) + 1;
      if (!fields.month.lookup[month]) {
        if (utc) {
          base.setUTCDate(1);
          base.setUTCHours(0, 0, 0, 0);
          base.setUTCMonth(base.getUTCMonth() + 1);
        } else {
          base.setDate(1);
          base.setHours(0, 0, 0, 0);
          base.setMonth(base.getMonth() + 1);
        }
        continue;
      }

      var domVal = utc ? base.getUTCDate() : base.getDate();
      var dowVal = utc ? base.getUTCDay() : base.getDay();
      if (!dayMatches(fields, domVal, dowVal)) {
        if (utc) {
          base.setUTCHours(0, 0, 0, 0);
          base.setUTCDate(base.getUTCDate() + 1);
        } else {
          base.setHours(0, 0, 0, 0);
          base.setDate(base.getDate() + 1);
        }
        continue;
      }

      var hour = utc ? base.getUTCHours() : base.getHours();
      if (!fields.hour.lookup[hour]) {
        if (utc) {
          base.setUTCMinutes(0, 0, 0);
          base.setUTCHours(base.getUTCHours() + 1);
        } else {
          base.setMinutes(0, 0, 0);
          base.setHours(base.getHours() + 1);
        }
        continue;
      }

      var minute = utc ? base.getUTCMinutes() : base.getMinutes();
      if (!fields.minute.lookup[minute]) {
        if (utc) {
          base.setUTCMinutes(base.getUTCMinutes() + 1, 0, 0);
        } else {
          base.setMinutes(base.getMinutes() + 1, 0, 0);
        }
        continue;
      }

      results.push(new Date(base.getTime()));
      if (utc) {
        base.setUTCMinutes(base.getUTCMinutes() + 1, 0, 0);
      } else {
        base.setMinutes(base.getMinutes() + 1, 0, 0);
      }
    }

    if (results.length === 0) {
      throw new Error("No valid run time found within 8 years (check impossible dates like Feb 31).");
    }

    return {
      parsed: parsed,
      runs: results,
      formatted: results.map(function (d) { return formatDateTimestamp(d, utc); })
    };
  }

  /* Regex Module */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function runRegex(pattern, flags, text) {
    var srcText = String(text == null ? "" : text);
    var safeFlags = String(flags || "").replace(/[^gimsu]/g, "");
    if (!pattern) {
      return {
        valid: true,
        matches: [],
        highlightedHtml: escapeHtml(srcText),
        error: null
      };
    }

    var re;
    try {
      re = new RegExp(pattern, safeFlags);
    } catch (err) {
      return {
        valid: false,
        matches: [],
        highlightedHtml: escapeHtml(srcText),
        error: err.message
      };
    }

    var matches = [];
    var isGlobal = safeFlags.indexOf("g") !== -1;
    var limit = 2000;

    if (isGlobal) {
      var m;
      while ((m = re.exec(srcText)) !== null && matches.length < limit) {
        matches.push({
          index: m.index,
          end: m.index + m[0].length,
          match: m[0],
          groups: Array.prototype.slice.call(m, 1),
          namedGroups: m.groups ? Object.assign({}, m.groups) : null
        });
        if (m[0].length === 0) {
          re.lastIndex++;
          if (re.lastIndex > srcText.length) {
            break;
          }
        }
      }
    } else {
      var single = re.exec(srcText);
      if (single !== null) {
        matches.push({
          index: single.index,
          end: single.index + single[0].length,
          match: single[0],
          groups: Array.prototype.slice.call(single, 1),
          namedGroups: single.groups ? Object.assign({}, single.groups) : null
        });
      }
    }

    var html = "";
    var cursor = 0;
    for (var i = 0; i < matches.length; i++) {
      var hit = matches[i];
      if (hit.index < cursor) {
        continue;
      }
      html += escapeHtml(srcText.slice(cursor, hit.index));
      var cls = i % 2 === 0 ? "rx-match-0" : "rx-match-1";
      var displayMatch = hit.match.length > 0 ? escapeHtml(hit.match) : "&#8203;";
      html += '<mark class="' + cls + '">' + displayMatch + "</mark>";
      cursor = hit.end;
    }
    html += escapeHtml(srcText.slice(cursor));

    return {
      valid: true,
      matches: matches,
      highlightedHtml: html,
      error: null
    };
  }

  var api = {
    parseCron: parseCron,
    describeCron: describeCron,
    getNextRuns: getNextRuns,
    formatDateTimestamp: formatDateTimestamp,
    escapeHtml: escapeHtml,
    runRegex: runRegex
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevPulseCronRegex = api;
  }

  /* Browser UI binding */
  if (typeof document !== "undefined") {
    function el(id) {
      return document.getElementById(id);
    }

    function updateCron() {
      var expr = el("cron-input").value;
      var useUtc = el("cron-utc").checked;
      var descEl = el("cron-desc");
      var listEl = el("cron-runs");
      var statusEl = el("cron-status");

      try {
        var res = getNextRuns(expr, 5, new Date(), useUtc);
        descEl.textContent = res.parsed.description;
        listEl.innerHTML = "";
        for (var i = 0; i < res.formatted.length; i++) {
          var li = document.createElement("li");
          li.className = "mono";
          li.textContent = "#" + (i + 1) + "  " + res.formatted[i];
          listEl.appendChild(li);
        }
        statusEl.className = "status-bar status-ok";
        statusEl.textContent = "Valid 5-field cron (" + res.parsed.normalized + ").";
      } catch (err) {
        descEl.textContent = "—";
        listEl.innerHTML = "";
        statusEl.className = "status-bar status-error";
        statusEl.textContent = err.message;
      }
    }

    function getRegexFlags() {
      var flags = "";
      var ids = ["flag-g", "flag-i", "flag-m", "flag-s", "flag-u"];
      for (var i = 0; i < ids.length; i++) {
        var cb = el(ids[i]);
        if (cb && cb.checked) {
          flags += cb.value;
        }
      }
      return flags;
    }

    function updateRegex() {
      var pattern = el("rx-pattern").value;
      var text = el("rx-text").value;
      var flags = getRegexFlags();
      var res = runRegex(pattern, flags, text);
      var statusEl = el("rx-status");
      var hlEl = el("rx-highlight");
      var tbody = el("rx-matches-tbody");

      hlEl.innerHTML = res.highlightedHtml;
      tbody.innerHTML = "";

      if (!res.valid) {
        statusEl.className = "status-bar status-error";
        statusEl.textContent = "Regex error: " + res.error;
        return;
      }

      statusEl.className = "status-bar status-ok";
      statusEl.textContent = res.matches.length + " match(es) found with /" + flags + ".";

      if (res.matches.length === 0) {
        var trEmpty = document.createElement("tr");
        var tdEmpty = document.createElement("td");
        tdEmpty.colSpan = 4;
        tdEmpty.textContent = "No matches found.";
        trEmpty.appendChild(tdEmpty);
        tbody.appendChild(trEmpty);
        return;
      }

      for (var i = 0; i < res.matches.length; i++) {
        var m = res.matches[i];
        var tr = document.createElement("tr");

        var tdIdx = document.createElement("td");
        tdIdx.textContent = String(i + 1);

        var tdRange = document.createElement("td");
        tdRange.className = "mono";
        tdRange.textContent = m.index + ".." + m.end;

        var tdMatch = document.createElement("td");
        tdMatch.className = "mono";
        tdMatch.textContent = m.match;

        var tdGroups = document.createElement("td");
        tdGroups.className = "mono";
        var parts = [];
        for (var g = 0; g < m.groups.length; g++) {
          parts.push("$" + (g + 1) + "=" + (m.groups[g] === undefined ? "(undefined)" : JSON.stringify(m.groups[g])));
        }
        if (m.namedGroups) {
          var keys = Object.keys(m.namedGroups);
          for (var k = 0; k < keys.length; k++) {
            parts.push(keys[k] + "=" + JSON.stringify(m.namedGroups[keys[k]]));
          }
        }
        tdGroups.textContent = parts.length > 0 ? parts.join(", ") : "—";

        tr.appendChild(tdIdx);
        tr.appendChild(tdRange);
        tr.appendChild(tdMatch);
        tr.appendChild(tdGroups);
        tbody.appendChild(tr);
      }
    }

    function init() {
      if (!el("cron-input")) {
        return;
      }
      el("cron-input").addEventListener("input", updateCron);
      el("cron-utc").addEventListener("change", updateCron);

      var cronPresets = document.querySelectorAll("[data-cron]");
      for (var i = 0; i < cronPresets.length; i++) {
        cronPresets[i].addEventListener("click", function () {
          el("cron-input").value = this.getAttribute("data-cron");
          updateCron();
        });
      }

      el("rx-pattern").addEventListener("input", updateRegex);
      el("rx-text").addEventListener("input", updateRegex);
      var flagIds = ["flag-g", "flag-i", "flag-m", "flag-s", "flag-u"];
      for (var j = 0; j < flagIds.length; j++) {
        el(flagIds[j]).addEventListener("change", updateRegex);
      }

      var rxPresets = document.querySelectorAll("[data-rx]");
      for (var k = 0; k < rxPresets.length; k++) {
        rxPresets[k].addEventListener("click", function () {
          el("rx-pattern").value = this.getAttribute("data-rx");
          updateRegex();
        });
      }

      updateCron();
      updateRegex();
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
