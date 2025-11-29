
/* assets/app_v6.1.js - versão com patches e funcionalidades solicitadas */
/* ALLOWED HASH placeholder: 0420c312357e19f5e64473b3ed7781a05e639acd9ee2b2cf932eb7a6fd06f973  (will be replaced by Python) */

(function(){
  'use strict';

  const ALLOWED_HASH = "0420c312357e19f5e64473b3ed7781a05e639acd9ee2b2cf932eb7a6fd06f973";

  // ---------- utilities ----------
  function escapeHtml(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  async function sha256(str){ const buf = new TextEncoder().encode(str); const h = await crypto.subtle.digest('SHA-256', buf); return Array.from(new Uint8Array(h)).map(b=>b.toString(16).padStart(2,'0')).join(''); }

  // ---------- mock data (keeps layout consistent) ----------
  window.newsData = [
    { "title":"Acidente na BR-116", "pubDate": new Date().toISOString(), "link":"https://example.com/noticia/1", "type":"Acidente", "rodovia":"BR-116", "regiao":"Região Sul", "snippet":"Engarrafamento" },
    { "title":"Obra na Régis", "pubDate": new Date().toISOString(), "link":"https://example.com/noticia/2", "type":"Interdição", "rodovia":"Régis Bittencourt", "regiao":"SP", "snippet":"Manutenção programada" }
  ];

  // ---------- fontes de busca ----------
  const fontesBusca = [
    {name:"G1 - SP", url:"https://g1.globo.com/rss/g1/sp/sao-paulo/index.xml"},
    {name:"G1 - Brasil", url:"https://g1.globo.com/rss/g1/"},
    {name:"Band", url:"https://www.band.uol.com.br/rss"},
    {name:"Estadão", url:"https://feeds.folha.uol.com.br/emcimadahora/rss091.xml"}
  ];

  // ---------- concessionarias (7-13) ----------
  const concessionarias = [
    {name:"Autopista Régis Bittencourt", url:"https://www.arteris.com.br/nossas-rodovias/regis-bittencourt/apresentacao/"},
    {name:"SPMAR", url:"https://www.spmar.com.br/web/"},
    {name:"ECOVIAS", url:"https://www.ecoviasimigrantes.com.br/institucional/sistema-anchieta-imigrantes"},
    {name:"DER SP", url:"https://www.der.sp.gov.br/WebSite/Index.aspx"},
    {name:"Rodovias do Tietê", url:"https://www.rodoviasdotiete.com.br/"},
    {name:"CET-SP", url:"https://www.cetsp.com.br/"},
    {name:"DER - Web Rota", url:"https://www.der.sp.gov.br/WebSite/Servicos/ServicosOnline/WebRotas.aspx"}
  ];

  // ---------- alert sources (14 skeleton) ----------
  const alertSources = [
    {name:"INMET - Avisos", url:"https://portal.inmet.gov.br/avisos"},
    {name:"CEMADEN", url:"http://www.cemaden.gov.br/portal/"},
    {name:"INPE", url:"http://www.inpe.br/"},
    {name:"Defesa Civil - Nacional", url:"https://www.gov.br/defesacivil/pt-br"},
    {name:"ANA - Riscos Hídricos", url:"https://www.gov.br/ana/pt-br"},
    {name:"Marinha - Avisos", url:"https://www.marinha.mil.br/"}
  ];

  // ---------- security helpers ----------
  function sanitizeExternalLinks(){
    document.querySelectorAll('a[target="_blank"]').forEach(a => {
      const rel = (a.getAttribute('rel') || '').split(' ').filter(Boolean);
      if(!rel.includes('noopener')) rel.push('noopener');
      if(!rel.includes('noreferrer')) rel.push('noreferrer');
      a.setAttribute('rel', rel.join(' '));
    });
  }

  function escapeCsvCell(v){
    if(v == null) return '';
    let s = String(v).replace(/<[^>]*>/g,'').replace(/^\s*[=+\-]/,'');
    if(s.includes('"') || s.includes(',') || s.includes('\n')) s = '"' + s.replace(/"/g,'""') + '"';
    return s;
  }

  function downloadCSV(items){
    const header = ['Notícia','Data','Hora','Link','Ocorrência','Rodovia','Região'];
    const rows = [header.join(',')];
    (items||[]).forEach(it => {
      const date = it.pubDate ? new Date(it.pubDate).toLocaleDateString() : '';
      const time = it.pubDate ? new Date(it.pubDate).toLocaleTimeString() : '';
      const link = it.link ? String(it.link).replace(/<[^>]*>/g,'') : '';
      rows.push([
        escapeCsvCell(it.title || ''),
        escapeCsvCell(date),
        escapeCsvCell(time),
        escapeCsvCell(link),
        escapeCsvCell(it.type || ''),
        escapeCsvCell(it.rodovia || ''),
        escapeCsvCell(it.regiao || '')
      ].join(','));
    });
    const blob = new Blob([rows.join('\n')], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'CON_news_export.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  // ---------- render functions ----------
  function renderConcessionarias(){
    const el = document.getElementById('concessList'); if(!el) return;
    el.innerHTML = concessionarias.map(c => `<div class="concess-item"><a href="${c.url}" target="_blank">${escapeHtml(c.name)}</a></div>`).join('');
    sanitizeExternalLinks();
  }

  function populateRoadFilter(data){
    const sel = document.getElementById('roadFilter'); if(!sel) return;
    const seen = new Set();
    (data||[]).forEach(it => { if(it.rodovia) seen.add(it.rodovia.trim()); });
    const arr = Array.from(seen).sort((a,b)=>a.localeCompare(b,'pt-BR'));
    sel.innerHTML = '<option value="">Todas</option>' + arr.map(r => `<option value="${r}">${r}</option>`).join('');
  }

  function renderNews(list){
    const el = document.getElementById('newsList'); if(!el) return;
    if(!list || list.length === 0) { el.innerHTML = '<div class="card">Nenhuma notícia encontrada.</div>'; return; }
    el.innerHTML = list.map(it => `
      <div class="news-item">
        <h4>${escapeHtml(it.title)}</h4>
        <div><small>${new Date(it.pubDate).toLocaleString()}</small> — <strong>${escapeHtml(it.rodovia||'')}</strong></div>
        <p>${escapeHtml(it.snippet||'')}</p>
        <div><a href="${it.link||'#'}" target="_blank">Abrir notícia</a></div>
      </div>
    `).join('');
    sanitizeExternalLinks();
  }

  // ---------- filters ----------
  function applyFilters(){
    const q = (document.getElementById('qSearch').value || '').toLowerCase();
    const road = (document.getElementById('roadFilter').value || '').toLowerCase();
    const filtered = (window.newsData || []).filter(it => {
      if(road && it.rodovia && it.rodovia.toLowerCase() !== road) return false;
      if(q){
        const hay = (it.title + ' ' + (it.snippet||'') + ' ' + (it.type||'')).toLowerCase();
        if(!hay.includes(q)) return false;
      }
      return true;
    });
    renderNews(filtered);
  }

  // ---------- weather (every 30 min) ----------
  async function loadWeather(){
    try {
      const el = document.getElementById('weather'); if(!el) return;
      el.textContent = 'Atualizando...';
      // Placeholder: use a real weather API via proxy for production
      setTimeout(()=> el.textContent = 'Demo: Ensolarado 25°C — atualizado ' + new Date().toLocaleTimeString(), 700);
    } catch(e) { console.warn('weather', e); document.getElementById('weather').textContent = 'Erro ao carregar previsão'; }
  }
  function scheduleWeather(){ loadWeather(); setInterval(loadWeather, 30 * 60 * 1000); }

  // ---------- alerts CAD skeleton ----------
  async function checkAlerts(){
    const el = document.getElementById('alertsCad'); if(!el) return;
    el.innerHTML = '<div>Verificando fontes de alerta...</div>';
    const promises = alertSources.map(s => fetch(s.url).then(r => r.text()).then(txt => ({name: s.name, ok:true, sample: txt.slice(0,240)})).catch(e => ({name: s.name, ok:false})));
    const results = await Promise.all(promises);
    const items = results.map(r => r.ok ? { title: r.name + ' — fonte acessível', severity: 'low', description: r.sample } : { title: r.name + ' — erro ao acessar', severity: 'medium', description: ''});
    el.innerHTML = items.map(it => `<div class="alert-item" data-severity="${it.severity}"><div class="alert-header">${escapeHtml(it.title)}</div><div class="alert-text">${escapeHtml(it.description)}</div></div>`).join('');
    const badge = document.querySelector('.alert-badge'); if(items.some(i=>i.severity==='high')) badge && badge.classList.add('has-alert');
  }

  // ---------- login overlay (client-side ofuscated) ----------
  function ensureLogin(){
    if(sessionStorage.getItem('con_auth') === '1') return;
    if(document.getElementById('loginOverlay')) return;
    const ov = document.createElement('div'); ov.id = 'loginOverlay';
    ov.style = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;';
    ov.innerHTML = `
      <div style="background:#fff;padding:18px;border-radius:8px;max-width:380px;width:92%;">
        <h3>Acesso</h3>
        <label>Usuário</label><input id="u" style="width:100%;padding:8px;margin:6px 0">
        <label>Senha</label><input id="p" type="password" style="width:100%;padding:8px;margin:6px 0">
        <div style="text-align:right"><button id="submitLogin">Entrar</button></div>
        <div id="loginMsg" style="color:#c00;margin-top:8px"></div>
      </div>
    `;
    document.body.appendChild(ov);
    document.getElementById('submitLogin').addEventListener('click', async function(){
      const u = (document.getElementById('u').value || '').trim();
      const p = (document.getElementById('p').value || '');
      const h = await sha256(u + ':' + p);
      if(h === ALLOWED_HASH) {
        sessionStorage.setItem('con_auth','1');
        ov.remove();
        initApp();
      } else {
        document.getElementById('loginMsg').textContent = 'Credenciais inválidas';
      }
    });
  }

  // ---------- init / hooks ----------
  function initApp(){
    renderConcessionarias();
    populateRoadFilter(window.newsData);
    renderNews(window.newsData);
    scheduleWeather();
    checkAlerts();
  }

  document.addEventListener('DOMContentLoaded', function(){
    document.getElementById('refreshBtn').addEventListener('click', initApp);
    document.getElementById('csvBtn').addEventListener('click', function(){ downloadCSV(window.newsData); });
    document.getElementById('pdfBtn').addEventListener('click', function(){ window.print(); });
    document.getElementById('fontesBtn').addEventListener('click', function(){
      const m = document.getElementById('fontesModal');
      m.style.display = 'block';
      document.getElementById('fontesList').innerHTML = fontesBusca.map(f => `<div style='padding:6px;border-bottom:1px solid #eee'><strong>${f.name}</strong><br><small>${f.url}</small></div>`).join('');
    });
    document.getElementById('fontesBuscaBtn').addEventListener('click', function(){
      const m = document.getElementById('fontesBuscaModal');
      m.style.display = 'block';
      document.getElementById('fontesBuscaList').innerHTML = fontesBusca.map(f => `<div style='padding:6px;border-bottom:1px solid #eee'><strong>${f.name}</strong><br><small>${f.url}</small></div>`).join('');
    });
    document.querySelectorAll('.btn-close').forEach(b => b.addEventListener('click', function(e){ e.target.closest('.modal').style.display = 'none'; }));
    document.getElementById('qSearch').addEventListener('input', applyFilters);
    document.getElementById('roadFilter').addEventListener('change', applyFilters);

    ensureLogin(); // show login overlay
  });
})();
