// How the paper looks: each remix has a pair of its own. `still` is the paper of most of it; `hot` that of its drops, when `heat` stands at 1.
// ink the code, dim what only holds it together, tune the notes that sound, gone and come the two sides of a change.

const look = (still, hot, more = {}) => ({ weight: 550, loud: 800, slant: "normal", lead: 1.44, ...more, still, hot });
export const LOOKS = [
  look({ paper: "#f3efe4", ink: "#1d1b18", dim: "#80796a", tune: "#c8371b", gone: "#b3221a", come: "#1b7244" }, { paper: "#c8371b", ink: "#fff6e8", dim: "#ffc9b0", tune: "#1d1b18", gone: "#4d0d05", come: "#fff6e8" }),
  look({ paper: "#cfe3dd", ink: "#10312f", dim: "#54807a", tune: "#b3005f", gone: "#b1121b", come: "#00623c" }, { paper: "#10312f", ink: "#e6fff7", dim: "#7fb3a9", tune: "#ff6fb1", gone: "#ff9a8c", come: "#9df5c3" }),
  look({ paper: "#e9dcef", ink: "#33124d", dim: "#8a69a3", tune: "#1b56d6", gone: "#b8173c", come: "#0b6b52" }, { paper: "#1b56d6", ink: "#f4f0ff", dim: "#b4c8ff", tune: "#ffe14d", gone: "#ffc0b8", come: "#a9ffcf" }),
  look({ paper: "#14161a", ink: "#e8e6df", dim: "#7d818a", tune: "#ffb52b", gone: "#ff6a55", come: "#6fd99b" }, { paper: "#ffb52b", ink: "#14161a", dim: "#7a5200", tune: "#8f1600", gone: "#a01000", come: "#0b5a30" }),
  look({ paper: "#f6e7c1", ink: "#22314f", dim: "#8d8259", tune: "#00737d", gone: "#b02718", come: "#2b6b1c" }, { paper: "#22314f", ink: "#fff3d2", dim: "#93a4cb", tune: "#ff8f5a", gone: "#ff9d92", come: "#a5ecb0" }),
  look({ paper: "#e3e4e6", ink: "#0d0d0f", dim: "#74777d", tune: "#d1004b", gone: "#c00018", come: "#00694a" }, { paper: "#0d0d0f", ink: "#ffffff", dim: "#8b8e96", tune: "#e9ff3a", gone: "#ff7a6b", come: "#7dffb6" }),
];
