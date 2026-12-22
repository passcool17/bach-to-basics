import { FR, FR_PATTERNS } from "./fr";

export type Lang = "en" | "fr";
const KEY = "piano-hero-lang";

/** French by default (Pascal reads French); "?lang=en" or the FR/EN button switches. */
export function currentLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "fr") {
      localStorage.setItem(KEY, q);
      return q;
    }
    return localStorage.getItem(KEY) === "en" ? "en" : "fr";
  } catch {
    return "fr";
  }
}

function translate(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  if (FR[t] !== undefined) return text.replace(t, FR[t]);
  for (const [re, fn] of FR_PATTERNS) {
    const m = t.match(re);
    if (m) return text.replace(t, fn(m));
  }
  return null;
}

const ATTRS = ["title", "aria-label", "placeholder"];
const originals = new WeakMap<Node, string>();
const attrOriginals = new WeakMap<Element, Record<string, string>>();

function doText(node: Text) {
  const cur = node.nodeValue ?? "";
  const saved = originals.get(node);
  // If React wrote new text, remember it as the English original
  const src = saved !== undefined && translate(saved) === cur ? saved : cur;
  const tr = translate(src);
  if (tr !== null && tr !== cur) {
    originals.set(node, src);
    node.nodeValue = tr;
  }
}

function doAttrs(el: Element) {
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (cur === null) continue;
    const store = attrOriginals.get(el) ?? {};
    const saved = store[a];
    const src = saved !== undefined && translate(saved) === cur ? saved : cur;
    const tr = translate(src);
    if (tr !== null && tr !== cur) {
      store[a] = src;
      attrOriginals.set(el, store);
      el.setAttribute(a, tr);
    }
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return doText(root as Text);
  if (!(root instanceof Element) && root !== document.body) return;
  if (root instanceof Element) doAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    if (n.nodeType === Node.TEXT_NODE) doText(n as Text);
    else doAttrs(n as Element);
  }
}

export function startFrenchUI() {
  const lang = currentLang();
  document.documentElement.lang = lang;
  addLangButton(lang);
  if (lang !== "fr") return;
  walk(document.body);
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") doText(m.target as Text);
      else if (m.type === "attributes") doAttrs(m.target as Element);
      else m.addedNodes.forEach((n) => walk(n));
    }
  });
  mo.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
}

function addLangButton(lang: Lang) {
  const b = document.createElement("button");
  b.id = "piano-hero-lang";
  b.textContent = lang === "fr" ? "EN" : "FR";
  b.title = lang === "fr" ? "Switch to English" : "Passer en français";
  b.setAttribute("aria-label", b.title);
  // Placed in the top bar's right group (next to the settings gear) so it never
  // sits on the C2 key label or the transport bar. Falls back to the body until
  // the header exists.
  Object.assign(b.style, {
    height: "26px",
    minWidth: "30px",
    padding: "0 6px",
    flexShrink: "0",
    borderRadius: "6px",
    border: "1px solid var(--color-border)",
    background: "var(--color-surface-2)",
    color: "var(--color-text-muted)",
    fontSize: "11px",
    fontWeight: "800",
    fontFamily: "inherit",
    cursor: "pointer",
  } as CSSStyleDeclaration);
  // The button stays a child of <body> (React would drop a foreign node from the
  // header on re-render) and is pinned over an empty slot the header reserves.
  b.style.position = "fixed";
  b.style.zIndex = "40";
  const place = () => {
    const slot = document.querySelector("[data-lang-slot]");
    const header = slot?.closest("header");
    const r = slot?.getBoundingClientRect();
    const hidden =
      !slot || !r || r.width === 0 || (header && getComputedStyle(header).display === "none");
    if (hidden || !r) {
      b.style.visibility = "hidden";
      b.style.pointerEvents = "none";
      return;
    }
    b.style.visibility = "visible";
    b.style.pointerEvents = "auto";
    b.style.left = r.left + (r.width - b.offsetWidth) / 2 + "px";
    b.style.top = r.top + (r.height - b.offsetHeight) / 2 + "px";
  };
  // Toggle FR <-> EN: remember the choice and reload with ?lang= so every
  // label (React state included) is rebuilt in the chosen language.
  if (!b.dataset.wired) {
    b.dataset.wired = "1";
    b.addEventListener("click", () => {
      const next: Lang = currentLang() === "fr" ? "en" : "fr";
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* ignore */
      }
      const url = new URL(location.href);
      url.searchParams.set("lang", next);
      location.assign(url.toString());
    });
  }
  if (!b.isConnected) document.body.appendChild(b);
  place();
  requestAnimationFrame(place);
  window.addEventListener("resize", place);
  // Header hidden/shown (full screen mode) or slot moved: follow it
  new MutationObserver(place).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["style", "class"],
  });
}
