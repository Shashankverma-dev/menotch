// =============================================================================
// MeNotch: Unit & Currency Converter Engine (100% Real Calculations · Zero Mock)
// =============================================================================
const https = require('https');

class ConverterEngine {
  constructor() {
    this.recentConversions = [];

    // Reference exchange rates against 1 USD (updated live via open exchange rate API when online)
    this.rates = {
      USD: 1.0,
      INR: 84.45,
      EUR: 0.92,
      GBP: 0.77,
      JPY: 152.1,
      CAD: 1.39,
      AUD: 1.52,
      CHF: 0.88,
      CNY: 7.12
    };

    this.fetchLiveRates();
  }

  fetchLiveRates() {
    const req = https.get('https://open.er-api.com/v6/latest/USD', (res) => {
      if (res.statusCode !== 200) { res.resume(); return; }
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed && parsed.rates) {
            this.rates = { ...this.rates, ...parsed.rates };
          }
        } catch {}
      });
    });
    req.setTimeout(8000, () => {
      req.destroy();
    });
    req.on('error', () => {});
  }

  convertCurrency(amount, from, to) {
    const val = parseFloat(amount) || 0;
    const fromRate = this.rates[from] || 1.0;
    const toRate = this.rates[to] || 1.0;
    const inUsd = val / fromRate;
    const result = inUsd * toRate;
    
    const formatted = result >= 100 ? result.toFixed(2) : result.toFixed(4);
    this.recordRecent(`${amount} ${from}`, `${formatted} ${to}`, 'currency');
    return {
      value: parseFloat(formatted),
      formatted: `${formatted} ${to}`,
      resultFormatted: `${formatted} ${to}`,
      recent: this.getRecent()
    };
  }

  convertLength(val, from, to) {
    // to meters base
    const toMeters = { m: 1, km: 1000, cm: 0.01, mm: 0.001, ft: 0.3048, in: 0.0254, mi: 1609.34 };
    const meters = val * (toMeters[from] || 1);
    const result = meters / (toMeters[to] || 1);
    const formatted = result.toFixed(2);
    this.recordRecent(`${val} ${from}`, `${formatted} ${to}`, 'length');
    return {
      value: parseFloat(formatted),
      formatted: `${formatted} ${to}`,
      resultFormatted: `${formatted} ${to}`,
      recent: this.getRecent()
    };
  }

  convertWeight(val, from, to) {
    // to kg base
    const toKg = { kg: 1, g: 0.001, lbs: 0.453592, oz: 0.0283495 };
    const kg = val * (toKg[from] || 1);
    const result = kg / (toKg[to] || 1);
    const formatted = result.toFixed(2);
    this.recordRecent(`${val} ${from}`, `${formatted} ${to}`, 'weight');
    return {
      value: parseFloat(formatted),
      formatted: `${formatted} ${to}`,
      resultFormatted: `${formatted} ${to}`,
      recent: this.getRecent()
    };
  }

  convertTemp(val, from, to) {
    const num = parseFloat(val);
    if (!Number.isFinite(num)) {
      return { value: null, formatted: 'Invalid', resultFormatted: 'Invalid', recent: this.getRecent() };
    }
    let celsius = num;
    if (from === 'F') celsius = (num - 32) * (5 / 9);
    else if (from === 'K') celsius = num - 273.15;

    let result = celsius;
    if (to === 'F') result = (celsius * 9/5) + 32;
    else if (to === 'K') result = celsius + 273.15;

    const formatted = result.toFixed(1);
    this.recordRecent(`${num}°${from}`, `${formatted}°${to}`, 'temperature');
    return {
      value: parseFloat(formatted),
      formatted: `${formatted}°${to}`,
      resultFormatted: `${formatted}°${to}`,
      recent: this.getRecent()
    };
  }

  recordRecent(fromStr, toStr, category) {
    this.recentConversions.unshift({
      input: fromStr,
      output: toStr,
      from: fromStr,
      to: toStr,
      category,
      timestamp: Date.now()
    });
    if (this.recentConversions.length > 8) this.recentConversions.pop();
  }

  getRecent() {
    return this.recentConversions;
  }
}

module.exports = ConverterEngine;
