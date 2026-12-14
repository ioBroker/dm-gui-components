import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconButton, Slider, Tooltip } from '@mui/material';
import { Close as CloseIcon, MusicNote, Repeat, RepeatOne, Shuffle, SkipNext, SkipPrevious, Stop, VolumeDown, VolumeOff, VolumeUp, } from '@mui/icons-material';
import { IconPlayPause } from '@iobroker/gui-components';
import { byRole, isClickable, isTrue, toNumber, toText, useControlValues, useSend, } from './roleControls';
import { getTranslation } from './Utils';
import { useDmStyles } from './styles';
const MEDIA_ROLES = new Set([
    'media.state',
    'button.play',
    'button.pause',
    'button.stop',
    'button.prev',
    'button.next',
    'level.volume',
    'media.mute',
    'media.mode.shuffle',
    'media.mode.repeat',
    'media.seek',
    'media.cover',
    'media.title',
    'media.artist',
    'media.album',
    'media.input',
    'media.elapsed',
    'media.duration',
]);
/** True if the control belongs to the media player of the device */
export function isMediaControl(control) {
    return !!control.role && MEDIA_ROLES.has(control.role);
}
/** Seconds from a number or a text `(H:)MM:SS` */
function toSeconds(value) {
    const number = toNumber(value);
    if (number !== undefined) {
        return number >= 0 ? number : undefined;
    }
    if (typeof value !== 'string' || !value.includes(':')) {
        return undefined;
    }
    const parts = value.trim().split(':').map(Number);
    if (parts.some(part => !Number.isFinite(part))) {
        return undefined;
    }
    return parts.reduce((sum, part) => sum * 60 + part, 0);
}
function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = (total % 60).toString().padStart(2, '0');
    return h ? `${h}:${m.toString().padStart(2, '0')}:${s}` : `${m}:${s}`;
}
/**
 * Seconds that run on by themselves while playing. Most players report the position only every few seconds or
 * only on a change of the title; in between it simply goes on. On pause it stays where it is, and goes on from
 * there, until the player reports a new position.
 */
function useRunningSeconds(base, running, max) {
    const [run, setRun] = useState({ seconds: 0 });
    // The last run, to go on from it after a pause. Only used in the effect, not while rendering
    const lastRun = useRef({ seconds: 0 });
    useEffect(() => {
        if (!running || base === undefined) {
            return undefined;
        }
        const carried = lastRun.current.base === base ? lastRun.current.seconds : 0;
        const start = Date.now() - carried * 1000;
        const timer = setInterval(() => {
            lastRun.current = { base, seconds: (Date.now() - start) / 1000 };
            setRun(lastRun.current);
        }, 1000);
        return () => clearInterval(timer);
    }, [base, running]);
    if (base === undefined) {
        return undefined;
    }
    const value = base + (run.base === base ? run.seconds : 0);
    return max ? Math.min(max, value) : value;
}
/** The slider of the progress and of the volume: thin and white, on the dark backdrop of the player */
const sliderSx = {
    color: '#fff',
    height: 4,
    padding: '10px 0',
    '& .MuiSlider-rail': { opacity: 0.25 },
    '& .MuiSlider-track': { border: 'none' },
    '& .MuiSlider-thumb': {
        width: 12,
        height: 12,
        boxShadow: 'none',
        transition: 'width 0.15s, height 0.15s, box-shadow 0.15s',
        '&::before': { boxShadow: 'none' },
        '&:hover, &.Mui-focusVisible': { boxShadow: '0 0 0 6px rgba(255, 255, 255, 0.16)' },
        '&.Mui-active': { width: 16, height: 16 },
    },
    '&.Mui-disabled': {
        color: 'rgba(255, 255, 255, 0.9)',
        '& .MuiSlider-thumb': { display: 'none' },
    },
};
const tooltipSlotProps = { popper: { sx: { pointerEvents: 'none' } } };
/** An icon button of the player with a tooltip */
function PlayerButton(props) {
    const button = (React.createElement(IconButton, { className: `dm-mp-btn${props.className ? ` ${props.className}` : ''}`, disabled: props.disabled, "aria-label": props.title, onClick: props.onClick }, props.children));
    if (props.disabled) {
        return button;
    }
    return (React.createElement(Tooltip, { title: props.title, slotProps: tooltipSlotProps }, button));
}
/** Text of a control: its description, else the default text */
function label(control, defaultKey) {
    return control?.description ? getTranslation(control.description) : getTranslation(defaultKey);
}
/**
 * The player of a device: all controls with a media role together, in the style of the "now playing" screens of
 * the music apps. The cover is drawn sharp in the middle and blurred as the backdrop; it shrinks a little while the
 * player is paused. Below are title, artist and source, the progress, the transport buttons and the volume.
 */
