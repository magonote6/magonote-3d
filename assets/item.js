// 3D掲載ページの共通処理
// 品ごとのページは <body data-item="品番"> だけを持ち、内容は items.json から作る。

const ROOT = document.querySelector('meta[name="site-root"]')?.content || '/';

const UA = navigator.userAgent || '';
const IS_LINE = /\bLine\//i.test(UA);
const IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(UA);

function isInAppBrowser() {
  return /Instagram|FBAN|FBAV|FB_IAB|Line\/|YJApp|Twitter|TikTok|musical_ly|BytedanceWebview/i.test(UA);
}

function appName() {
  if (/Instagram/i.test(UA)) return 'Instagram';
  if (IS_LINE) return 'LINE';
  if (/FBAN|FBAV|FB_IAB/i.test(UA)) return 'Facebook';
  if (/TikTok|musical_ly|BytedanceWebview/i.test(UA)) return 'TikTok';
  if (/Twitter/i.test(UA)) return 'X';
  return 'アプリ';
}

// LINEの中で開かれたら、LINE公式の仕組み（openExternalBrowser=1）で、いつものブラウザに開き直す
if (IS_LINE) {
  const u = new URL(location.href);
  if (!u.searchParams.has('openExternalBrowser')) {
    u.searchParams.set('openExternalBrowser', '1');
    location.replace(u.toString());
  }
}

// アプリの中のブラウザから、Safari／Chromeを呼び出すためのアドレス
function externalBrowserUrl() {
  const u = new URL(location.href);
  u.searchParams.delete('openExternalBrowser');
  if (IS_IOS) return 'x-safari-' + u.toString(); // iOSでSafariを開く（x-safari-https://…）
  if (IS_ANDROID) {
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u.toString())};end`;
  }
  return u.toString();
}

function manualSteps() {
  const app = appName();
  if (app === 'Instagram') return IS_IOS ? '右上の「…」を押して「外部ブラウザで開く」を選んでください。' : '右上の「︙」を押して「Chromeで開く」（または「ブラウザで開く」）を選んでください。';
  if (app === 'LINE') return '右下（または右上）の「…」を押して「ブラウザで開く」を選んでください。';
  return '画面の「…」メニューから「ブラウザで開く」（iPhoneは「Safariで開く」）を選んでください。';
}

// ブラウザに切り替わらなかったときの案内（画面いっぱいに表示）
function showOpenGuide() {
  if (document.querySelector('.open-guide')) return;
  const app = appName();
  const browser = IS_IOS ? 'Safari' : 'Chrome';
  const menuAtBottom = app === 'LINE'; // LINEは右下、Instagramなどは右上に「…」がある
  const copyBtn = el('button', { class: 'og-copy', type: 'button', text: 'このページのリンクをコピー' });
  copyBtn.addEventListener('click', async () => {
    const url = location.href.split('?')[0];
    try { await navigator.clipboard.writeText(url); copyBtn.textContent = 'コピーしました。' + browser + 'に貼り付けて開いてください'; }
    catch { window.prompt('このリンクをコピーして、' + browser + 'で開いてください', url); }
  });
  const closeBtn = el('button', { class: 'og-close', type: 'button', text: '閉じる' });
  const box = el('div', { class: 'open-guide' + (menuAtBottom ? ' bottom' : '') }, [
    el('div', { class: 'og-arrow', text: menuAtBottom ? '↘' : '↗' }),
    el('div', { class: 'og-card' }, [
      el('strong', { text: `ARは${browser}で開くと使えます` }),
      el('p', { text: manualSteps() }),
      el('p', { class: 'og-sub', text: `${browser}に切り替わったら、もう一度「ARで部屋に置く（実物大）」を押してください。` }),
      copyBtn,
      closeBtn,
    ]),
  ]);
  closeBtn.addEventListener('click', () => box.remove());
  box.addEventListener('click', (e) => { if (e.target === box) box.remove(); });
  document.body.append(box);
}

function cm(v) { return `${v}cm`; }

function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(children)) if (c) e.append(c);
  return e;
}

async function loadItems() {
  const res = await fetch(`${ROOT}items.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error('items.json を読み込めませんでした');
  return res.json();
}

function absUrl(path, base) {
  if (!path) return '';
  return new URL(path, base).href;
}

