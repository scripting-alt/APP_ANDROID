  /* ---------- GPS / Routes (MapLibre - estilo Google Maps) ---------- */

  let map = null;

  let mapMarkers = [];

  let routeOrigin = null;

  let routeDestination = null;

  let lastRouteData = null;

  let map3D = false;

  let mapStyleMode = 'streets'; // streets | satellite

  let radarLayerOn = false;

  let radarMarkers = [];

  let gpsWatchId = null;

  let gpsFollowMode = true;

  let lastGpsPosition = null;

  let lastRadarAlertAt = 0;

  let userLocationMarker = null;

  let userAccuracyCircle = null;

  let lastGpsSaveAt = 0;



  const MAP_STYLES = {

    // OpenFreeMap liberty: ruas com nomes (estilo Google Maps/Waze), uso público

    streets: 'https://tiles.openfreemap.org/styles/liberty',

    satellite: {

      version: 8,

      sources: {

        esri: { type:'raster', tiles:[

          'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

        ], tileSize:256, attribution:'Tiles &copy; Esri', maxzoom: 19 },

        labels: { type:'raster', tiles:[

          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'

        ], tileSize:256, attribution:'Labels &copy; Esri', maxzoom: 19 }

      },

      layers: [

        { id:'esri', type:'raster', source:'esri' },

        { id:'labels', type:'raster', source:'labels' }

      ]

    }

  };



    function ensureMap(){

    const el = document.getElementById('routeMap');

    if(!el) return;

    if(map){ setTimeout(()=>{ try{ map.resize(); }catch(e){} }, 80); return; }

    const fb = document.getElementById('mapFallback');

    const showFb = (msg) => { if(fb){ fb.style.display='flex'; fb.textContent = msg; } };

    if(typeof maplibregl === 'undefined'){

      showFb('Mapa indisponível (sem internet/biblioteca). O GPS do aparelho continua funcionando: toque em "Minha localização" para ver sua posição e velocidade.');

      const last = getLastKnownLocation();

      if(last && !routeOrigin) { routeOrigin = {lat:last.lat,lng:last.lng,label:last.label||'Última localização salva'}; }

      showOfflineRouteInfo(routeOrigin, routeDestination);

      setRouteStatus(isOnline() ? 'Mapa indisponível (biblioteca não carregou).' : 'Modo GPS offline: sem mapa, mas coordenadas funcionam.', false);

      // Mesmo sem mapa, tenta capturar GPS automaticamente

      if(!gpsWatchId){

        autoCenterOnUser().catch(()=>{});

      }

      return;

    }

    if(!isOnline()){

      // Try to load anyway if browser has cache; but prepare helpful fallback.

      showFb('Sem internet: tentando carregar mapa em cache. Se não aparecer, use o GPS por coordenadas e o botão Abrir no Maps/Waze.');

    }

    try{

      map = new maplibregl.Map({

        container: el,

        style: MAP_STYLES.streets,

        center: [-46.6333, -23.5505], // SP fallback

        zoom: 12,

        minZoom: 3,

        maxZoom: 17,

        pitch: 0,

        bearing: 0,

        fadeDuration: 0,

        attributionControl: true

      });

      map.addControl(new maplibregl.NavigationControl({visualizePitch:true, showCompass:true, showZoom:true}), 'top-right');

      const geo = new maplibregl.GeolocateControl({positionOptions:{enableHighAccuracy:true}, trackUserLocation:false, showUserLocation:true, showAccuracyCircle:true});

      map.addControl(geo, 'top-right');

      map.addControl(new maplibregl.ScaleControl({maxWidth:120, unit:'metric'}), 'bottom-left');

      const hideFb = ()=>{ const fb2 = document.getElementById('mapFallback'); if(fb2) fb2.style.display='none'; };

      map.on('load', () => {

        hideFb();

        ensureRouteLayers();

        if(map3D) apply3D(true);

        if(radarLayerOn) loadRadarCameras();

        try{ map.resize(); }catch(e){}

        autoCenterOnUser();

      });

      map.once('styledata', hideFb);

      map.once('idle', hideFb);

      setTimeout(hideFb, 2500);

      map.on('style.load', () => {

        ensureRouteLayers();

        if(lastRouteData && lastRouteData.coords) setRouteLine(lastRouteData.coords);

        if(map3D) apply3D(true);

        if(radarLayerOn) loadRadarCameras();

      });

      map.on('moveend', () => {

        clearTimeout(window.__radarMoveTimer);

        window.__radarMoveTimer = setTimeout(() => { if (radarLayerOn) loadRadarCameras(); }, 400);

      });

      map.on('zoomend', () => { try { map.resize(); } catch(e){} });

      map.on('error', (e) => {

        console.warn('map error', e && e.error || e);

        const msg = String((e && e.error && (e.error.message || e.error.status || e.error)) || '').toLowerCase();

        if (msg.includes('404') || msg.includes('not found') || msg.includes('map data')) return;

        const fb2 = document.getElementById('mapFallback');

        if(fb2 && fb2.style.display !== 'none' && !map.loaded()) fb2.textContent = 'Erro ao carregar o mapa. Verifique sua internet.';

      });

      // in case load event is delayed

      setTimeout(()=>{ try{ map.resize(); }catch(e){} }, 300);

    }catch(err){

      console.error(err);

      if(fb) fb.textContent = 'Erro ao iniciar mapa: ' + (err.message||err);

      setRouteStatus('Erro ao iniciar mapa: ' + (err.message||err), false);

    }

  }



  function ensureRouteLayers(){

    if(!map) return;

    if(!map.getSource('route-line')){

      map.addSource('route-line', { type:'geojson', data:{ type:'Feature', geometry:{ type:'LineString', coordinates: [] } } });

      map.addLayer({ id:'route-line-casing', type:'line', source:'route-line', paint:{ 'line-color':'#0b3d5c', 'line-width':8, 'line-opacity':0.55 } });

      map.addLayer({ id:'route-line', type:'line', source:'route-line', paint:{ 'line-color':'#39b8ff', 'line-width':5, 'line-opacity':0.95 } });

    } else {

      // ensure on top

      try{ if(map.getLayer('route-line-casing')) map.moveLayer('route-line-casing'); if(map.getLayer('route-line')) map.moveLayer('route-line'); }catch(e){}

    }

  }

  function setRouteLine(coords){

    if(!map) return;

    ensureRouteLayers();

    const geo = { type:'Feature', geometry:{ type:'LineString', coordinates: coords || [] } };

    const src = map.getSource('route-line');

    if(src) src.setData(geo);

  }

  function clearMapOverlays(){

    if(!map) return;

    mapMarkers.forEach(m => { try{ m.remove(); }catch(e){} });

    mapMarkers = [];

    setRouteLine([]);

  }

  function addMarker(lat,lng,label,color='#39b8ff', opts={}){

    if(!map || typeof maplibregl === 'undefined') return null;

    const el = document.createElement('div');

    const kind = opts.kind || 'dot';
    const initialsTxt = (opts.initials || '').toString().slice(0,3);
    const photo = opts.photo || '';
    if(kind === 'person'){
      const size = opts.size || 42;
      el.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:${photo?`url(${photo}) center/cover no-repeat`:color};border:3px solid #fff;box-shadow:0 6px 16px rgba(0,0,0,.45);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#08131d;font-weight:900;font-size:${Math.max(11, Math.round(size*0.34))}px;position:relative`;
      el.textContent = photo ? '' : initialsTxt;
      const tail = document.createElement('div');
      tail.style.cssText = `position:absolute;left:50%;bottom:-7px;transform:translateX(-50%) rotate(45deg);width:14px;height:14px;background:${photo? '#fff':color};border-right:2px solid rgba(255,255,255,.9);border-bottom:2px solid rgba(255,255,255,.9);box-shadow:3px 3px 6px rgba(0,0,0,.18)`;
      el.appendChild(tail);
    } else {
      el.style.cssText = `width:20px;height:20px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.45);cursor:pointer`;
    }

    const m = new maplibregl.Marker({element:el, anchor: kind==='person' ? 'bottom' : 'center'}).setLngLat([lng,lat]).setPopup(new maplibregl.Popup({offset:12}).setText(label||'Ponto')).addTo(map);

    mapMarkers.push(m);

    return m;

  }

  function fitMapToPoints(points){

    if(!map || !points.length) return;

    const valid = points.filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));

    if(!valid.length) return;

    if(valid.length === 1){ map.easeTo({ center:[valid[0].lng, valid[0].lat], zoom:15 }); return; }

    const b = new maplibregl.LngLatBounds();

    valid.forEach(p => b.extend([p.lng, p.lat]));

    map.fitBounds(b, { padding: 60, maxZoom: 17, pitch: map3D ? 55 : 0 });

  }



  function apply3D(on){

    if(!map) return;

    map3D = !!on;

    try{

      map.easeTo({ pitch: map3D ? 60 : 0, bearing: map3D ? -20 : 0, duration: 700 });

      if(mapStyleMode === 'streets'){

        // OpenFreeMap liberty includes building layers; ensure extrusion visible by increasing pitch is enough.

        // If style has a 'building' layer as fill, try to upgrade to fill-extrusion (best-effort).

        const style = map.getStyle();

        if(style && style.layers){

          const b = style.layers.find(l => l.id && l.id.toLowerCase().includes('building') && l.type === 'fill-extrusion');

          if(b) map.setLayoutProperty(b.id, 'visibility', 'visible');

        }

      }

    }catch(e){}

    const btn = document.getElementById('btnMap3D'); if(btn){ btn.classList.toggle('active', map3D); btn.innerHTML = '<i data-lucide="box"></i><span>' + (map3D ? '3D ligado' : '3D') + '</span>'; refreshIcons(btn); }

  }

  function toggleMap3D(){ apply3D(!map3D); showToast(map3D ? 'Modo 3D ativado.' : 'Modo 3D desativado.'); }



  function setMapStyle(mode){

    if(!map) return;

    mapStyleMode = mode;

    const style = MAP_STYLES[mode] || MAP_STYLES.streets;

    map.setStyle(style);

    document.querySelectorAll('[data-map-style]').forEach(b => b.classList.toggle('active', b.getAttribute('data-map-style')===mode));

    showToast(mode === 'satellite' ? 'Mapa satélite ativado.' : 'Mapa de ruas ativado.');

  }



  let _radarReq = 0;

    async function loadRadarCameras(){

    if(!map || typeof fetch === 'undefined') return;

    const reqId = ++_radarReq;

    const radarStatus = (msg, type) => {

      const el = document.getElementById('routeRadarStatus');

      if(el){ el.textContent = msg; el.style.color = type==='error' ? '#ff8e72' : (type==='ok' ? '#57e2ad' : '#9db0c2'); }

      const pill = document.getElementById('routeRadarPill');

      if(pill){

        pill.textContent = msg.length > 28 ? (type==='loading' ? 'Carregando...' : msg) : msg;

        pill.className = 'pill ' + (type==='ok' ? 'green' : type==='error' ? 'red' : type==='loading' ? 'blue' : 'gray');

      }

    };

    try{

      const b = map.getBounds();

      const south = b.getSouth(), west = b.getWest(), north = b.getNorth(), east = b.getEast();

      const areaOk = Math.abs(north-south) <= 1.2 && Math.abs(east-west) <= 1.2;

      const zoom = map.getZoom();

      if (!areaOk) {

        clearRadarMarkers(); renderRadarList([]);

        radarStatus('Aproxime o mapa', 'warn');

        setRouteStatus('Aproxime o mapa para ver radares (área muito grande).', null);

        showToast('Aproxime o mapa para carregar radares.', 'warning');

        return;

      }

      if (zoom < 10) {

        clearRadarMarkers(); renderRadarList([]);

        radarStatus('Dê mais zoom', 'warn');

        setRouteStatus('Dê mais zoom para carregar radares (mínimo 10).', null);

        showToast('Aproxime mais o mapa (zoom mínimo 10) para carregar radares.', 'warning');

        return;

      }

      radarStatus('Carregando radares...', 'loading');

      // Não usar setRouteStatus global para não travar "Carregando radares..." no status principal

      const q = `[out:json][timeout:25];(node["highway"="speed_camera"](${south},${west},${north},${east});way["highway"="speed_camera"](${south},${west},${north},${east});node["enforcement"="maxspeed"](${south},${west},${north},${east});node["device"="speed_camera"](${south},${west},${north},${east}););out center 150;`;

      const endpoints = [

        'https://overpass-api.de/api/interpreter',

        'https://overpass.kumi.systems/api/interpreter',

        'https://overpass.private.coffee/api/interpreter'

      ];

      let data = null; let lastErr = null;

      for (const url of endpoints){

        try{

          const controller = new AbortController();

          const timer = setTimeout(()=>controller.abort(), 12000);

          const res = await fetch(url, { method:'POST', body: q, headers:{'Content-Type':'text/plain;charset=UTF-8'}, signal: controller.signal });

          clearTimeout(timer);

          if(!res.ok) throw new Error('HTTP '+res.status);

          data = await res.json();

          break;

        }catch(e){ lastErr = e; }

      }

      if(!data) throw lastErr || new Error('Falha ao consultar radares.');

      if(reqId !== _radarReq) return;

      clearRadarMarkers();

      const els = (data.elements||[]).slice(0,150);

      const center = map.getCenter();

      const toRad = d=>d*Math.PI/180;

      const distKm = (lat1,lng1,lat2,lng2)=>{

        const R=6371; const dLat=toRad(lat2-lat1); const dLng=toRad(lng2-lng1);

        const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;

        return 2*R*Math.asin(Math.min(1,Math.sqrt(a)));

      };

      const items = [];

      const seen = new Set();

      els.forEach(el => {

        const lat = Number(el.lat ?? el.center?.lat);

        const lng = Number(el.lon ?? el.center?.lon);

        if(!Number.isFinite(lat)||!Number.isFinite(lng)) return;

        const key = lat.toFixed(5)+','+lng.toFixed(5);

        if(seen.has(key)) return; seen.add(key);

        const tags = el.tags || {};

        const maxspeedRaw = tags.maxspeed || tags['maxspeed:forward'] || tags['maxspeed:backward'] || tags['maxspeed:hgv'] || '';

        const maxspeed = String(maxspeedRaw).match(/\d+/)?.[0] || '';

        const label = maxspeed ? `Radar ${maxspeed} km/h` : 'Radar (OSM)';

        const distanceKm = distKm(center.lat, center.lng, lat, lng);

        items.push({ lat,lng,maxspeed,label,distanceKm });

        const d = document.createElement('div');

        d.title = label;

        d.style.cssText = 'width:28px;height:28px;border-radius:50%;background:#ffbf47;border:2px solid #5a3b00;box-shadow:0 2px 8px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#3a2600;cursor:pointer;';

        d.textContent = maxspeed ? String(parseInt(maxspeed,10)).slice(0,3) : '!';

        const mk = new maplibregl.Marker({element:d, anchor:'center'}).setLngLat([lng,lat]).setPopup(new maplibregl.Popup({offset:10}).setText(label)).addTo(map);

        radarMarkers.push(mk);

      });

      items.sort((a,b)=> (a.distanceKm??999) - (b.distanceKm??999));

      renderRadarList(items);

      if(!items.length){

        radarStatus('0 radares nesta área', 'warn');

        showToast('Nenhum radar cadastrado no OpenStreetMap nesta área.', 'warning');

      } else {

        radarStatus(`${items.length} radar(es)`, 'ok');

        showToast(`${items.length} radar(es) carregado(s) no mapa.`, 'success');

      }

      // Atualiza status principal sem "carregando"

      const gpsPill = document.getElementById('routeStatusPill');

      if(gpsPill && /Carregando radares/i.test(gpsPill.textContent||'')){

        setRouteStatus('GPS pronto', null);

      }

    }catch(err){

      console.warn('Erro radares:', err);

      if(reqId === _radarReq){

        clearRadarMarkers();

        renderRadarList([]);

        const msg = (err && err.name === 'AbortError') ? 'Tempo esgotado ao consultar radares.' : 'Não foi possível carregar radares.';

        radarStatus('Falha ao carregar', 'error');

        const list = document.getElementById('routeRadarList');

        if(list){

          list.innerHTML = `<div class="hint" style="padding:8px 0;line-height:1.7;color:#ffcfbf">

            <b>${escapeHtml(msg)}</b><br>

            Verifique sua internet e toque em <b>Radares</b> para tentar de novo.

            <div style="margin-top:8px"><button class="btn btn-ghost btn-sm" id="btnRetryRadar" style="min-height:40px">Tentar de novo</button></div>

          </div>`;

          const retry = document.getElementById('btnRetryRadar');

          if(retry) retry.onclick = ()=>{ if(!radarLayerOn){ toggleRadar(); } else { loadRadarCameras(); } };

        }

        showToast(msg + ' Toque em "Radares" para tentar de novo.', 'error');

        const gpsPill = document.getElementById('routeStatusPill');

        if(gpsPill && /Carregando radares/i.test(gpsPill.textContent||'')){

          setRouteStatus('GPS pronto', null);

        }

      }

    }

  }



  function clearRadarMarkers(){ radarMarkers.forEach(m=>{try{m.remove();}catch(e){}}); radarMarkers=[]; }

  function toggleRadar(){

    radarLayerOn = !radarLayerOn;

    const btn = document.getElementById('btnMapRadar'); if(btn){ btn.classList.toggle('active', radarLayerOn); }

    if(radarLayerOn){

      const st = document.getElementById('routeRadarStatus');

      if(st){ st.textContent = 'Carregando radares...'; st.style.color = '#9fd7ff'; }

      const pill = document.getElementById('routeRadarPill'); if(pill){ pill.textContent = 'Carregando...'; pill.className = 'pill blue'; }

      showToast('Carregando radares (OpenStreetMap)...');

      loadRadarCameras();

    } else {

      clearRadarMarkers(); renderRadarList([]);

      const el = document.getElementById('routeRadarStatus'); if(el){ el.textContent = 'Radares desativados.'; el.style.color = '#9db0c2'; }

      const pill = document.getElementById('routeRadarPill'); if(pill){ pill.textContent = 'Desativado'; pill.className = 'pill gray'; }

      showToast('Camada de radares desativada.');

    }

  }



  function fmtKmMeters(meters){ if(!Number.isFinite(meters)) return '-'; return (meters/1000).toFixed(1).replace('.',',') + ' km'; }

  function fmtDurationSec(seconds){

    if(!Number.isFinite(seconds)) return '-';

    const mins = Math.round(seconds/60);

    if(mins < 60) return `${mins} min`;

    const h = Math.floor(mins/60); const m = mins%60;

    return m ? `${h} h ${m} min` : `${h} h`;

  }



  function countRouteCurves(coords){

    // Rough curve count: angle changes above threshold over route points

    if(!Array.isArray(coords) || coords.length < 3) return 0;

    let curves = 0;

    const step = Math.max(1, Math.floor(coords.length / 120)); // sample to avoid noise

    const pts = [];

    for(let i=0;i<coords.length;i+=step) pts.push(coords[i]);

    if(pts[pts.length-1] !== coords[coords.length-1]) pts.push(coords[coords.length-1]);

    const toRad = d => d*Math.PI/180;

    const bearing = (a,b) => {

      const [lng1,lat1]=a,[lng2,lat2]=b;

      const y = Math.sin(toRad(lng2-lng1)) * Math.cos(toRad(lat2));

      const x = Math.cos(toRad(lat1))*Math.sin(toRad(lat2)) - Math.sin(toRad(lat1))*Math.cos(toRad(lat2))*Math.cos(toRad(lng2-lng1));

      return (Math.atan2(y,x)*180/Math.PI + 360) % 360;

    };

    for(let i=1;i<pts.length-1;i++){

      const b1 = bearing(pts[i-1], pts[i]);

      const b2 = bearing(pts[i], pts[i+1]);

      let diff = Math.abs(b2-b1); if(diff>180) diff = 360-diff;

      if(diff >= 35) curves++;

    }

    return curves;

  }



  function updateRouteKpis({distance, duration, coords, destinationLabel} = {}){

    const dEl = document.getElementById('routeDistance'); if(dEl) dEl.textContent = (distance==null && !coords) ? '-' : fmtKmMeters(distance);

    const tEl = document.getElementById('routeDuration'); if(tEl) tEl.textContent = duration==null ? '-' : fmtDurationSec(duration);

    const cEl = document.getElementById('routeCurves'); if(cEl) cEl.textContent = (coords && coords.length) ? String(countRouteCurves(coords)) : '-';

    const destEl = document.getElementById('routeDestinationLabel'); if(destEl) destEl.textContent = destinationLabel || 'Nenhum';

  }



  function renderRadarList(items){

    const list = document.getElementById('routeRadarList');

    const pill = document.getElementById('routeRadarPill');

    const countEl = document.getElementById('routeRadarCount');

    const speedEl = document.getElementById('routeRadarSpeed');

    const arr = Array.isArray(items) ? items : [];

    window.__lastRadarItems = arr;

    if(countEl) countEl.textContent = String(arr.length);

    const speeds = arr.map(x=>Number(x.maxspeed)).filter(n=>Number.isFinite(n));

    if(speedEl) speedEl.textContent = speeds.length ? `${Math.round(speeds.reduce((a,b)=>a+b,0)/speeds.length)} km/h` : '-';

    if(pill) pill.textContent = arr.length ? `${arr.length} radar(es)` : (radarLayerOn ? '0 radar(es)' : 'Desativado');

    if(!list) return;

    if(!arr.length){

      list.innerHTML = '<div class="hint" style="padding:8px 0">Nenhum radar encontrado nesta área do mapa. Aproxime o mapa e toque em <b>Radares</b> para tentar de novo.</div>';

      refreshIcons();

      return;

    }

    list.innerHTML = arr.slice(0,12).map(it => `

      <div class="route-item">

        <div class="route-item-icon"><i data-lucide="shield-alert"></i></div>

        <div class="route-item-body">

          <div class="route-item-title">${escapeHtml(it.label || 'Radar/câmera')}</div>

          <div class="route-item-sub">${escapeHtml(it.maxspeed ? `Limite ${it.maxspeed} km/h` : 'Limite não informado no OSM')} • ${Number.isFinite(it.distanceKm) ? (it.distanceKm < 1 ? Math.round(it.distanceKm*1000)+' m' : it.distanceKm.toFixed(1)+' km') : ''} do centro do mapa</div>

        </div>

        <div class="route-item-meta">${it.maxspeed ? `${escapeHtml(String(it.maxspeed))} km/h` : '—'}</div>

      </div>

    `).join('');

    refreshIcons();

  }



  async function geocodeAddress(query){

    const q = (query||'').trim();

    if(!q) throw new Error('Endereço vazio.');

    const url = `https://nominatim.openstreetmap.org/searcháformat=jsonv2&limit=1&q=${encodeURIComponent(q)}`;

    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });

    if(!res.ok) throw new Error('Falha ao geocodificar endereço.');

    const data = await res.json();

    if(!data || !data.length) throw new Error('Endereço não encontrado. Tente incluir cidade/UF.');

    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), label: data[0].display_name };

  }

  function isOnline(){ return navigator.onLine !== false; }

  function saveLastKnownLocation(pos){

    if(!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;

    db.settings = db.settings || {};

    db.settings.lastKnownLat = pos.lat;

    db.settings.lastKnownLng = pos.lng;

    db.settings.lastKnownAccuracy = pos.accuracy || null;

    db.settings.lastKnownLabel = pos.label || '';

    db.settings.lastKnownSource = pos.source || 'gps';

    db.settings.lastKnownAt = new Date().toISOString();

    saveDB();

  }

  function getLastKnownLocation(){

    const lat = Number(db.settings?.lastKnownLat);

    const lng = Number(db.settings?.lastKnownLng);

    if(!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    return { lat, lng, accuracy: Number(db.settings?.lastKnownAccuracy)||null, label: db.settings?.lastKnownLabel||'Última localização salva', source: db.settings?.lastKnownSource||'saved', at: db.settings?.lastKnownAt||null };

  }

  function formatCoords(lat,lng,precision=6){ return `${Number(lat).toFixed(precision)}, ${Number(lng).toFixed(precision)}`; }

  function haversineKm(a,b){

    if(!a||!b||!Number.isFinite(a.lat)||!Number.isFinite(a.lng)||!Number.isFinite(b.lat)||!Number.isFinite(b.lng)) return null;

    const R=6371; const toRad=x=>x*Math.PI/180;

    const dLat=toRad(b.lat-a.lat), dLng=toRad(b.lng-a.lng);

    const s1=Math.sin(dLat/2), s2=Math.sin(dLng/2);

    const aa=s1*s1 + Math.cos(toRad(a.lat))*Math.cos(toRad(b.lat))*s2*s2;

    return 2*R*Math.atan2(Math.sqrt(aa), Math.sqrt(1-aa));

  }

  function bearingDeg(a,b){

    if(!a||!b) return null;

    const toRad=x=>x*Math.PI/180, toDeg=x=>x*180/Math.PI;

    const dLng=toRad(b.lng-a.lng); const lat1=toRad(a.lat), lat2=toRad(b.lat);

    const y=Math.sin(dLng)*Math.cos(lat2);

    const x=Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLng);

    return (toDeg(Math.atan2(y,x))+360)%360;

  }

  function parseLocationInput(raw){

    const text = String(raw||'').trim();

    if(!text) return null;

    const geo = text.match(/geo:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);

    if(geo){ const lat=Number(geo[1]), lng=Number(geo[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Localização compartilhada (geo)', source:'coords'}; }

    const at = text.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);

    if(at){ const lat=Number(at[1]), lng=Number(at[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Localização compartilhada (Maps)', source:'coords'}; }

    const bang = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);

    if(bang){ const lat=Number(bang[1]), lng=Number(bang[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Localização compartilhada (Maps)', source:'coords'}; }

    const q = text.match(/[?&](?:q|query|ll|center|destination|saddr|daddr)=(-?\d+(?:\.\d+)?)%2C\s*(-?\d+(?:\.\d+)?)/i) || text.match(/[?&](?:q|query|ll|center|destination|saddr|daddr)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);

    if(q){ const lat=Number(q[1]), lng=Number(q[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Localização compartilhada (link)', source:'coords'}; }

    // Google Maps place links sometimes embed !2d<lng>!3d<lat> or just 3d/4d in different order

    const bang2 = text.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);

    if(bang2){ const lng=Number(bang2[1]), lat=Number(bang2[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Localização compartilhada (Maps)', source:'coords'}; }

    const plain = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);

    if(plain){ const lat=Number(plain[1]), lng=Number(plain[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Coordenadas', source:'coords'}; }

    const any = text.match(/(-?\d{1,2}\.\d{4,})\s*[, ]\s*(-?\d{1,3}\.\d{4,})/);

    if(any){ const lat=Number(any[1]), lng=Number(any[2]); if(Math.abs(lat)<=90 && Math.abs(lng)<=180) return {lat,lng,label:'Localização encontrada no texto', source:'coords'}; }

    // URL without coords (short link) - keep as address/url for manual/online resolution

    const urlMatch = text.match(/https?:\/\/\S+/i);

    if(urlMatch) return { url:urlMatch[0], label:'Link de localização', source:'url', address:urlMatch[0] };

    // Fallback: treat as address text (can be geocoded online)

    if(text.length >= 4) return { address:text, label:text.slice(0,60), source:'text' };

    return null;

  }

  function showOfflineRouteInfo(origin, destination){

    const box = document.getElementById('routeOfflineInfo');

    if(!box) return;

    const parts = [];

    if(origin && Number.isFinite(origin.lat)) parts.push(`<b>Origem:</b> ${escapeHtml(origin.label||'Minha localização')} <span style="color:#8ea6ba">(${formatCoords(origin.lat,origin.lng,5)})</span>`);

    if(destination && Number.isFinite(destination.lat)) parts.push(`<b>Destino:</b> ${escapeHtml(destination.label||'Destino')} <span style="color:#8ea6ba">(${formatCoords(destination.lat,destination.lng,5)})</span>`);

    if(origin && destination && Number.isFinite(origin.lat) && Number.isFinite(destination.lat)){

      const km = haversineKm(origin,destination);

      const br = bearingDeg(origin,destination);

      if(km!=null) parts.push(`<b>Distância em linha reta:</b> ${km < 1 ? Math.round(km*1000)+' m' : km.toFixed(km<10?2:1)+' km'}`);

      if(br!=null) parts.push(`<b>Direção aproximada:</b> ${Math.round(br)}°`);

      parts.push(`<span style="color:#fbbf24">Sem internet/rota por ruas: use "Abrir no Maps/Waze" para navegação.</span>`);

    }

    const last = getLastKnownLocation();

    if(!origin && last) parts.push(`<b>Última localização salva:</b> ${escapeHtml(last.label||'GPS')} (${formatCoords(last.lat,last.lng,5)})`);

    if(!parts.length){ box.style.display='none'; box.innerHTML=''; return; }

    box.style.display='block';

    box.innerHTML = parts.map(p=>`<div style="margin:4px 0">${p}</div>`).join('');

  }

  async function copyCurrentCoords(){

    const pos = (routeOrigin && Number.isFinite(routeOrigin.lat)) ? routeOrigin : getLastKnownLocation();

    if(!pos){ showToast('Nenhuma localização GPS disponível ainda.', 'error'); return; }

    const text = formatCoords(pos.lat,pos.lng,6);

    try{ await navigator.clipboard.writeText(text); showToast('Coordenadas copiadas: ' + text, 'success'); }

    catch(e){ try { prompt('Copie as coordenadas:', text); } catch(_){} }

  }

  function saveCurrentLocationAsFavorite(){

    const pos = (routeOrigin && Number.isFinite(routeOrigin.lat)) ? routeOrigin : getLastKnownLocation();

    if(!pos){ showToast('Nenhuma localização GPS disponível ainda.', 'error'); return; }

    const label = prompt('Nome para salvar este local:', pos.label || 'Minha localização');

    if(label===null) return;

    db.settings = db.settings || {};

    db.settings.savedPlaces = Array.isArray(db.settings.savedPlaces) ? db.settings.savedPlaces : [];

    db.settings.savedPlaces.unshift({ id: uid(), label: (label||'Local salvo').trim(), lat: pos.lat, lng: pos.lng, at: new Date().toISOString() });

    db.settings.savedPlaces = db.settings.savedPlaces.slice(0,20);

    saveDB();

    syncRouteUI();

    showToast('Local salvo com GPS.', 'success');

  }

  function applyLocationToRoute(loc, asOrigin=false){

    if(!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return false;

    const point = { lat: Number(loc.lat), lng: Number(loc.lng), label: loc.label || formatCoords(loc.lat, loc.lng, 5) };

    if(asOrigin){

      routeOrigin = point;

      const o = document.getElementById('routeOrigin'); if(o) o.value = point.label;

      showToast('Origem definida pelo GPS.', 'success');

    } else {

      routeDestination = point;

      const m = document.getElementById('routeDestinationManual'); if(m) m.value = formatCoords(point.lat, point.lng, 6);

      const lbl = document.getElementById('routeDestinationLabel'); if(lbl) lbl.textContent = point.label;

      showToast('Destino definido pela localização.', 'success');

    }

    try{

      ensureMap();

      clearMapOverlays();

      // origin is represented by live user marker; only show destination pin to avoid duplicates
      if(routeDestination && Number.isFinite(routeDestination.lat)) addMarker(routeDestination.lat, routeDestination.lng, routeDestination.label || 'Destino', '#39b8ff', {kind:'person', initials:'D'});

      if(map){

        const pts = [routeOrigin, routeDestination].filter(p=>p && Number.isFinite(p.lat));

        if(pts.length >= 2) fitMapToPoints(pts);

        else map.easeTo({center:[point.lng,point.lat], zoom: 16});

      }

    }catch(e){}

    showOfflineRouteInfo(routeOrigin, routeDestination);

    return true;

  }

    window.handleIncomingLocation = function(payloadJson){

    try{

      const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : (payloadJson || {});

      const raw = payload.raw || payload.url || payload.text || (payload.lat!=null && payload.lng!=null ? `${payload.lat},${payload.lng}` : '') || '';

      const parsed = (Number.isFinite(Number(payload.lat)) && Number.isFinite(Number(payload.lng)))

        ? {lat:Number(payload.lat), lng:Number(payload.lng), label: payload.label || payload.address || 'Local compartilhado', source:'deeplink'}

        : parseLocationInput(raw);

      if(!parsed){ showToast('Não foi possível ler a localização recebida.', 'error'); return; }

      try {
        if(typeof addSharedLocation === 'function'){
          addSharedLocation({
            label: parsed.label || payload.label || 'Local compartilhado',
            address: parsed.address || payload.address || raw || '',
            lat: Number.isFinite(Number(parsed.lat)) ? Number(parsed.lat) : null,
            lng: Number.isFinite(Number(parsed.lng)) ? Number(parsed.lng) : null,
            source: payload.source || (payload.provider ? String(payload.provider) : 'share'),
            from: payload.from || payload.sender || payload.contact || payload.name || '',
            raw: raw || ''
          });
          if(typeof renderSharedLocationsPanel === 'function') try{ renderSharedLocationsPanel(); }catch(_e){}
          try{ showToast('Localização recebida e salva por 48h.', 'success'); }catch(_e){}
        }
      } catch(e){ console.warn('save shared location', e); }

      showScreen('route');

      setTimeout(()=>{

        if(Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)){

          applyLocationToRoute({lat:parsed.lat,lng:parsed.lng,label:parsed.label||'Local compartilhado'}, false);

          setRouteStatus('Localização recebida e salva por 48h. Toque em Calcular rota.', true);

          if(routeOrigin && Number.isFinite(routeOrigin.lat)) showOfflineRouteInfo(routeOrigin, {lat:parsed.lat,lng:parsed.lng,label:parsed.label});

        } else if(parsed.address || parsed.url){

          const m = document.getElementById('routeDestinationManual'); if(m) m.value = parsed.address || parsed.url || '';

          setRouteStatus('Link/texto recebido. Confirme o destino e calcule a rota.', null);

          showToast('Local recebido. Se tiver internet, calcule a rota; se não, cole as coordenadas.', 'warning');

        }

      }, 150);

    }catch(e){ console.error('handleIncomingLocation', e); }

  };



  async function getCurrentPosition(){

    return new Promise((resolve, reject) => {

      if(!navigator.geolocation){ reject(new Error('Geolocalização não suportada neste aparelho/navegador.')); return; }

      navigator.geolocation.getCurrentPosition(

        pos => {

          const out = normalizeGpsPosition(pos);

          saveLastKnownLocation(out);

          resolve(out);

        },

        err => {

          const msg = err.code === 1 ? 'Permissão de localização negada.' : err.code === 2 ? 'Localização indisponível (ative o GPS).' : 'Tempo esgotado ao obter localização.';

          const e = new Error(msg); e.code = err.code; reject(e);

        },

        { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }

      );

    });

  }



  function normalizeGpsPosition(pos){

    const c = pos && pos.coords ? pos.coords : pos || {};

    const lat = Number(c.latitude ?? c.lat);

    const lng = Number(c.longitude ?? c.lng);

    const speedMs = Number(c.speed);

    const heading = Number(c.heading);

    const accuracy = Number(c.accuracy);

    return {

      lat, lng,

      accuracy: Number.isFinite(accuracy) ? accuracy : null,

      speedMs: Number.isFinite(speedMs) && speedMs >= 0 ? speedMs : null,

      heading: Number.isFinite(heading) ? heading : null,

      source:'gps',

      label:'Minha localização (GPS)',

      timestamp: pos && pos.timestamp ? pos.timestamp : Date.now()

    };

  }



  function speedKmhFromPosition(pos){

    if(!pos) return null;

    if(Number.isFinite(pos.speedMs)) return Math.max(0, pos.speedMs * 3.6);

    // Fallback: estimate from last position

    if(lastGpsPosition && Number.isFinite(lastGpsPosition.lat) && Number.isFinite(pos.lat) && lastGpsPosition.timestamp && pos.timestamp){

      const dt = (pos.timestamp - lastGpsPosition.timestamp) / 1000;

      if(dt > 0.5 && dt < 20){

        const meters = haversineKm(lastGpsPosition, pos) * 1000;

        const kmh = (meters / dt) * 3.6;

        if(Number.isFinite(kmh) && kmh >= 0 && kmh < 250) return kmh;

      }

    }

    return null;

  }



  function setSpeedDisplay(kmh){

    const val = document.getElementById('speedValue');

    const badge = document.getElementById('speedBadge');

    if(!val || !badge) return;

    if(!Number.isFinite(kmh)){

      val.textContent = '0';

      badge.title = 'Velocidade indisponível (em movimento o GPS informa a velocidade)';

      badge.classList.remove('over');

      return;

    }

    const shown = Math.round(kmh);

    val.textContent = String(shown);

    badge.title = `Velocidade atual: ${shown} km/h`;

    badge.classList.toggle('over', shown >= 120);

  }



  function updateUserLocationOnMap(pos, opts={}){

    if(!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;

    const latlng = [pos.lng, pos.lat];

    if(map && typeof maplibregl !== 'undefined'){

      if(!userLocationMarker){

        const el = document.createElement('div');

        el.style.cssText = 'width:20px;height:20px;border-radius:50%;background:#39b8ff;border:3px solid #fff;box-shadow:0 0 0 6px rgba(57,184,255,.18),0 2px 10px rgba(0,0,0,.45);';

        userLocationMarker = new maplibregl.Marker({element:el, anchor:'center'}).setLngLat(latlng).addTo(map);

      } else {

        try{ userLocationMarker.setLngLat(latlng); }catch(e){}

      }

      const acc = Number(pos.accuracy);

      if(Number.isFinite(acc) && acc > 0 && acc < 2000){

        const srcId = 'user-accuracy';

        const circle = makeCircleGeoJSON(pos.lat, pos.lng, acc);

        try{

          if(map.getSource(srcId)){

            map.getSource(srcId).setData(circle);

          } else {

            map.addSource(srcId, { type:'geojson', data: circle });

            map.addLayer({

              id:'user-accuracy-fill', type:'fill', source:srcId,

              paint:{ 'fill-color':'#39b8ff', 'fill-opacity':0.10 }

            });

            map.addLayer({

              id:'user-accuracy-line', type:'line', source:srcId,

              paint:{ 'line-color':'#39b8ff', 'line-opacity':0.35, 'line-width':1.5 }

            });

          }

        }catch(e){}

      }

      if(opts.follow){

        try{

          map.easeTo({ center: latlng, zoom: Math.max(map.getZoom() || 15, 15), duration: 700 });

        }catch(e){}

      }

    }

  }



  function makeCircleGeoJSON(lat, lng, radiusMeters, points=48){

    const coords = [];

    const R = 6378137;

    const toRad = v => v * Math.PI / 180;

    const toDeg = v => v * 180 / Math.PI;

    const latRad = toRad(lat);

    const lngRad = toRad(lng);

    const d = radiusMeters / R;

    for(let i=0;i<=points;i++){

      const brng = (i / points) * Math.PI * 2;

      const lat2 = Math.asin(Math.sin(latRad)*Math.cos(d) + Math.cos(latRad)*Math.sin(d)*Math.cos(brng));

      const lng2 = lngRad + Math.atan2(Math.sin(brng)*Math.sin(d)*Math.cos(latRad), Math.cos(d)-Math.sin(latRad)*Math.sin(lat2));

      coords.push([toDeg(lng2), toDeg(lat2)]);

    }

    return { type:'Feature', geometry:{ type:'Polygon', coordinates:[coords] } };

  }



  function handleLiveGpsPosition(posRaw){

    const pos = normalizeGpsPosition(posRaw);

    if(!Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;

    const kmh = speedKmhFromPosition(pos);

    pos.speedKmh = kmh;

    lastGpsPosition = pos;

    routeOrigin = { lat: pos.lat, lng: pos.lng, label: pos.label, accuracy: pos.accuracy, speedKmh: kmh };



    // Save occasionally

    const now = Date.now();

    if(!lastGpsSaveAt || (now - lastGpsSaveAt) > 10000){

      saveLastKnownLocation(pos);

      lastGpsSaveAt = now;

    }



    const originInput = document.getElementById('routeOrigin');

    if(originInput && (!originInput.value || /minha localiza|localiza..o atual|ltima localiza|ultima localiza/i.test(originInput.value))){

      originInput.value = 'Minha localização atual';

    }



    setSpeedDisplay(kmh);

    updateUserLocationOnMap(pos, { follow: gpsFollowMode });

    showOfflineRouteInfo(routeOrigin, routeDestination);



    const accTxt = Number.isFinite(pos.accuracy) ? ` ? precisão ${Math.round(pos.accuracy)} m` : '';

    const speedTxt = Number.isFinite(kmh) ? ` ? ${Math.round(kmh)} km/h` : '';

    const pill = document.getElementById('routeStatusPill');

    if(pill && !/Carregando radares/i.test(pill.textContent || '')){

      setRouteStatus(`<span class="gps-live-dot"></span>GPS ao vivo${speedTxt}${accTxt}`, true);

    }



    // radar proximity alert (simple)

    maybeAlertNearRadar(pos);

  }



  function startGpsWatch(forceCenter=false){

    if(!navigator.geolocation){

      showToast('Geolocalização não suportada neste aparelho.', 'error');

      return false;

    }

    gpsFollowMode = true;

    const btn = document.getElementById('btnUseGpsTop');

    if(btn) btn.classList.add('active');

    if(forceCenter && lastGpsPosition && Number.isFinite(lastGpsPosition.lat)){

      updateUserLocationOnMap(lastGpsPosition, {follow:true});

    }

    if(gpsWatchId != null) return true;

    try{

      gpsWatchId = navigator.geolocation.watchPosition(

        (pos)=>{ handleLiveGpsPosition(pos); },

        (err)=>{

          console.warn('watchPosition erro', err);

          const msg = err.code === 1 ? 'Permissão de localização negada.' : err.code === 2 ? 'Localização indisponível (ative o GPS).' : 'Tempo esgotado ao obter localização.';

          showToast(msg, 'error');

          const pill = document.getElementById('routeStatusPill');

          if(pill && !/Carregando radares/i.test(pill.textContent || '')) setRouteStatus('Sem sinal de GPS. Você pode colar coordenadas.', false);

        },

        { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }

      );

      showToast('GPS ao vivo ligado. O mapa vai acompanhar sua posição.', 'success');

      return true;

    }catch(e){

      console.warn(e);

      return false;

    }

  }



  function stopGpsWatch(){

    if(gpsWatchId != null && navigator.geolocation){

      try{ navigator.geolocation.clearWatch(gpsWatchId); }catch(e){}

    }

    gpsWatchId = null;

    gpsFollowMode = false;

    const btn = document.getElementById('btnUseGpsTop');

    if(btn) btn.classList.remove('active');

  }



  function maybeAlertNearRadar(pos){

    if(!radarLayerOn || !Array.isArray(radarMarkers) || !radarMarkers.length) return;

    const now = Date.now();

    if(now - lastRadarAlertAt < 25000) return; // avoid spam

    // use cached radar items from last render if available

    const items = window.__lastRadarItems || [];

    for(const it of items){

      if(!Number.isFinite(it.lat) || !Number.isFinite(it.lng)) continue;

      const d = haversineKm(pos, it) * 1000;

      if(d <= 350){

        lastRadarAlertAt = now;

        const limit = it.maxspeed ? `Limite ${it.maxspeed} km/h.` : 'Limite não informado.';

        showToast(`Radar à frente (${Math.round(d)} m). ${limit}`, 'warning');

        try { navigator.vibrate && navigator.vibrate([120,60,120]); } catch(e){}

        break;

      }

    }

  }



async function getApproxLocationByIP(){

    // Fallback when GPS is denied/unavailable (approximate city-level)

    const endpoints = [

      'https://ipwho.is/',

      'https://ipapi.co/json/',

      'https://get.geojs.io/v1/ip/geo.json'

    ];

    for(const url of endpoints){

      try{

        const res = await fetch(url, { headers: { 'Accept':'application/json' } });

        if(!res.ok) continue;

        const d = await res.json();

        const lat = Number(d.latitude ?? d.lat);

        const lng = Number(d.longitude ?? d.lon ?? d.lng);

        if(Number.isFinite(lat) && Number.isFinite(lng)){

          const city = d.city || d.town || '';

          const region = d.region || d.region_code || d.state || d.region_name || '';

          const country = d.country_name || d.country || d.country_code || '';

          const label = [city, region, country].filter(Boolean).join(', ') || 'Localização aproximada por IP';

          return { lat, lng, accuracy: 5000, source:'ip', label };

        }

      }catch(e){ /* try next */ }

    }

    return { lat: -23.5505, lng: -46.6333, accuracy: 50000, source:'default', label: 'São Paulo, Brasil (padrão)' };

  }



  async function getBestLocation(){

    try{

      return await getCurrentPosition();

    }catch(err){

      // Offline-first: never block on IP lookup when offline; use last saved GPS.

      if(!isOnline()){

        const last = getLastKnownLocation();

        if(last) return { ...last, source: last.source || 'saved', label: (last.label || 'Última localização salva') + ' (sem internet)' };

        throw err;

      }

      try { return await getApproxLocationByIP(); } catch(e) {

        const last = getLastKnownLocation();

        if(last) return { ...last, source: last.source || 'saved', label: last.label || 'Última localização salva' };

        throw err;

      }

    }

  }



    async function autoCenterOnUser(){

    try{

      const pos = await getBestLocation();

      if(!Number.isFinite(pos.lat)) return;

      const isIp = pos.source === 'ip' || pos.source === 'default' || pos.source === 'saved';

      routeOrigin = { lat: pos.lat, lng: pos.lng, label: isIp ? (pos.label || 'Localização aproximada') : (pos.label || 'Minha localização') };

      const originInput = document.getElementById('routeOrigin');

      if(originInput && !originInput.value) originInput.value = isIp ? (pos.label || 'Localização aproximada') : 'Minha localização atual';

      if(map){

        try{ updateUserLocationOnMap(pos, {follow: !(routeDestination && Number.isFinite(routeDestination.lat))}); }catch(e){}

        if(routeDestination && Number.isFinite(routeDestination.lat)){

          try{ clearMapOverlays(); }catch(e){}
          addMarker(routeDestination.lat, routeDestination.lng, routeDestination.label || 'Destino', '#39b8ff', {kind:'person', initials:'📍'});

          fitMapToPoints([routeOrigin, routeDestination]);

        } else {

          try{ clearMapOverlays(); }catch(e){}
          map.easeTo({ center:[pos.lng, pos.lat], zoom: isIp ? 12 : 15 });

        }

      }

      saveLastKnownLocation(routeOrigin);

      showOfflineRouteInfo(routeOrigin, routeDestination);

      if(!isIp){

        startGpsWatch(true);

        setRouteStatus('<span class="gps-live-dot"></span>GPS ao vivo ligado', true);

      } else {

        setRouteStatus(isIp ? (pos.source === 'saved' ? 'Usando última localização salva' : 'Localização aproximada por IP') : 'GPS pronto', isIp ? null : true);

      }

    }catch(e){

      // try IP only when online

      if(isOnline()){

        try{

          const pos = await getApproxLocationByIP();

          if(pos && Number.isFinite(pos.lat)){

            routeOrigin = { lat: pos.lat, lng: pos.lng, label: pos.label || 'Localização aproximada (IP)' };

            if(map){ updateUserLocationOnMap(pos, {follow:true}); map.easeTo({ center:[pos.lng,pos.lat], zoom: 12 }); }

            saveLastKnownLocation(routeOrigin);

            showOfflineRouteInfo(routeOrigin, routeDestination);

            setRouteStatus('Localização aproximada por IP', null);

            return;

          }

        }catch(_){}

      }

      const last = getLastKnownLocation();

      if(last){

        routeOrigin = {lat:last.lat,lng:last.lng,label:last.label||'Última localização salva'};

        if(map){ updateUserLocationOnMap(last, {follow:true}); map.easeTo({center:[last.lng,last.lat], zoom: 14}); }

        showOfflineRouteInfo(routeOrigin, routeDestination);

        setRouteStatus('Usando última localização salva (sem GPS/internet).', null);

      } else {

        showOfflineRouteInfo(routeOrigin, routeDestination);

        setRouteStatus(isOnline() ? 'Mapa pronto (sem GPS)' : 'Sem internet/GPS: informe coordenadas ou link.', false);

      }

    }

  }





  function setRouteStatus(text, ok=null){

    const pill = document.getElementById('routeStatusPill');

    if(pill){

      if(String(text).includes('<')) pill.innerHTML = text; else pill.textContent = text;

      pill.className = 'pill ' + (ok===true?'green':ok===false?'red':'blue');

    }

  }



  function syncRouteUI(){

    const sel = document.getElementById('routeDestinationSelect');

    if(sel){

      const prev = sel.value;

      const opts = ['<option value="">Selecionar destino...</option>'];

      const saved = Array.isArray(db.settings?.savedPlaces) ? db.settings.savedPlaces : [];

      if(saved.length){

        opts.push('<optgroup label="Locais salvos (GPS offline)">');

        saved.forEach(p=>{

          opts.push(`<option value="saved:${p.id}">${escapeHtml(p.label||'Local salvo')} - ${escapeHtml(formatCoords(p.lat,p.lng,4))}</option>`);

        });

        opts.push('</optgroup>');

      }

      const clients = db.clients.slice().sort((a,b)=>(a.name||'').localeCompare(b.name||'','pt-BR'));

      if(clients.length){

        opts.push('<optgroup label="Clientes">');

        clients.forEach(c=>{

          const addr = [c.address,c.city].filter(Boolean).join(', ');

          opts.push(`<option value="client:${c.id}">${escapeHtml(c.name)}${addr ? ' - ' + escapeHtml(addr) : ''}${hasCoords(c) ? ' (GPS)' : ''}</option>`);

        });

        opts.push('</optgroup>');

      }

      const upcoming = sortByDateAsc(db.agenda.filter(a=>a.status!=='Concluido' && a.status!=='Concluído')).slice(0,10);

      if(upcoming.length){

        opts.push('<optgroup label="Agenda / Servicos">');

        upcoming.forEach(a=>{

          const c = getClient(a.clientId);

          const label = a.title || a.type || 'Compromisso';

          const addr = a.location || [c?.address,c?.city].filter(Boolean).join(', ');

          if(addr || c || hasCoords(c)){

            opts.push(`<option value="agenda:${a.id}">${escapeHtml(fmtDate(a.date))} ${escapeHtml(a.time||'')} - ${escapeHtml(label)}${addr?' - '+escapeHtml(addr):''}</option>`);

          }

        });

        opts.push('</optgroup>');

      }

      sel.innerHTML = opts.join('');

      if(prev && [...sel.options].some(o=>o.value===prev)) sel.value = prev;

    }

    const base = [db.settings.baseAddress, db.settings.baseCity].filter(Boolean).join(', ');

    const originInput = document.getElementById('routeOrigin');

    if(originInput && !originInput.value) originInput.value = base || '';

    const hint = document.getElementById('routeMapHint');

    if(hint){

      const last = getLastKnownLocation();

      const online = isOnline();

      hint.innerHTML = online

        ? `Mapa online ativo. ${last ? `Última localização salva: <b>${escapeHtml(formatCoords(last.lat,last.lng,5))}</b>.` : ''} Cole coordenadas ou link do WhatsApp.`

        : `<b>Modo offline:</b> GPS do aparelho funciona sem internet. Cole coordenadas (lat,lng) ou use local salvo. Mapa/rota por ruas precisa de internet.`;

    }

  }



  function getSelectedRouteDestination(){

    const sel = document.getElementById('routeDestinationSelect');

    const manual = document.getElementById('routeDestinationManual');

    const manualVal = manual ? manual.value.trim() : '';

    if(manualVal) {

      const parsed = parseLocationInput(manualVal);

      if(parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)){

        return { type:'coords', value: manualVal, label: parsed.label || manualVal, address: manualVal, lat: parsed.lat, lng: parsed.lng };

      }

      return { type:'manual', value: manualVal, label: manualVal, address: manualVal, url: parsed?.url };

    }

    const v = sel ? sel.value : '';

    if(!v) return null;

    const [kind,id] = v.split(':');

    if(kind==='client'){

      const c = getClient(id);

      if(!c) return null;

      const label = [c.address,c.city].filter(Boolean).join(', ') || c.name;

      return { type:'client', client:c, label:`${c.name} — ${label}`, address: label, lat: hasCoords(c)?Number(c.lat):null, lng: hasCoords(c)?Number(c.lng):null };

    }

    if(kind==='agenda'){

      const a = db.agenda.find(x=>x.id===id);

      if(!a) return null;

      const c = getClient(a.clientId);

      const label = a.location || [c?.address,c?.city].filter(Boolean).join(', ') || a.title || '';

      return { type:'agenda', agenda:a, client:c, label, address: label, lat: (c && hasCoords(c))?Number(c.lat):null, lng: (c && hasCoords(c))?Number(c.lng):null };

    }

    if(kind==='saved'){

      const p = (db.settings?.savedPlaces||[]).find(x=>x.id===id);

      if(p) return { type:'saved', label: p.label || 'Local salvo', address: `${p.lat},${p.lng}`, lat: Number(p.lat), lng: Number(p.lng) };

    }

    return null;

  }



  async function handleCalcRoute(){

    try{

      ensureMap();

      const originInput = document.getElementById('routeOrigin');

      const originText = originInput ? originInput.value.trim() : '';

      const dest = getSelectedRouteDestination();

      if(!dest){ showToast('Selecione um destino ou digite um endereço/coordenadas.', 'error'); return; }

      setRouteStatus('Calculando rota...');

      const btn = document.getElementById('btnCalcRoute'); if(btn) btn.disabled = true;



      let origin = null;

      const originParsed = parseLocationInput(originText);

      if(routeOrigin && Number.isFinite(routeOrigin.lat) && (!originText || /minha localiza/i.test(originText))){

        origin = routeOrigin;

      } else if(originParsed && Number.isFinite(originParsed.lat)){

        origin = {lat:originParsed.lat, lng:originParsed.lng, label: originParsed.label || originText};

        routeOrigin = origin;

        saveLastKnownLocation(origin);

      } else if(originText){

        if(/minha localiza/i.test(originText) && routeOrigin && Number.isFinite(routeOrigin.lat)) origin = routeOrigin;

        else {

          if(!isOnline()) throw new Error('Sem internet: informe a origem como coordenadas (lat,lng) ou use GPS.');

          const g = await geocodeAddress(originText); origin = {lat:g.lat,lng:g.lng,label:originText}; routeOrigin = origin;

        }

      } else {

        const pos = await getBestLocation();

        origin = {lat:pos.lat,lng:pos.lng,label:pos.label || 'Minha localização atual'};

        routeOrigin = origin;

        if(originInput) originInput.value = (pos.source==='ip' || pos.source==='saved') ? (pos.label || 'Minha localização') : 'Minha localização atual';

      }



      let destination = null;

      if(dest.lat != null && dest.lng != null){

        destination = {lat:Number(dest.lat), lng:Number(dest.lng), label: dest.label || dest.address};

      } else {

        const rawDest = dest.address || dest.value || dest.label || '';

        const parsedDest = parseLocationInput(rawDest);

        if(parsedDest && Number.isFinite(parsedDest.lat)){

          destination = {lat:parsedDest.lat, lng:parsedDest.lng, label: parsedDest.label || dest.label || rawDest};

        } else {

          if(!isOnline()) throw new Error('Sem internet: use coordenadas/link do Google Maps (lat,lng) ou um cliente com GPS salvo.');

          const g = await geocodeAddress(rawDest);

          destination = {lat:g.lat,lng:g.lng,label:dest.label || rawDest};

          if(dest.type==='client' && dest.client && confirm('Salvar coordenadas encontradas no cadastro deste cliente?')){

            dest.client.lat = g.lat; dest.client.lng = g.lng; saveDB();

          }

        }

      }

      routeDestination = destination;

      saveLastKnownLocation(origin);



      if(!isOnline()){

        // Offline mode: no OSRM/tiles routing. Show markers + straight-line distance.

        try{ clearMapOverlays(); }catch(e){}

        // origem: marcador fixo so se nao houver GPS ao vivo (evita duplicar com o ponto azul)
        try{ if(!(gpsWatchId != null && lastGpsPosition)) addMarker(origin.lat, origin.lng, 'Origem: ' + (origin.label||'Origem'), '#57e2ad'); }catch(e){}

        try{ addMarker(destination.lat, destination.lng, 'Destino: ' + (destination.label||'Destino'), '#39b8ff', {kind:'person', initials:'??'}); }catch(e){}

        try{ fitMapToPoints([origin,destination]); }catch(e){}

        const km = haversineKm(origin,destination);

        const distMeters = km!=null ? km*1000 : null;

        lastRouteData = { origin, destination, distance: distMeters, duration: null, coords: [[origin.lng,origin.lat],[destination.lng,destination.lat]], offline:true };

        const distEl = document.getElementById('routeDistance');

        const durEl = document.getElementById('routeDuration');

        if(distEl) distEl.textContent = km!=null ? (km < 1 ? Math.round(km*1000)+' m' : km.toFixed(km<10?2:1)+' km') : '-';

        if(durEl) durEl.textContent = 'Sem internet';

        const dLbl = document.getElementById('routeDestinationLabel'); if(dLbl) dLbl.textContent = destination.label || 'Destino';

        showOfflineRouteInfo(origin, destination);

        setRouteStatus('GPS offline: distância em linha reta (sem rota por ruas).', true);

        renderRouteStops();

        return;

      }



      const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;

      const res = await fetch(url);

      if(!res.ok) throw new Error('Falha ao consultar rota (OSRM).');

      const data = await res.json();

      if(!data.routes || !data.routes.length) throw new Error('Não foi possível calcular a rota.');

      const route = data.routes[0];

      const coords = route.geometry.coordinates; // [lng,lat]

      clearMapOverlays();

      if(!(gpsWatchId != null && lastGpsPosition)) addMarker(origin.lat, origin.lng, 'Origem: ' + (origin.label||'Origem'), '#57e2ad');

      addMarker(destination.lat, destination.lng, 'Destino: ' + (destination.label||'Destino'), '#39b8ff', {kind:'person', initials:'??'});

      setRouteLine(coords);

      try {

        const b = new maplibregl.LngLatBounds();

        coords.forEach(c => b.extend(c));

        map.fitBounds(b, { padding: 60, maxZoom: 17, pitch: map3D ? 55 : 0 });

      } catch(e){ fitMapToPoints([origin,destination]); }



      lastRouteData = { origin, destination, distance: route.distance, duration: route.duration, coords };

      try{ db._cache = db._cache || {}; db._cache.lastRoute = { ...lastRouteData, ts: new Date().toISOString() }; saveDB(); }catch(e){}

      const distEl = document.getElementById('routeDistance');

      const durEl = document.getElementById('routeDuration');

      if(distEl) distEl.textContent = fmtKmMeters(route.distance);

      if(durEl) durEl.textContent = fmtDurationSec(route.duration);

      const dLbl = document.getElementById('routeDestinationLabel'); if(dLbl) dLbl.textContent = destination.label || 'Destino';

      showOfflineRouteInfo(origin, destination);

      setRouteStatus(`Rota: ${fmtKmMeters(route.distance)} • ${fmtDurationSec(route.duration)}`, true);

      renderRouteStops();

    }catch(err){

      console.error(err);

      showOfflineRouteInfo(routeOrigin, routeDestination);

      setRouteStatus(err.message || 'Erro ao calcular rota.', false);

      showToast(err.message || 'Erro ao calcular rota.', 'error');

    }finally{

      const btn = document.getElementById('btnCalcRoute'); if(btn) btn.disabled = false;

    }

  }



  function clearRoute(){

    clearMapOverlays();

    routeDestination = null;

    lastRouteData = null;

    const d = document.getElementById('routeDistance'); if(d) d.textContent='-';

    const t = document.getElementById('routeDuration'); if(t) t.textContent='-';

    const sel = document.getElementById('routeDestinationSelect'); if(sel) sel.value='';

    const man = document.getElementById('routeDestinationManual'); if(man) man.value='';

    const box = document.getElementById('routeOfflineInfo'); if(box){ box.style.display='none'; box.innerHTML=''; }

    const lbl = document.getElementById('routeDestinationLabel'); if(lbl) lbl.textContent='Nenhum';

    setRouteStatus('GPS pronto', null);

    renderRouteStops();

  }



  function renderRouteStops(){

    const container = document.getElementById('routeStopsList');

    if(!container) return;

    const today = todayISO();

    const items = sortByDateAsc(db.agenda.filter(a => a.status !== 'Concluído' && a.date >= today)).slice(0, 8);

    if(!items.length){

      container.innerHTML = `<div class="empty" style="padding:18px 8px"><div class="empty-icon" style="width:52px;height:52px;margin-bottom:10px"><i data-lucide="calendar-check-2"></i></div><div class="empty-title" style="font-size:15px">Sem paradas pendentes</div><div class="empty-text">Os próximos compromissos com cliente/endereço aparecerão aqui.</div></div>`;

      refreshIcons(); return;

    }

    container.innerHTML = items.map(a => {

      const c = getClient(a.clientId);

      const label = c ? c.name : (a.location || 'Sem cliente');

      const sub = [fmtDate(a.date) + (a.time ? ' ' + a.time : ''), a.type, a.location || c?.city || ''].filter(Boolean).join(' • ');

      return `<div class="stop-item">

        <div class="stop-badge"><i data-lucide="${isToday(a.date)?'map-pin':'calendar'}"></i></div>

        <div class="stop-body"><div class="stop-title">${escapeHtml(a.title || a.type)}</div><div class="stop-sub">${escapeHtml(label)} • ${escapeHtml(sub)}</div></div>

        <div class="stop-actions"><button class="mini-btn" onclick="openRouteForAgenda('${a.id}')" title="Traçar rota"><i data-lucide="navigation"></i></button></div>

      </div>`;

    }).join('');

    refreshIcons();

  }



    function renderRoutePage(){

    ensureMap();

    syncRouteUI();

    renderRouteStops();

    const base = [db.settings.baseAddress, db.settings.baseCity].filter(Boolean).join(', ');

    const o = document.getElementById('routeOrigin');

    if(base && o && !o.value) o.value = base;

    if(lastRouteData){

      updateRouteKpis({ distance:lastRouteData.distance, duration:lastRouteData.duration, coords:lastRouteData.coords, destinationLabel:lastRouteData.destination?.label || 'Destino' });

      setRouteStatus(`Rota: ${fmtKmMeters(lastRouteData.distance)} ? ${fmtDurationSec(lastRouteData.duration)}`, true);

    } else {

      updateRouteKpis({ destinationLabel: document.getElementById('routeDestinationManual')?.value || (document.getElementById('routeDestinationSelect')?.value ? 'Selecionado' : 'Nenhum') });

      // Se já tem GPS ao vivo, mantêm status

      if(gpsWatchId != null && lastGpsPosition){

        const kmh = Number.isFinite(lastGpsPosition.speedKmh) ? Math.round(lastGpsPosition.speedKmh) : null;

        setRouteStatus(`<span class="gps-live-dot"></span>GPS ao vivo${kmh!=null ? ' ? '+kmh+' km/h' : ''}`, true);

      }

    }

    // Mostrar Última velocidade conhecida

    try{

      if(lastGpsPosition && Number.isFinite(lastGpsPosition.speedKmh)) setSpeedDisplay(lastGpsPosition.speedKmh);

      else setSpeedDisplay(null);

    }catch(e){}

    // force size after layout

    [50,150,300,700,1200].forEach(ms => setTimeout(()=>{ try{ if(map) map.resize(); }catch(e){} }, ms));

    setTimeout(()=>{ if(!map) ensureMap(); }, 200);

    // Se o mapa já existe mas o GPS ainda não foi iniciado, tenta iniciar automaticamente (sem incomodar se já negado antes)

    setTimeout(()=>{ try{ if(!gpsWatchId && (!lastGpsPosition || (Date.now() - (lastGpsPosition.timestamp||0) > 60000))) autoCenterOnUser().catch(()=>{}); }catch(e){} }, 700);

  }





      async function useCurrentLocationAsOrigin(){

    ensureMap();

    // If already watching, just recenter on last known position

    if(gpsWatchId != null && lastGpsPosition && Number.isFinite(lastGpsPosition.lat)){

      gpsFollowMode = true;

      updateUserLocationOnMap(lastGpsPosition, {follow:true});

      setRouteStatus('<span class="gps-live-dot"></span>GPS ao vivo ligado', true);

      showToast('Centralizando no seu GPS ao vivo.', 'success');

      return;

    }

    try{

      setRouteStatus('Obtendo localização GPS...');

      let pos = null;

      try {

        pos = await getCurrentPosition();

      } catch (gpsErr) {

        console.warn('GPS falhou', gpsErr);

        if(isOnline()){

          setRouteStatus('GPS indisponível, usando localização por IP...', null);

          try {

            pos = await getApproxLocationByIP();

            showToast('GPS indisponível/negado. Usando localização aproximada por IP.', 'warning');

          } catch(_ipErr) {

            const last = getLastKnownLocation();

            if(last){ pos = { ...last, source: last.source||'saved' }; showToast('Sem GPS. Usando última localização salva.', 'warning'); }

            else throw gpsErr;

          }

        } else {

          const last = getLastKnownLocation();

          if(last){ pos = { ...last, source: last.source||'saved' }; showToast('Sem internet/GPS. Usando última localização salva.', 'warning'); }

          else throw gpsErr;

        }

      }

      const isIp = pos.source === 'ip' || pos.source === 'default';

      const isSaved = pos.source === 'saved';

      routeOrigin = { lat: pos.lat, lng: pos.lng, label: isIp ? (pos.label || 'Localização aproximada (IP)') : isSaved ? (pos.label || 'Última localização salva') : `Minha localização (${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)})` };

      saveLastKnownLocation(routeOrigin);

      const originInput = document.getElementById('routeOrigin');

      if(originInput) originInput.value = isIp ? (pos.label || 'Localização aproximada (IP)') : isSaved ? (pos.label || 'Última localização salva') : 'Minha localização atual';

      try{ clearMapOverlays(); }catch(e){}

      try{

        if(routeDestination && Number.isFinite(routeDestination.lat)){

          addMarker(routeDestination.lat, routeDestination.lng, routeDestination.label || 'Destino', '#39b8ff');

        }

      }catch(e){}

      try{ updateUserLocationOnMap(pos, {follow:true}); }catch(e){}

      if(!(routeDestination && Number.isFinite(routeDestination.lat)) && map){

        try{ map.easeTo({ center:[pos.lng, pos.lat], zoom: isIp ? 12 : 16, pitch: map3D ? 50 : 0 }); }catch(e){}

      }

      showOfflineRouteInfo(routeOrigin, routeDestination);

      if(!isIp && !isSaved){

        startGpsWatch(true); // ativa acompanhamento ao vivo

        setRouteStatus('<span class="gps-live-dot"></span>GPS ao vivo ligado', true);

        setSpeedDisplay(null);

        showToast('Localização atual definida. Acompanhamento ao vivo ligado.', 'success');

      } else {

        setRouteStatus(isIp ? 'Origem aproximada por IP' : 'Usando última localização salva.', isIp ? null : true);

        showToast(isSaved ? 'Última localização salva carregada.' : 'Localização aproximada por IP definida.', 'warning');

      }

    }catch(err){

      console.error(err);

      const last = getLastKnownLocation();

      if(last){

        routeOrigin = {lat:last.lat,lng:last.lng,label:last.label||'Última localização salva'};

        const originInput = document.getElementById('routeOrigin'); if(originInput) originInput.value = routeOrigin.label;

        try{ updateUserLocationOnMap(routeOrigin, {follow:true}); }catch(e){}

        showOfflineRouteInfo(routeOrigin, routeDestination);

        setRouteStatus('Sem GPS. Usando última localização salva.', null);

        showToast('Sem GPS. Usei a Última localização salva.', 'warning');

        return;

      }

      if(map){ try{ map.easeTo({center:[-46.6333,-23.5505], zoom:11}); }catch(e){} }

      showOfflineRouteInfo(routeOrigin, routeDestination);

      setRouteStatus('Sem GPS. Você pode colar coordenadas (lat,lng).', false);

      showToast('Não foi possível obter GPS. Sem internet, cole coordenadas ou um link com lat/lng.', 'error');

    }

  }



  function openInMaps(provider){

    const destSel = getSelectedRouteDestination();

    let dest = (routeDestination && Number.isFinite(routeDestination.lat)) ? routeDestination : null;

    let destText = '';

    if(!dest && destSel){

      if(destSel.lat!=null && destSel.lng!=null && Number.isFinite(Number(destSel.lat))) dest = {lat:Number(destSel.lat),lng:Number(destSel.lng), label: destSel.label};

      destText = destSel.address || destSel.value || destSel.label || '';

    }

    const manual = document.getElementById('routeDestinationManual');

    if(!dest && manual && manual.value.trim()){

      const parsed = parseLocationInput(manual.value.trim());

      if(parsed && Number.isFinite(parsed.lat)) dest = {lat:parsed.lat,lng:parsed.lng,label:parsed.label||manual.value.trim()};

      else destText = manual.value.trim();

    }

    if(!dest && !destText){ showToast('Defina um destino primeiro (endereço, coordenadas ou link).', 'error'); return; }

    const origin = (routeOrigin && Number.isFinite(routeOrigin.lat)) ? routeOrigin : getLastKnownLocation();

    let url = '';

    if(provider === 'google'){

      const originPart = origin && Number.isFinite(origin.lat) ? `${origin.lat},${origin.lng}` : '';

      const destPart = dest && Number.isFinite(dest.lat) ? `${dest.lat},${dest.lng}` : encodeURIComponent(destText || (dest && dest.label) || '');

      url = originPart

        ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originPart)}&destination=${encodeURIComponent(destPart)}&travelmode=driving`

        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destPart)}`;

    } else {

      if(dest && Number.isFinite(dest.lat)) url = `https://waze.com/ul?ll=${dest.lat},${dest.lng}&navigate=yes`;

      else url = `https://waze.com/ul?q=${encodeURIComponent(destText || (dest && dest.label) || '')}&navigate=yes`;

    }

    window.open(url, '_blank');

  }



  function openRouteForClient(clientId){

    const c = getClient(clientId); if(!c) return;

    showScreen('route');

    setTimeout(()=>{

      syncRouteUI();

      const sel = document.getElementById('routeDestinationSelect');

      const manual = document.getElementById('routeDestinationManual');

      if(manual) manual.value = '';

      if(sel){

        // ensure option exists

        if(!Array.from(sel.options).some(o=>o.value===`client:${c.id}`)){

          const opt = document.createElement('option');

          opt.value = `client:${c.id}`;

          const addr = [c.address,c.city].filter(Boolean).join(', ');

          opt.textContent = `${c.name}${addr?' — '+addr:''}`;

          sel.appendChild(opt);

        }

        sel.value = `client:${c.id}`;

      }

      const label = [c.address, c.city].filter(Boolean).join(', ') || c.name;

      if(hasCoords(c)) routeDestination = { lat:Number(c.lat), lng:Number(c.lng), label:`${c.name} — ${label}` };

      else routeDestination = { label:`${c.name} — ${label}`, address: label };

      ensureMap();

      clearMapOverlays();

      if(hasCoords(c)){
        routeDestination = { lat:Number(c.lat), lng:Number(c.lng), label:`${c.name} — ${label}` };
        addMarker(Number(c.lat), Number(c.lng), c.name, '#39b8ff', {kind:'person', initials:(typeof getInitials==='function'?getInitials(c.name):'CL')});

        fitMapToPoints([routeOrigin, {lat:Number(c.lat),lng:Number(c.lng)}].filter(p=>p && Number.isFinite(p.lat)));

        setRouteStatus('Destino com GPS salvo. Clique em Calcular rota.', true);

      } else {

        setRouteStatus('Destino definido. O endereço será geocodificado ao calcular a rota.', null);

      }

      renderRouteStops();

    }, 120);

  }



  function openRouteForAgenda(agendaId){

    const a = db.agenda.find(x=>x.id===agendaId);

    if(!a){ showToast('Compromisso não encontrado.', 'error'); return; }

    if(a.clientId){ openRouteForClient(a.clientId); return; }

    showScreen('route');

    setTimeout(()=>{

      syncRouteUI();

      const manual = document.getElementById('routeDestinationManual');

      const sel = document.getElementById('routeDestinationSelect');

      if(sel) sel.value = '';

      if(manual) manual.value = a.location || a.title || '';

      routeDestination = a.location ? { label: a.location, address: a.location } : null;

      ensureMap();

      setRouteStatus('Destino preenchido a partir da agenda. Calcule a rota.', null);

      renderRouteStops();

    }, 120);

  }



  async function planDayRoute(){

    const today = todayISO();

    const items = sortByDateAsc(db.agenda.filter(a => a.status !== 'Concluído' && a.date === today && a.clientId));

    if(!items.length){ showToast('Não há compromissos de hoje com cliente para traçar.', 'error'); return; }

    for(const a of items){

      const c = getClient(a.clientId);

      if(c && (hasCoords(c) || c.address || c.city)){

        openRouteForClient(c.id);

        showToast('Primeiro atendimento de hoje carregado no mapa.', 'success');

        return;

      }

    }

    showToast('Os compromissos de hoje não têm endereço/cliente com localização.', 'error');

  }