export function MediaPlayer(props) {
    useDmStyles();
    const { deviceId, controls, socket, controlHandler, controlStateHandler } = props;
    const roles = useMemo(() => byRole(controls), [controls]);
    const [values, apply] = useControlValues(deviceId, controls, socket, controlStateHandler);
    const send = useSend(deviceId, controlHandler, apply);
    const isDisabled = (control) => !!props.disabled || !control || (!!props.offline && !!control.needsConnection);
    const value = (role) => {
        const control = roles[role];
        return control ? values[control.id] : undefined;
    };
    // ---- what is playing ----
    const stateControl = roles['media.state'];
    const [assumedPlaying, setAssumedPlaying] = useState(false);
    const playing = stateControl ? isTrue(values[stateControl.id]) : assumedPlaying;
    const [pending, setPending] = useState(false);
    const cover = toText(value('media.cover'));
    const [failedCover, setFailedCover] = useState('');
    const coverOk = !!cover && cover !== failedCover;
    const title = toText(value('media.title'));
    const subtitle = [toText(value('media.artist')), toText(value('media.album'))]
        .filter((text, i, all) => text && all.indexOf(text) === i)
        .join(' · ');
    const source = toText(value('media.input'));
    // ---- progress ----
    const duration = toSeconds(value('media.duration'));
    const elapsed = useRunningSeconds(toSeconds(value('media.elapsed')), playing, duration);
    const seekControl = roles['media.seek'];
    const [dragSeek, setDragSeek] = useState(null);
    let progress;
    if (duration && elapsed !== undefined) {
        progress = Math.min(100, (elapsed / duration) * 100);
    }
    else if (seekControl) {
        progress = toNumber(values[seekControl.id]);
    }
    const shownProgress = dragSeek ?? progress;
    // ---- volume ----
    const volumeControl = roles['level.volume'];
    const volumeMin = volumeControl?.min ?? 0;
    const volumeMax = volumeControl?.max ?? 100;
    const [dragVolume, setDragVolume] = useState(null);
    const volume = dragVolume ?? toNumber(volumeControl ? values[volumeControl.id] : undefined) ?? volumeMin;
    const muteControl = roles['media.mute'];
    const muted = isTrue(muteControl ? values[muteControl.id] : undefined);
    const volumeTimer = useRef(null);
    const pendingVolume = useRef(null);
    useEffect(() => () => {
        if (volumeTimer.current) {
            clearTimeout(volumeTimer.current);
        }
    }, []);
    const onVolume = (newVolume) => {
        setDragVolume(newVolume);
        pendingVolume.current = newVolume;
        // While the slider is moved, the volume follows, but not with every single step
        if (!volumeTimer.current && volumeControl) {
            volumeTimer.current = setTimeout(() => {
                volumeTimer.current = null;
                if (pendingVolume.current !== null) {
                    void send(volumeControl, pendingVolume.current);
                }
            }, volumeControl.controlDelay ?? 300);
        }
    };
    const onVolumeCommitted = (newVolume) => {
        if (volumeTimer.current) {
            clearTimeout(volumeTimer.current);
            volumeTimer.current = null;
        }
        pendingVolume.current = null;
        if (volumeControl) {
            apply(volumeControl.id, newVolume);
            void send(volumeControl, newVolume);
        }
        setDragVolume(null);
    };
    // ---- transport ----
    const play = roles['button.play'];
    const pause = roles['button.pause'];
    const stop = roles['button.stop'];
    const prev = roles['button.prev'];
    const next = roles['button.next'];
    const canPlayPause = isClickable(stateControl) || !!play || !!pause;
    const playPauseDisabled = isClickable(stateControl)
        ? isDisabled(stateControl)
        : playing
            ? isDisabled(pause || stop)
            : isDisabled(play || pause);
    const onPlayPause = async () => {
        setPending(true);
        try {
            if (isClickable(stateControl)) {
                apply(stateControl.id, !playing);
                await send(stateControl, !playing);
            }
            else if (playing && (pause || stop)) {
                await send((pause || stop), true);
            }
            else if (!playing && (play || pause)) {
                await send((play || pause), true);
            }
            if (!stateControl) {
                setAssumedPlaying(!playing);
            }
        }
        finally {
            setPending(false);
        }
    };
    const shuffleControl = roles['media.mode.shuffle'];
    const shuffle = isTrue(shuffleControl ? values[shuffleControl.id] : undefined);
    const repeatControl = roles['media.mode.repeat'];
    const repeatValue = repeatControl ? values[repeatControl.id] : undefined;
    const repeatMode = typeof repeatValue === 'number' ? repeatValue : isTrue(repeatValue) ? 1 : 0;
    const onRepeat = () => {
        if (!repeatControl) {
            return;
        }
        const newValue = typeof repeatValue === 'number' ? (repeatMode + 1) % ((repeatControl.max ?? 2) + 1) : !repeatMode;
        apply(repeatControl.id, newValue);
        void send(repeatControl, newValue);
    };
    const toggle = (control, on) => {
        apply(control.id, !on);
        void send(control, !on);
    };
    let className = 'dm-mp';
    if (playing) {
        className += ' dm-mp-playing';
    }
    if (!coverOk) {
        className += ' dm-mp-nocover';
    }
    if (props.offline) {
        className += ' dm-mp-offline';
    }
    return (React.createElement("div", { className: className, style: { '--dm-mp-accent': props.accent } },
        React.createElement("div", { 
            // the key restarts the fade-in on every new cover
            key: coverOk ? cover : 'none', className: coverOk ? 'dm-mp-bg dm-mp-bg-on' : 'dm-mp-bg', style: coverOk ? { backgroundImage: `url(${JSON.stringify(cover)})` } : undefined }),
        React.createElement("div", { className: "dm-mp-shade" }),
        React.createElement("div", { className: "dm-mp-body" },
            React.createElement("div", { className: "dm-mp-head" },
                React.createElement("div", { className: "dm-mp-device" },
                    playing && !props.offline ? (React.createElement("span", { className: "dm-mp-eq", "aria-hidden": true },
                        React.createElement("i", null),
                        React.createElement("i", null),
                        React.createElement("i", null))) : null,
                    React.createElement("span", { className: "dm-mp-device-name" }, props.name),
                    props.offline ? (React.createElement("span", { className: "dm-mp-offline-pill" }, getTranslation('disconnectedIconTooltip'))) : null),
                React.createElement(IconButton, { className: "dm-mp-btn", "aria-label": getTranslation('closeButtonText'), onClick: props.onClose },
                    React.createElement(CloseIcon, null))),
            React.createElement("div", { className: "dm-mp-cover" }, coverOk ? (React.createElement("img", { key: cover, src: cover, alt: "", onError: () => setFailedCover(cover) })) : (React.createElement("div", { className: "dm-mp-cover-empty" },
                React.createElement(MusicNote, null)))),
            React.createElement("div", { className: "dm-mp-meta" },
                React.createElement("div", { className: "dm-mp-title", title: title || undefined }, title || getTranslation(playing ? 'mediaUnknownTitle' : 'mediaNothingPlaying')),
                subtitle ? (React.createElement("div", { className: "dm-mp-sub", title: subtitle }, subtitle)) : null,
                source ? React.createElement("div", { className: "dm-mp-source" }, source) : null),
            shownProgress !== undefined ? (React.createElement("div", { className: "dm-mp-progress" },
                React.createElement(Slider, { sx: sliderSx, size: "small", min: 0, max: 100, step: 0.1, value: shownProgress, disabled: !seekControl || isDisabled(seekControl), "aria-label": label(seekControl, 'mediaPosition'), onChange: (_e, newValue) => setDragSeek(newValue), onChangeCommitted: (_e, newValue) => {
                        setDragSeek(null);
                        if (seekControl) {
                            apply(seekControl.id, newValue);
                            void send(seekControl, Math.round(newValue * 10) / 10);
                        }
                    } }),
                duration ? (React.createElement("div", { className: "dm-mp-times" },
                    React.createElement("span", null, formatTime(dragSeek !== null ? (dragSeek / 100) * duration : elapsed || 0)),
                    React.createElement("span", null, formatTime(duration)))) : null)) : null,
            React.createElement("div", { className: "dm-mp-transport" },
                shuffleControl ? (React.createElement(PlayerButton, { title: label(shuffleControl, 'mediaShuffle'), className: shuffle ? 'dm-mp-toggle dm-mp-on' : 'dm-mp-toggle', disabled: !isClickable(shuffleControl) || isDisabled(shuffleControl), onClick: () => toggle(shuffleControl, shuffle) },
                    React.createElement(Shuffle, null))) : (React.createElement("span", { className: "dm-mp-spacer" })),
                prev ? (React.createElement(PlayerButton, { title: label(prev, 'mediaPrevious'), className: "dm-mp-skip", disabled: isDisabled(prev), onClick: () => void send(prev, true) },
                    React.createElement(SkipPrevious, null))) : null,
                canPlayPause ? (React.createElement(PlayerButton, { title: getTranslation(playing ? 'mediaPause' : 'mediaPlay'), className: "dm-mp-play", disabled: playPauseDisabled, onClick: () => void onPlayPause() },
                    React.createElement(IconPlayPause, { running: playing, pending: pending }))) : null,
                stop && (canPlayPause ? !!pause || isClickable(stateControl) : true) ? (React.createElement(PlayerButton, { title: label(stop, 'mediaStop'), className: "dm-mp-skip dm-mp-stop", disabled: isDisabled(stop), onClick: () => void send(stop, true) },
                    React.createElement(Stop, null))) : null,
                next ? (React.createElement(PlayerButton, { title: label(next, 'mediaNext'), className: "dm-mp-skip", disabled: isDisabled(next), onClick: () => void send(next, true) },
                    React.createElement(SkipNext, null))) : null,
                repeatControl ? (React.createElement(PlayerButton, { title: label(repeatControl, repeatMode === 2 ? 'mediaRepeatOne' : 'mediaRepeat'), className: repeatMode ? 'dm-mp-toggle dm-mp-on' : 'dm-mp-toggle', disabled: !isClickable(repeatControl) || isDisabled(repeatControl), onClick: onRepeat }, repeatMode === 2 ? React.createElement(RepeatOne, null) : React.createElement(Repeat, null))) : (React.createElement("span", { className: "dm-mp-spacer" }))),
            volumeControl || muteControl ? (React.createElement("div", { className: "dm-mp-volume" },
                isClickable(muteControl) ? (React.createElement(PlayerButton, { title: getTranslation(muted ? 'mediaUnmute' : 'mediaMute'), disabled: isDisabled(muteControl), onClick: () => toggle(muteControl, muted) }, muted ? React.createElement(VolumeOff, null) : React.createElement(VolumeUp, null))) : (React.createElement("span", { className: "dm-mp-volume-icon", title: muted ? getTranslation('mediaMuted') : undefined }, muted || volume <= volumeMin ? (React.createElement(VolumeOff, null)) : volume < (volumeMin + volumeMax) / 2 ? (React.createElement(VolumeDown, null)) : (React.createElement(VolumeUp, null)))),
                volumeControl ? (React.createElement(React.Fragment, null,
                    React.createElement(Slider, { sx: sliderSx, size: "small", min: volumeMin, max: volumeMax, step: volumeControl.step || 1, value: volume, disabled: isDisabled(volumeControl), "aria-label": label(volumeControl, 'mediaVolume'), onChange: (_e, newValue) => onVolume(newValue), onChangeCommitted: (_e, newValue) => onVolumeCommitted(newValue) }),
                    React.createElement("span", { className: "dm-mp-volume-value" }, Math.round(volume)))) : null)) : null)));
}
/**
 * Play/pause on the card itself, next to the button that opens the player. `null` if the controls cannot start
 * or pause anything.
 */
