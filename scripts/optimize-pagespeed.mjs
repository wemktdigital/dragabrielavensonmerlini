/**
 * PageSpeed do espelho Elementor.
 * images: gera WebP do hero e do retrato.
 * html: roda no dist, depois do astro build.
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const DIST = path.join(ROOT, "dist");
const PSI = path.join(PUBLIC, "wp-content", "uploads", "psi");
const HERO_SRC = path.join(PUBLIC, "wp-content", "uploads", "2025", "12", "Firefly-202512041648511.png");
const AVATAR_SRC = path.join(PUBLIC, "wp-content", "uploads", "2025", "12", "avatar-venson.png");
const HERO_MOBILE = "/wp-content/uploads/psi/hero-mobile.webp";
const HERO_DESKTOP = "/wp-content/uploads/psi/hero-desktop.webp";
const AVATAR = "/wp-content/uploads/psi/avatar.webp";
const CRITICAL = /hello-biz\/assets\/css\/|elementor\/assets\/css\/frontend\.min\.css|widget-image\.min\.css|widget-nav-menu\.min\.css|widget-heading\.min\.css|widget-icon-list\.min\.css|widget-divider\.min\.css|uploads\/elementor\/css\/post-/;
const DELAY_CSS = /instagram-feed|block-library|we-google-reviews|swiper\.min\.css|e-swiper\.min\.css|widget-image-carousel|widget-google_maps|widget-social-icons|apple-webkit\.min\.css|widget-lottie|widget-loop-|google-fonts\/css\//;
const DELAY_SRC = /jquery|elementor\/assets\/js\/|elementor-pro\/assets\/|smartmenus|swiper|lottie|imagesloaded|googletagmanager\.com|googlesitekit|instagram-feed\/js\/|wp-includes\/js\/dist\/|we-link-title|goadopt|clarity\.ms|wp-embed/;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

async function writeImages() {
  fs.mkdirSync(PSI, { recursive: true });
  await sharp(HERO_SRC).rotate().resize({ width: 828, withoutEnlargement: true }).webp({ quality: 66 }).toFile(path.join(PSI, "hero-mobile.webp"));
  await sharp(HERO_SRC).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 68 }).toFile(path.join(PSI, "hero-desktop.webp"));
  await sharp(AVATAR_SRC).rotate().resize({ width: 400, withoutEnlargement: true }).webp({ quality: 72 }).toFile(path.join(PSI, "avatar.webp"));
  for (const name of ["hero-mobile.webp", "hero-desktop.webp", "avatar.webp"]) {
    const file = path.join(PSI, name);
    console.log(`${name} ${(fs.statSync(file).size / 1024).toFixed(1)} KB`);
  }
}

function latinFaces(css) {
  const faces = [];
  const re = /\/\*\s*latin\s*\*\/\s*(@font-face\s*\{[^}]+\})/gi;
  let match;
  while ((match = re.exec(css))) faces.push(match[1]);
  return faces.join("");
}

function readPublic(urlPath) {
  const file = path.join(PUBLIC, urlPath.split("?")[0].replace(/^\//, "").replace(/\//g, path.sep));
  if (!fs.existsSync(file)) return "";
  return fs.readFileSync(file, "utf8");
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}=(['"])(.*?)\\1`, "i"));
  return match ? match[2] : "";
}

function inlineCritical(html) {
  return html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel=(['"])stylesheet\1/i.test(tag)) return tag;
    const href = attr(tag, "href");
    if (!href || !CRITICAL.test(href)) return tag;
    let css = readPublic(href);
    if (!css) return tag;
    css = css.replace(/<\//g, "<\\/");
    return `<style data-we-inlined="${href.split("?")[0]}">${css}</style>`;
  });
}

function delayStyles(html) {
  return html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel=(['"])stylesheet\1/i.test(tag)) return tag;
    const href = attr(tag, "href");
    if (!href || !DELAY_CSS.test(href) || href.includes("google-fonts/css/")) return tag;
    if (/google-fonts\/css\//.test(href)) return tag;
    const id = attr(tag, "id");
    return `<link rel="stylesheet"${id ? ` id="${id}"` : ""} data-we-href="${href}" media="print">`;
  });
}

function collectFonts(html) {
  const faces = [];
  html.replace(/<link\b[^>]*>/gi, (tag) => {
    const href = attr(tag, "href");
    if (href && /google-fonts\/css\//.test(href)) faces.push(latinFaces(readPublic(href)));
    return tag;
  });
  return faces.join("");
}

function stripFontLinks(html) {
  return html.replace(/<link\b[^>]*google-fonts\/css\/[^>]*>\s*/gi, "");
}

