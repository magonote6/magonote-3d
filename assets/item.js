// 3D掲載ページの共通処理
// 品ごとのページは <body data-item="品番"> だけを持ち、内容は items.json から作る。

const ROOT = document.querySelector('meta[name="site-root"]')?.content || '/';

function isInAppBrowser() {
  const ua = navigator.userAgent || '';
  return /Instagram|FBAN|FBAV|Line\/|YJApp|Twitter|TikTok|musical_ly/i.test(ua);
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

  const box = el('div', { class: 'viewer-box' }, [
    item.sold ? el('div', { class: 'sold-band', text: '売約済' }) : null,
    mv,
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
      el('div', { class: 'inapp' + (isInAppBrowser() ? ' show' : ''), text: 'Instagram・LINEなどのアプリの中では、ARが動かないことがあります。右上のメニューから「Safariで開く」（Androidは「Chromeで開く」）を選んでください。' }),
      box,
      el('p', { class: 'hint', text: 'ドラッグで回転・ピンチでズームできます' }),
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
