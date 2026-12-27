// FreeCode Usage HUD — swappable HUD styles (theme registry).
// Loaded before fcuh-core.js / fcuh-ui.js and copied to dist\hud\ by apply-hud.ps1.
//
// A style is plain data: colors, fonts and corner radii are CSS custom properties applied to the HUD root
// (.fcuh), so adding or changing a style never needs UI code. Re-run apply-hud.ps1 after editing this file,
// then pick the style from the palette button in the HUD header.
//
// Style fields:
//   id      unique key, saved in localStorage ("freecode" is the default)
//   name    { zh, en } label shown in the style picker
//   mode    "auto" (follow the client's light/dark window) | "light" | "dark"
//   logo    "plates" (FreeCode stacked plates mark) | "glyph" (one character in a rounded square)
//   glyph   character used when logo is "glyph"
//   swatch  3+ colors: gradient chip in the picker, and the plate gradient of the "plates" logo
//   vars    { base, light, dark }: CSS custom properties ("--name": "value"). "base" applies to both
//           modes; "light"/"dark" override it. See the variable list in README ("HUD 风格").
(function (global) {
    "use strict";

    // FreeCode mark gradient (pink -> amber -> lime -> cyan -> violet), sampled from the logo plate.
    var MARK = ["#F04C78", "#F2AB43", "#9FD348", "#27C0D4", "#6955ED"];
    // freecode.sh chromatic arc: magenta -> orange -> amber -> core -> teal -> cyan -> blue.
    var ARC = ["#ed00e6", "#fe6a00", "#fd9f00", "#fff1dc", "#00c7a0", "#00c9d1", "#275bff"];
    // Public Sans / Paper Mono are registered by the FreeCode client's own stylesheet.
    var UI_SANS = '"Public Sans",-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei UI","PingFang SC","Noto Sans SC",sans-serif';
    var UI_MONO = '"Paper Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,"Cascadia Mono",monospace';

    function linear(stops, angle) {
        return "linear-gradient(" + angle + "deg," + stops.map(function (color, i) {
            return color + " " + Math.round((i / (stops.length - 1)) * 100) + "%";
        }).join(",") + ")";
    }

    global.FCUH_THEMES = [
        // Default: FreeCode's own look — neutral paper/ink surfaces from the desktop UI, Public Sans + Paper Mono,
        // the stacked "Crisp plates" mark, and the chromatic plate gradient on the top edge, active tab and spark.
        {
            id: "freecode",
            name: { zh: "FreeCode 原色", en: "FreeCode" },
            mode: "auto",
            logo: "plates",
            swatch: MARK,
            vars: {
                base: {
                    "--grad": linear(MARK, 90),
                    "--tab-ink": linear(MARK, 90),
                    "--tab-inset": "9px",
                    "--spark": linear(MARK, 90),
                    "--font-ui": UI_SANS,
                    "--font-num": UI_MONO,
                    "--r-panel": "16px",
                    "--r-card": "12px",
                    "--r-card-sm": "10px",
                    "--r-ctl": "8px",
                    "--r-cell": "4px",
                    "--stripe-h": "3px",
                    "--c-input": "#6955ED",
                    "--c-output": "#27C0D4",
                    "--c-reasoning": "#F2AB43",
                    "--c-cread": "#9FD348",
                    "--c-cwrite": "#F04C78"
                },
                light: {
                    "--bg": "#ffffff",
                    "--bg-soft": "#f4f4f4",
                    "--bg-hover": "#ececec",
                    "--fg": "#252525",
                    "--fg-2": "#3f3f3f",
                    "--muted": "#656565",
                    "--faint": "#8c8c8c",
                    "--line": "#e6e6e6",
                    "--track": "#ebebeb",
                    "--accent": "#252525",
                    "--ok": "#286140",
                    "--warn": "#78530d",
                    "--low": "#ad3546",
                    "--shadow": "0 16px 40px rgba(9,13,15,.16), 0 2px 8px rgba(9,13,15,.08)"
                },
                dark: {
                    "--bg": "#1c1c1c",
                    "--bg-soft": "#242424",
                    "--bg-hover": "#303030",
                    "--fg": "#eeeeee",
                    "--fg-2": "#d4d4d4",
                    "--muted": "#ababab",
                    "--faint": "#808080",
                    "--line": "#333333",
                    "--track": "#333333",
                    "--accent": "#eeeeee",
                    "--ok": "#a4d9b5",
                    "--warn": "#f2d492",
                    "--low": "#ffacb3",
                    "--shadow": "0 20px 48px rgba(0,0,0,.62), 0 2px 8px rgba(0,0,0,.45)",
                    "--c-input": "#9c8dff",
                    "--c-output": "#3ed6e8",
                    "--c-reasoning": "#ffbe63",
                    "--c-cread": "#b6e566",
                    "--c-cwrite": "#ff7a9c"
                }
            }
        },
        // The look the HUD shipped with: blue accent on neutral grays, system fonts, no stripe.
        // Empty vars means the stylesheet defaults on .fcuh (and .fcuh[data-theme=dark]) are used as-is.
        {
            id: "classic",
            name: { zh: "经典蓝", en: "Classic blue" },
            mode: "auto",
            logo: "glyph",
            glyph: "▦",
            swatch: ["#2563eb", "#60a5fa", "#bfdbfe"],
            vars: {}
        },
        // freecode.sh terminal mood: brand ground and cyan accent, everything in Paper Mono, squared bars,
        // chromatic arc gradient, always dark.
        {
            id: "terminal",
            name: { zh: "终端", en: "Terminal" },
            mode: "dark",
            logo: "glyph",
            glyph: "$",
            swatch: ARC,
            vars: {
                base: {
                    "--grad": linear(ARC, 90),
                    "--tab-ink": linear(ARC, 90),
                    "--tab-inset": "6px",
                    "--tab-tt": "uppercase",
                    "--tab-ls": ".06em",
                    "--spark": linear(ARC, 90),
                    "--font-ui": UI_MONO,
                    "--font-num": UI_MONO,
                    "--r-panel": "10px",
                    "--r-card": "6px",
                    "--r-card-sm": "6px",
                    "--r-ctl": "6px",
                    "--r-cell": "2px",
                    "--r-pill": "3px",
                    "--r-bar": "1px",
                    "--stripe-h": "2px",
                    "--logo-bg": "#00afdd",
                    "--logo-fg": "#090d0f",
                    "--c-input": "#82a0f7",
                    "--c-output": "#00c9d1",
                    "--c-reasoning": "#fd9f00",
                    "--c-cread": "#8cd279",
                    "--c-cwrite": "#ed00e6"
                },
                dark: {
                    "--bg": "#0f1315",
                    "--bg-soft": "#14181a",
                    "--bg-hover": "#1b2226",
                    "--fg": "#f3f3f3",
                    "--fg-2": "#c9d0d4",
                    "--muted": "#989898",
                    "--faint": "#6e6e6e",
                    "--line": "#242b2e",
                    "--track": "#1c2428",
                    "--accent": "#00afdd",
                    "--ok": "#00c7a0",
                    "--warn": "#e69731",
                    "--low": "#f98284",
                    "--shadow": "0 18px 46px rgba(0,0,0,.66), 0 0 0 1px rgba(0,175,221,.10)"
                }
            }
        }
    ];
})(window);