export function MediaPlayButton(props) {
    const roles = useMemo(() => byRole(props.controls), [props.controls]);
    const stateControl = roles['media.state'];
    const watched = useMemo(() => (stateControl ? [stateControl] : []), [stateControl]);
    const [values, apply] = useControlValues(props.deviceId, watched, props.socket, props.controlStateHandler);
    const send = useSend(props.deviceId, props.controlHandler, apply);
    const [pending, setPending] = useState(false);
    // Only with a known state: without it, the card cannot tell whether a click plays or pauses
    if (!stateControl) {
        return null;
    }
    const playing = isTrue(values[stateControl.id]);
    const target = isClickable(stateControl)
        ? stateControl
        : playing
            ? roles['button.pause'] || roles['button.stop']
            : roles['button.play'];
    if (!target) {
        return null;
    }
    // A device that is offline cannot play: no button instead of a dead one
    if (props.offline && target.needsConnection) {
        return null;
    }
    const disabled = !!props.disabled;
    const title = getTranslation(playing ? 'mediaPause' : 'mediaPlay');
    return (React.createElement(Tooltip, { title: title, slotProps: tooltipSlotProps },
        React.createElement("span", null,
            React.createElement(IconButton, { size: "small", color: "primary", disabled: disabled, "aria-label": title, onClick: async () => {
                    setPending(true);
                    try {
                        if (target === stateControl) {
                            apply(stateControl.id, !playing);
                            await send(stateControl, !playing);
                        }
                        else {
                            await send(target, true);
                        }
                    }
                    finally {
                        setPending(false);
                    }
                } },
                React.createElement(IconPlayPause, { running: playing, pending: pending })))));
}
//# sourceMappingURL=MediaPlayer.js.map