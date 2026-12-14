import React, { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { IconButton, Slider, Tooltip } from '@mui/material';
import {
    Close as CloseIcon,
    MusicNote,
    Repeat,
    RepeatOne,
    Shuffle,
    SkipNext,
    SkipPrevious,
    Stop,
    VolumeDown,
    VolumeOff,
    VolumeUp,
} from '@mui/icons-material';

import { type Connection, IconPlayPause } from '@iobroker/gui-components';

import type { ControlBase, ControlRole, ControlState, DeviceControl, DeviceId } from './protocol/api';
import {
    type ControlHandler,
    type ControlStateHandler,
    byRole,
    isClickable,
    isTrue,
    toNumber,
    toText,
    useControlValues,
    useSend,
} from './roleControls';
import { getTranslation } from './Utils';
import { useDmStyles } from './styles';

const MEDIA_ROLES: ReadonlySet<ControlRole> = new Set<ControlRole>([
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
export function isMediaControl(control: ControlBase): boolean {
    return !!control.role && MEDIA_ROLES.has(control.role);
}

/** Seconds from a number or a text `(H:)MM:SS` */
function toSeconds(value: ControlState | undefined): number | undefined {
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

function formatTime(seconds: number): string {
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
function useRunningSeconds(base: number | undefined, running: boolean, max: number | undefined): number | undefined {
    const [run, setRun] = useState<{ base?: number; seconds: number }>({ seconds: 0 });
    // The last run, to go on from it after a pause. Only used in the effect, not while rendering
    const lastRun = useRef<{ base?: number; seconds: number }>({ seconds: 0 });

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
} as const;

const tooltipSlotProps = { popper: { sx: { pointerEvents: 'none' } } };

/** An icon button of the player with a tooltip */
function PlayerButton(props: {
    title: string;
    className?: string;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}): JSX.Element {
    const button = (
        <IconButton
            className={`dm-mp-btn${props.className ? ` ${props.className}` : ''}`}
            disabled={props.disabled}
            aria-label={props.title}
            onClick={props.onClick}
        >
            {props.children}
        </IconButton>
    );
    if (props.disabled) {
        return button;
    }
    return (
        <Tooltip
            title={props.title}
            slotProps={tooltipSlotProps}
        >
            {button}
        </Tooltip>
    );
}

/** Text of a control: its description, else the default text */
function label(control: DeviceControl | undefined, defaultKey: string): string {
    return control?.description ? getTranslation(control.description) : getTranslation(defaultKey);
}

export interface MediaPlayerProps {
    deviceId: DeviceId;
    /** The controls with a media role */
    controls: DeviceControl[];
    socket: Connection;
    controlHandler: ControlHandler;
    controlStateHandler: ControlStateHandler;
    /** Name of the device, shown at the top */
    name: string;
    /** The device is disconnected: the controls that need a connection are disabled */
    offline?: boolean;
    /** All controls are disabled, e.g. because the instance does not run */
    disabled?: boolean;
    /** Accent color for the backdrop without a cover */
    accent: string;
    onClose: () => void;
}

/**
 * The player of a device: all controls with a media role together, in the style of the "now playing" screens of
 * the music apps. The cover is drawn sharp in the middle and blurred as the backdrop; it shrinks a little while the
 * player is paused. Below are title, artist and source, the progress, the transport buttons and the volume.
 */
export function MediaPlayer(props: MediaPlayerProps): JSX.Element {
    useDmStyles();
    const { deviceId, controls, socket, controlHandler, controlStateHandler } = props;
    const roles = useMemo(() => byRole(controls), [controls]);
    const [values, apply] = useControlValues(deviceId, controls, socket, controlStateHandler);
    const send = useSend(deviceId, controlHandler, apply);

    const isDisabled = (control: DeviceControl | undefined): boolean =>
        !!props.disabled || !control || (!!props.offline && !!control.needsConnection);
    const value = (role: ControlRole): ControlState | undefined => {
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
    const [dragSeek, setDragSeek] = useState<number | null>(null);
    let progress: number | undefined;
    if (duration && elapsed !== undefined) {
        progress = Math.min(100, (elapsed / duration) * 100);
    } else if (seekControl) {
        progress = toNumber(values[seekControl.id]);
    }
    const shownProgress = dragSeek ?? progress;

    // ---- volume ----
    const volumeControl = roles['level.volume'];
    const volumeMin = volumeControl?.min ?? 0;
    const volumeMax = volumeControl?.max ?? 100;
    const [dragVolume, setDragVolume] = useState<number | null>(null);
    const volume = dragVolume ?? toNumber(volumeControl ? values[volumeControl.id] : undefined) ?? volumeMin;
    const muteControl = roles['media.mute'];
    const muted = isTrue(muteControl ? values[muteControl.id] : undefined);
    const volumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pendingVolume = useRef<number | null>(null);
    useEffect(
        () => () => {
            if (volumeTimer.current) {
                clearTimeout(volumeTimer.current);
            }
        },
        [],
    );

    const onVolume = (newVolume: number): void => {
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

    const onVolumeCommitted = (newVolume: number): void => {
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

    const onPlayPause = async (): Promise<void> => {
        setPending(true);
        try {
            if (isClickable(stateControl)) {
                apply(stateControl.id, !playing);
                await send(stateControl, !playing);
            } else if (playing && (pause || stop)) {
                await send((pause || stop)!, true);
            } else if (!playing && (play || pause)) {
                await send((play || pause)!, true);
            }
            if (!stateControl) {
                setAssumedPlaying(!playing);
            }
        } finally {
            setPending(false);
        }
    };

    const shuffleControl = roles['media.mode.shuffle'];
    const shuffle = isTrue(shuffleControl ? values[shuffleControl.id] : undefined);
    const repeatControl = roles['media.mode.repeat'];
    const repeatValue = repeatControl ? values[repeatControl.id] : undefined;
    const repeatMode = typeof repeatValue === 'number' ? repeatValue : isTrue(repeatValue) ? 1 : 0;

    const onRepeat = (): void => {
        if (!repeatControl) {
            return;
        }
        const newValue: ControlState =
            typeof repeatValue === 'number' ? (repeatMode + 1) % ((repeatControl.max ?? 2) + 1) : !repeatMode;
        apply(repeatControl.id, newValue);
        void send(repeatControl, newValue);
    };

    const toggle = (control: DeviceControl, on: boolean): void => {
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

    return (
        <div
            className={className}
            style={{ '--dm-mp-accent': props.accent } as React.CSSProperties}
        >
            <div
                // the key restarts the fade-in on every new cover
                key={coverOk ? cover : 'none'}
                className={coverOk ? 'dm-mp-bg dm-mp-bg-on' : 'dm-mp-bg'}
                style={coverOk ? { backgroundImage: `url(${JSON.stringify(cover)})` } : undefined}
            />
            <div className="dm-mp-shade" />
            <div className="dm-mp-body">
                <div className="dm-mp-head">
                    <div className="dm-mp-device">
                        {playing && !props.offline ? (
                            <span
                                className="dm-mp-eq"
                                aria-hidden
                            >
                                <i />
                                <i />
                                <i />
                            </span>
                        ) : null}
                        <span className="dm-mp-device-name">{props.name}</span>
                        {props.offline ? (
                            <span className="dm-mp-offline-pill">{getTranslation('disconnectedIconTooltip')}</span>
                        ) : null}
                    </div>
                    <IconButton
                        className="dm-mp-btn"
                        aria-label={getTranslation('closeButtonText')}
                        onClick={props.onClose}
                    >
                        <CloseIcon />
                    </IconButton>
                </div>

                <div className="dm-mp-cover">
                    {coverOk ? (
                        <img
                            key={cover}
                            src={cover}
                            alt=""
                            onError={() => setFailedCover(cover)}
                        />
                    ) : (
                        <div className="dm-mp-cover-empty">
                            <MusicNote />
                        </div>
                    )}
                </div>

                <div className="dm-mp-meta">
                    <div
                        className="dm-mp-title"
                        title={title || undefined}
                    >
                        {title || getTranslation(playing ? 'mediaUnknownTitle' : 'mediaNothingPlaying')}
                    </div>
                    {subtitle ? (
                        <div
                            className="dm-mp-sub"
                            title={subtitle}
                        >
                            {subtitle}
                        </div>
                    ) : null}
                    {source ? <div className="dm-mp-source">{source}</div> : null}
                </div>

                {shownProgress !== undefined ? (
                    <div className="dm-mp-progress">
                        <Slider
                            sx={sliderSx}
                            size="small"
                            min={0}
                            max={100}
                            step={0.1}
                            value={shownProgress}
                            disabled={!seekControl || isDisabled(seekControl)}
                            aria-label={label(seekControl, 'mediaPosition')}
                            onChange={(_e, newValue) => setDragSeek(newValue)}
                            onChangeCommitted={(_e, newValue) => {
                                setDragSeek(null);
                                if (seekControl) {
                                    apply(seekControl.id, newValue);
                                    void send(seekControl, Math.round(newValue * 10) / 10);
                                }
                            }}
                        />
                        {duration ? (
                            <div className="dm-mp-times">
                                <span>
                                    {formatTime(dragSeek !== null ? (dragSeek / 100) * duration : elapsed || 0)}
                                </span>
                                <span>{formatTime(duration)}</span>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                <div className="dm-mp-transport">
                    {shuffleControl ? (
                        <PlayerButton
                            title={label(shuffleControl, 'mediaShuffle')}
                            className={shuffle ? 'dm-mp-toggle dm-mp-on' : 'dm-mp-toggle'}
                            disabled={!isClickable(shuffleControl) || isDisabled(shuffleControl)}
                            onClick={() => toggle(shuffleControl, shuffle)}
                        >
                            <Shuffle />
                        </PlayerButton>
                    ) : (
                        <span className="dm-mp-spacer" />
                    )}
                    {prev ? (
                        <PlayerButton
                            title={label(prev, 'mediaPrevious')}
                            className="dm-mp-skip"
                            disabled={isDisabled(prev)}
                            onClick={() => void send(prev, true)}
                        >
                            <SkipPrevious />
                        </PlayerButton>
                    ) : null}
                    {canPlayPause ? (
                        <PlayerButton
                            title={getTranslation(playing ? 'mediaPause' : 'mediaPlay')}
                            className="dm-mp-play"
                            disabled={playPauseDisabled}
                            onClick={() => void onPlayPause()}
                        >
                            <IconPlayPause
                                running={playing}
                                pending={pending}
                            />
                        </PlayerButton>
                    ) : null}
                    {stop && (canPlayPause ? !!pause || isClickable(stateControl) : true) ? (
                        <PlayerButton
                            title={label(stop, 'mediaStop')}
                            className="dm-mp-skip dm-mp-stop"
                            disabled={isDisabled(stop)}
                            onClick={() => void send(stop, true)}
                        >
                            <Stop />
                        </PlayerButton>
                    ) : null}
                    {next ? (
                        <PlayerButton
                            title={label(next, 'mediaNext')}
                            className="dm-mp-skip"
                            disabled={isDisabled(next)}
                            onClick={() => void send(next, true)}
                        >
                            <SkipNext />
                        </PlayerButton>
                    ) : null}
                    {repeatControl ? (
                        <PlayerButton
                            title={label(repeatControl, repeatMode === 2 ? 'mediaRepeatOne' : 'mediaRepeat')}
                            className={repeatMode ? 'dm-mp-toggle dm-mp-on' : 'dm-mp-toggle'}
                            disabled={!isClickable(repeatControl) || isDisabled(repeatControl)}
                            onClick={onRepeat}
                        >
                            {repeatMode === 2 ? <RepeatOne /> : <Repeat />}
                        </PlayerButton>
                    ) : (
                        <span className="dm-mp-spacer" />
                    )}
                </div>

                {volumeControl || muteControl ? (
                    <div className="dm-mp-volume">
                        {isClickable(muteControl) ? (
                            <PlayerButton
                                title={getTranslation(muted ? 'mediaUnmute' : 'mediaMute')}
                                disabled={isDisabled(muteControl)}
                                onClick={() => toggle(muteControl, muted)}
                            >
                                {muted ? <VolumeOff /> : <VolumeUp />}
                            </PlayerButton>
                        ) : (
                            <span
                                className="dm-mp-volume-icon"
                                title={muted ? getTranslation('mediaMuted') : undefined}
                            >
                                {muted || volume <= volumeMin ? (
                                    <VolumeOff />
                                ) : volume < (volumeMin + volumeMax) / 2 ? (
                                    <VolumeDown />
                                ) : (
                                    <VolumeUp />
                                )}
                            </span>
                        )}
                        {volumeControl ? (
                            <>
                                <Slider
                                    sx={sliderSx}
                                    size="small"
                                    min={volumeMin}
                                    max={volumeMax}
                                    step={volumeControl.step || 1}
                                    value={volume}
                                    disabled={isDisabled(volumeControl)}
                                    aria-label={label(volumeControl, 'mediaVolume')}
                                    onChange={(_e, newValue) => onVolume(newValue)}
                                    onChangeCommitted={(_e, newValue) => onVolumeCommitted(newValue)}
                                />
                                <span className="dm-mp-volume-value">{Math.round(volume)}</span>
                            </>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
}

/**
 * Play/pause on the card itself, next to the button that opens the player. `null` if the controls cannot start
 * or pause anything.
 */
export function MediaPlayButton(props: {
    deviceId: DeviceId;
    controls: DeviceControl[];
    socket: Connection;
    controlHandler: ControlHandler;
    controlStateHandler: ControlStateHandler;
    disabled?: boolean;
    offline?: boolean;
}): JSX.Element | null {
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
    const target: DeviceControl | undefined = isClickable(stateControl)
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

    return (
        <Tooltip
            title={title}
            slotProps={tooltipSlotProps}
        >
            <span>
                <IconButton
                    size="small"
                    color="primary"
                    disabled={disabled}
                    aria-label={title}
                    onClick={async () => {
                        setPending(true);
                        try {
                            if (target === stateControl) {
                                apply(stateControl.id, !playing);
                                await send(stateControl, !playing);
                            } else {
                                await send(target, true);
                            }
                        } finally {
                            setPending(false);
                        }
                    }}
                >
                    <IconPlayPause
                        running={playing}
                        pending={pending}
                    />
                </IconButton>
            </span>
        </Tooltip>
    );
}
