import { React, TreeScene, AudioPlayer, HandTracker, defaultPhotos, resizePhoto,
  savePhoto, deletePhoto, loadPhotos } from '../assets/scene-runtime.js';
import { createRoot } from '../assets/react-entry.js';
import { prepareWarmPhoto } from './photo-filter.js';
import { WinterAtmosphere, WishFlight } from './winter-effects.js';

const h = React.createElement;
const { useState, useEffect, useRef, useMemo, useCallback } = React;
const StableTreeScene = React.memo(TreeScene);
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const idle = { x: .5, y: .5, gesture: 'IDLE', isPresent: false };
const query = new URLSearchParams(location.search);
const lite = !query.has('high');
const eco = query.has('eco');
const defaults = { particleCount: eco ? 500 : lite ? 1200 : 6000, boxCount: eco ? 20 : lite ? 50 : 220,
  bellCount: eco ? 20 : lite ? 50 : 220, particleColor1: '#ffd98a', particleColor2: '#ff5964',
  boxColor1: '#b23a48', boxColor2: '#2e6b4f', bellColor: '#f2c14e' };

class SceneBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? h('div', { className: 'scene-error' },
      h('h2', null, '这台设备暂时无法点亮场景'),
      h('p', null, '请开启浏览器硬件加速，或试试流畅模式。'),
      h('a', { href: '?lite' }, '使用流畅模式')) : this.props.children;
  }
}

