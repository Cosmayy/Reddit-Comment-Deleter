document.querySelectorAll("button").forEach(b => b.onclick = async () => {
  await browser.tabs.create({ url: "https://old.reddit.com/#" + b.dataset.p });
  window.close();
});
