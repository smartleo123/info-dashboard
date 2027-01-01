(function () {
  'use strict';

  var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var marketRows = [
    { key: 'taiex', name: '加權指數', sub: 'TAIEX', digits: 2 },
    { key: '0050', name: '0050', sub: '元大台灣50', digits: 2 },
    { key: 'vt', name: 'VT', sub: '全球股票 ETF', digits: 2 },
    { key: 'usdtwd', name: '美元／台幣', sub: 'USD/TWD', digits: 3 },
    { key: 'btc', name: 'BTC', sub: '比特幣 / USDT', digits: 0 }
  ];
  var marketData = {};

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(num, digits) {
    if (num === null || num === undefined || isNaN(num)) return '--';
    var parts = Number(num).toFixed(digits).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }
  function timeText(ts) {
    var d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /* ---------- 時鐘 / 日期 / 夜間變暗 ---------- */
  var lastDay = -1;
  function tickClock() {
    var now = new Date();
    $('clock').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
    $('dateLine').textContent = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' +
      now.getDate() + ' 日 ' + WEEK[now.getDay()];
    var h = now.getHours();
    if (h >= 23 || h < 6) { document.body.className += document.body.className.indexOf('night') < 0 ? ' night' : ''; }
    else { document.body.className = document.body.className.replace(/\bnight\b/g, ''); }
    if (now.getDate() !== lastDay) { lastDay = now.getDate(); renderCalendar(now); }
  }

  /* ---------- 月曆 ---------- */
  function renderCalendar(now) {
    var year = now.getFullYear(), month = now.getMonth();
    $('calTitle').textContent = year + ' 年 ' + (month + 1) + ' 月';
    $('calToday').textContent = '今天 ' + (month + 1) + '/' + now.getDate() + ' ' + WEEK[now.getDay()];
    var first = new Date(year, month, 1);
    var startDay = first.getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var daysPrev = new Date(year, month, 0).getDate();
    var html = '';
    var dows = ['日', '一', '二', '三', '四', '五', '六'];
    for (var i = 0; i < 7; i++) html += '<div class="dow">' + dows[i] + '</div>';
    for (var cell = 0; cell < 42; cell++) {
      var dayNum = cell - startDay + 1;
      var cls = 'day', label;
      if (dayNum < 1) { label = daysPrev + dayNum; cls += ' other'; }
      else if (dayNum > daysInMonth) { label = dayNum - daysInMonth; cls += ' other'; }
      else {
        label = dayNum;
        if (dayNum === now.getDate()) cls += ' today';
      }
      html += '<div class="' + cls + '">' + label + '</div>';
      if (cell >= startDay + daysInMonth - 1 && (cell + 1) % 7 === 0) break;
    }
    $('calendar').innerHTML = html;
  }

  /* ---------- 天氣（Open-Meteo，免金鑰、支援 CORS） ---------- */
  var WMO = {
    0: ['☀', '晴朗'], 1: ['☀', '大致晴朗'], 2: ['⛅', '局部多雲'], 3: ['☁', '陰天'],
    45: ['🌫', '霧'], 48: ['🌫', '霧凇'],
    51: ['🌦', '毛毛雨'], 53: ['🌦', '毛毛雨'], 55: ['🌦', '毛毛雨'],
    56: ['🌧', '凍毛毛雨'], 57: ['🌧', '凍毛毛雨'],
    61: ['🌧', '小雨'], 63: ['🌧', '雨'], 65: ['🌧', '大雨'],
    66: ['🌧', '凍雨'], 67: ['🌧', '凍雨'],
    71: ['❄', '小雪'], 73: ['❄', '雪'], 75: ['❄', '大雪'], 77: ['❄', '雪粒'],
    80: ['🌦', '陣雨'], 81: ['🌦', '陣雨'], 82: ['⛈', '強陣雨'],
    85: ['❄', '陣雪'], 86: ['❄', '陣雪'],
    95: ['⛈', '雷雨'], 96: ['⛈', '雷雨夾冰雹'], 99: ['⛈', '雷雨夾冰雹']
  };
  function wmo(code) { return WMO[code] || ['◌', '天氣資料更新中']; }

  function loadWeather() {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=24.8138&longitude=120.9675' +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
      '&hourly=temperature_2m,precipitation_probability,weather_code' +
      '&daily=temperature_2m_max,temperature_2m_min' +
      '&timezone=Asia%2FTaipei&forecast_days=2';
    fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      var cur = data.current;
      var info = wmo(cur.weather_code);
      $('weatherIcon').textContent = info[0];
      $('weatherTemp').textContent = Math.round(cur.temperature_2m) + '°';
      var hi = Math.round(data.daily.temperature_2m_max[0]);
      var lo = Math.round(data.daily.temperature_2m_min[0]);
      $('weatherDesc').textContent = info[1] + ' · 今日 ' + lo + '°–' + hi + '°';
      $('feelsLike').textContent = Math.round(cur.apparent_temperature) + '°';
      $('humidity').textContent = Math.round(cur.relative_humidity_2m) + '%';
      $('wind').textContent = Math.round(cur.wind_speed_10m) + ' km/h';

      var now = new Date();
      var startIdx = -1;
      for (var i = 0; i < data.hourly.time.length; i++) {
        var t = new Date(data.hourly.time[i]);
        if (t.getHours() === now.getHours() && t.getDate() === now.getDate()) { startIdx = i; break; }
      }
      if (startIdx < 0) startIdx = 0;
      var prob = data.hourly.precipitation_probability[startIdx];
      $('rainProb').textContent = (prob === null || prob === undefined ? '--' : prob) + '%';

      var html = '';
      for (var j = 0; j < 6; j++) {
        var idx = startIdx + j * 2;
        if (idx >= data.hourly.time.length) break;
        var ht = new Date(data.hourly.time[idx]);
        var hp = data.hourly.precipitation_probability[idx];
        html += '<div class="hour"><div>' + pad(ht.getHours()) + ':00</div>' +
          '<div class="h-temp">' + Math.round(data.hourly.temperature_2m[idx]) + '°</div>' +
          '<div class="h-rain">☂ ' + (hp === null || hp === undefined ? '--' : hp) + '%</div></div>';
      }
      $('hourly').innerHTML = html;
      $('weatherUpdated').textContent = '更新 ' + timeText(Date.now());
    }).catch(function () {
      $('weatherDesc').textContent = '天氣暫時無法取得，稍後自動重試';
    });
  }

  /* ---------- 市場行情 ---------- */
  function renderMarket() {
    var html = '';
    for (var i = 0; i < marketRows.length; i++) {
      var row = marketRows[i];
      var d = marketData[row.key];
      var price = '--', change = '--', cls = 'flat';
      if (d && typeof d.price === 'number') {
        price = fmt(d.price, row.digits);
        if (typeof d.changePercent === 'number') {
          var sign = d.changePercent > 0 ? '+' : '';
          change = sign + d.changePercent.toFixed(2) + '%';
          cls = d.changePercent > 0 ? 'up' : (d.changePercent < 0 ? 'down' : 'flat');
        }
      }
      html += '<div class="market-row"><div class="m-name">' + row.name +
        '<small>' + row.sub + '</small></div>' +
        '<div class="m-price">' + price + '</div>' +
        '<div class="m-change ' + cls + '">' + change + '</div></div>';
    }
    $('marketList').innerHTML = html;
  }

  function loadMarketJson() {
    fetch('data/market.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var quotes = data.quotes || {};
        for (var k in quotes) { if (quotes.hasOwnProperty(k)) marketData[k] = quotes[k]; }
        if (data.updatedAt) {
          var d = new Date(data.updatedAt);
          $('marketUpdated').textContent = '股市更新 ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + timeText(d.getTime());
        }
        renderMarket();
      })
      .catch(function () { renderMarket(); });
  }

  function loadBtc() {
    fetch('https://data-api.binance.vision/api/v3/ticker/24hr?symbol=BTCUSDT')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        marketData.btc = {
          price: parseFloat(data.lastPrice),
          changePercent: parseFloat(data.priceChangePercent)
        };
        renderMarket();
      })
      .catch(function () { /* 保留上次數值 */ });
  }

  /* ---------- 長亮（Wake Lock，新版系統才支援；舊機靠自動鎖定設定） ---------- */
  var wakeLock = null;
  function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(function (lock) {
      wakeLock = lock;
      document.body.className += document.body.className.indexOf('wake-on') < 0 ? ' wake-on' : '';
      $('wakeHint').textContent = '長亮已啟用';
      lock.addEventListener('release', function () {
        document.body.className = document.body.className.replace(/\bwake-on\b/g, '');
        $('wakeHint').textContent = '點一下畫面可嘗試保持長亮（新版 iPadOS 支援）';
      });
    }).catch(function () { /* 不支援或被系統拒絕時靜默 */ });
  }
  document.addEventListener('click', requestWakeLock);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') requestWakeLock();
  });

  /* ---------- PWA ---------- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* 離線快取失敗不影響使用 */ });
  }

  /* ---------- 啟動與定時更新 ---------- */
  tickClock();
  renderMarket();
  loadWeather();
  loadMarketJson();
  loadBtc();
  setInterval(tickClock, 1000);
  setInterval(loadWeather, 15 * 60 * 1000);
  setInterval(loadMarketJson, 5 * 60 * 1000);
  setInterval(loadBtc, 60 * 1000);
})();
