import type React from 'react';
import { useInsertionEffect } from 'react';

import type { IobTheme } from '@iobroker/gui-components';

import { getIndicatorColor } from './Utils';

/**
 * One style sheet for the cards, the status pills and the own animations.
 *
 * The list renders a few hundred cards. Plain classes are much cheaper than an `sx` property per element,
 * and the theme reaches the classes through CSS variables (see `getThemeVars`).
 */
const STYLE_ID = 'iob-dm-styles';

const styles = `
/* ---------- Card ---------- */
.dm-card { box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; border: 1px solid var(--dm-border); background-color: var(--dm-paper); background-image: var(--dm-overlay); color: var(--dm-text); font-size: 13px; line-height: 1.4; }
.dm-head { display: flex; align-items: center; gap: 12px; box-sizing: border-box; min-height: 72px; padding: 14px 6px 10px 14px; }
.dm-small .dm-head { gap: 10px; min-height: 56px; padding: 10px 2px 8px 10px; }
.dm-name { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; transition: color 0.3s; }
.dm-small .dm-name { font-size: 13.5px; }
.dm-head-end { align-self: flex-start; display: flex; align-items: center; margin-top: -4px; }
.dm-small .dm-head-end { margin-top: -6px; }

/* The device symbol: the place for the color of the device and for its LED */
.dm-avatar { position: relative; flex-shrink: 0; box-sizing: border-box; width: 44px; height: 44px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: var(--dm-accent); color: var(--dm-accent-text); transition: filter 0.4s, opacity 0.4s; }
.dm-small .dm-avatar { width: 34px; height: 34px; border-radius: 8px; }
.dm-avatar-img { background: var(--dm-tile); padding: 4px; }
.dm-avatar-glyph { width: 26px; height: 26px; }
.dm-small .dm-avatar-glyph { width: 20px; height: 20px; }
.dm-avatar-img .dm-avatar-glyph { width: 100%; height: 100%; object-fit: contain; }
.dm-avatar-letter { font-size: 20px; font-weight: 600; line-height: 1; text-transform: uppercase; }
.dm-small .dm-avatar-letter { font-size: 16px; }
.dm-avatar-led { position: absolute; right: -6px; bottom: -6px; display: flex; line-height: 0; font-size: 18px; border-radius: 50%; background-color: var(--dm-paper); background-image: var(--dm-overlay); }
.dm-small .dm-avatar-led { right: -5px; bottom: -5px; font-size: 15px; }
.dm-off .dm-avatar { filter: grayscale(1); opacity: 0.45; }
.dm-off .dm-name { color: var(--dm-text2); }

/* Image upload on the device symbol */
.dm-upload { position: absolute; inset: 0; border-radius: inherit; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.55); color: #fff; opacity: 0; transition: opacity 0.2s; cursor: pointer; }
.dm-avatar:hover .dm-upload, .dm-upload:focus-within, .dm-upload.dm-upload-busy { opacity: 1; }
.dm-upload input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.dm-small .dm-upload .iob-ani { font-size: 18px; }

/* Status line */
.dm-status { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-height: 34px; padding: 0 12px 8px; color: var(--dm-text2); }
.dm-small .dm-status { gap: 2px 3px; min-height: 30px; padding: 0 8px 6px; }
.dm-status-end { margin-left: auto; display: flex; align-items: center; padding-left: 4px; }

/* A status value. Neutral while all is well; tinted with its color when it needs attention. */
.dm-pill.dm-pill { display: inline-flex; align-items: center; gap: 4px; box-sizing: border-box; height: 26px; padding: 0 6px; border: 0; border-radius: 7px; background-color: transparent; color: inherit; font-family: inherit; font-size: 12px; font-weight: 500; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; text-decoration: none; }
.dm-small .dm-pill.dm-pill { padding: 0 4px; gap: 3px; }
.dm-pill > svg, .dm-pill > .iob-ani, .dm-pill .MuiSvgIcon-root { font-size: 18px; width: 18px; height: 18px; flex-shrink: 0; }
.dm-pill > img { width: 18px; height: 18px; }
.dm-pill-tone.dm-pill-tone { color: var(--dm-tone); background-color: color-mix(in srgb, var(--dm-tone) 15%, transparent); }
.dm-pill-btn.dm-pill-btn { cursor: pointer; transition: background-color 0.15s; }
.dm-pill-btn.dm-pill-btn:hover { background-color: var(--dm-hover); }
.dm-pill-tone.dm-pill-btn:hover { background-color: color-mix(in srgb, var(--dm-tone) 26%, transparent); }
.dm-pill-btn:focus-visible { outline: 2px solid var(--dm-focus); outline-offset: 1px; }
.dm-pill-btn.Mui-disabled { opacity: 0.6; }
.dm-pill-wrap { display: inline-flex; }

/* Facts: label and value */
.dm-facts { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; column-gap: 12px; row-gap: 2px; padding: 4px 14px 12px; }
.dm-small .dm-facts { column-gap: 8px; padding: 2px 10px 10px; font-size: 12px; }
.dm-fact-label { color: var(--dm-text2); font-size: 12px; white-space: nowrap; }
.dm-small .dm-fact-label { font-size: 11.5px; }
.dm-fact-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dm-fact-copy { display: flex; align-items: center; min-width: 0; gap: 2px; }
.dm-fact-copy > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dm-copy-btn.dm-copy-btn { padding: 3px; margin: -4px 0; color: var(--dm-text2); opacity: 0.6; transition: opacity 0.15s; }
.dm-fact-copy:hover .dm-copy-btn, .dm-copy-btn:focus-visible { opacity: 1; }
.dm-copy-btn .iob-ani { font-size: 16px; }
.dm-custom { padding: 0 14px 12px; }
.dm-small .dm-custom { padding: 0 10px 10px; }

/* Actions */
.dm-foot { margin-top: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 2px; box-sizing: border-box; min-height: 44px; padding: 4px 8px; border-top: 1px solid var(--dm-border); }
.dm-small .dm-foot { gap: 0; min-height: 38px; padding: 2px 4px; }
.dm-small .dm-foot .MuiIconButton-sizeSmall { padding: 4px; }
.dm-small .dm-foot .MuiIconButton-sizeSmall > :is(svg, .iob-ani) { font-size: 20px; }
/* !important: the control sets its size inline */
.dm-small .dm-foot-end .MuiFab-root.MuiFab-root { width: 30px !important; height: 30px !important; min-height: 30px !important; }
.dm-foot-end { margin-left: auto; display: flex; align-items: center; gap: 4px; }
/* A control in the footer is a quiet round button; only a switched on control gets its color */
.dm-foot-end .MuiFab-root.MuiFab-root { width: 34px; height: 34px; min-height: 34px; box-shadow: none; }
.dm-foot-end .MuiFab-default.MuiFab-default { background-color: var(--dm-tile); color: var(--dm-text); }
.dm-foot-end .MuiFab-default.MuiFab-default:hover { background-color: var(--dm-hover); }

/* Skeleton: the same footprint as the card */
.dm-skeleton .dm-avatar { background: var(--dm-tile); }

/* Instance cards on the root page */
.dm-inst.dm-inst { width: 240px; margin: 10px; }
.dm-inst-small.dm-inst-small { width: 200px; margin: 5px; }
.dm-inst-area.dm-inst-area { display: flex; flex-direction: column; align-items: center; gap: 10px; height: 100%; padding: 20px 16px 18px; text-align: center; color: inherit; font-family: inherit; }
.dm-inst-small .dm-inst-area.dm-inst-area { flex-direction: row; justify-content: flex-start; gap: 10px; padding: 10px; text-align: left; }
.dm-inst .dm-avatar { width: 64px; height: 64px; border-radius: 14px; background: var(--dm-tile); padding: 8px; }
.dm-inst-small .dm-avatar { width: 38px; height: 38px; border-radius: 9px; padding: 5px; }
.dm-inst-id { font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }
.dm-inst-small .dm-inst-id { font-size: 13.5px; }
.dm-inst-title { color: var(--dm-text2); font-size: 13px; }
.dm-inst-small .dm-inst-title { font-size: 12px; }
.dm-inst-small .dm-inst-text { min-width: 0; }
.dm-inst-small .dm-inst-text > div { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Empty list: what happened and what to do */
.dm-empty { box-sizing: border-box; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 56px 16px; color: var(--dm-text2); font-size: 14px; text-align: center; }
.dm-empty > .iob-ani, .dm-empty > svg { font-size: 48px; }

/* Confirmation after a successful action */
.dm-result { position: fixed; left: 50%; top: 50%; z-index: 1500; display: flex; align-items: center; justify-content: center; width: 84px; height: 84px; margin: -42px 0 0 -42px; border-radius: 50%; background-color: var(--dm-paper); background-image: var(--dm-overlay); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35); pointer-events: none; animation: dm-result 1.25s ease forwards; }
.dm-result .iob-ani { font-size: 52px; }
.dm-toast { display: flex; align-items: center; gap: 10px; }
.dm-toast .iob-ani { font-size: 22px; }

/* ---------- Own animations ---------- */

/* Action symbols show what the button does while the mouse is over it */
.dm-ani.dm-ani { transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1); }
.dm-ani-gear.dm-ani-gear { transition-duration: 0.6s; }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-spin { transform: rotate(180deg); }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-gear { transform: rotate(90deg); }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-turn { transform: rotate(90deg); }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-launch { transform: translate(1.5px, -1.5px); }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-nudge { transform: translateX(2px); }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-pen { animation: dm-pen 0.5s ease-in-out; }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-hop { animation: dm-hop 0.5s ease-out; }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-search { animation: dm-search 0.7s ease-in-out; }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-glow { animation: dm-glow 0.6s ease-in-out; }
:is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani-tick { animation: dm-tick 0.4s ease-out; }
@keyframes dm-pen { 0%, 100% { transform: none; } 30% { transform: rotate(-14deg) translateY(-1px); } 65% { transform: rotate(8deg); } }
@keyframes dm-hop { 0%, 100% { transform: none; } 40% { transform: translateY(-3px); } 70% { transform: translateY(0.5px); } }
@keyframes dm-search { 0%, 100% { transform: none; } 25% { transform: translate(-1.5px, -1px); } 50% { transform: translate(1px, -1.5px); } 75% { transform: translate(1px, 1px); } }
@keyframes dm-glow { 0%, 100% { filter: none; } 50% { filter: drop-shadow(0 0 3px currentColor); } }
@keyframes dm-tick { 0%, 100% { transform: none; } 50% { transform: scale(1.15); } }

/* Battery: the charge slides to its level */
.dm-bat .dm-bat-body { fill: none; stroke: currentColor; stroke-width: 1.6; }
.dm-bat .dm-bat-cap { fill: currentColor; }
.dm-bat .dm-bat-fill { fill: var(--dm-bat, currentColor); transform-box: fill-box; transform-origin: 0 50%; transition: transform 0.7s cubic-bezier(0.4, 0, 0.2, 1), fill 0.4s; }
.dm-bat-unknown .dm-bat-fill { opacity: 0.35; }
.dm-bat-charging .dm-bat-fill { animation: dm-bat-charge 1.8s ease-in-out infinite; }
.dm-bat .dm-bat-bolt { fill: currentColor; stroke: var(--dm-paper, #fff); stroke-width: 0.9; stroke-linejoin: round; paint-order: stroke; }
@keyframes dm-bat-charge { 0% { transform: scaleX(0.15); } 80%, 100% { transform: scaleX(1); } }

/* Signal: the bars light up one after another */
.dm-sig rect { fill: currentColor; opacity: 0.22; transition: opacity 0.3s; }
.dm-sig rect.dm-sig-on { opacity: 1; }
.dm-sig rect:nth-child(2) { transition-delay: 0.07s; }
.dm-sig rect:nth-child(3) { transition-delay: 0.14s; }
.dm-sig rect:nth-child(4) { transition-delay: 0.21s; }

/* Update: the arrow drops into the tray */
.dm-upd path { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.dm-upd .dm-upd-arrow { transition: transform 0.25s ease-out; }
.dm-upd:hover .dm-upd-arrow, :is(button, a, [role="button"]):is(:hover, :focus-visible) .dm-upd .dm-upd-arrow { transform: translateY(2.5px); }

@keyframes dm-result { 0% { opacity: 0; transform: scale(0.7); } 12% { opacity: 1; transform: scale(1); } 78% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(0.92); } }
@keyframes dm-fade { 0%, 100% { opacity: 0; } 15%, 80% { opacity: 1; } }

/* ---------- Media player ---------- */
/* Always light on dark, whatever the theme: the blurred cover is the backdrop, like in the music apps */
.dm-mp-paper.dm-mp-paper { width: 400px; max-width: calc(100% - 24px); margin: 12px; border-radius: 20px; overflow: hidden; background-color: #18181d; background-image: none; }
.dm-mp { position: relative; isolation: isolate; overflow: hidden; box-sizing: border-box; color: #fff; font-size: 13px; line-height: 1.4; }
.dm-mp-bg { position: absolute; inset: -80px; z-index: -2; background-size: cover; background-position: center; filter: blur(50px) saturate(1.6); opacity: 0; transition: opacity 0.8s ease; }
.dm-mp-bg-on { opacity: 0.85; animation: dm-mp-in 0.8s ease; }
.dm-mp-shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(0, 0, 0, 0.18) 0%, rgba(0, 0, 0, 0.42) 50%, rgba(0, 0, 0, 0.72) 100%); }
.dm-mp-nocover .dm-mp-shade { background: radial-gradient(130% 70% at 50% 0%, color-mix(in srgb, var(--dm-mp-accent) 50%, transparent) 0%, transparent 75%), linear-gradient(180deg, #24242c 0%, #121216 100%); }
.dm-mp-body { display: flex; flex-direction: column; gap: 16px; padding: 10px 24px 22px; }
.dm-mp-head { display: flex; align-items: center; gap: 8px; min-height: 40px; margin: 0 -14px 0 -2px; }
.dm-mp-device { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.dm-mp-device-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: 0.85; }
.dm-mp-offline-pill { flex-shrink: 0; padding: 2px 8px; border-radius: 999px; background: rgba(255, 82, 82, 0.22); color: #ff8a80; font-size: 11px; letter-spacing: 0.02em; text-transform: none; }
.dm-mp-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; flex-shrink: 0; }
.dm-mp-eq i { display: block; width: 3px; height: 100%; border-radius: 1px; background: currentColor; transform-origin: 50% 100%; animation: dm-mp-eq 0.9s ease-in-out infinite; }
.dm-mp-eq i:nth-child(2) { animation-delay: -0.35s; animation-duration: 0.75s; }
.dm-mp-eq i:nth-child(3) { animation-delay: -0.6s; animation-duration: 1.05s; }
.dm-mp-cover { align-self: center; width: 100%; max-width: 300px; aspect-ratio: 1; border-radius: 14px; overflow: hidden; background: rgba(255, 255, 255, 0.08); box-shadow: 0 14px 40px rgba(0, 0, 0, 0.45); transform: scale(0.86); transition: transform 0.55s cubic-bezier(0.34, 1.4, 0.64, 1), box-shadow 0.55s; }
.dm-mp-playing .dm-mp-cover { transform: none; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55); }
.dm-mp-cover img { display: block; width: 100%; height: 100%; object-fit: cover; animation: dm-mp-in 0.6s ease; }
.dm-mp-cover-empty { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.03)); color: rgba(255, 255, 255, 0.55); }
.dm-mp-cover-empty svg { font-size: 96px; }
.dm-mp-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.dm-mp-title { font-size: 20px; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.dm-mp-sub { font-size: 14px; opacity: 0.72; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dm-mp-source { align-self: flex-start; max-width: 100%; box-sizing: border-box; margin-top: 7px; padding: 3px 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.14); font-size: 11.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dm-mp-progress { margin-top: -6px; }
.dm-mp-times { display: flex; justify-content: space-between; margin-top: -4px; font-size: 11.5px; opacity: 0.7; font-variant-numeric: tabular-nums; }
.dm-mp-transport { display: flex; align-items: center; justify-content: space-between; margin: -4px -8px 0; }
.dm-mp-spacer { width: 40px; }
.dm-mp-btn.dm-mp-btn { border-radius: 50%; color: #fff; transition: transform 0.15s, background-color 0.15s, opacity 0.2s; }
.dm-mp-btn.dm-mp-btn:hover { background-color: rgba(255, 255, 255, 0.1); }
.dm-mp-btn.dm-mp-btn:active { transform: scale(0.92); }
.dm-mp-btn.dm-mp-btn.Mui-disabled { color: rgba(255, 255, 255, 0.3); }
.dm-mp-skip.dm-mp-skip svg { font-size: 38px; }
.dm-mp-stop.dm-mp-stop svg { font-size: 30px; }
.dm-mp-toggle.dm-mp-toggle { position: relative; opacity: 0.6; }
.dm-mp-toggle.dm-mp-on { opacity: 1; }
.dm-mp-toggle.dm-mp-on::after { content: ''; position: absolute; left: 50%; bottom: 2px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: currentColor; }
.dm-mp-play.dm-mp-play { width: 68px; height: 68px; background-color: #fff; color: #111; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35); }
.dm-mp-play.dm-mp-play:hover { background-color: #fff; transform: scale(1.05); }
.dm-mp-play.dm-mp-play:active { transform: scale(0.95); }
.dm-mp-play.dm-mp-play.Mui-disabled { background-color: rgba(255, 255, 255, 0.3); color: rgba(0, 0, 0, 0.45); box-shadow: none; }
.dm-mp-play.dm-mp-play svg { font-size: 38px; }
.dm-mp-volume { display: flex; align-items: center; gap: 12px; margin-top: -4px; }
.dm-mp-volume > .dm-mp-btn { margin-left: -8px; margin-right: -4px; }
.dm-mp-volume-icon { display: flex; opacity: 0.75; }
.dm-mp-volume-value { min-width: 26px; text-align: right; font-size: 12px; opacity: 0.75; font-variant-numeric: tabular-nums; }
.dm-mp-offline .dm-mp-cover { filter: grayscale(0.8); opacity: 0.6; }
.dm-mp-extra { padding: 12px 24px 16px; display: flex; flex-direction: column; }
@keyframes dm-mp-in { from { opacity: 0; } }
@keyframes dm-mp-eq { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }

/* ---------- Camera ---------- */
/* The tile on the card: the picture in 16:9, the events that are active on it; a click opens the big view */
.dm-cam-tile { position: relative; isolation: isolate; overflow: hidden; aspect-ratio: 16 / 9; border-radius: 10px; background: #101014; color: #fff; cursor: zoom-in; outline: none; }
.dm-cam-tile:focus-visible { box-shadow: 0 0 0 2px var(--dm-focus); }
.dm-cam-tile-off { cursor: default; }
.dm-cam-tile-img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; animation: dm-mp-in 0.4s ease; }
.dm-cam-tile:not(.dm-cam-tile-off):hover .dm-cam-tile-img { transform: scale(1.04); }
.dm-cam-tile::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0%, transparent 32%, transparent 70%, rgba(0, 0, 0, 0.45) 100%); }
.dm-cam-empty { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; color: rgba(255, 255, 255, 0.6); font-size: 12px; background: radial-gradient(120% 90% at 50% 0%, rgba(255, 255, 255, 0.1) 0%, transparent 70%); }
.dm-cam-empty > svg { font-size: 34px; }
.dm-cam-show { position: relative; z-index: 2; padding: 5px 14px; border: 0; border-radius: 999px; background: rgba(255, 255, 255, 0.16); color: #fff; font: inherit; font-weight: 600; cursor: pointer; transition: background-color 0.15s; }
.dm-cam-show:hover, .dm-cam-show:focus-visible { background: rgba(255, 255, 255, 0.28); outline: none; }
.dm-cam-time { position: absolute; z-index: 2; right: 8px; bottom: 6px; font-size: 11px; font-weight: 600; opacity: 0.85; font-variant-numeric: tabular-nums; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6); }
.dm-cam-expand { position: absolute; z-index: 2; top: 6px; right: 6px; display: flex; padding: 5px; border-radius: 50%; background: rgba(0, 0, 0, 0.45); opacity: 0; transform: scale(0.8); transition: opacity 0.2s, transform 0.2s; }
.dm-cam-expand svg { font-size: 16px; }
.dm-cam-tile:hover .dm-cam-expand, .dm-cam-tile:focus-visible .dm-cam-expand { opacity: 1; transform: none; }
.dm-cam-alerts { position: absolute; z-index: 2; top: 6px; left: 6px; right: 40px; display: flex; flex-wrap: wrap; gap: 4px; pointer-events: none; }
.dm-cam-alert { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px 2px 6px; border-radius: 999px; background: rgba(229, 57, 53, 0.92); color: #fff; font-size: 11.5px; font-weight: 700; box-shadow: 0 2px 10px rgba(229, 57, 53, 0.45); animation: dm-cam-alert 0.8s ease-in-out 3; }
.dm-cam-alert svg { font-size: 15px; }
.dm-cam-alerts-big { top: 14px; left: 14px; right: auto; }
.dm-cam-alerts-big .dm-cam-alert { padding: 4px 12px 4px 8px; font-size: 13px; }
.dm-cam-alerts-big .dm-cam-alert svg { font-size: 18px; }

/* The big view: light on dark whatever the theme, like the player */
.dm-cam-paper.dm-cam-paper { width: 1040px; max-width: calc(100% - 24px); max-height: calc(100% - 24px); margin: 12px; border-radius: 18px; overflow: hidden; background-color: #101014; background-image: none; }
.dm-cam { position: relative; display: flex; flex-direction: column; min-height: 0; color: #fff; font-size: 13px; line-height: 1.4; outline: none; }
.dm-cam-head { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 4px 6px 4px 16px; }
.dm-cam-name { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dm-cam-clock { font-size: 12px; opacity: 0.7; font-variant-numeric: tabular-nums; }
.dm-cam-head-btn.dm-cam-head-btn { color: #fff; border-radius: 50%; }
.dm-cam-head-btn.dm-cam-head-btn:hover { background-color: rgba(255, 255, 255, 0.1); }
.dm-cam-live { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px; border-radius: 999px; background: rgba(255, 255, 255, 0.12); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.6; }
.dm-cam-live i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
.dm-cam-live-on { opacity: 1; background: rgba(229, 57, 53, 0.2); color: #ff6e6b; }
.dm-cam-stage { position: relative; display: flex; align-items: center; justify-content: center; min-height: 260px; aspect-ratio: 16 / 9; max-height: calc(100vh - 230px); background: #000; overflow: hidden; user-select: none; }
.dm-cam-picture { display: block; width: 100%; height: 100%; object-fit: contain; }
.dm-cam-stage .dm-cam-empty > svg { font-size: 56px; }
.dm-cam-stage .dm-cam-empty { font-size: 14px; }

/* PTZ: a round pad and the zoom, glass on the picture */
.dm-cam-ptz { position: absolute; z-index: 2; right: 18px; bottom: 18px; display: flex; align-items: center; gap: 12px; opacity: 0.88; transition: opacity 0.2s; }
.dm-cam-ptz:hover, .dm-cam-ptz:focus-within { opacity: 1; }
.dm-cam-pad { position: relative; width: 132px; height: 132px; border-radius: 50%; background: rgba(20, 20, 26, 0.55); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14), 0 8px 30px rgba(0, 0, 0, 0.35); }
.dm-cam-pad > * { position: absolute; }
.dm-cam-up { top: 4px; left: 50%; transform: translateX(-50%); }
.dm-cam-down { bottom: 4px; left: 50%; transform: translateX(-50%); }
.dm-cam-left { left: 4px; top: 50%; transform: translateY(-50%); }
.dm-cam-right { right: 4px; top: 50%; transform: translateY(-50%); }
.dm-cam-home { top: 50%; left: 50%; transform: translate(-50%, -50%); }
.dm-cam-ptz-btn.dm-cam-ptz-btn { width: 40px; height: 40px; color: #fff; border-radius: 50%; touch-action: none; transition: background-color 0.15s, color 0.15s; }
.dm-cam-ptz-btn.dm-cam-ptz-btn svg { font-size: 30px; }
.dm-cam-ptz-btn.dm-cam-ptz-btn:hover { background-color: rgba(255, 255, 255, 0.14); }
.dm-cam-ptz-btn.dm-cam-ptz-active, .dm-cam-ptz-btn.dm-cam-ptz-btn:active { background-color: var(--dm-cam-accent, #fff); color: #fff; }
.dm-cam-home.dm-cam-ptz-btn { width: 44px; height: 44px; background-color: rgba(255, 255, 255, 0.12); }
.dm-cam-home.dm-cam-ptz-btn svg { font-size: 22px; }
.dm-cam-ptz-dot { width: 8px; height: 8px; border-radius: 50%; background: rgba(255, 255, 255, 0.3); }
.dm-cam-ptz-none { width: 40px; height: 40px; }
.dm-cam-zoom { display: flex; flex-direction: column; gap: 4px; padding: 4px; border-radius: 999px; background: rgba(20, 20, 26, 0.55); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14), 0 8px 30px rgba(0, 0, 0, 0.35); }
.dm-cam-zoom .dm-cam-ptz-btn.dm-cam-ptz-btn svg { font-size: 24px; }

/* Below the picture: the presets and the events with the time each one was last */
.dm-cam-bar { display: flex; flex-direction: column; gap: 8px; padding: 12px 16px 14px; }
.dm-cam-row { display: flex; align-items: center; gap: 6px; overflow-x: auto; scrollbar-width: thin; }
.dm-cam-row-label { flex-shrink: 0; margin-right: 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.55; }
.dm-cam-preset { flex-shrink: 0; padding: 5px 13px; border: 0; border-radius: 999px; background: rgba(255, 255, 255, 0.1); color: #fff; font: inherit; font-weight: 600; cursor: pointer; transition: background-color 0.15s, transform 0.1s; }
.dm-cam-preset:hover, .dm-cam-preset:focus-visible { background: rgba(255, 255, 255, 0.2); outline: none; }
.dm-cam-preset:active { background: var(--dm-cam-accent, #fff); transform: scale(0.96); }
.dm-cam-event { flex-shrink: 0; display: inline-flex; align-items: center; gap: 5px; padding: 4px 11px 4px 8px; border-radius: 999px; background: rgba(255, 255, 255, 0.06); color: rgba(255, 255, 255, 0.75); font-weight: 600; }
.dm-cam-event svg { font-size: 17px; opacity: 0.8; }
.dm-cam-event-time { font-weight: 400; opacity: 0.6; font-variant-numeric: tabular-nums; }
.dm-cam-event-on { background: rgba(229, 57, 53, 0.22); color: #ff8a80; box-shadow: inset 0 0 0 1px rgba(229, 57, 53, 0.5); }
.dm-cam-event-on .dm-cam-event-time { opacity: 1; }

/* Full screen: only the picture, the head and the bar on it */
.dm-cam-fs { width: 100vw; height: 100vh; background: #000; }
.dm-cam-fs .dm-cam-stage { flex: 1; aspect-ratio: auto; max-height: none; }
.dm-cam-fs .dm-cam-head { position: absolute; z-index: 3; top: 0; left: 0; right: 0; background: linear-gradient(180deg, rgba(0, 0, 0, 0.65), transparent); }
.dm-cam-fs .dm-cam-alerts-big { top: 60px; }
.dm-cam-fs .dm-cam-bar { position: absolute; z-index: 3; left: 0; right: 180px; bottom: 0; background: linear-gradient(0deg, rgba(0, 0, 0, 0.65), transparent); }
/* Only a few times when an event starts: endless animations over a live picture cost much without a GPU */
@keyframes dm-cam-alert { 0%, 100% { transform: none; } 50% { transform: scale(1.08); } }
@media (max-width: 600px) {
    .dm-cam-pad { width: 112px; height: 112px; }
    .dm-cam-ptz { right: 10px; bottom: 10px; gap: 8px; }
    .dm-cam-ptz-btn.dm-cam-ptz-btn, .dm-cam-ptz-none { width: 34px; height: 34px; }
}

@media (prefers-reduced-motion: reduce) {
    .dm-mp-cover, .dm-mp-bg, .dm-mp-btn.dm-mp-btn { transition: none !important; }
    .dm-mp-eq i, .dm-mp-cover img, .dm-mp-bg-on { animation: none; }
    .dm-cam-alert, .dm-cam-tile-img { animation: none; }
    .dm-cam-tile-img, .dm-cam-expand, .dm-cam-ptz { transition: none !important; }
    .dm-cam-tile:not(.dm-cam-tile-off):hover .dm-cam-tile-img { transform: none; }
    .dm-ani.dm-ani, .dm-bat .dm-bat-fill, .dm-sig rect, .dm-upd .dm-upd-arrow, .dm-avatar, .dm-upload, .dm-name, .dm-switch, .dm-switch * { transition: none !important; }
    :is(button, a, [role="button"], [role="menuitem"]):is(:hover, :focus-visible) .dm-ani { transform: none !important; animation: none !important; }
    .dm-bat-charging .dm-bat-fill { animation: none; }
    .dm-upd:hover .dm-upd-arrow, :is(button, a, [role="button"]):is(:hover, :focus-visible) .dm-upd .dm-upd-arrow { transform: none; }
    .dm-result { animation-name: dm-fade; }
}
`;

