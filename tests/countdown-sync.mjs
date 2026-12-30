// Wait until the countdown before a song has finished and the song itself starts.
// Also returns when the song clock moves (for compatibility with older checks).
export async function waitForCountdown(page, timeout = 15000) {
  await page.waitForFunction(
    () => {
      const cd = document.querySelector("[data-testid=song-countdown]");
      if (cd) return cd.getAttribute("data-phase") === "go";
      const s = document.querySelector('[role="slider"]');
      const f = s ? [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
      return !!f && parseFloat(f.style.width) > 0;
    },
    null,
    { timeout, polling: "raf" }
  );
}
