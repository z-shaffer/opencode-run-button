"use strict";

// Presentation for the green Run button and its script picker arrow.

function createViews(deps) {
    var ui = deps.ui;
    var I18n = deps.i18n;

    function t(key, args) {
        return I18n.T(key, args);
    }

    var GREEN = {
        fill: ["#34d399", "#16a34a"],
        hover: "#16a34a",
        press: "#15803d",
        border: "#15803d",
        arrowFill: "#15803d",
        arrowHover: "#166534",
        arrowPress: "#14532d",
        ink: "#ffffff",
    };

    function renderRunButton(view, m, actions) {
        var script = m && typeof m.script === "string" ? m.script : "";
        var help = script ? t("run.helpScript", { script: script }) : t("run.help");
        return ui.row({ key: "run-script", align: "center", gap: 1, ml: 6 }, [
            ui.box(
                {
                    key: "run-script-button",
                    role: "button",
                    label: t("run.button"),
                    help: help,
                    helpSide: "bottom",
                    h: 24,
                    px: 10,
                    gap: 5,
                    corners: [7, 0, 0, 7],
                    center: true,
                    gradient: GREEN.fill,
                    angle: 135,
                    border: GREEN.border,
                    hover: GREEN.hover,
                    press: GREEN.press,
                    hoverTransition: "default",
                    pressScale: 0.97,
                    focusable: true,
                    onPress: view.Handler(function () {
                        actions.run();
                    }),
                },
                [
                    ui.icon("play", { key: "run-script-icon", size: 11, color: GREEN.ink }),
                    ui.text(t("run.button"), {
                        key: "run-script-label",
                        size: 11.5,
                        weight: "semibold",
                        color: GREEN.ink,
                        noWrap: true,
                    }),
                ]
            ),
            ui.box(
                {
                    key: "run-script-menu",
                    role: "button",
                    label: t("run.pick"),
                    help: t("run.pick"),
                    helpSide: "bottom",
                    h: 24,
                    w: 22,
                    corners: [0, 7, 7, 0],
                    center: true,
                    fill: GREEN.arrowFill,
                    border: GREEN.border,
                    hover: GREEN.arrowHover,
                    press: GREEN.arrowPress,
                    hoverTransition: "default",
                    pressScale: 0.97,
                    focusable: true,
                    onPress: view.Handler(function () {
                        actions.pick();
                    }),
                },
                [ui.icon("chevron-down", { key: "run-script-chevron", size: 12, color: GREEN.ink })]
            ),
        ]);
    }

    return {
        renderRunButton: renderRunButton,
    };
}

module.exports = { createViews: createViews };
