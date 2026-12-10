(() => {
  const systems = window.CAMPUS_SYSTEMS;
  const colors = ["#76dfde", "#f0bb77", "#a9a1ed", "#91c59a", "#e997a6"];
  const directory = document.querySelector("#directory");
  const filters = document.querySelector("#filters");
  const query = document.querySelector("#query");
  const results = document.querySelector("#results");
  const status = document.querySelector("#status");
  let selected = -1;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function link(url, title, className) {
    const node = element("a", className, title);
    node.href = url;
    return node;
  }
  function dot() { return element("span", "dot"); }
  function card(repo) {
    const article = element("article", "card");
    article.append(element("h4", "", repo.name), element("p", "", repo.description));
    const actions = element("div", "actions");
    if (repo.url) actions.append(link(repo.url, repo.label + " ↗"));
    actions.append(link("https://github.com/FutureReadyCampus/" + repo.name, repo.private ? "GitHub · private ↗" : "GitHub ↗", "source"));
    article.append(actions);
    return article;
  }
  function render() {
    results.replaceChildren();
    const needle = query.value.trim().toLowerCase();
    let count = 0;
    systems.forEach((system, i) => {
      if (selected !== -1 && selected !== i) return;
      const matches = system.repos.filter(repo =>
        [repo.name, repo.description, system.name].join(" ").toLowerCase().includes(needle)
      );
      if (!matches.length) return;
      count += matches.length;
      const area = element("section", "system");
      area.style.setProperty("--color", colors[i]);
      const heading = element("div", "section-heading");
      heading.append(dot(), element("h3", "", system.name), element("span", "sys-count", String(matches.length)));
      const cards = element("div", "cards");
      cards.append(...matches.map(card));
      area.append(heading, element("p", "", system.description), cards);
      results.append(area);
    });
    status.textContent = count + (count === 1 ? " repository" : " repositories");
    if (!count) results.append(element("p", "empty", "No matching repositories. Try another name or system."));
    [...filters.children].forEach((button, i) => button.setAttribute("aria-pressed", String(i - 1 === selected)));
  }
  function select(index) {
    selected = index;
    query.value = "";
    orbit.select(index);
    render();
  }
  const orbit = window.mountCampusOrbit(document.querySelector("#orbit"), systems, index => {
    select(index);
    filters.children[index + 1].focus({preventScroll:true});
    directory.scrollIntoView({block:"start"});
  });
  const all = systems.reduce((sum, system) => sum + system.repos.length, 0);
  ["All · " + all, ...systems.map(system => system.name)].forEach((name, i) => {
    const button = element("button");
    button.type = "button";
    if (i) {
      button.style.setProperty("--color", colors[i-1]);
      button.append(dot());
    }
    button.append(name);
    button.addEventListener("click", () => select(i - 1));
    filters.append(button);
  });
  query.addEventListener("input", render);
  render();
})();