function App() {
  const [mode, setMode] = useState('TREE');
  const [playing, setPlaying] = useState(false);
  const [audio, setAudio] = useState({ url: 'audio/christmas-by-ikson.mp3', name: 'Christmas by Ikson' });
  // Animation callbacks read stable mutable objects; they must not rerender React every frame.
  const audioData = useRef({ averageFrequency: 0, frequencyData: new Uint8Array(0) }).current;
  const setAudioData = useCallback(value => Object.assign(audioData, value), [audioData]);
  const hand = useRef({ ...idle }).current;
  const setHand = useCallback(value => Object.assign(hand, typeof value === 'function' ? value(hand) : value), [hand]);
  const [tracking, setTracking] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [removed, setRemoved] = useState(() => read('ct_removed_defaults', []));
  const [panel, setPanel] = useState(null);
  const [guide, setGuide] = useState(() => !read('winter-guide-seen', false));
  const [busy, setBusy] = useState(false);
  const [narrow, setNarrow] = useState(() => innerWidth < 680);
  const [message, setMessage] = useState('');
  const [effects, setEffects] = useState(() => !eco && read('winter-atmosphere', true));
  const [wishOpen, setWishOpen] = useState(false);
  const [wish, setWish] = useState(() => read('winter-wish', ''));
  const [wishDraft, setWishDraft] = useState('');
  const [flight, setFlight] = useState(null);
  const [config, setConfig] = useState(() => ({ ...defaults, ...read('winter-colors', {}) }));
  const urls = useRef(new Set());
  const upload = useRef(null);
  const musicUpload = useRef(null);
  const images = useMemo(() => [...photos.map(p => p.url), ...defaultPhotos.filter(p => !removed.includes(p))], [photos, removed]);
  const sceneConfig = useMemo(() => ({ ...config, atmosphere: effects && !eco }), [config, effects]);
  const notify = text => setMessage(text);
  useEffect(() => {
    const query = matchMedia('(max-width: 679px)');
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    let active = true;
    loadPhotos().then(async items => {
      const ready = [];
      // Sequential processing avoids decoding every large photo at once.
      for (const original of items) {
        if (!active) return;
        let photo = original;
        try {
          photo = await prepareWarmPhoto(original);
          if (photo !== original) await savePhoto(photo).catch(() => {});
        } catch { notify('部分照片暂时无法添加暖色滤镜，已保留原始效果。'); }
        if (!active) return;
        const url = URL.createObjectURL(photo.warmBlob || photo.blob);
        urls.current.add(url); ready.push({ ...photo, url });
      }
      if (active) setPhotos(ready);
    }).catch(() => notify('无法读取照片存储。可继续体验，建议使用普通浏览模式。'));
    return () => { active = false; urls.current.forEach(URL.revokeObjectURL); urls.current.clear(); };
  }, []);
  useEffect(() => { if (!message) return; const timer = setTimeout(() => setMessage(''), 6500); return () => clearTimeout(timer); }, [message]);
  useEffect(() => { if (!flight) return; const timer = setTimeout(() => setFlight(null), 6200); return () => clearTimeout(timer); }, [flight]);
  useEffect(() => {
    const release = () => { if (!tracking) setHand(p => ({ ...p, gesture: 'HOVER' })); };
    window.addEventListener('pointerup', release);
    return () => window.removeEventListener('pointerup', release);
  }, [tracking]);

  async function addPhotos(event) {
    const files = Array.from(event.target.files || []); event.target.value = '';
    if (!files.length) return;
    setBusy(true); let saved = 0, temporary = 0, rejected = 0;
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { rejected++; continue; }
      const blob = await resizePhoto(file);
      if (!blob) { rejected++; continue; }
      let photo = { id: crypto.randomUUID(), name: file.name, blob };
      try { photo = await prepareWarmPhoto(photo); } catch { /* Original remains usable. */ }
      try { await savePhoto(photo); saved++; } catch { temporary++; }
      const url = URL.createObjectURL(photo.warmBlob || photo.blob); urls.current.add(url);
      setPhotos(p => [...p, { ...photo, url }]);
    }
    setBusy(false);
    notify(`已保存 ${saved} 张照片${temporary ? `，${temporary} 张仅本次可用（浏览器存储空间不足）` : ''}${rejected ? `，${rejected} 张格式不支持或无法读取` : ''}`);
  }
  async function removePhoto(url) {
    const item = photos.find(p => p.url === url);
    if (item) {
      try { await deletePhoto(item.id); } catch { notify('删除未成功，请重试。'); return; }
      setPhotos(p => p.filter(photo => photo.id !== item.id));
      // Scene texture loading may still reference the URL during this render; revoke on exit.
    } else {
      setRemoved(p => { const next = [...p, url]; remember('ct_removed_defaults', next); return next; });
    }
  }
  function addMusic(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file); urls.current.add(url);
    setAudio({ url, name: file.name }); setPlaying(true);
    notify('已切换音乐。自选音乐仅在本次打开时使用。');
  }
  function changeColor(key, value) {
    setConfig(p => { const next = { ...p, [key]: value }; remember('winter-colors', {
      particleColor1: next.particleColor1, particleColor2: next.particleColor2 }); return next; });
  }
  async function toggleCamera() {
    if (tracking) { setTracking(false); setHand(idle); return; }
    if (!navigator.mediaDevices?.getUserMedia) { notify('当前浏览器无法使用摄像头，请使用 localhost 或 HTTPS 打开。'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(t => t.stop()); setTracking(true);
      notify('手势引擎正在加载。张开手掌让星光绽放，捏合切换照片。');
    } catch { notify('未获得摄像头权限。你仍可拖动、缩放和按住鼠标体验。'); }
  }
  const button = (text, onClick, props = {}) => h('button', { type: 'button', onClick, ...props }, text);
  const openWish = () => { setWishDraft(wish); setWishOpen(true); };
  const start = () => { remember('winter-guide-seen', true); setGuide(false); setPlaying(true); };
  return h('main', { className: 'app', onPointerMove: e => {
    if (tracking || e.target.tagName !== 'CANVAS') return;
    setHand({ x: e.clientX / innerWidth, y: e.clientY / innerHeight, gesture: e.buttons ? 'PINCH' : 'HOVER', isPresent: true });
  }, onPointerDown: e => { if (!tracking && e.target.tagName === 'CANVAS') setHand(p => ({ ...p, gesture: 'PINCH' })); },
  onPointerLeave: () => { if (!tracking) setHand(idle); } },
    h(SceneBoundary, null, h(React.Suspense, { fallback: h('div', { className: 'loading' }, '正在点亮你的圣诞树…') },
      h(StableTreeScene, { key: narrow ? 'mobile' : 'desktop', mode, audioData, handData: hand, config: sceneConfig, images }))),
    effects && !eco && h(WinterAtmosphere),
    h(AudioPlayer, { isPlaying: playing, audioUrl: audio.url, onAudioUpdate: setAudioData,
      onAutoplayBlocked: () => notify('点击“播放音乐”即可开启声音。') }),
    tracking && h(HandTracker, { onHandUpdate: setHand, showCamera: true }),
    h('header', { className: 'masthead' }, h('span', { className: 'eyebrow' }, 'LET YOUR MEMORIES GLOW'),
      h('h1', null, '冬日来信'), h('p', null, '把回忆挂上星光，把心愿寄给冬夜。'),
      h('span', { className: 'season-signature' }, 'a sky full of little moments')),
    h('div', { className: 'top-actions' }, button(`回忆相册 · ${images.length}`, () => setPanel(panel === 'photos' ? null : 'photos')),
      button('场景设置', () => setPanel(panel === 'settings' ? null : 'settings'))),
    h('nav', { className: 'controls', 'aria-label': '圣诞树控制' },
      button(mode === 'TREE' ? '切换星光漂浮' : '返回圣诞树', () => setMode(mode === 'TREE' ? 'FLOAT' : 'TREE')),
      button(playing ? '暂停音乐' : '播放音乐', () => setPlaying(!playing)),
      button(tracking ? '关闭手势' : '开启手势', toggleCamera, { 'aria-pressed': tracking }),
      button('写下心愿', openWish, { className: 'wish-trigger' }),
      button('使用指南', () => setGuide(true))),
    h('p', { className: 'hint' }, '拖动旋转 · 滚轮缩放 · 按住画面让星光绽放'),
    panel && h('aside', { className: 'panel', 'aria-label': panel === 'photos' ? '回忆相册' : '场景设置' },
      h('div', { className: 'panel-heading' }, h('h2', null, panel === 'photos' ? '回忆相册' : '场景设置'), button('关闭', () => setPanel(null))),
      panel === 'photos' ? h(React.Fragment, null,
        h('p', null, '不需要提前准备照片。先用示例体验，随时换成你的回忆。'),
        button(busy ? '正在保存…' : '上传照片', () => upload.current.click(), { className: 'primary', disabled: busy }),
        h('input', { ref: upload, type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true,
          hidden: true, 'aria-label': '选择照片', onChange: addPhotos }),
        h('small', null, '支持 JPG / PNG / WebP，多选上传。自动添加柔和暖色滤镜，原始照片保存在当前浏览器。'),
        h('div', { className: 'photo-grid' }, images.map((url, index) => h('figure', { key: url },
          h('img', { src: url, alt: `回忆照片 ${index + 1}` }),
          h('figcaption', null, h('span', null, 'a little magic'), h('small', null, `WINTER · ${String(index + 1).padStart(2, '0')}`)),
          button('删除', () => removePhoto(url), { 'aria-label': `删除照片 ${index + 1}` })))),
        images.length === 0 && h('p', null, '相册是空的，上传照片或恢复示例即可。'),
        button('恢复示例照片', () => { setRemoved([]); remember('ct_removed_defaults', []); })) :
        h(React.Fragment, null,
          h('label', { className: 'field' }, '冬夜氛围', h('input', { type: 'checkbox', checked: effects && !eco,
            disabled: eco, onChange: e => { setEffects(e.target.checked); remember('winter-atmosphere', e.target.checked); } })),
          h('small', null, eco ? '省电模式暂停极光与星轨动效。' : '柔和极光、流星与环绕星轨，可随时关闭。'),
          h('label', { className: 'field' }, '星光主色', h('input', { type: 'color', value: config.particleColor1, onChange: e => changeColor('particleColor1', e.target.value) })),
          h('label', { className: 'field' }, '点缀颜色', h('input', { type: 'color', value: config.particleColor2, onChange: e => changeColor('particleColor2', e.target.value) })),
          h('p', null, `当前：${eco ? '省电模式' : lite ? '流畅模式（默认）' : '高清模式'}`),
          h('a', { className: 'action-link', href: lite ? '?high' : './' }, lite ? '切换高清模式' : '切换流畅模式'),
          ' ', h('a', { className: 'action-link', href: eco ? './' : '?eco' }, eco ? '返回流畅模式' : '切换省电模式'),
          h('hr'), h('p', { className: 'track-name' }, `音乐：${audio.name}`),
          button('更换本地音乐', () => musicUpload.current.click()),
          h('input', { ref: musicUpload, type: 'file', accept: 'audio/*', hidden: true, 'aria-label': '选择音乐', onChange: addMusic }),
          h('small', null, '推荐 MP3。自选音乐仅本次可用。'),
          button('全屏体验', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { notify('此浏览器不支持全屏，请按 F11。'); } }))),
    guide && h('div', { className: 'overlay' }, h('section', { className: 'welcome', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'welcome-title' },
      h('span', { className: 'eyebrow' }, 'YOUR WINTER MEMORY'), h('h2', { id: 'welcome-title' }, '把回忆，挂上圣诞树'),
      h('p', null, '不用先准备照片。示例相册已经就绪，点亮后就能体验。'),
      h('ol', null, h('li', null, '拖动旋转，滚轮缩放；按住画面，星光绽放。'),
        h('li', null, '打开“回忆相册”，上传你自己的照片。'), h('li', null, '手势是可选功能，开启时才会请求摄像头。')),
      h('p', { className: 'privacy' }, '照片保存在本机浏览器，不会由本应用上传到服务器。清除浏览器数据会移除照片。'),
      button('点亮圣诞树', start, { className: 'primary', autoFocus: true }))),
    wish && !flight && !guide && h('button', { className: 'wish-note', onClick: openWish, type: 'button' },
      h('span', null, '写给冬夜的一句话'), h('em', null, wish)),
    wishOpen && h('div', { className: 'overlay wish-overlay' }, h('form', { className: 'welcome wish-letter',
      role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'wish-title', onSubmit: event => {
        event.preventDefault(); const text = wishDraft.trim(); if (!text) return;
        setWish(text); remember('winter-wish', text); setWishOpen(false);
        setFlight({ text, id: Date.now() });
      } }, h('span', { className: 'eyebrow' }, 'A LETTER TO THE WINTER SKY'),
      h('h2', { id: 'wish-title' }, '愿每个小小的心愿，都被星光听见。'),
      h('label', { htmlFor: 'wish-text' }, '今年，你想许下什么心愿？'),
      h('textarea', { id: 'wish-text', maxLength: 60, required: true, autoFocus: true, rows: 3,
        placeholder: '愿我们常相见，愿日子慢一点。', value: wishDraft, onChange: event => setWishDraft(event.target.value) }),
      h('small', null, `${wishDraft.length} / 60 · 只保存在你的浏览器`),
      h('div', { className: 'letter-actions' }, button('稍后再写', () => setWishOpen(false)),
        h('button', { className: 'primary', type: 'submit' }, '让心愿发光')))),
    flight && h(WishFlight, { text: flight.text, flightId: flight.id }),
    message && h('div', { className: 'toast', role: 'status' }, message));
}

createRoot(document.getElementById('root')).render(h(App));
