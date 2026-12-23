/* ════════════════════════════════════════════════════
   INIYAVAN DESIGN — VIDEO PORTFOLIO DATA & PLAYER
   Edit VIDEO_PROJECTS below to add your own 16:9 videos.
   Supports: YouTube URLs, Vimeo URLs, or direct .mp4 files
   with automatic local browser caching (Cache Storage API)
   for instant, buffer-free playback after first load.
   ════════════════════════════════════════════════════ */

const VIDEO_CACHE_NAME = 'iniyavan-video-cache-v1';

const VIDEO_PROJECTS = [
  {
    id: 'showreel-2026',
    title: 'Nithra Jobs AI Interviewer Promotion Video',
    category: 'motion',
    categoryLabel: 'Product',
    duration: '00:35',
    year: '2026',
    tools: ['After Effects', 'Premiere Pro'],
    featured: true,
    thumbnail: 'assets/images/videos/ai_interviewer_thumb.webp',
    videoUrl: 'https://files.nithra.mobi/nithra-jobs/ai_interviewer_eng.mp4',
    description:
      'Meet Nithra Jobs AI Interviewer – Screen candidates faster, assess their skills, and identify the right talent with smart, AI-powered interviews.'
  },
  {
    id: 'rescuefuel-motion',
    title: 'Nithra Jobs Workspace — Product Video',
    category: 'motion',
    categoryLabel: 'Product',
    duration: '01:56',
    year: '2026',
    tools: ['After Effects', 'Premiere Pro'],
    featured: true,
    thumbnail: 'assets/images/videos/workspace_vdo_thumb.webp',
    videoUrl: 'https://files.nithra.mobi/nithra-jobs/workspace_vdo.mp4',
    description:
      'Discover Nithra Jobs Workspace – a smarter recruitment platform that helps employers manage job postings, screen candidates and simplify the entire hiring process in one place.'
  }
];

/* ── LOCAL VIDEO CACHE MANAGER (Cache Storage + Memory Blob) ── */
const VideoLocalCache = (() => {
  const inflight = new Map();
  const memoryBlobs = new Map(); // fallback when Cache API is unavailable (e.g. file://)
  const supportsCacheApi = typeof window !== 'undefined' && 'caches' in window && window.isSecureContext;

  async function getCachedBlobUrl(url) {
    if (memoryBlobs.has(url)) {
      return URL.createObjectURL(memoryBlobs.get(url));
    }
    if (!supportsCacheApi) return null;
    try {
      const cache = await caches.open(VIDEO_CACHE_NAME);
      const match = await cache.match(url);
      if (!match) return null;
      const blob = await match.blob();
      if (!blob || blob.size === 0) return null;
      return URL.createObjectURL(blob);
    } catch (_) {
      return null;
    }
  }

  async function isCached(url) {
    if (memoryBlobs.has(url)) return true;
    if (!supportsCacheApi) return false;
    try {
      const cache = await caches.open(VIDEO_CACHE_NAME);
      const match = await cache.match(url);
      return Boolean(match);
    } catch (_) {
      return false;
    }
  }

  function cacheInBackground(url, onProgress) {
    if (!url || inflight.has(url)) return inflight.get(url);

    const task = (async () => {
      if (await isCached(url)) {
        if (onProgress) onProgress(100, true);
        return true;
      }

      try {
        const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) return false;

        const contentLength = Number(res.headers.get('content-length')) || 0;
        const contentType = res.headers.get('content-type') || 'video/mp4';

        let blob;
        if (res.body && contentLength > 0 && typeof res.body.getReader === 'function') {
          const reader = res.body.getReader();
          const chunks = [];
          let loaded = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            loaded += value.byteLength;
            if (onProgress) {
              const pct = Math.min(99, Math.round((loaded / contentLength) * 100));
              onProgress(pct, false);
            }
          }
          blob = new Blob(chunks, { type: contentType });
        } else {
          blob = await res.blob();
        }

        if (supportsCacheApi) {
          const cache = await caches.open(VIDEO_CACHE_NAME);
          const headers = new Headers({
            'Content-Type': contentType,
            'Content-Length': String(blob.size)
          });
          await cache.put(url, new Response(blob, { status: 200, headers }));
        } else {
          memoryBlobs.set(url, blob);
        }

        if (onProgress) onProgress(100, true);
        return true;
      } catch (_) {
        // Cross-origin or offline failure: native <video> streaming still works normally
        return false;
      } finally {
        inflight.delete(url);
      }
    })();

    inflight.set(url, task);
    return task;
  }

  return { getCachedBlobUrl, isCached, cacheInBackground };
})();

