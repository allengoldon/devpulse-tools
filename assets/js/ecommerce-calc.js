/* DevPulse Tools — Cross-Border E-Commerce Landed Cost, Margin & VAT/Tariff Calculator
 * 100% client-side deterministic engine. Zero external dependencies, zero uploads.
 */
(function (root) {
  "use strict";

  var PRESETS = {
    us_fba: {
      id: "us_fba",
      currency: "$",
      decimals: 2,
      taxMode: "exclusive",
      dutyBasis: "fob",
      sellingPrice: 39.99,
      unitCost: 9.5,
      inboundFreight: 2.5,
      tariffPct: 7.5,
      vatPct: 0,
      platformFeePct: 15,
      fulfillmentFee: 5.4,
      acosPct: 18,
      returnRatePct: 4
    },
    eu_de: {
      id: "eu_de",
      currency: "€",
      decimals: 2,
      taxMode: "inclusive",
      dutyBasis: "cif",
      sellingPrice: 39.99,
      unitCost: 8.5,
      inboundFreight: 2.2,
      tariffPct: 4.5,
      vatPct: 19,
      platformFeePct: 15,
      fulfillmentFee: 4.5,
      acosPct: 15,
      returnRatePct: 6
    },
    uk_vat: {
      id: "uk_vat",
      currency: "£",
      decimals: 2,
      taxMode: "inclusive",
      dutyBasis: "cif",
      sellingPrice: 34.99,
      unitCost: 7.5,
      inboundFreight: 2.0,
      tariffPct: 4.0,
      vatPct: 20,
      platformFeePct: 15,
      fulfillmentFee: 3.9,
      acosPct: 15,
      returnRatePct: 5
    },
    jp_tax: {
      id: "jp_tax",
      currency: "¥",
      decimals: 0,
      taxMode: "inclusive",
      dutyBasis: "cif",
      sellingPrice: 4980,
      unitCost: 1150,
      inboundFreight: 280,
      tariffPct: 3.5,
      vatPct: 10,
      platformFeePct: 10,
      fulfillmentFee: 520,
      acosPct: 12,
      returnRatePct: 2.5
    },
    shopify_direct: {
      id: "shopify_direct",
      currency: "$",
      decimals: 2,
      taxMode: "exclusive",
      dutyBasis: "fob",
      sellingPrice: 48.0,
      unitCost: 11.0,
      inboundFreight: 2.2,
      tariffPct: 5.0,
      vatPct: 0,
      platformFeePct: 3.5,
      fulfillmentFee: 6.0,
      acosPct: 22,
      returnRatePct: 4
    }
  };

  var I18N = {
    en: {
      badgeLocal: "100% In-Browser · Zero Upload",
      badgeMode: "Trilingual EN / JA / DE",
      heroTitle: "Cross-Border E-Commerce Landed Cost, Margin & VAT/Tariff Calculator",
      heroLead: "Model international landed cost, customs duties, VAT or consumption tax, marketplace fees, ad ACOS, return reserves, net margin, ROI, and break-even ROAS in real time.",
      presetHeading: "Market Presets",
      preset_us_fba: "US Amazon FBA",
      preset_eu_de: "EU Germany (VAT 19%)",
      preset_uk_vat: "UK (VAT 20%)",
      preset_jp_tax: "Japan (Tax 10%)",
      preset_shopify_direct: "Shopify Direct",
      inputsHeading: "Unit Economics Inputs",
      resultsHeading: "Live Profitability & Tax Breakdown",
      exportCsv: "Export CSV Sheet",
      resetPreset: "Reset Preset",
      lblCurrency: "Currency Symbol",
      lblTaxMode: "Tax Pricing Mode",
      optTaxInclusive: "Tax-Inclusive Price (EU / UK / JP)",
      optTaxExclusive: "Tax-Exclusive Price (US / DTC)",
      lblDutyBasis: "Customs Duty Basis",
      optDutyFob: "FOB (Unit Cost Only)",
      optDutyCif: "CIF (Unit Cost + Freight)",
      lblSellingPrice: "Selling Price / Unit",
      lblUnitCost: "Product Cost (EXW/FOB)",
      lblInboundFreight: "Inbound Freight / Unit",
      lblTariffPct: "Import Tariff (%)",
      lblVatPct: "VAT / Consumption Tax (%)",
      lblPlatformFeePct: "Platform / Payment Fee (%)",
      lblFulfillmentFee: "Fulfillment / Pick & Pack / Unit",
      lblAcosPct: "Ad Spend ACOS (%)",
      lblReturnRatePct: "Return / Refund Rate (%)",
      kpiLandedCost: "Landed Cost / Unit",
      kpiVatTax: "VAT / Tax Remitted",
      kpiNetProfit: "Net Profit / Unit",
      kpiNetMargin: "Net Margin (%)",
      kpiRoi: "Inventory ROI (%)",
      kpiBeRoas: "Break-Even ROAS",
      tblLineItem: "Line Item",
      tblFormula: "Basis / Formula",
      tblAmount: "Per Unit",
      tblShare: "% of Net Rev",
      rowGrossPrice: "Gross Selling Price",
      rowVatTax: "VAT / Consumption Tax",
      rowNetRevenue: "Net Revenue (Ex-Tax)",
      rowUnitCost: "Product Manufacturing Cost",
      rowFreight: "International Inbound Freight",
      rowTariff: "Import Tariff / Customs Duty",
      rowLandedCost: "Total Landed Cost",
      rowPlatformFee: "Marketplace / Payment Fee",
      rowFulfillment: "Fulfillment / Last-Mile Shipping",
      rowAdCost: "Advertising Cost (ACOS)",
      rowReturnReserve: "Return & Refund Reserve",
      rowTotalCost: "Total Operating Costs",
      rowPreAdProfit: "Contribution Profit (Pre-Ads)",
      rowNetProfit: "Net Profit / Unit",
      rowBeAcos: "Break-Even ACOS (%)",
      rowGrossMargin: "Margin on Gross Price (%)",
      formulaInclusive: "Tax-inclusive retail price",
      formulaExclusive: "Ex-tax selling price",
      formulaVatInc: "Price - Price / (1 + Tax%)",
      formulaVatExc: "Price x Tax%",
      formulaNetRev: "Revenue retained before costs",
      formulaTariffFob: "Unit Cost x Tariff%",
      formulaTariffCif: "(Unit Cost + Freight) x Tariff%",
      formulaLanded: "Product + Freight + Tariff",
      formulaPlatform: "Gross Price x Platform Fee%",
      formulaAd: "Gross Price x ACOS%",
      formulaReturn: "Net Revenue x Return Rate%",
      formulaTotalCost: "Landed + Platform + Fulfillment + Ads + Returns",
      formulaPreAd: "Net Revenue - Non-Ad Costs",
      formulaNetProfit: "Net Revenue - Total Costs",
      formulaBeAcos: "Pre-Ad Profit / Gross Price",
      formulaGrossMargin: "Net Profit / Gross Price",
      naLabel: "N/A (Unprofitable)",
      statusExported: "CSV calculation sheet exported locally."
    },
    ja: {
      badgeLocal: "ブラウザ完結・データ送信なし",
      badgeMode: "3言語対応 EN / 日本語 / DE",
      heroTitle: "越境EC 着地原価・利益率・消費税 / 関税シミュレーター",
      heroLead: "商品原価、国際輸送費、関税、消費税・VAT、プラットフォーム手数料、広告ACOS、返品率から着地原価・純利益・ROI・損益分岐ROASをリアルタイム算出します。",
      presetHeading: "マーケットプリセット",
      preset_us_fba: "米国 Amazon FBA",
      preset_eu_de: "欧州 ドイツ (VAT 19%)",
      preset_uk_vat: "英国 (VAT 20%)",
      preset_jp_tax: "日本 (消費税 10%)",
      preset_shopify_direct: "Shopify 自社EC",
      inputsHeading: "ユニットエコノミクス入力",
      resultsHeading: "収益性・税額シミュレーション結果",
      exportCsv: "CSV 出力",
      resetPreset: "プリセット初期化",
      lblCurrency: "通貨記号",
      lblTaxMode: "価格の税区分",
      optTaxInclusive: "税込価格（日本 / 欧州 / 英国）",
      optTaxExclusive: "税抜価格（米国 / 自社EC）",
      lblDutyBasis: "関税課税ベース",
      optDutyFob: "FOB（商品原価のみ）",
      optDutyCif: "CIF（商品原価＋国際輸送費）",
      lblSellingPrice: "販売価格 / 個",
      lblUnitCost: "仕入・製造原価 (EXW/FOB)",
      lblInboundFreight: "国際輸送費（ファーストマイル）",
      lblTariffPct: "輸入関税率 (%)",
      lblVatPct: "消費税 / VAT 税率 (%)",
      lblPlatformFeePct: "販売・決済手数料 (%)",
      lblFulfillmentFee: "フルフィルメント・国内配送費",
      lblAcosPct: "広告費 ACOS (%)",
      lblReturnRatePct: "返品・返金率 (%)",
      kpiLandedCost: "着地原価（ランデッド）",
      kpiVatTax: "消費税 / VAT 額",
      kpiNetProfit: "1個あたり純利益",
      kpiNetMargin: "純利益率 (%)",
      kpiRoi: "在庫 ROI (%)",
      kpiBeRoas: "損益分岐 ROAS",
      tblLineItem: "項目",
      tblFormula: "計算基準・式",
      tblAmount: "1個あたり金額",
      tblShare: "税抜売上比",
      rowGrossPrice: "販売価格",
      rowVatTax: "消費税 / VAT",
      rowNetRevenue: "税抜純売上高",
      rowUnitCost: "商品原価",
      rowFreight: "国際輸送費",
      rowTariff: "輸入関税",
      rowLandedCost: "着地原価 合計",
      rowPlatformFee: "プラットフォーム・決済手数料",
      rowFulfillment: "FBA・発送代行手数料",
      rowAdCost: "広告宣伝費 (ACOS)",
      rowReturnReserve: "返品・返金引当コスト",
      rowTotalCost: "総運営コスト",
      rowPreAdProfit: "広告前限界利益",
      rowNetProfit: "1個あたり純利益",
      rowBeAcos: "損益分岐 ACOS (%)",
      rowGrossMargin: "税込販売価格ベース利益率 (%)",
      formulaInclusive: "税込小売価格",
      formulaExclusive: "税抜販売価格",
      formulaVatInc: "販売価格 - 販売価格 / (1 + 税率)",
      formulaVatExc: "販売価格 x 税率",
      formulaNetRev: "税控除後の手取り売上",
      formulaTariffFob: "商品原価 x 関税率",
      formulaTariffCif: "(商品原価 + 国際輸送費) x 関税率",
      formulaLanded: "商品原価 + 輸送費 + 関税",
      formulaPlatform: "販売価格 x 手数料率",
      formulaAd: "販売価格 x ACOS",
      formulaReturn: "税抜売上 x 返品率",
      formulaTotalCost: "着地原価 + 手数料 + 配送 + 広告 + 返品",
      formulaPreAd: "税抜売上 - 広告以外の総コスト",
      formulaNetProfit: "税抜売上 - 総運営コスト",
      formulaBeAcos: "広告前利益 / 販売価格",
      formulaGrossMargin: "純利益 / 販売価格",
      naLabel: "算出不可（赤字）",
      statusExported: "計算結果の CSV ファイルをローカル出力しました。"
    },
    de: {
      badgeLocal: "100% im Browser · Kein Upload",
      badgeMode: "Dreisprachig EN / JA / DE",
      heroTitle: "Cross-Border E-Commerce Einstandspreis-, Margen- & MwSt./Zoll-Rechner",
      heroLead: "Berechnen Sie Einstandspreis (Landed Cost), Einfuhrzoll, MwSt., Marktplatzgebühren, ACOS, Retourenquote, Nettomarge, ROI und Break-Even-ROAS direkt im Browser.",
      presetHeading: "Markt-Vorlagen",
      preset_us_fba: "USA Amazon FBA",
      preset_eu_de: "EU Deutschland (19% MwSt.)",
      preset_uk_vat: "UK (20% VAT)",
      preset_jp_tax: "Japan (10% Steuer)",
      preset_shopify_direct: "Shopify Direkt",
      inputsHeading: "Stückkosten-Parameter",
      resultsHeading: "Echtzeit-Ergebnis & Steueraufschlüsselung",
      exportCsv: "CSV exportieren",
      resetPreset: "Vorlage zurücksetzen",
      lblCurrency: "Währungssymbol",
      lblTaxMode: "Steuer-Preismodell",
      optTaxInclusive: "Bruttopreis inkl. MwSt. (EU / UK / JP)",
      optTaxExclusive: "Nettopreis exkl. Steuer (US / DTC)",
      lblDutyBasis: "Zoll-Bemessungsgrundlage",
      optDutyFob: "FOB (nur Einkaufspreis)",
      optDutyCif: "CIF (Einkaufspreis + Fracht)",
      lblSellingPrice: "Verkaufspreis / Stück",
      lblUnitCost: "Einkaufspreis (EXW/FOB)",
      lblInboundFreight: "Internationale Fracht / Stück",
      lblTariffPct: "Einfuhrzoll (%)",
      lblVatPct: "MwSt. / Verbrauchssteuer (%)",
      lblPlatformFeePct: "Plattform- / Zahlungsgebühr (%)",
      lblFulfillmentFee: "Fulfillment / Versand / Stück",
      lblAcosPct: "Werbekosten ACOS (%)",
      lblReturnRatePct: "Retourenquote (%)",
      kpiLandedCost: "Einstandspreis (Landed)",
      kpiVatTax: "MwSt. / Steuerbetrag",
      kpiNetProfit: "Nettogewinn / Stück",
      kpiNetMargin: "Nettomarge (%)",
      kpiRoi: "Waren-ROI (%)",
      kpiBeRoas: "Break-Even-ROAS",
      tblLineItem: "Position",
      tblFormula: "Grundlage / Formel",
      tblAmount: "Pro Stück",
      tblShare: "% vom Nettoerlös",
      rowGrossPrice: "Verkaufspreis (Brutto)",
      rowVatTax: "MwSt. / Verbrauchssteuer",
      rowNetRevenue: "Nettoerlös (exkl. Steuer)",
      rowUnitCost: "Wareneinkaufskosten",
      rowFreight: "Internationale Frachtkosten",
      rowTariff: "Einfuhrzoll",
      rowLandedCost: "Einstandspreis gesamt",
      rowPlatformFee: "Plattform- / Zahlungsgebühr",
      rowFulfillment: "Fulfillment- & Versandkosten",
      rowAdCost: "Werbekosten (ACOS)",
      rowReturnReserve: "Retourenrückstellung",
      rowTotalCost: "Gesamtkosten pro Stück",
      rowPreAdProfit: "Deckungsbeitrag vor Werbung",
      rowNetProfit: "Nettogewinn / Stück",
      rowBeAcos: "Break-Even-ACOS (%)",
      rowGrossMargin: "Marge auf Bruttopreis (%)",
      formulaInclusive: "Endkundenpreis inkl. MwSt.",
      formulaExclusive: "Verkaufspreis exkl. Steuer",
      formulaVatInc: "Preis - Preis / (1 + Steuer%)",
      formulaVatExc: "Preis x Steuer%",
      formulaNetRev: "Nettoerlös vor Betriebskosten",
      formulaTariffFob: "Einkaufspreis x Zollsatz%",
      formulaTariffCif: "(Einkaufspreis + Fracht) x Zollsatz%",
      formulaLanded: "Einkauf + Fracht + Zoll",
      formulaPlatform: "Verkaufspreis x Gebühr%",
      formulaAd: "Verkaufspreis x ACOS%",
      formulaReturn: "Nettoerlös x Retourenquote%",
      formulaTotalCost: "Einstand + Plattform + Versand + Ads + Retouren",
      formulaPreAd: "Nettoerlös - Kosten ohne Werbung",
      formulaNetProfit: "Nettoerlös - Gesamtkosten",
      formulaBeAcos: "Deckungsbeitrag vor Ads / Bruttopreis",
      formulaGrossMargin: "Nettogewinn / Bruttopreis",
      naLabel: "k. A. (Verlust)",
      statusExported: "CSV-Kalkulationstabelle lokal exportiert."
    }
  };

  function safeNum(val) {
    var n = Number(val);
    if (!isFinite(n) || n < 0) {
      return 0;
    }
    return n;
  }

  function calculateMargin(rawInput) {
    var input = rawInput || {};
    var sellingPrice = safeNum(input.sellingPrice);
    var unitCost = safeNum(input.unitCost);
    var inboundFreight = safeNum(input.inboundFreight);
    var tariffPct = safeNum(input.tariffPct);
    var vatPct = safeNum(input.vatPct);
    var platformFeePct = safeNum(input.platformFeePct);
    var fulfillmentFee = safeNum(input.fulfillmentFee);
    var acosPct = safeNum(input.acosPct);
    var returnRatePct = safeNum(input.returnRatePct);
    var taxMode = input.taxMode === "inclusive" ? "inclusive" : "exclusive";
    var dutyBasis = input.dutyBasis === "cif" ? "cif" : "fob";
    var currency = typeof input.currency === "string" && input.currency.trim() ? input.currency.trim() : "$";
    var decimals = typeof input.decimals === "number" ? input.decimals : (currency === "¥" ? 0 : 2);

    var taxRate = vatPct / 100;
    var netRevenue;
    var vatAmount;
    var buyerPrice;

    if (taxMode === "inclusive") {
      netRevenue = taxRate > 0 ? sellingPrice / (1 + taxRate) : sellingPrice;
      vatAmount = sellingPrice - netRevenue;
      buyerPrice = sellingPrice;
    } else {
      netRevenue = sellingPrice;
      vatAmount = sellingPrice * taxRate;
      buyerPrice = sellingPrice + vatAmount;
    }

    var dutyBase = dutyBasis === "cif" ? (unitCost + inboundFreight) : unitCost;
    var tariffAmount = dutyBase * (tariffPct / 100);
    var landedCost = unitCost + inboundFreight + tariffAmount;
    var platformFee = sellingPrice * (platformFeePct / 100);
    var adCost = sellingPrice * (acosPct / 100);
    var returnCost = netRevenue * (returnRatePct / 100);

    var preAdTotalCost = landedCost + platformFee + fulfillmentFee + returnCost;
    var totalCost = preAdTotalCost + adCost;
    var preAdProfit = netRevenue - preAdTotalCost;
    var netProfit = netRevenue - totalCost;

    var netMarginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;
    var grossMarginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;
    var roiPct = landedCost > 0 ? (netProfit / landedCost) * 100 : 0;
    var breakEvenAcosPct = sellingPrice > 0 ? (preAdProfit / sellingPrice) * 100 : 0;
    var breakEvenRoas = (sellingPrice > 0 && preAdProfit > 0) ? (sellingPrice / preAdProfit) : null;

    return {
      currency: currency,
      decimals: decimals,
      taxMode: taxMode,
      dutyBasis: dutyBasis,
      sellingPrice: sellingPrice,
      buyerPrice: buyerPrice,
      vatAmount: vatAmount,
      netRevenue: netRevenue,
      unitCost: unitCost,
      inboundFreight: inboundFreight,
      dutyBase: dutyBase,
      tariffAmount: tariffAmount,
      landedCost: landedCost,
      platformFee: platformFee,
      fulfillmentFee: fulfillmentFee,
      adCost: adCost,
      returnCost: returnCost,
      preAdTotalCost: preAdTotalCost,
      totalCost: totalCost,
      preAdProfit: preAdProfit,
      netProfit: netProfit,
      netMarginPct: netMarginPct,
      grossMarginPct: grossMarginPct,
      roiPct: roiPct,
      breakEvenAcosPct: breakEvenAcosPct,
      breakEvenRoas: breakEvenRoas
    };
  }

  function formatMoney(amount, currency, decimals) {
    var d = typeof decimals === "number" ? decimals : 2;
    var sign = amount < 0 ? "-" : "";
    var abs = Math.abs(amount).toFixed(d);
    var parts = abs.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + currency + parts.join(".");
  }

  function formatPct(value) {
    return value.toFixed(2) + "%";
  }

  function escapeCsvCell(val) {
    var str = String(val == null ? "" : val);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function buildCsv(input, result, lang) {
    var dict = I18N[lang] || I18N.en;
    var cur = result.currency;
    var dec = result.decimals;
    var share = function (val) {
      return result.netRevenue > 0 ? ((val / result.netRevenue) * 100).toFixed(2) + "%" : "0.00%";
    };

    var rows = [
      [dict.tblLineItem, dict.tblFormula, dict.tblAmount, dict.tblShare],
      [dict.rowGrossPrice, result.taxMode === "inclusive" ? dict.formulaInclusive : dict.formulaExclusive, formatMoney(result.sellingPrice, cur, dec), share(result.sellingPrice)],
      [dict.rowVatTax, result.taxMode === "inclusive" ? dict.formulaVatInc : dict.formulaVatExc, formatMoney(result.vatAmount, cur, dec), share(result.vatAmount)],
      [dict.rowNetRevenue, dict.formulaNetRev, formatMoney(result.netRevenue, cur, dec), "100.00%"],
      [dict.rowUnitCost, "EXW/FOB", formatMoney(result.unitCost, cur, dec), share(result.unitCost)],
      [dict.rowFreight, "Inbound", formatMoney(result.inboundFreight, cur, dec), share(result.inboundFreight)],
      [dict.rowTariff, result.dutyBasis === "cif" ? dict.formulaTariffCif : dict.formulaTariffFob, formatMoney(result.tariffAmount, cur, dec), share(result.tariffAmount)],
      [dict.rowLandedCost, dict.formulaLanded, formatMoney(result.landedCost, cur, dec), share(result.landedCost)],
      [dict.rowPlatformFee, dict.formulaPlatform, formatMoney(result.platformFee, cur, dec), share(result.platformFee)],
      [dict.rowFulfillment, "Pick/Pack/Ship", formatMoney(result.fulfillmentFee, cur, dec), share(result.fulfillmentFee)],
      [dict.rowAdCost, dict.formulaAd, formatMoney(result.adCost, cur, dec), share(result.adCost)],
      [dict.rowReturnReserve, dict.formulaReturn, formatMoney(result.returnCost, cur, dec), share(result.returnCost)],
      [dict.rowTotalCost, dict.formulaTotalCost, formatMoney(result.totalCost, cur, dec), share(result.totalCost)],
      [dict.rowPreAdProfit, dict.formulaPreAd, formatMoney(result.preAdProfit, cur, dec), share(result.preAdProfit)],
      [dict.rowNetProfit, dict.formulaNetProfit, formatMoney(result.netProfit, cur, dec), formatPct(result.netMarginPct)],
      [dict.kpiRoi, "Net Profit / Landed Cost", formatPct(result.roiPct), ""],
      [dict.rowBeAcos, dict.formulaBeAcos, formatPct(result.breakEvenAcosPct), ""],
      [dict.kpiBeRoas, "Gross Price / Pre-Ad Profit", result.breakEvenRoas !== null ? result.breakEvenRoas.toFixed(2) + "x" : dict.naLabel, ""]
    ];

    return rows.map(function (row) {
      return row.map(escapeCsvCell).join(",");
    }).join("\r\n");
  }

  var api = {
    PRESETS: PRESETS,
    I18N: I18N,
    calculateMargin: calculateMargin,
    formatMoney: formatMoney,
    formatPct: formatPct,
    buildCsv: buildCsv
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevPulseEcomCalc = api;
  }

  /* Browser UI binding */
  if (typeof document !== "undefined") {
    var state = {
      lang: "en",
      presetId: "us_fba"
    };

    function el(id) {
      return document.getElementById(id);
    }

    function readInputs() {
      var cur = el("in-currency").value || "$";
      return {
        currency: cur,
        decimals: cur === "¥" ? 0 : 2,
        taxMode: el("in-tax-mode").value,
        dutyBasis: el("in-duty-basis").value,
        sellingPrice: Number(el("in-selling-price").value),
        unitCost: Number(el("in-unit-cost").value),
        inboundFreight: Number(el("in-freight").value),
        tariffPct: Number(el("in-tariff").value),
        vatPct: Number(el("in-vat").value),
        platformFeePct: Number(el("in-platform-fee").value),
        fulfillmentFee: Number(el("in-fulfillment").value),
        acosPct: Number(el("in-acos").value),
        returnRatePct: Number(el("in-return-rate").value)
      };
    }

    function applyPreset(presetId) {
      var p = PRESETS[presetId] || PRESETS.us_fba;
      state.presetId = p.id;
      el("in-currency").value = p.currency;
      el("in-tax-mode").value = p.taxMode;
      el("in-duty-basis").value = p.dutyBasis;
      el("in-selling-price").value = p.sellingPrice;
      el("in-unit-cost").value = p.unitCost;
      el("in-freight").value = p.inboundFreight;
      el("in-tariff").value = p.tariffPct;
      el("in-vat").value = p.vatPct;
      el("in-platform-fee").value = p.platformFeePct;
      el("in-fulfillment").value = p.fulfillmentFee;
      el("in-acos").value = p.acosPct;
      el("in-return-rate").value = p.returnRatePct;

      var presetBtns = document.querySelectorAll("[data-preset]");
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-preset") === p.id);
      }
      render();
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
      var langBtns = document.querySelectorAll("[data-lang]");
      for (var j = 0; j < langBtns.length; j++) {
        langBtns[j].classList.toggle("active", langBtns[j].getAttribute("data-lang") === lang);
      }
      render();
    }

    function render() {
      var input = readInputs();
      var res = calculateMargin(input);
      var dict = I18N[state.lang] || I18N.en;
      var cur = res.currency;
      var dec = res.decimals;

      el("kpi-landed").textContent = formatMoney(res.landedCost, cur, dec);
      el("kpi-vat").textContent = formatMoney(res.vatAmount, cur, dec);

      var profitEl = el("kpi-profit");
      profitEl.textContent = formatMoney(res.netProfit, cur, dec);
      profitEl.className = "kpi-value " + (res.netProfit >= 0 ? "kpi-positive" : "kpi-negative");

      var marginEl = el("kpi-margin");
      marginEl.textContent = formatPct(res.netMarginPct);
      marginEl.className = "kpi-value " + (res.netMarginPct >= 15 ? "kpi-positive" : (res.netMarginPct >= 0 ? "kpi-warning" : "kpi-negative"));

      var roiEl = el("kpi-roi");
      roiEl.textContent = formatPct(res.roiPct);
      roiEl.className = "kpi-value " + (res.roiPct >= 30 ? "kpi-positive" : (res.roiPct >= 0 ? "kpi-warning" : "kpi-negative"));

      el("kpi-roas").textContent = res.breakEvenRoas !== null ? (res.breakEvenRoas.toFixed(2) + "x") : dict.naLabel;

      var share = function (v) {
        return res.netRevenue > 0 ? ((v / res.netRevenue) * 100).toFixed(1) + "%" : "0.0%";
      };

      var rows = [
        [dict.rowGrossPrice, res.taxMode === "inclusive" ? dict.formulaInclusive : dict.formulaExclusive, formatMoney(res.sellingPrice, cur, dec), share(res.sellingPrice), false],
        [dict.rowVatTax, res.taxMode === "inclusive" ? dict.formulaVatInc : dict.formulaVatExc, formatMoney(res.vatAmount, cur, dec), share(res.vatAmount), false],
        [dict.rowNetRevenue, dict.formulaNetRev, formatMoney(res.netRevenue, cur, dec), "100.0%", true],
        [dict.rowUnitCost, "EXW/FOB", formatMoney(res.unitCost, cur, dec), share(res.unitCost), false],
        [dict.rowFreight, "Inbound", formatMoney(res.inboundFreight, cur, dec), share(res.inboundFreight), false],
        [dict.rowTariff, res.dutyBasis === "cif" ? dict.formulaTariffCif : dict.formulaTariffFob, formatMoney(res.tariffAmount, cur, dec), share(res.tariffAmount), false],
        [dict.rowLandedCost, dict.formulaLanded, formatMoney(res.landedCost, cur, dec), share(res.landedCost), true],
        [dict.rowPlatformFee, dict.formulaPlatform, formatMoney(res.platformFee, cur, dec), share(res.platformFee), false],
        [dict.rowFulfillment, "Pick & Pack", formatMoney(res.fulfillmentFee, cur, dec), share(res.fulfillmentFee), false],
        [dict.rowAdCost, dict.formulaAd, formatMoney(res.adCost, cur, dec), share(res.adCost), false],
        [dict.rowReturnReserve, dict.formulaReturn, formatMoney(res.returnCost, cur, dec), share(res.returnCost), false],
        [dict.rowTotalCost, dict.formulaTotalCost, formatMoney(res.totalCost, cur, dec), share(res.totalCost), true],
        [dict.rowPreAdProfit, dict.formulaPreAd, formatMoney(res.preAdProfit, cur, dec), share(res.preAdProfit), false],
        [dict.rowNetProfit, dict.formulaNetProfit, formatMoney(res.netProfit, cur, dec), formatPct(res.netMarginPct), true],
        [dict.rowBeAcos, dict.formulaBeAcos, formatPct(res.breakEvenAcosPct), "—", false],
        [dict.rowGrossMargin, dict.formulaGrossMargin, formatPct(res.grossMarginPct), "—", false]
      ];

      var tbody = el("breakdown-tbody");
      tbody.innerHTML = "";
      for (var i = 0; i < rows.length; i++) {
        var tr = document.createElement("tr");
        if (rows[i][4]) {
          tr.style.fontWeight = "700";
          tr.style.background = "var(--bg-subtle)";
        }
        for (var c = 0; c < 4; c++) {
          var td = document.createElement("td");
          td.textContent = rows[i][c];
          if (c >= 2) {
            td.className = "num";
          }
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
    }

    function exportCsv() {
      var input = readInputs();
      var res = calculateMargin(input);
      var csv = "\uFEFF" + buildCsv(input, res, state.lang);
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "devpulse-ecommerce-margin-" + state.presetId + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      var status = el("calc-status");
      if (status) {
        status.className = "status-bar status-ok";
        status.textContent = (I18N[state.lang] || I18N.en).statusExported;
      }
    }

    function init() {
      if (!el("ecom-form")) {
        return;
      }
      var presetBtns = document.querySelectorAll("[data-preset]");
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].addEventListener("click", function () {
          applyPreset(this.getAttribute("data-preset"));
        });
      }
      var langBtns = document.querySelectorAll("[data-lang]");
      for (var j = 0; j < langBtns.length; j++) {
        langBtns[j].addEventListener("click", function () {
          applyLanguage(this.getAttribute("data-lang"));
        });
      }
      var fields = el("ecom-form").querySelectorAll("input, select");
      for (var k = 0; k < fields.length; k++) {
        fields[k].addEventListener("input", render);
        fields[k].addEventListener("change", render);
      }
      el("btn-export-csv").addEventListener("click", exportCsv);
      el("btn-reset-preset").addEventListener("click", function () {
        applyPreset(state.presetId);
      });
      applyPreset("us_fba");
      applyLanguage("en");
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
