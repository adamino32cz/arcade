(function () {
  const cabinets = Array.from(document.querySelectorAll(".cabinet"));
  const toast = document.getElementById("toast");
  let index = 1;
  let toastTimer = 0;

  function setOn(i) {
    index = (i + cabinets.length) % cabinets.length;
    cabinets.forEach((el, n) => el.classList.toggle("is-on", n === index));
    cabinets[index].focus({ preventScroll: true });
  }

  function showSoon() {
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
  }

  function launch(el) {
    if (!el) return;
    if (el.classList.contains("soon")) {
      showSoon();
      return;
    }
    const href = el.getAttribute("href");
    if (href) window.location.href = href;
  }

  cabinets.forEach((el, i) => {
    el.setAttribute("tabindex", el.tagName === "A" ? "0" : "0");
    el.addEventListener("mouseenter", () => setOn(i));
    el.addEventListener("focus", () => { index = i; setOn(i); });
    if (el.classList.contains("soon")) {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        showSoon();
      });
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      setOn(index + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      setOn(index - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      launch(cabinets[index]);
    } else if (e.key === "1" || e.key === "2" || e.key === "3") {
      const i = Number(e.key) - 1;
      setOn(i);
      launch(cabinets[i]);
    }
  });

  setOn(1);
})();