async function renderItem() {
  const id = document.body.dataset.item;
  const main = document.getElementById('main');
  const items = await loadItems();
  const item = items.find((x) => x.id === id);
  if (!item) { main.textContent = 'この品のページは見つかりませんでした。'; return; }

  document.title = `${item.name}｜3Dで見る｜孫ノ手`;
  if (item.unlisted) {
    // 限定公開：検索エンジンに載せない（一覧にも出さない）
    document.head.append(el('meta', { name: 'robots', content: 'noindex, nofollow' }));
  }
  const base = location.href;
  const round = item.size && item.size.dia > 0; // 丸いものは直径で表示する
  if (round) { item.size.w = item.size.dia; item.size.d = item.size.dia; }
  const hasSize = item.size && item.size.w > 0;

  // 3Dビュー
  const mv = el('model-viewer', {
    src: absUrl(item.model, base),
    'ios-src': item.iosModel ? absUrl(item.iosModel, base) : null,
    poster: item.poster ? absUrl(item.poster, base) : null,
    alt: `${item.name}の3Dモデル`,
    ar: true,
    'ar-modes': 'webxr scene-viewer quick-look',
    'ar-scale': 'fixed',
    'ar-placement': 'floor',
    'camera-controls': true,
    'touch-action': 'pan-y',
    'auto-rotate': true,
    'auto-rotate-delay': '800',
    'rotation-per-second': '20deg',
    'shadow-intensity': '1',
    'shadow-softness': '0.8',
    exposure: '1.0',
    'tone-mapping': 'commerce',
    'environment-image': 'neutral',
    'interaction-prompt': 'auto',
  });
  const arBtn = el('button', { slot: 'ar-button', class: 'ar-btn', text: 'ARで部屋に置く（実物大）' });
  mv.append(arBtn);

  // アプリの中のブラウザではARが動かないので、ブラウザに切り替えるボタンを出す
  const inApp = isInAppBrowser();
  const openOutBtn = inApp && (IS_IOS || IS_ANDROID)
    ? el('a', { class: 'ar-btn ar-out', href: externalBrowserUrl(), text: 'ARで部屋に置く（実物大）' }) // 見た目は通常のARボタンと同じ。押すとSafari／Chromeに切り替わる
    : null;
  if (openOutBtn) {
    arBtn.style.display = 'none'; // ボタンが重ならないように
    // Instagram（iPhone）などはSafariへの切り替えを受け付けない。押しても画面が残っていたら、開き直し方を表示する
    openOutBtn.addEventListener('click', () => {
      setTimeout(() => { if (document.visibilityState === 'visible') showOpenGuide(); }, 1200);
    });
  }

  const box = el('div', { class: 'viewer-box' }, [
    item.sold ? el('div', { class: 'sold-band', text: '売約済' }) : null,
    mv,
    openOutBtn,
  ]);

  // ARの注意書き（いつも表示する）
  const arNotice = el('div', { class: 'ar-notice' }, [
    el('strong', { text: '※ARをお使いのお客様へ' }),
    el('p', { text: 'ARは、スマートフォンに最初から入っているブラウザ（iPhoneはSafari、AndroidはChrome）でお使いください。' }),
    el('p', { text: 'LINE・Instagram・Yahoo!などのアプリの中で開くと、ARが動かないことがあります。動かないときは、このページをSafariまたはChromeで開き直してください。' }),
    inApp ? el('p', { class: 'ar-notice-how', text: `開き直し方：${manualSteps()}` }) : null,
  ]);

  const arGuide = el('details', { class: 'ar-guide' }, [
    el('summary', { text: 'ARの使い方' }),
    el('ol', {}, [
      el('li', { text: '「ARで部屋に置く」を押し、スマートフォンをゆっくり動かして床を映します' }),
      el('li', { text: '家具が現れたら、1本指でなぞって置きたい場所へ動かします' }),
      el('li', { text: '2本指でひねると、向きを変えられます' }),
    ]),
    el('p', { text: '大きさは実物大に固定しています（拡大・縮小はできません）。' }),
    el('p', { text: 'お部屋の家具と比べるときは、家具のすぐ横に並べ、同じくらいの距離から見てください。手前に置くと、遠近感で実物より大きく見えます。' }),
  ]);

  // 情報欄
  const sizeBlock = hasSize
    ? el('div', { class: 'size' }, [
        el('dl', {}, round
          ? [
              el('dt', { text: '直径' }), el('dd', { text: cm(item.size.dia) }),
              el('dt', { text: '高さ' }), el('dd', { text: cm(item.size.h) }),
            ]
          : [
              el('dt', { text: '幅' }), el('dd', { text: cm(item.size.w) }),
              el('dt', { text: '奥行' }), el('dd', { text: cm(item.size.d) }),
              el('dt', { text: '高さ' }), el('dd', { text: cm(item.size.h) }),
            ]),
        el('p', { class: 'note', text: 'ARでは、この寸法の実物大で表示されます。置きたい場所に合わせてご確認ください。' }),
      ])
    : null;

  const buy = item.storesUrl && !item.sold
    ? el('a', { class: 'buy', href: item.storesUrl, text: 'この品を購入する（STORES）' })
    : el('span', { class: 'buy disabled', text: item.sold ? '売約済みです' : '販売ページは準備中です' });

  // ショート動画（音なし・自動再生・くり返し。音を出したい人は操作バーから）
  let video = null;
  if (item.video) {
    const v = el('video', {
      src: absUrl(item.video, base),
      poster: item.videoPoster ? absUrl(item.videoPoster, base) : null,
      autoplay: true, muted: true, loop: true, playsinline: true, controls: true,
      preload: 'metadata',
      'aria-label': `${item.name}の動画`,
    });
    v.muted = true; // JSで作った動画は、属性だけでは音なしにならないため
    video = el('section', { class: 'video-box' }, [el('h2', { text: '動画で見る' }), v]);
  }

  const qr = el('div', { class: 'qr' }, [el('div', { id: 'qr' }), el('p', { text: 'スマートフォンで読み取ると、ARでお部屋に置いて見られます' })]);

  const left = el('div', {}, [
    sizeBlock,
    item.note ? el('p', { class: 'note', text: item.note }) : null,
    el('p', { class: 'note', text: '古物のため、経年によるスレ・キズがあります。3Dモデルは実物の見た目を再現したものですが、色味や細部は実物と異なる場合があります。' }),
  ]);
  const right = el('div', {}, [buy, qr]);

  main.replaceChildren(
    el('section', { class: 'item' }, [
      item.sample ? el('span', { class: 'badge-sample', text: '見本ページ' }) : null,
      item.unlisted && !item.sample ? el('span', { class: 'badge-sample', text: '限定公開（確認用）' }) : null,
      el('h1', { text: item.name }),
      box,
      el('p', { class: 'hint', text: 'ドラッグで回転・ピンチでズームできます' }),
      arNotice,
      arGuide,
      video,
      el('div', { class: 'info' }, [left, right]),
    ]),
  );

  // パソコン向けQRコード
  if (window.qrcode) {
    const q = window.qrcode(0, 'M');
    q.addData(location.href.split('?')[0]);
    q.make();
    document.getElementById('qr').innerHTML = q.createImgTag(4, 8, 'このページのQRコード');
  }

  // 寸法チェック（URLの最後に ?check を付けたときだけ表示。社内用）
  if (new URLSearchParams(location.search).has('check')) {
    const out = el('div', { class: 'check', text: '3Dモデルを読み込み中…' });
    main.append(out);
    mv.addEventListener('load', () => {
      const d = mv.getDimensions();
      const m = { w: d.x * 100, h: d.y * 100, d: d.z * 100 };
      const lines = [`3Dモデルの寸法  幅 ${m.w.toFixed(1)}cm  奥行 ${m.d.toFixed(1)}cm  高さ ${m.h.toFixed(1)}cm`];
      if (hasSize) {
        const r = (a, b) => `${((a / b - 1) * 100).toFixed(1)}%`;
        lines.push(`採寸値          幅 ${item.size.w}cm  奥行 ${item.size.d}cm  高さ ${item.size.h}cm`);
        lines.push(`ずれ            幅 ${r(m.w, item.size.w)}  奥行 ${r(m.d, item.size.d)}  高さ ${r(m.h, item.size.h)}`);
      }
      out.textContent = lines.join('\n');
    });
  }
}

async function renderList() {
  const grid = document.getElementById('grid');
  const showAll = new URLSearchParams(location.search).has('all');
  const items = (await loadItems()).filter((x) => showAll || (!x.sample && !x.unlisted));
  if (!items.length) { grid.replaceWith(el('p', { class: 'note', text: '3Dでご覧いただける品を準備中です。' })); return; }
  grid.replaceChildren(...items.map((x) => el('a', { class: 'card', href: `${ROOT}items/${x.id}/` }, [
    el('div', { class: 'thumb' }, [x.poster ? el('img', { src: `${ROOT}items/${x.id}/${x.poster}`, alt: '' }) : document.createTextNode('3D')]),
    el('div', { class: 'name' }, [document.createTextNode(x.name), x.sold ? el('span', { class: 'sold', text: '売約済' }) : null]),
  ])));
}

(document.body.dataset.item ? renderItem() : renderList()).catch((e) => {
  const main = document.getElementById('main');
  if (main) main.textContent = '読み込みに失敗しました。時間をおいて開き直してください。';
  console.error(e);
});
