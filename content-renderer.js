async function loadContent() {
  const response = await fetch("content.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load content.json");
  return response.json();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function toParagraphs(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (!value) return [];
  return String(value)
    .split(/\n{2,}/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function renderTextBlock(parent, title, paragraphs) {
  const article = el("article", "page-item");
  article.append(el("h2", "", title));
  paragraphs.forEach((text) => article.append(el("p", "", text)));
  parent.append(article);
}

function renderListBlock(parent, title, items) {
  const article = el("article", "page-item");
  article.append(el("h2", "", title));
  items.forEach((item) => {
    const p = el("p");
    p.innerHTML = `<strong>${item.title}</strong>${item.meta ? ` — ${item.meta}` : ""}`;
    article.append(p);
  });
  parent.append(article);
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-") || "work";
}

function buildWorks(content) {
  return content.projects.map((project, index) => ({
    ...project,
    id: project.id || slugify(project.title),
    title: project.title,
    year: project.year,
    medium: project.medium,
    description: project.description,
    presentations: project.presentations || [],
    image: project.image || "assets/profile-zhitao-lin.png",
    index
  }));
}

function renderAbout(content) {
  const root = document.querySelector("[data-content='about']");
  if (!root) return;
  root.innerHTML = "";
  const photo = el("figure", "about-photo");
  const img = el("img");
  img.src = "assets/profile-zhitao-lin.png";
  img.alt = "Zhitao Lin";
  photo.append(img);
  const { roles, biography, contact, upcoming, name } = content.about;
  const copy = el("div", "bio");
  copy.append(el("p", "eyebrow", roles), el("h1", "", name));
  biography.forEach(text => copy.append(el("p", "bio-text", text)));
  const socials = el("figcaption", "artist-socials");
  for (const network of ["Instagram", "Facebook"]) {
    const url = contact[network.toLowerCase()];
    if (!url?.startsWith("https://")) continue;
    const link = el("a", "social-link", network);
    const arrow = el("span", "", "↗");
    arrow.setAttribute("aria-hidden", "true");
    link.append(arrow);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    socials.append(link);
  }
  photo.append(socials);
  root.append(photo, copy);
  if (upcoming) {
    const event = el("aside", "commission");
    event.append(el("span", "eyebrow", upcoming.date),
      el("h2", "", upcoming.venue), el("p", "", upcoming.credit));
    copy.append(event);
  }
}

function externalLink(label, url) {
  const link = el("a", "text-link", label + " ↗");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderWorks(content) {
  const root = document.querySelector("[data-content='projects']");
  if (!root) return;
  const works = buildWorks(content);
  if (!works.length) return;
  const params = new URLSearchParams(location.search);
  const selected = params.get("work") || params.get("id");
  const list = el("div", "work-index");
  const stage = el("div", "work-stage");
  const preview = el("a", "work-preview");
  const caption = el("div", "work-caption");
  const description = el("div", "preview-description");
  const controls = el("div", "work-arrows");
  let current = -1;

  function select(index) {
    if (current === index) return;
    current = index;
    const work = works[index];
    Array.from(list.children).forEach((link, i) => {
      link.classList.toggle("active", i === index);
      preview.children[i].classList.toggle("active", i === index);
    });
    preview.href = list.children[index].href;
    preview.setAttribute("aria-label", "Open " + work.title);
    description.textContent = work.form || work.medium;
    if (work.watch) description.append(externalLink(work.watchLabel, work.watch));
  }

  works.forEach((work, i) => {
    const link = el("a", "work-item");
    link.href = `work-detail.html?v=20261213-15&id=${encodeURIComponent(work.id)}`;
    link.append(el("span", "", work.title), el("small", "", work.year));
    link.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse") select(i);
    });
    link.addEventListener("focus", () => select(i));
    list.append(link);
    const image = el("img");
    image.src = work.image;
    image.alt = "";
    preview.append(image);
  });

  for (const direction of [-1, 1]) {
    const button = el("button", "", direction < 0 ? "←" : "→");
    button.type = "button";
    button.setAttribute("aria-label", direction < 0 ? "Previous work" : "Next work");
    button.onclick = () => select((current + direction + works.length) % works.length);
    controls.append(button);
  }
  caption.append(description, controls);
  stage.append(preview, caption);
  root.replaceChildren(list, stage);
  select(Math.max(0, works.findIndex(work => work.id === selected)));
}

function renderWorkDetail(content) {
  const root = document.querySelector("[data-content='work-detail']");
  if (!root) return;
  const works = buildWorks(content);
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id") || works[0]?.id;
  const work = works.find((entry) => entry.id === id);
  if (!work) {
    location.replace("works.html?v=20261213-15");
    return;
  }

  document.title = `${work.title} | Zhitao Lin`;
  root.innerHTML = "";

  const back = el("a", "detail-back", "← Back");
  back.href = `works.html?v=20261213-15&work=${encodeURIComponent(work.id)}`;
  root.append(back);

  const hero = el("figure", "detail-hero");
  const img = el("img");
  img.src = work.image;
  img.alt = work.title;
  hero.append(img);
  root.append(hero);

  const header = el("section", "detail-header");
  header.innerHTML = `
    <h1>${work.title}</h1>
    <i></i>
    <dl>
      <div><dt>Year</dt><dd>${work.year || ""}</dd></div>
      <div><dt>Medium</dt><dd>${work.medium || ""}</dd></div>
    </dl>
  `;
  if (work.watch) header.append(externalLink(work.watchLabel, work.watch));
  root.append(header);

  const body = el("section", "detail-body");
  const text = el("div", "detail-text");
  const description = toParagraphs(work.description);
  description.forEach((paragraph) => text.append(el("p", "", paragraph)));
  if (work.recognition?.length) {
    const list = el("div", "detail-presentations");
    list.append(el("h2", "", "Recognition"));
    work.recognition.forEach((line) => list.append(el("p", "", line)));
    text.append(list);
  }
  if (work.presentations?.length) {
    const list = el("div", "detail-presentations");
    list.append(el("h2", "", "Selected Presentations"));
    work.presentations.forEach((line) => list.append(el("p", "", line)));
    if (work.sources?.length) {
      const links = el("div", "presentation-links");
      work.sources.forEach(source => links.append(externalLink(source.label, source.url)));
      list.append(links);
    }
    text.append(list);
  }
  if (work.photoCredit?.length) {
    const list = el("div", "detail-presentations");
    list.append(el("h2", "", "Photo Credit"));
    work.photoCredit.forEach((line) => list.append(el("p", "", line)));
    text.append(list);
  }
  const technical = el("aside", "detail-technical");
  if (work.credits?.length) {
    technical.append(el("h2", "", "Credits"));
    work.credits.forEach((line) => technical.append(el("p", "", line)));
  }
  body.append(text, technical);
  root.append(body);
}

function renderCompositions(content) {
  const root = document.querySelector("[data-content='compositions']");
  if (!root) return;
  root.innerHTML = "";
  let count = 0;
  content.compositions.forEach((group) => {
    const article = el("article", "composition-group");
    const heading = el("h2", "", group.category);
    heading.dataset.count = String(group.items.length);
    article.append(heading);
    group.items.forEach((item) => {
      count += 1;
      const row = el("div", "composition-row");
      const title = el("div", "composition-title");
      title.append(el("strong", "", item.title));
      if (item.format) title.append(el("em", "", item.format));

      const facts = el("div", "composition-facts");
      if (item.facts?.length) {
        for (const { label, value } of item.facts) {
          if (label === "Location") continue;
          if (label === "Conductor / Performer" && value.includes(" · ")) {
            const [conductor, ensemble] = value.split(" · ");
            facts.append(el("p", "", ensemble), el("p", "", conductor + ", conductor"));
          } else if (label === "Award") {
            facts.append(el("p", "distinction", value));
          } else {
            facts.append(el("p", "", label === "Libretto" ? "Text by " + value : value));
          }
        }
      } else {
        facts.append(el("p", "", item.description || ""));
      }

      if (item.watch) facts.append(externalLink("Watch performance", item.watch));
      row.append(el("span", "composition-year", item.year || ""), title, facts);
      article.append(row);
    });
    root.append(article);
  });
  const stats = el("div", "composition-stats");
  stats.innerHTML = `<strong>${count}</strong><span>selected compositions</span>`;
  root.append(stats);
}

function renderResearch(content) {
  const headline = document.querySelector("[data-content='research-headline']");
  const paragraphs = document.querySelector("[data-content='research-paragraphs']");
  if (!headline || !paragraphs) return;
  headline.textContent = content.research.headline;
  content.research.paragraphs.forEach(text => paragraphs.append(el("p", "", text)));
}

loadContent()
  .then((content) => {
    renderAbout(content);
    renderWorks(content);
    renderWorkDetail(content);
    renderCompositions(content);
    renderResearch(content);
  })
  .catch((error) => {
    console.error(error);
  });