/* ── URL PARSER (YouTube / Vimeo / Direct MP4) ─── */
function parseVideoSource(url) {
  if (!url || !url.trim()) return { type: 'placeholder', src: '' };
  const clean = url.trim();

  // YouTube (watch?v=, youtu.be/, embed/, shorts/) — uses youtube-nocookie for faster, lighter playback
  const ytMatch = clean.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch) {
    return {
      type: 'iframe',
      provider: 'youtube',
      id: ytMatch[1],
      src: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1`,
      autoThumb: `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`
    };
  }

  // Vimeo
  const vimeoMatch = clean.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return {
      type: 'iframe',
      provider: 'vimeo',
      id: vimeoMatch[1],
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=1&title=0&byline=0&portrait=0`
    };
  }

  // Google Drive preview link
  const driveMatch = clean.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) {
    return {
      type: 'iframe',
      provider: 'gdrive',
      src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`
    };
  }

  // Direct MP4 / WebM / MOV
  return {
    type: 'video',
    src: clean
  };
}

function getThumbUrl(item) {
  if (item.thumbnail) return item.thumbnail;
  const parsed = parseVideoSource(item.videoUrl);
  if (parsed.autoThumb) return parsed.autoThumb;
  return 'assets/images/brand/logo.png';
}

/* ── CARD HTML BUILDER (16:9 WIDESCREEN) ───────── */
function createVideoCard(item, index) {
  const num = String(index + 1).padStart(2, '0');
  const thumb = getThumbUrl(item);
  const toolsHtml = (item.tools || [])
    .map(t => `<span class="tag">${t}</span>`)
    .join('');

  return `
    <article class="video-card" data-video-id="${item.id}" data-category="${item.category}" tabindex="0" role="button" aria-label="Play ${item.title}">
      <div class="video-thumb-wrap">
        <img src="${thumb}" alt="${item.title}" class="video-thumb" loading="lazy">
        <div class="video-thumb-overlay">
          <span class="video-play-btn" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.14v14l11-7-11-7z"/>
            </svg>
          </span>
        </div>
        <span class="video-duration">${item.duration}</span>
        <span class="video-cat-pill">${item.categoryLabel}</span>
      </div>
      <div class="video-card-body">
        <div class="video-meta-row">
          <span class="video-num">${num}</span>
          <span class="video-year">${item.year}</span>
        </div>
        <h3 class="video-card-title">${item.title}</h3>
        <p class="video-card-desc">${item.description}</p>
        <div class="project-tags">${toolsHtml}</div>
      </div>
    </article>
  `;
}

/* ── LIGHTBOX PLAYER WITH LOCAL CACHE PLAYBACK ─── */
function setupVideoLightbox() {
  const modal = document.getElementById('videoLightbox');
  if (!modal) return;

  const playerSlot = modal.querySelector('#vlightbox-player');
  const titleEl = modal.querySelector('#vlightbox-title');
  const descEl = modal.querySelector('#vlightbox-desc');
  const metaEl = modal.querySelector('#vlightbox-meta');
  const closeBtn = modal.querySelector('#vlightbox-close');

  let activeObjectUrl = null;
  let activeVideoId = null;
  let enteredNativeFullscreen = false;

  const isMobileViewport = () =>
    window.matchMedia('(max-width: 768px), (hover: none) and (pointer: coarse)').matches;

  const enterMobileLandscapeFullscreen = () => {
    modal.classList.add('is-mobile-landscape');

    const lockLandscape = () => {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        screen.orientation.lock('landscape').catch(() => {});
      }
    };

    const reqFs =
      modal.requestFullscreen ||
      modal.webkitRequestFullscreen ||
      modal.msRequestFullscreen;

    if (typeof reqFs === 'function') {
      try {
        const res = reqFs.call(modal);
        if (res && typeof res.then === 'function') {
          res.then(() => {
            enteredNativeFullscreen = true;
            lockLandscape();
          }).catch(() => {
            // Fallback: CSS .is-mobile-landscape rotates to full landscape automatically
          });
        } else {
          enteredNativeFullscreen = true;
          lockLandscape();
        }
      } catch (_) {}
    }
  };

  const exitMobileLandscapeFullscreen = () => {
    modal.classList.remove('is-mobile-landscape');
    enteredNativeFullscreen = false;

    if (screen.orientation && typeof screen.orientation.unlock === 'function') {
      try {
        screen.orientation.unlock();
      } catch (_) {}
    }

    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl === modal) {
      const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof exitFs === 'function') {
        try {
          const res = exitFs.call(document);
          if (res && typeof res.catch === 'function') res.catch(() => {});
        } catch (_) {}
      }
    }
  };

  const releaseActiveBlob = () => {
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
  };

  const closeLightbox = () => {
    activeVideoId = null;
    exitMobileLandscapeFullscreen();
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (playerSlot) playerSlot.innerHTML = '';
    releaseActiveBlob();
  };

  // If user exits native fullscreen on mobile (e.g. Android Back gesture), close lightbox cleanly
  const handleFullscreenChange = () => {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fsEl && enteredNativeFullscreen && modal.classList.contains('is-open')) {
      closeLightbox();
    }
  };
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

  const renderMeta = (item) => {
    if (!metaEl) return;
    metaEl.innerHTML = `
      <span>${item.categoryLabel}</span>
      <span>·</span>
      <span>${item.duration}</span>
      <span>·</span>
      <span>${item.year}</span>
    `;
  };

  const openLightbox = async (videoId) => {
    const item = VIDEO_PROJECTS.find(v => v.id === videoId);
    if (!item || !playerSlot) return;

    releaseActiveBlob();
    activeVideoId = videoId;

    const parsed = parseVideoSource(item.videoUrl);

    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.description;
    renderMeta(item);

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    // On mobile, enter fullscreen landscape synchronously inside the click gesture
    if (isMobileViewport()) {
      enterMobileLandscapeFullscreen();
    }

    if (parsed.type === 'iframe') {
      playerSlot.innerHTML = `
        <div class="vlightbox-loader" aria-label="Loading video">
          <span class="vlightbox-spinner"></span>
        </div>
        <iframe
          src="${parsed.src}"
          title="${item.title}"
          frameborder="0"
          loading="eager"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen>
        </iframe>`;
      const iframe = playerSlot.querySelector('iframe');
      const loader = playerSlot.querySelector('.vlightbox-loader');
      if (iframe && loader) {
        iframe.addEventListener('load', () => loader.classList.add('is-hidden'));
      }
    } else if (parsed.type === 'video') {
      // Check persistent local browser cache first for instant zero-buffer playback
      const cachedBlobUrl = await VideoLocalCache.getCachedBlobUrl(parsed.src);
      if (activeVideoId !== videoId) {
        if (cachedBlobUrl) URL.revokeObjectURL(cachedBlobUrl);
        return;
      }

      const isFromCache = Boolean(cachedBlobUrl);
      if (cachedBlobUrl) activeObjectUrl = cachedBlobUrl;
      const playSrc = cachedBlobUrl || parsed.src;
      const webmSource = !isFromCache && item.webmUrl ? `<source src="${item.webmUrl}" type="video/webm">` : '';

      playerSlot.innerHTML = `
        <div class="vlightbox-loader${isFromCache ? ' is-hidden' : ''}" aria-label="Buffering video">
          <span class="vlightbox-spinner"></span>
        </div>
        <video controls autoplay muted playsinline preload="auto" controlsList="nodownload" disablePictureInPicture poster="${getThumbUrl(item)}">
          ${webmSource}
          <source src="${playSrc}" type="video/mp4">
          Your browser does not support HTML5 video.
        </video>`;

      const videoEl = playerSlot.querySelector('video');
      const loader = playerSlot.querySelector('.vlightbox-loader');
      if (videoEl) {
        videoEl.muted = true;
        videoEl.addEventListener('contextmenu', (e) => e.preventDefault());
        videoEl.play().catch(() => { });
      }
      if (videoEl && loader) {
        const hideLoader = () => loader.classList.add('is-hidden');
        const showLoader = () => loader.classList.remove('is-hidden');
        videoEl.addEventListener('canplay', hideLoader);
        videoEl.addEventListener('playing', hideLoader);
        videoEl.addEventListener('waiting', showLoader);
      }

      // First time play: silently store full video in local browser Cache Storage in the background
      if (!isFromCache) {
        VideoLocalCache.cacheInBackground(parsed.src);
      }
    } else {
      playerSlot.innerHTML = `
        <div class="video-placeholder-stage">
          <img src="${getThumbUrl(item)}" alt="${item.title}" class="placeholder-bg-img">
          <div class="placeholder-content">
            <span class="placeholder-badge">16:9 VIDEO SLOT READY</span>
            <h4>${item.title}</h4>
            <p>Add your YouTube, Vimeo, Google Drive link, or local <code>.mp4</code> path inside <code>js/videos.js</code> (<code>id: "${item.id}"</code>) to play this video here.</p>
          </div>
        </div>`;
    }
  };

  // Delegate clicks & keyboard Enter/Space on any .video-card
  document.addEventListener('click', (e) => {
    const card = e.target.closest('.video-card');
    if (card) {
      openLightbox(card.dataset.videoId);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) {
      closeLightbox();
    }
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.classList.contains('video-card')) {
      e.preventDefault();
      openLightbox(document.activeElement.dataset.videoId);
    }
  });

  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeLightbox();
  });
}

/* ── SMART HOVER & IDLE BACKGROUND LOCAL CACHING ─ */
function warmVideoOnHover(videoId) {
  const item = VIDEO_PROJECTS.find(v => v.id === videoId);
  if (!item || !item.videoUrl) return;
  const parsed = parseVideoSource(item.videoUrl);
  if (parsed.type === 'video') {
    VideoLocalCache.cacheInBackground(parsed.src);
  }
}

function scheduleIdleVideoCaching() {
  // Respect user's Data Saver setting or slow 2G connections
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return;

  const runWarmup = async () => {
    const directVideos = VIDEO_PROJECTS
      .map(v => parseVideoSource(v.videoUrl))
      .filter(p => p.type === 'video')
      .map(p => p.src);

    // Cache videos sequentially in background so they don't compete for bandwidth
    for (const url of directVideos) {
      await VideoLocalCache.cacheInBackground(url);
    }
  };

  window.addEventListener('load', () => {
    setTimeout(() => {
      if ('requestIdleCallback' in window) {
        requestIdleCallback(() => runWarmup(), { timeout: 4000 });
      } else {
        runWarmup();
      }
    }, 2000);
  });
}

/* ── CURSOR HOVER RE-BIND FOR DYNAMIC CARDS ────── */
function bindCursorHover(container) {
  if (!container) return;
  container.querySelectorAll('.video-card, .filter-pill').forEach(el => {
    el.addEventListener('mouseenter', () => {
      document.body.classList.add('cursor-hover');
      if (el.dataset.videoId) warmVideoOnHover(el.dataset.videoId);
    });
    el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
  });
}

/* ── INIT ON DOM READY ─────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // 1. Homepage Featured Preview Grid (index.html)
  const homeGrid = document.getElementById('home-video-grid');
  if (homeGrid) {
    const featured = VIDEO_PROJECTS.filter(v => v.featured).slice(0, 3);
    if (featured.length <= 2) {
      homeGrid.classList.remove('video-grid--3col');
      homeGrid.classList.add('video-grid--2col');
    }
    homeGrid.innerHTML = featured.map((item, i) => createVideoCard(item, i)).join('');
    bindCursorHover(homeGrid);
  }

  // 2. Full Filterable Gallery (videos.html)
  const galleryGrid = document.getElementById('video-gallery-grid');
  const filterBar = document.getElementById('video-filter-bar');
  const countEl = document.getElementById('video-count');

  const renderGallery = (category = 'all') => {
    if (!galleryGrid) return;
    const filtered =
      category === 'all'
        ? VIDEO_PROJECTS
        : VIDEO_PROJECTS.filter(v => v.category === category);

    if (filtered.length === 0) {
      galleryGrid.innerHTML = `
        <div class="video-empty-state">
          <p>No videos in this category yet. Check back soon.</p>
        </div>`;
    } else {
      galleryGrid.innerHTML = filtered.map((item, i) => createVideoCard(item, i)).join('');
      bindCursorHover(galleryGrid);
    }

    if (countEl) {
      const label = filtered.length === 1 ? 'Video' : 'Videos';
      countEl.textContent = `${String(filtered.length).padStart(2, '0')} ${label}`;
    }
  };

  if (galleryGrid) {
    renderGallery('all');

    if (filterBar) {
      filterBar.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-pill');
        if (!btn) return;
        filterBar.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderGallery(btn.dataset.filter);
      });
    }
  }

  // 3. Lightbox Modal Player & Background Local Cache Warmup
  setupVideoLightbox();
  scheduleIdleVideoCaching();
});
