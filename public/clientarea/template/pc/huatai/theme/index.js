let theme = document.documentElement.getAttribute("theme") || "default";
// huatai: default -> blue skin
if (theme === "default") theme = "blue";
const initTheme = () => {
  document.documentElement.setAttribute("theme", theme);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `${url}theme/${theme}/index.css`;
  document.head.appendChild(link);
};
initTheme();