const CRITICAL_CSS = `<style id="we-critical">
.elementor-invisible{visibility:visible!important;animation:none!important}
.elementor-menu-toggle:not(.elementor-active)+.elementor-nav-menu__container{display:none!important}
.elementor-menu-toggle.elementor-active+.elementor-nav-menu__container{display:block!important;max-height:none!important;overflow:visible!important;transform:none!important}
.elementor-element-35c96c85{position:relative}
.elementor-element-35c96c85>.we-lcp-picture{position:absolute;inset:0;z-index:0;display:block;width:100%;height:100%;margin:0}
.we-lcp{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:none!important;object-fit:cover;object-position:left top;aspect-ratio:auto}
.elementor-element-35c96c85::before{z-index:1}
.elementor-element-35c96c85>.e-con-inner{position:relative;z-index:2}
.elementor-location-single>.e-con.e-parent~.e-con.e-parent{content-visibility:auto;contain-intrinsic-size:auto 720px}
.we-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
</style>`;

const HERO_IMG = `<picture class="we-lcp-picture"><source media="(min-width: 768px)" srcset="${HERO_DESKTOP}" type="image/webp"><img class="we-lcp" alt="" src="${HERO_MOBILE}" fetchpriority="high" decoding="sync"></picture>`;

const PRELOAD = `<link rel="preload" as="image" href="${HERO_MOBILE}" type="image/webp" fetchpriority="high">
<link rel="preload" as="image" href="${HERO_DESKTOP}" type="image/webp" fetchpriority="high" media="(min-width: 768px)">`;

const RUNTIME = `<script id="we-psi-runtime">
(function(){
  function armCss(){
    var links=document.querySelectorAll("link[data-we-href]");
    for(var i=0;i<links.length;i++){
      if(!links[i].getAttribute("href")){
        links[i].media="all";
        links[i].setAttribute("href", links[i].getAttribute("data-we-href"));
      }
    }
  }
  var hero=document.querySelector("img.we-lcp");
  if(!hero){armCss();}
  else if(hero.complete&&hero.naturalWidth){armCss();}
  else{hero.addEventListener("load",armCss);hero.addEventListener("error",armCss);}
  var maps=document.querySelectorAll("iframe[data-we-map]");
  if(maps.length&&"IntersectionObserver" in window){
    var mo=new IntersectionObserver(function(entries){
      for(var i=0;i<entries.length;i++){
        if(!entries[i].isIntersecting) continue;
        var frame=entries[i].target;
        if(!frame.getAttribute("src")) frame.setAttribute("src", frame.getAttribute("data-we-map"));
        mo.unobserve(frame);
      }
    },{rootMargin:"200px 0px"});
    for(var m=0;m<maps.length;m++) mo.observe(maps[m]);
  }
  document.addEventListener("click",function(e){
    var btn=e.target.closest&&e.target.closest(".elementor-menu-toggle");
    if(!btn) return;
    var open=btn.classList.toggle("elementor-active");
    btn.setAttribute("aria-expanded", open?"true":"false");
    var dd=btn.nextElementSibling;
    if(dd&&dd.classList.contains("elementor-nav-menu__container")) dd.setAttribute("aria-hidden", open?"false":"true");
  }, true);
  var started=false;
  function start(){
    if(started) return;
    started=true;
    var nodes=Array.prototype.slice.call(document.querySelectorAll("script[data-we-src],script[type='text/we-delay']"));
    var i=0;
    function next(){
      if(i>=nodes.length) return;
      var el=nodes[i++];
      if(!el||!el.parentNode){ next(); return; }
      var s=document.createElement("script");
      if(el.id) s.id=el.id;
      var src=el.getAttribute("data-we-src");
      el.parentNode.removeChild(el);
      if(src){ s.src=src; s.async=false; s.onload=s.onerror=next; document.body.appendChild(s); }
      else { s.text=el.textContent; document.body.appendChild(s); next(); }
    }
    next();
  }
  var ev=["pointerdown","keydown","touchstart","scroll"];
  function onInteract(){
    start();
    for(var k=0;k<ev.length;k++) window.removeEventListener(ev[k], onInteract, true);
  }
  for(var k=0;k<ev.length;k++) window.addEventListener(ev[k], onInteract, {capture:true, passive:true});
})();
</script>`;

function delayScripts(html, isThanks) {
  html = html.replace(/<script\b([^>]*?)\bsrc=(['"])(.*?)\2([^>]*)>\s*<\/script>/gi, (full, before, q, src, after) => {
    if (isThanks && /googletagmanager\.com/i.test(src)) return full;
    if (!DELAY_SRC.test(src)) return full;
    return `<script${before} data-we-src=${q}${src}${q}${after}></script>`;
  });
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs, body) => {
    if (/src=|data-we-src=|application\/ld\+json|we-psi-runtime|text\/we-delay/i.test(attrs)) return full;
    const id = attr(`<script${attrs}>`, "id");
    const gtm = /googletagmanager\.com\/gtm\.js|function gtag\(/.test(body);
    if (gtm && isThanks) return full;
    if (!gtm && id !== "wp-i18n-js-after") return full;
    return `<script${attrs} type="text/we-delay">${body}</script>`;
  });
  return html;
}

