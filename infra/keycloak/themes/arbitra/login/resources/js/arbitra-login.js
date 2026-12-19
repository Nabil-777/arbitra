(function () {
  function readCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }

  function currentTheme() {
    var attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("arbitra-theme", theme);
      document.cookie = "arbitra-theme=" + theme + "; path=/; max-age=31536000; SameSite=Lax";
    } catch (e) {}
    updateToggleIcon();
  }

  function updateToggleIcon() {
    var btn = document.getElementById("arb-theme-toggle");
    if (!btn) return;
    var isDark = currentTheme() === "dark";
    var sun = btn.querySelector("[data-icon='sun']");
    var moon = btn.querySelector("[data-icon='moon']");
    if (sun && moon) {
      sun.style.display = isDark ? "block" : "none";
      moon.style.display = isDark ? "none" : "block";
    }
    var lightLbl = btn.getAttribute("data-label-light") || "Light theme";
    var darkLbl = btn.getAttribute("data-label-dark") || "Dark theme";
    btn.setAttribute("aria-label", isDark ? lightLbl : darkLbl);
  }

  // Sync theme immediately from cookie or localStorage
  var saved = readCookie("arbitra-theme");
  if (!saved) {
    try { saved = localStorage.getItem("arbitra-theme"); } catch (e) {}
  }
  if (saved === "light" || saved === "dark") {
    document.documentElement.setAttribute("data-theme", saved);
  }

  document.addEventListener("DOMContentLoaded", function () {
    updateToggleIcon();

    var themeBtn = document.getElementById("arb-theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        applyTheme(currentTheme() === "dark" ? "light" : "dark");
      });
    }

    // Password visibility toggle buttons
    document.querySelectorAll("[data-password-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var targetId = btn.getAttribute("data-password-toggle");
        var input = document.getElementById(targetId);
        if (!input) return;
        var showing = input.type === "text";
        input.type = showing ? "password" : "text";
        var eye = btn.querySelector("[data-eye='open']");
        var eyeOff = btn.querySelector("[data-eye='closed']");
        if (eye && eyeOff) {
          eye.style.display = showing ? "block" : "none";
          eyeOff.style.display = showing ? "none" : "block";
        }
        btn.setAttribute("aria-pressed", String(!showing));
        btn.setAttribute(
          "aria-label",
          showing ? btn.getAttribute("data-label-show") : btn.getAttribute("data-label-hide")
        );
      });
    });

    // Guard against double submission
    document.querySelectorAll("form.arb-form").forEach(function (form) {
      form.addEventListener("submit", function () {
        var submit = form.querySelector("button[type='submit'], input[type='submit']");
        if (submit) submit.disabled = true;
      });
    });
  });
})();
