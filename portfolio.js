/* Small enhancements only. The links, images and case studies also work without scripts. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  document.documentElement.classList.add('enhanced');

  // The narrow layout opens the same navigation inline.
  const mast = $('.mast');
  const menu = $('.menu-btn');
  const openMenu = open => {
    mast.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  // Don't reopen a stale menu when rotating back to a narrow layout.
  const narrow = window.matchMedia('(max-width: 550px)');
  narrow.addEventListener('change', () => openMenu(false));
  menu.addEventListener('click', () => {
    const open = !mast.classList.contains('is-open');
    openMenu(open);
    if (open) $('.nav a').focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) openMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mast.classList.contains('is-open')) {
      openMenu(false);
      menu.focus();
    }
  });
  mast.addEventListener('focusout', event => {
    if (event.relatedTarget && !mast.contains(event.relatedTarget)) openMenu(false);
  });

  // Preserve the chosen layout for the current visit, including when opened from disk.
  const projects = $('#projects');
  if (projects) {
    const switches = all('.view-controls button');
    const changeLayout = value => {
      const layout = value === 'list' ? 'list' : 'grid';
      projects.dataset.layout = layout;
      switches.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.layout === layout)));
    };
    try { changeLayout(sessionStorage.getItem('jh-layout')); } catch {}
    switches.forEach(btn => btn.addEventListener('click', () => {
      changeLayout(btn.dataset.layout);
      try { sessionStorage.setItem('jh-layout', btn.dataset.layout); } catch {}
    }));
  }

  // The picture element starts the animation unless reduced motion is requested.
  // Toggle its source so the stop control also works with responsive stills.
  all('.playback').forEach(button => {
    const source = $('.animation source',button.closest('.reel'));
    const preference = window.matchMedia(source.media);
    const setPlaying = playing => {
      source.media = playing ? 'all' : 'not all';
      button.classList.toggle('playing',playing);
      $('span',button).textContent = playing ? 'Stop preview' : 'Play preview';
    };
    setPlaying(preference.matches);
    button.hidden = false;
    button.addEventListener('click',() => setPlaying(!button.classList.contains('playing')));
    preference.addEventListener('change',event => setPlaying(event.matches));
  });

  // One button covers the address, icon and hint. With scripts off the email
  // remains ordinary text, without a non-functional copy control.
  const copy = $('.address .copy');
  if (copy) {
    const email = $('.email-text');
    const hint = $('.copy-hint',copy);
    const status = $('.copy-status');
    const prompt = window.matchMedia('(pointer: coarse)').matches ? 'Tap to copy' : 'Click to copy';
    let reset;
    copy.prepend(email);
    hint.textContent = prompt;
    copy.hidden = false;
    const copyAddress = async () => {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(email.textContent);
          return true;
        } catch { /* Some browsers restrict clipboard access on local pages. */ }
      }
      // Leave only the address selected if automatic copying is blocked.
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        if (document.execCommand('copy')) {
          selection.removeAllRanges();
          return true;
        }
      } catch { /* The visitor can still use the system Copy command. */ }
      return false;
    };
    copy.addEventListener('click',async () => {
      const copied = await copyAddress();
      window.clearTimeout(reset);
      copy.classList.toggle('is-copied',copied);
      hint.textContent = copied ? 'Email copied' : 'Address selected. Copy it manually.';
      status.textContent = hint.textContent;
      reset = window.setTimeout(() => {
        copy.classList.remove('is-copied');
        hint.textContent = prompt;
        status.textContent = '';
      },copied ? 2600 : 6000);
    });
  }

  const dialog = $('#viewer');
  if (!dialog || !dialog.showModal) return;
  const viewport = $('.viewport',dialog);
  const picture = new Image();
  const label = $('.current',dialog);
  const zoom = $('.zoom',dialog);
  let gallery = [], index = 0, opener = null, touch;
  const setZoom = (on, x = 0.5, y) => {
    if (on && (!picture.complete || !picture.naturalWidth)) return;
    if (on) {
      const tall = picture.naturalHeight > 2.6 * picture.naturalWidth;
      const fit = picture.clientWidth;
      const width = tall ? Math.max(fit * 1.1, Math.min(picture.naturalWidth, 1060)) :
        Math.min(fit * 2.5, Math.max(fit * 1.55, picture.naturalWidth));
      const px = Math.round(width) + 'px';
      viewport.style.setProperty('--zoom-width', tall ? 'min(100%, ' + px + ')' : px);
      if (y === undefined) y = tall ? 0 : 0.5;
    } else {
      viewport.style.removeProperty('--zoom-width');
    }
    viewport.classList.toggle('detailed', on);
    $('span', zoom).textContent = on ? 'Fit image' : 'Zoom in';
    zoom.setAttribute('aria-pressed', String(on));
    viewport.scrollTop = on ? picture.clientHeight * y - viewport.clientHeight / 2 : 0;
    viewport.scrollLeft = on ? picture.clientWidth * x - viewport.clientWidth / 2 : 0;
  };
  const toggleZoom = event => {
    const on = !viewport.classList.contains('detailed');
    if (event.target === picture && picture.clientWidth && picture.clientHeight) {
      setZoom(on, event.offsetX / picture.clientWidth, event.offsetY / picture.clientHeight);
    } else {
      setZoom(on);
    }
  };
  // A pixel width chosen in landscape can be smaller than the portrait fit.
  window.matchMedia('(orientation: portrait)').addEventListener('change', () => {
    if (dialog.open) setZoom(false);
  });
  picture.addEventListener('load', () => { zoom.disabled = false; });
  picture.addEventListener('error', () => {
    if (dialog.open) label.textContent = 'The image could not load. Try the next image or close the viewer.';
  });
  const show = n => {
    index = (n + gallery.length) % gallery.length;
    const link = gallery[index];
    const text = $('img',link).alt;
    const same = picture.src === link.href && picture.complete && picture.naturalWidth;
    zoom.disabled = !same;
    picture.alt = text;
    if (!same) picture.src = link.href;
    if (!picture.isConnected) viewport.append(picture);
    label.textContent = text;
    $('.position',dialog).textContent = (index + 1) + ' / ' + gallery.length;
    $('.prev',dialog).hidden = $('.next',dialog).hidden = gallery.length < 2;
    setZoom(false);
  };
  all('[data-view]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.button > 0) return;
    event.preventDefault();
    opener = link;
    const context = link.closest('details') || document;
    gallery = all('[data-view]',context).filter(item => item.closest('details') === link.closest('details'));
    dialog.showModal();
    show(gallery.indexOf(link));
  }));
  $('.close',dialog).addEventListener('click', () => dialog.close());
  $('.prev',dialog).addEventListener('click', () => show(index-1));
  $('.next',dialog).addEventListener('click', () => show(index+1));
  zoom.addEventListener('click',toggleZoom);
  picture.addEventListener('click',toggleZoom);
  viewport.addEventListener('click',event => { if (event.target === viewport) dialog.close(); });
  dialog.addEventListener('close',() => {
    if (dialog.open) return;
    picture.remove();
    picture.removeAttribute('src');
    touch = null;
    if (opener) opener.focus({preventScroll:true});
  });
  dialog.addEventListener('keydown',event => {
    if (event.key==='ArrowRight'||event.key==='ArrowLeft') {
      if (viewport.classList.contains('detailed') && event.target===viewport) return;
      event.preventDefault();
      show(index+(event.key==='ArrowRight'?1:-1));
    }
  });
  viewport.addEventListener('touchstart',event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  },{passive:true});
  viewport.addEventListener('touchcancel', () => { touch = null; }, {passive:true});
  viewport.addEventListener('touchend',event => {
    if (!touch || viewport.classList.contains('detailed') || event.touches.length) {
      touch = null;
      return;
    }
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      if (event.cancelable) event.preventDefault();
      show(index+(dx<0 ? 1 : -1));
    }
    touch=null;
  },{passive:false});
})();
