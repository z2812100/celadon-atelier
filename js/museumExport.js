// Standalone Self-Contained Offline 3D Private Ceramic Museum Exporter v5.0 (.HTML)
// Supports Custom Exhibition Title / Curator / Preface, True Kiln-Transmuted & Aged Baked Textures,
// Metric-Accurate 3D Meshes, First-Person WASD Roaming, Optical Loupe Magnifier & 800-Year Chronicle Viewer!
window.CA = window.CA || {};

CA.MuseumExport = (() => {
  function u8ToBase64(u8) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function escapeJsonForScript(obj) {
    return JSON.stringify(obj).replace(/<\//g, '<\\/');
  }

  async function serializeMuseumVessels(savedItems) {
    const list = (savedItems || []).slice(0, 6);
    const out = [];
    for (const item of list) {
      const vModel = new CA.Geometry.VesselModel();
      if (item.vesselData) vModel.deserialize(item.vesselData);
      const { vertices, indices } = vModel.buildMeshData();
      const vCount = vertices.length / 11;

      const packed = new Float32Array(vCount * 8);
      for (let i = 0; i < vCount; i++) {
        const s = i * 11, d = i * 8;
        packed[d] = vertices[s]; packed[d + 1] = vertices[s + 1]; packed[d + 2] = vertices[s + 2];
        packed[d + 3] = vertices[s + 3]; packed[d + 4] = vertices[s + 4]; packed[d + 5] = vertices[s + 5];
        packed[d + 6] = vertices[s + 6]; packed[d + 7] = vertices[s + 7];
      }

      const painter = new CA.Glaze.GlazePainter();
      if (item.paintState) await painter.importState(item.paintState);
      const ks = new CA.Kintsugi.KintsugiStudio();
      if (item.kintsugiState) await ks.importState(item.kintsugiState);

      let agingPatina = null;
      let chronicleBio = '';
      if (item.chronicleState && item.chronicleState.active) {
        const ch = new CA.Chronicle.ChronicleEngine();
        const ev = ch.importState(item.chronicleState);
        if (ev) {
          agingPatina = ev.patina;
          chronicleBio = ev.biography;
        }
      }

      // P0 Fix #6: Bake TRUE kiln transmutation + crackle + glaze flow + manual Kintsugi + 800-year patina!
      const baked = ks.bakePorcelainPng(item.glazeKey || 'white', painter, item.firingResult || null, agingPatina);

      const sp = vModel.getSpecsCm();
      const fr = item.firingResult || {};
      const ap = item.appraisalSnapshot || {};
      const attDef = CA.Geometry.ATTACHMENTS.find((a) => a.id === vModel.attachment) || CA.Geometry.ATTACHMENTS[0];

      out.push({
        title: item.title || '雅瓷珍藏',
        glazeName: item.glazeName || '名窑釉',
        plaque: item.plaque || `手工拉坯成器，${item.kilnTrait || '正烧莹润'}。`,
        chronicleBio,
        agedYear: item.chronicleState && item.chronicleState.active ? item.chronicleState.year : 1,
        date: item.date || new Date().toLocaleDateString('zh-CN'),
        score: item.score ?? ap.total ?? 88,
        sealText: (item.sealText || ap.sealText || '天工\n雅器').replace('\n', ''),
        kilnTrait: item.kilnTrait || fr.kilnTrait || '正烧圆满',
        origFireScore: fr.originalFireQuality ?? fr.fireQuality ?? ap.fireScore ?? null,
        kintsugiScore: fr.kintsugiScore ?? null,
        teapotScore: ap.teapotScore ?? null,
        tempC: fr.targetTemp || 1280,
        atmo: fr.atmosphere === 'oxidation' ? '氧化焰' : '还原焰',
        attachmentName: attDef.name,
        heightCm: Number(sp.heightCm.toFixed(1)),
        maxDiaCm: Number(sp.maxDiaCm.toFixed(1)),
        capacityMl: sp.capacityMl,
        hz: vModel.computeAcousticFreq(),
        vCount,
        iCount: indices.length,
        vB64: u8ToBase64(new Uint8Array(packed.buffer)),
        iB64: u8ToBase64(new Uint8Array(indices.buffer)),
        texUrl: baked.dataUrl,
      });
    }
    return out;
  }

  async function buildStandaloneExhibitionHTML({
    vessels,
    curatorSeal = '天工瓷坊',
    theme = 'ink',
    title = '私人三维瓷博馆',
    preface = '泥胎经火成玉，岁月赋予包浆。本展馆收录亲手创作、金缮与历经百年的三维传世藏品。',
  }) {
    const payload = await serializeMuseumVessels(vessels);
    const createdAt = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
    const dataJson = escapeJsonForScript({
      title, curatorSeal, preface, createdAt, theme, items: payload,
    });

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title} · 天工瓷坊 v5.0 独立三维特展</title>
<style>
  :root{--bg:#121519;--panel:#181c22;--text:#eee7da;--muted:#989389;--accent:#73ada3;--gold:#c8a870;--red:#c6473a;--border:rgba(238,231,218,0.15);}
  body.paper{--bg:#f2eee4;--panel:#f8f5ed;--text:#221e19;--muted:#6c655a;--accent:#3c6e66;--gold:#8c6a38;--red:#a63226;--border:rgba(36,32,27,0.16);}
  *{box-sizing:border-box}
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:var(--bg);color:var(--text);font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif;user-select:none}
  #gl{position:fixed;inset:0;width:100%;height:100%;display:block;cursor:grab}
  #gl:active{cursor:grabbing}
  #loupe{position:fixed;width:168px;height:168px;border-radius:50%;border:2px solid var(--gold);box-shadow:0 10px 28px rgba(0,0,0,0.5);pointer-events:none;z-index:30;display:none}
  .top{position:fixed;top:16px;left:18px;right:18px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:10;gap:12px}
  .brand{display:flex;align-items:center;gap:10px;background:color-mix(in srgb,var(--panel) 86%,transparent);backdrop-filter:blur(10px);border:1px solid var(--border);padding:8px 14px;border-radius:6px;pointer-events:auto;max-width:460px}
  .seal{width:28px;height:28px;border-radius:3px;background:var(--red);color:#faf4ec;display:grid;place-items:center;font-family:"Songti SC","SimSun",serif;font-weight:700;font-size:15px;flex-shrink:0}
  .btitle{font-family:"Songti SC","SimSun",serif;font-size:16px;font-weight:700;letter-spacing:0.12em}
  .bsub{font-size:11px;color:var(--muted)}
  .ctrls{display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap;justify-content:flex-end}
  button{background:color-mix(in srgb,var(--panel) 88%,transparent);color:var(--text);border:1px solid var(--border);border-radius:5px;padding:7px 11px;font-size:12px;cursor:pointer;font-family:inherit;backdrop-filter:blur(8px)}
  button:hover{border-color:var(--gold)}
  button.primary{background:var(--accent);color:#fff;border-color:var(--accent)}
  .preface-box{position:fixed;top:78px;left:18px;width:min(360px,calc(100vw - 36px));background:color-mix(in srgb,var(--panel) 92%,transparent);backdrop-filter:blur(12px);border:1px solid var(--border);border-left:3px solid var(--gold);border-radius:6px;padding:12px 14px;z-index:11;font-family:"Songti SC","SimSun",serif;font-size:12.5px;line-height:1.65}
  .preface-box.hidden{display:none}
  .plaque{position:fixed;right:18px;bottom:76px;width:min(340px,calc(100vw - 36px));background:color-mix(in srgb,var(--panel) 90%,transparent);backdrop-filter:blur(12px);border:1px solid var(--border);border-radius:6px;padding:14px 16px;z-index:12;display:flex;flex-direction:column;gap:8px;max-height:66vh;overflow-y:auto}
  .plaque-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
  .plaque-title{font-family:"Songti SC","SimSun",serif;font-size:17px;font-weight:700;margin:0}
  .plaque-seal{border:1.5px solid var(--red);color:var(--red);padding:2px 6px;border-radius:3px;font-family:"Songti SC","SimSun",serif;font-size:11px;font-weight:700;white-space:nowrap}
  .plaque-meta{font-size:11.5px;color:var(--gold)}
  .plaque-desc{font-family:"Songti SC","SimSun",serif;font-size:12.5px;line-height:1.65;margin:0;color:var(--text)}
  .chron{font-size:11.5px;color:var(--muted);padding:7px 9px;background:rgba(128,128,128,0.08);border-radius:4px;white-space:pre-line;line-height:1.55}
  .specs{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;color:var(--muted);padding-top:6px;border-top:1px dashed var(--border)}
  .specs strong{color:var(--text);font-family:ui-monospace,Consolas,monospace}
  .dock{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:6px;background:color-mix(in srgb,var(--panel) 86%,transparent);backdrop-filter:blur(10px);border:1px solid var(--border);padding:6px 10px;border-radius:6px;z-index:12;max-width:calc(100vw - 32px);overflow-x:auto}
  .tab{padding:5px 10px;font-size:12px;white-space:nowrap}
  .tab.active{background:var(--accent);color:#fff;border-color:var(--accent)}
</style>
</head>
<body class="${theme === 'paper' ? 'paper' : ''}">
<canvas id="gl"></canvas>
<canvas id="loupe" width="168" height="168"></canvas>
<div class="top">
  <div class="brand">
    <div class="seal">藏</div>
    <div>
      <div class="btitle">${title}</div>
      <div class="bsub">策展人：${curatorSeal} · ${createdAt} · 拖动旋转 / WASD 漫步 / 滚轮缩放</div>
    </div>
  </div>
  <div class="ctrls">
    <button id="btnFps">第一人称漫步 (WASD)</button>
    <button id="btnLoupe">釉面放大镜</button>
    <button id="btnPreface">策展前言</button>
    <button id="btnTour" class="primary">自动巡展</button>
    <button id="btnChime">叩响瓷磬</button>
    <button id="btnLight">昼夜光影</button>
  </div>
</div>
<div id="prefaceBox" class="preface-box hidden"><strong>策展前言 · ${curatorSeal}</strong><br/>${preface}</div>
<aside class="plaque" id="plaqueCard"></aside>
<nav class="dock" id="vesselTabs"></nav>
<script>
const DATA = ${dataJson};
const canvas = document.getElementById('gl');
const loupe = document.getElementById('loupe');
const lctx = loupe.getContext('2d');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
let actx = null;
function tapSound(hz) {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const now = actx.currentTime;
    [1, 2.74, 5.18].forEach((m, idx) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = hz * m;
      g.gain.setValueAtTime(0.14 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4 / (idx + 1));
      o.connect(g); g.connect(actx.destination); o.start(now); o.stop(now + 1.5);
    });
  } catch(e){}
}
function b64ToBuf(b64) {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}
function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
  return o;
}
function persp(fov, asp, n, f) {
  const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
  return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]);
}
function lookAt(e, c) {
  let zx=e[0]-c[0], zy=e[1]-c[1], zz=e[2]-c[2], l=Math.hypot(zx,zy,zz)||1; zx/=l;zy/=l;zz/=l;
  let xx=zz, xy=0, xz=-zx; l=Math.hypot(xx,xz)||1; xx/=l; xz/=l;
  const yx=zy*xz, yy=zz*xx-zx*xz, yz=-zy*xx;
  return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0, -(xx*e[0]+xy*e[1]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]), -(zx*e[0]+zy*e[1]+zz*e[2]), 1]);
}
function modelMat(tx, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, tx,0,0,1]);
}
function sh(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
}
function prog(vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return p;
}
const pObj = prog(\`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uM, uVP; out vec3 vW, vN; out vec2 vU;
void main(){ vec4 w=uM*vec4(aP,1.0); vW=w.xyz; vN=normalize(mat3(uM)*aN); vU=aU; gl_Position=uVP*w; }\`,
\`#version 300 es
precision highp float; in vec3 vW, vN; in vec2 vU;
uniform vec3 uEye; uniform sampler2D uTex; uniform float uIsPlinth, uPaper;
out vec4 fc;
void main(){
  vec3 N=normalize(vN), V=normalize(uEye-vW); if(dot(N,V)<0.0) N=-N;
  vec3 base = uIsPlinth>0.5 ? (uPaper>0.5 ? vec3(0.75,0.72,0.66) : vec3(0.08,0.09,0.11)) : texture(uTex, vU).rgb;
  vec3 L1=normalize(vec3(-2.5,3.8,3.2)), L2=normalize(vec3(3.0,2.2,-1.8));
  float d1=max(dot(N,L1),0.0), d2=max(dot(N,L2),0.0);
  float s1=pow(max(dot(N,normalize(V+L1)),0.0), uIsPlinth>0.5 ? 24.0 : 84.0);
  float fres=pow(1.0-max(dot(N,V),0.0), 4.0);
  vec3 col = base*(0.42 + d1*0.66 + d2*0.26) + vec3(1.0,0.98,0.94)*(s1*0.50 + fres*0.24);
  col = pow(clamp((col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14),0.0,1.0), vec3(1.0/2.2));
  fc = vec4(col, 1.0);
}\`);

function makePlinth() {
  const hx=6.1, hz=1.55, y0=-0.65, y1=0.0;
  const v = new Float32Array([
    -hx,y1,hz,0,1,0,0,0,  hx,y1,hz,0,1,0,1,0,  hx,y1,-hz,0,1,0,1,1, -hx,y1,-hz,0,1,0,0,1,
    -hx,y0,hz,0,0,1,0,0,  hx,y0,hz,0,0,1,1,0,  hx,y1,hz,0,0,1,1,1,  -hx,y1,hz,0,0,1,0,1,
     hx,y0,-hz,0,0,-1,0,0,-hx,y0,-hz,0,0,-1,1,0,-hx,y1,-hz,0,0,-1,1,1,hx,y1,-hz,0,0,-1,0,1,
     hx,y0,hz,1,0,0,0,0,  hx,y0,-hz,1,0,0,1,0,  hx,y1,-hz,1,0,0,1,1, hx,y1,hz,1,0,0,0,1,
    -hx,y0,-hz,-1,0,0,0,0,-hx,y0,hz,-1,0,0,1,0,-hx,y1,hz,-1,0,0,1,1,-hx,y1,-hz,-1,0,0,0,1
  ]);
  const idx = new Uint32Array([0,1,2,0,2,3, 4,5,6,4,6,7, 8,9,10,8,10,11, 12,13,14,12,14,15, 16,17,18,16,18,19]);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
  return { vao, count: idx.length };
}
const plinth = makePlinth();
const count = DATA.items.length;
const span = count <= 1 ? 0 : Math.min(9.0, (count - 1) * 1.92);
const entries = DATA.items.map((it, idx) => {
  const verts = new Float32Array(b64ToBuf(it.vB64));
  const inds = new Uint32Array(b64ToBuf(it.iB64));
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, inds, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([220,215,205,255]));
  const img = new Image();
  img.onload = () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img); };
  img.src = it.texUrl;
  return { it, vao, count: inds.length, tex, x: count<=1 ? 0 : -span*0.5 + (span*idx)/(count-1), ang: idx*0.7 };
});

let yaw = 0.08, pitch = 0.22, dist = count <= 2 ? 7.2 : 10.2, lookX = 0;
let tYaw = yaw, tPitch = pitch, tDist = dist, tLookX = 0, tour = true, drag = false, lx = 0, ly = 0;
let fpsMode = false, fpsPos = [0, 1.55, 6.4], fpsYaw = 0, fpsPitch = -0.05, keys = new Set();
let loupeOn = false, mouseX = 0, mouseY = 0;

function selectVessel(idx, focus = true) {
  const e = entries[idx]; if (!e) return;
  const it = e.it;
  if (focus) { tour = false; fpsMode = false; document.getElementById('btnTour').classList.remove('primary'); document.getElementById('btnFps').classList.remove('primary'); tLookX = e.x; tDist = 5.2; tYaw = 0.14; }
  tapSound(it.hz);
  const kLine = it.kintsugiScore != null ? \`<div>金缮工艺：<strong>\${it.kintsugiScore} 分</strong></div>\` : '';
  const tLine = it.teapotScore != null ? \`<div>试壶评定：<strong>\${it.teapotScore} 分</strong></div>\` : '';
  const chronHtml = it.chronicleBio ? \`<div class="chron">\${it.chronicleBio}</div>\` : '';
  document.getElementById('plaqueCard').innerHTML = \`
    <div class="plaque-head"><h3 class="plaque-title">\${it.title}</h3><span class="plaque-seal">\${it.sealText} · \${it.score}分</span></div>
    <div class="plaque-meta">\${it.glazeName} · \${it.kilnTrait}\${it.agedYear > 1 ? ' · 传世第 ' + it.agedYear + ' 年' : ''}</div>
    <p class="plaque-desc">\${it.plaque}</p>
    \${chronHtml}
    <div class="specs">
      <div>形制：<strong>\${it.attachmentName}</strong></div>
      <div>尺寸：<strong>高\${it.heightCm} · 径\${it.maxDiaCm}cm</strong></div>
      <div>内腔容积：<strong>\${it.capacityMl || '—'} mL</strong></div>
      <div>烧成：<strong>\${it.tempC}°C \${it.atmo}</strong></div>
      <div>原窑火候：<strong>\${it.origFireScore ?? '—'} 分</strong></div>
      \${kLine}\${tLine}
      <div>器声基频：<strong>\${it.hz} Hz</strong></div>
    </div>\`;
  document.querySelectorAll('.tab').forEach((b, i) => b.classList.toggle('active', i === idx));
}
const tabs = document.getElementById('vesselTabs');
entries.forEach((e, i) => {
  const b = document.createElement('button'); b.className = 'tab'; b.textContent = \`\${i+1}. \${e.it.title}\`;
  b.onclick = () => selectVessel(i, true);
  tabs.appendChild(b);
});
if (entries.length) selectVessel(0, false);

document.getElementById('btnTour').onclick = (ev) => {
  tour = !tour; if (tour) { fpsMode = false; document.getElementById('btnFps').classList.remove('primary'); tLookX = 0; tDist = count <= 2 ? 7.2 : 10.2; }
  ev.target.classList.toggle('primary', tour);
};
document.getElementById('btnFps').onclick = (ev) => {
  fpsMode = !fpsMode; if (fpsMode) { tour = false; document.getElementById('btnTour').classList.remove('primary'); fpsPos = [0, 1.55, 6.6]; fpsYaw = 0; fpsPitch = -0.05; }
  ev.target.classList.toggle('primary', fpsMode);
};
document.getElementById('btnLoupe').onclick = (ev) => {
  loupeOn = !loupeOn; loupe.style.display = loupeOn ? 'block' : 'none'; ev.target.classList.toggle('primary', loupeOn);
};
document.getElementById('btnPreface').onclick = () => document.getElementById('prefaceBox').classList.toggle('hidden');
document.getElementById('btnChime').onclick = () => entries.forEach((e, i) => setTimeout(() => selectVessel(i, false), i * 380));
document.getElementById('btnLight').onclick = () => document.body.classList.toggle('paper');

window.addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => { drag = true; tour = false; document.getElementById('btnTour').classList.remove('primary'); lx = e.clientX; ly = e.clientY; });
window.addEventListener('pointermove', (e) => {
  mouseX = e.clientX; mouseY = e.clientY;
  if (loupeOn) { loupe.style.left = (mouseX - 84) + 'px'; loupe.style.top = (mouseY - 84) + 'px'; }
  if (!drag) return;
  const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
  if (fpsMode) { fpsYaw -= dx * 0.005; fpsPitch = Math.max(-0.55, Math.min(0.55, fpsPitch - dy * 0.004)); }
  else { tYaw -= dx * 0.008; tPitch = Math.max(0.05, Math.min(1.0, tPitch + dy * 0.006)); }
});
window.addEventListener('pointerup', () => drag = false);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); tDist = Math.max(3.2, Math.min(15.5, tDist + e.deltaY * 0.004)); }, { passive: false });

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(2, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(2, Math.floor(window.innerHeight * dpr));
  gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener('resize', resize); resize();
gl.enable(gl.DEPTH_TEST);

let last = performance.now(), t = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  let eye, target;
  if (fpsMode) {
    const spd = 3.8 * dt;
    const fx = -Math.sin(fpsYaw), fz = -Math.cos(fpsYaw), rx = Math.cos(fpsYaw), rz = -Math.sin(fpsYaw);
    if (keys.has('w') || keys.has('arrowup')) { fpsPos[0] += fx*spd; fpsPos[2] += fz*spd; }
    if (keys.has('s') || keys.has('arrowdown')) { fpsPos[0] -= fx*spd; fpsPos[2] -= fz*spd; }
    if (keys.has('d') || keys.has('arrowright')) { fpsPos[0] += rx*spd; fpsPos[2] += rz*spd; }
    if (keys.has('a') || keys.has('arrowleft')) { fpsPos[0] -= rx*spd; fpsPos[2] -= rz*spd; }
    fpsPos[0] = Math.max(-9.5, Math.min(9.5, fpsPos[0])); fpsPos[2] = Math.max(-6.5, Math.min(11.5, fpsPos[2]));
    eye = fpsPos;
    target = [fpsPos[0] + fx*Math.cos(fpsPitch), fpsPos[1] + Math.sin(fpsPitch), fpsPos[2] + fz*Math.cos(fpsPitch)];
  } else {
    if (tour) { tYaw = Math.sin(t * 0.28) * 0.55; tLookX = Math.sin(t * 0.22) * (span * 0.32); }
    yaw += (tYaw - yaw) * 0.08; pitch += (tPitch - pitch) * 0.08; dist += (tDist - dist) * 0.08; lookX += (tLookX - lookX) * 0.08;
    eye = [lookX + Math.sin(yaw)*Math.cos(pitch)*dist, 1.15 + Math.sin(pitch)*dist, Math.cos(yaw)*Math.cos(pitch)*dist];
    target = [lookX, 1.15, 0];
  }
  const isPaper = document.body.classList.contains('paper');
  gl.clearColor(isPaper ? 0.90 : 0.075, isPaper ? 0.88 : 0.085, isPaper ? 0.84 : 0.105, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const vp = mul(persp(38*Math.PI/180, canvas.width/Math.max(1,canvas.height), 0.1, 80), lookAt(eye, target));
  gl.useProgram(pObj);
  gl.uniformMatrix4fv(gl.getUniformLocation(pObj, 'uVP'), false, vp);
  gl.uniform3fv(gl.getUniformLocation(pObj, 'uEye'), eye);
  gl.uniform1f(gl.getUniformLocation(pObj, 'uPaper'), isPaper ? 1 : 0);
  gl.uniform1f(gl.getUniformLocation(pObj, 'uIsPlinth'), 1);
  gl.uniformMatrix4fv(gl.getUniformLocation(pObj, 'uM'), false, modelMat(0, 0));
  gl.bindVertexArray(plinth.vao); gl.drawElements(gl.TRIANGLES, plinth.count, gl.UNSIGNED_INT, 0);
  gl.uniform1f(gl.getUniformLocation(pObj, 'uIsPlinth'), 0);
  for (const e of entries) {
    e.ang += dt * 0.28;
    gl.uniformMatrix4fv(gl.getUniformLocation(pObj, 'uM'), false, modelMat(e.x, e.ang));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.tex);
    gl.uniform1i(gl.getUniformLocation(pObj, 'uTex'), 0);
    gl.bindVertexArray(e.vao); gl.drawElements(gl.TRIANGLES, e.count, gl.UNSIGNED_INT, 0);
  }
  if (loupeOn) {
    const dpr = canvas.width / Math.max(1, window.innerWidth);
    const sx = mouseX * dpr - 30, sy = mouseY * dpr - 30;
    lctx.clearRect(0, 0, 168, 168);
    lctx.drawImage(canvas, sx, sy, 60, 60, 0, 0, 168, 168);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
  }

  return { buildStandaloneExhibitionHTML };
})();