let inserted = false;

/** Puts the style sheet into the page once. Safe to call in a constructor, before the first paint. */
export function ensureDmStyles(): void {
    if (inserted || typeof window === 'undefined') {
        return;
    }
    inserted = true;
    let style = window.document.getElementById(STYLE_ID);
    if (!style) {
        style = window.document.createElement('style');
        style.setAttribute('id', STYLE_ID);
        window.document.head.appendChild(style);
    }
    // Also replaces the sheet of an older copy of this module (e.g. after a hot reload)
    style.innerHTML = styles;
}

/** The same for function components */
export function useDmStyles(): void {
    useInsertionEffect(ensureDmStyles, []);
}

const themeVarsCache = new WeakMap<IobTheme, React.CSSProperties>();

/**
 * The colors of the theme as CSS variables for the classes above.
 *
 * Cached per theme: the object is handed to every card, and a stable reference keeps the style
 * comparison of React cheap.
 */
export function getThemeVars(theme: IobTheme): React.CSSProperties {
    let vars = themeVarsCache.get(theme);
    if (!vars) {
        const dark = theme.palette.mode === 'dark';
        vars = {
            '--dm-paper': theme.palette.background.paper,
            // Like the elevation of the MUI paper: in the dark themes paper and page have the same color
            '--dm-overlay': dark ? 'linear-gradient(rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.05))' : 'none',
            // Not `palette.divider`: in some themes it has nearly the color of the card and the lines disappear
            '--dm-border': dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.12)',
            '--dm-text': theme.palette.text.primary,
            '--dm-text2': theme.palette.text.secondary,
            '--dm-hover': theme.palette.action.hover,
            '--dm-tile': dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
            '--dm-focus': theme.palette.primary.main,
            '--dm-ok': getIndicatorColor('ok', theme),
            '--dm-warn': getIndicatorColor('warning', theme),
            '--dm-err': getIndicatorColor('error', theme),
            '--dm-info': getIndicatorColor('info', theme),
        } as React.CSSProperties;
        themeVarsCache.set(theme, vars);
    }
    return vars;
}

/** Tone of a status pill: the color it is tinted with */
export type PillTone = 'ok' | 'warn' | 'err' | 'info';

const toneStyles: Record<PillTone, React.CSSProperties> = {
    ok: { '--dm-tone': 'var(--dm-ok)' } as React.CSSProperties,
    warn: { '--dm-tone': 'var(--dm-warn)' } as React.CSSProperties,
    err: { '--dm-tone': 'var(--dm-err)' } as React.CSSProperties,
    info: { '--dm-tone': 'var(--dm-info)' } as React.CSSProperties,
};

/** Style that sets the tone of a pill */
export function toneStyle(tone?: PillTone): React.CSSProperties | undefined {
    return tone ? toneStyles[tone] : undefined;
}