function optimizeHtml(html, file) {
  if (html.includes('id="we-psi-runtime"')) return html;
  const rel = file.replace(/\\/g, "/");
  const thanks = /obrigado/.test(rel);
  html = html.replace(/<style id=["']global-styles-inline-css["']>[\s\S]*?<\/style>\s*/i, "");
  html = html.replace(/<style id=["']wp-emoji-styles-inline-css["']>[\s\S]*?<\/style>\s*/i, "");
  html = html.replace(/<style id=["']wp-img-auto-sizes-contain-inline-css["']>[\s\S]*?<\/style>\s*/i, "");
  html = html.replace(/<script type=["']speculationrules["']>[\s\S]*?<\/script>\s*/i, "");
  html = html.replace(/<link rel=['"]dns-prefetch['"][^>]*>\s*/i, "");
  const fonts = collectFonts(html);
  html = stripFontLinks(html);
  html = inlineCritical(html);
  html = delayStyles(html);
  html = html.replace(/url\(\s*["']?\/wp-content\/uploads\/2025\/12\/Firefly-202512041648511\.png["']?\s*\)/g, "none");
  const hasHero = html.includes("elementor-element-35c96c85");
  if (hasHero) {
    html = html.replace(
      /(<div\b[^>]*class=["'][^"']*\belementor-element-35c96c85\b[^"']*["'][^>]*)(>)/,
      (full, start, end) => {
        if (start.includes("e-no-lazyload")) return full;
        const tagged = start.replace(/class=(['"])/, "class=$1e-no-lazyload ");
        return `${tagged}${end}${HERO_IMG}`;
      }
    );
  }
  html = html.replaceAll("/wp-content/uploads/2025/12/avatar-venson.png", AVATAR);
  html = html.replaceAll("/wp-content/uploads/2025/12/avatar-venson-300x300.png", AVATAR);
  html = html.replaceAll("/wp-content/uploads/2025/12/avatar-venson-150x150.png", AVATAR);
  html = html.replace(/<img\b[^>]*Dra-Gabriela-Venson\.png[^>]*>/gi, (tag) => {
    let next = tag.replace(/fetchpriority=(['"])high\1/i, 'fetchpriority="low"');
    if (!/decoding=/i.test(next)) next = next.replace(/<img/i, '<img decoding="async"');
    if (!/fetchpriority=/i.test(next)) next = next.replace(/<img/i, '<img fetchpriority="low"');
    if (/alt=(['"])\1/i.test(next)) next = next.replace(/alt=(['"])\1/i, 'alt="Dra. Gabriela Venson Merlini"');
    return next;
  });
  html = html.replace(/<img\b[^>]*\/psi\/avatar\.webp[^>]*>/gi, (tag) => {
    let next = tag;
    if (!/decoding=/i.test(next)) next = next.replace(/<img/i, '<img decoding="async"');
    if (!/fetchpriority=/i.test(next)) next = next.replace(/<img/i, '<img fetchpriority="low"');
    if (/alt=(['"])\1/i.test(next)) next = next.replace(/alt=(['"])\1/i, 'alt="Dra. Gabriela Venson Merlini"');
    return next;
  });
  html = html.replace(/(<iframe\b[^>]*?)\s+src=(['"])(https?:\/\/maps\.google\.com\/[^'"]+)\2/gi, '$1 data-we-map=$2$3$2');
  html = html.replace(/<div\b[^>]*elementor-loop-container[^>]*>/gi, (tag) => tag.replace(/\srole=(['"])list\1/i, ""));
  html = html.replace(/<a\b[^>]*\be-lottie__container__link\b[^>]*>/gi, (tag) => {
    if (/aria-label=/i.test(tag)) return tag;
    return tag.replace(/>$/, ' aria-label="WhatsApp"><span class="we-sr">WhatsApp</span>');
  });
  html = delayScripts(html, thanks);
  const headBits = `${hasHero ? PRELOAD + "\n" : ""}${CRITICAL_CSS}\n${fonts ? `<style id="we-fonts">${fonts}</style>\n` : ""}`;
  if (/<meta name=["']viewport["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta name=["']viewport["'][^>]*>/i, (tag) => `${tag}\n${headBits}`);
  } else {
    html = html.replace(/<meta charset=["']UTF-8["']>/i, (tag) => `${tag}\n${headBits}`);
  }
  if (!/role=["']main["']/i.test(html) && !/<main\b/i.test(html)) {
    html = html.replace(/(<div\b[^>]*class=["'][^"']*elementor-location-single[^"']*["'])/, '$1 role="main"');
  }
  html = html.replace(/<\/body>/i, `${RUNTIME}\n</body>`);
  return html;
}

function optimizeDist() {
  const files = walk(DIST);
  let count = 0;
  for (const file of files) {
    const original = fs.readFileSync(file, "utf8");
    const next = optimizeHtml(original, file);
    if (next !== original) {
      fs.writeFileSync(file, next);
      count++;
    }
  }
  console.log(`html ${count}/${files.length}`);
}

const mode = process.argv[2];
if (mode === "images") {
  await writeImages();
} else if (mode === "html") {
  optimizeDist();
} else {
  console.error("uso: node scripts/optimize-pagespeed.mjs images|html");
  process.exit(1);
}
