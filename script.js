const searchInput = document.querySelector("#search");
const genreSelect = document.querySelector("#genre");
const ownershipSelect = document.querySelector("#ownership");
const sortSelect = document.querySelector("#sort");
const grid = document.querySelector("#album-grid");
const emptyState = document.querySelector("#empty-state");
const errorState = document.querySelector("#error-state");
const resultsCount = document.querySelector("#results-count");
let albums = [];

function text(value) {
  return typeof value === "string" ? value : "";
}

function addText(parent, tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  parent.append(element);
  return element;
}

function createCard(album) {
  const card = document.createElement("article");
  card.className = "card";

  const cover = document.createElement("div");
  cover.className = "cover";
  const imageUrl = text(album.album_art).trim();
  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = `Cover art for ${text(album.album_title) || "untitled album"}`;
    image.loading = "lazy";
    image.addEventListener("error", () => {
      image.remove();
      addText(cover, "span", "", "Cover art unavailable");
    }, { once: true });
    cover.append(image);
  } else {
    addText(cover, "span", "", "No cover art");
  }

  const body = document.createElement("div");
  body.className = "card-body";
  addText(body, "p", "artist", text(album.album_artist) || "Unknown artist");
  addText(body, "h2", "album", text(album.album_title) || "Untitled album");

  const meta = document.createElement("div");
  meta.className = "meta";
  if (text(album.release_date)) addText(meta, "span", "", text(album.release_date));
  if (album.owned === true) addText(meta, "span", "owned", "Owned");
  const genres = Array.isArray(album.genres) ? album.genres : [];
  genres.forEach((genre) => addText(meta, "span", "tag", text(genre)));
  body.append(meta);
  card.append(cover, body);
  return card;
}

function render() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const genre = genreSelect.value;
  const ownership = ownershipSelect.value;
  const sort = sortSelect.value;

  const filtered = albums.filter((album) => {
    const genres = Array.isArray(album.genres) ? album.genres : [];
    const searchable = [
      text(album.album_artist), text(album.album_title), text(album.release_date), ...genres.map(text)
    ].join(" ").toLocaleLowerCase();
    return (!query || searchable.includes(query))
      && (!genre || genres.includes(genre))
      && (ownership === "all" || (ownership === "owned" ? album.owned === true : album.owned !== true));
  });

  const sortKey = sort.startsWith("date") ? "release_date" : sort === "title" ? "album_title" : "album_artist";
  const direction = sort === "date-old" || sort === "artist" || sort === "title" ? 1 : -1;
  filtered.sort((a, b) => {
    const left = text(a[sortKey]);
    const right = text(b[sortKey]);
    if (!left) return 1;
    if (!right) return -1;
    const leftSortValue = sort === "artist" ? left.replace(/^the /i, "") : left;
    const rightSortValue = sort === "artist" ? right.replace(/^the /i, "") : right;
    const primary = leftSortValue.localeCompare(rightSortValue, undefined, { numeric: true, sensitivity: "base" }) * direction;
    if (primary || sort.startsWith("date")) return primary;

    if (sort === "artist") {
      const leftDate = text(a.release_date);
      const rightDate = text(b.release_date);
      if (!leftDate) return rightDate ? 1 : 0;
      if (!rightDate) return -1;
      return leftDate.localeCompare(rightDate, undefined, { numeric: true, sensitivity: "base" });
    }

    const leftYear = Number(text(a.release_date).match(/\b\d{4}\b/)?.[0]);
    const rightYear = Number(text(b.release_date).match(/\b\d{4}\b/)?.[0]);
    if (Number.isNaN(leftYear)) return Number.isNaN(rightYear) ? 0 : 1;
    if (Number.isNaN(rightYear)) return -1;
    return leftYear - rightYear;
  });

  grid.replaceChildren(...filtered.map(createCard));
  resultsCount.textContent = `${filtered.length} ${filtered.length === 1 ? "album" : "albums"} shown`;
  emptyState.hidden = filtered.length !== 0;
}

async function loadAlbums() {
  try {
    const response = await fetch("./albums.json");
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("albums.json must contain a JSON array.");
    albums = data;

    const genres = [...new Set(albums.flatMap((album) =>
      Array.isArray(album.genres) ? album.genres.filter((value) => typeof value === "string") : []
    ))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
    genres.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      genreSelect.append(option);
    });

    document.querySelector("#total-count").textContent = String(albums.length);
    document.querySelector("#owned-count").textContent = String(albums.filter((album) => album.owned === true).length);
    document.querySelector("#genre-count").textContent = String(genres.length);
    render();
  } catch (error) {
    resultsCount.textContent = "Could not load albums";
    errorState.textContent = `Unable to load albums.json. Make sure it is in the same folder and served over HTTP(S). ${error.message}`;
    errorState.hidden = false;
  }
}

[searchInput, genreSelect, ownershipSelect, sortSelect].forEach((control) =>
  control.addEventListener(control === searchInput ? "input" : "change", render)
);
document.querySelector("#reset").addEventListener("click", () => {
  searchInput.value = "";
  genreSelect.value = "";
  ownershipSelect.value = "all";
  sortSelect.value = "artist";
  render();
  searchInput.focus();
});

loadAlbums();
