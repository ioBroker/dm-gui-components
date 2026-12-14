import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import {
    Add,
    Close as CloseIcon,
    DirectionsCar,
    DirectionsRun,
    DirectionsWalk,
    Doorbell,
    Face,
    Fullscreen,
    FullscreenExit,
    Home,
    Inventory2,
    KeyboardArrowDown,
    KeyboardArrowLeft,
    KeyboardArrowRight,
    KeyboardArrowUp,
    OpenInFull,
    Pets,
    Remove,
    Videocam,
    VideocamOff,
} from '@mui/icons-material';

import { type Connection, I18n } from '@iobroker/gui-components';

import type { ControlBase, ControlRole, ControlState, DeviceControl, DeviceId } from './protocol/api';
import {
    type ControlHandler,
    type ControlStateHandler,
    byRole,
    isClickable,
    isTrue,
    useControlValues,
    useSend,
} from './roleControls';
import { getTranslation } from './Utils';
import { useDmStyles } from './styles';

type IconComponent = typeof Videocam;

/** The events a camera reports, the most special first */
const EVENTS: { role: ControlRole; text: string; Icon: IconComponent }[] = [
    { role: 'sensor.doorbell', text: 'cameraDoorbell', Icon: Doorbell },
    { role: 'sensor.motion.person', text: 'cameraPerson', Icon: DirectionsWalk },
    { role: 'sensor.motion.face', text: 'cameraFace', Icon: Face },
    { role: 'sensor.motion.vehicle', text: 'cameraVehicle', Icon: DirectionsCar },
    { role: 'sensor.motion.animal', text: 'cameraAnimal', Icon: Pets },
    { role: 'sensor.motion.package', text: 'cameraPackage', Icon: Inventory2 },
    { role: 'sensor.motion', text: 'cameraMotion', Icon: DirectionsRun },
];

const EVENT_ROLES: ReadonlySet<ControlRole> = new Set(EVENTS.map(event => event.role));

const CAMERA_ROLES: ReadonlySet<ControlRole> = new Set<ControlRole>([
    'link.camera',
    'button.camera.up',
    'button.camera.down',
    'button.camera.left',
    'button.camera.right',
    'button.camera.zoomin',
    'button.camera.zoomout',
    'button.camera.home',
    'level.camera.ptz',
    ...EVENT_ROLES,
]);

/** The keys of the keyboard that move the camera */
const KEY_ROLES: Record<string, ControlRole> = {
    ArrowUp: 'button.camera.up',
    ArrowDown: 'button.camera.down',
    ArrowLeft: 'button.camera.left',
    ArrowRight: 'button.camera.right',
    '+': 'button.camera.zoomin',
    '=': 'button.camera.zoomin',
    '-': 'button.camera.zoomout',
};

/** Milliseconds between two pictures on the card, if the control does not say */
const CARD_INTERVAL = 10000;
/** Pause after a picture in the big view, before the next one is asked */
const LIVE_PAUSE = 150;
/** Pause after a failed picture */
const RETRY_PAUSE = 3000;
/** A held PTZ button sends `true` again after this time */
const HOLD_REPEAT = 400;

const tooltipSlotProps = { popper: { sx: { pointerEvents: 'none' } } };

/** True if the device has a camera: a control with the role `link.camera` */
export function isCameraDevice(controls: DeviceControl[] | undefined): boolean {
    return !!controls?.some(control => control.role === 'link.camera');
}

/** True if the control belongs to the camera of the device (only if it has one, see {@link isCameraDevice}) */
export function isCameraControl(control: ControlBase): boolean {
    return !!control.role && CAMERA_ROLES.has(control.role);
}

function isEventControl(control: DeviceControl): boolean {
    return !!control.role && EVENT_ROLES.has(control.role);
}

/** Milliseconds between two pictures on the card, 0: only on request */
function refreshInterval(control: DeviceControl | undefined): number {
    const value = control?.refreshInterval;
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : CARD_INTERVAL;
}

/** A URL that is not a `data:` URL with a new parameter `_ts`, so the browser does not take it from its cache */
function withTimestamp(url: string): string {
    if (url.startsWith('data:')) {
        return url;
    }
    const hash = url.indexOf('#');
    const base = hash === -1 ? url : url.substring(0, hash);
    const fragment = hash === -1 ? '' : url.substring(hash);
    return `${base}${base.includes('?') ? '&' : '?'}_ts=${Date.now()}${fragment}`;
}

/** Loads and decodes a picture, so it replaces the shown one without a flicker. False if it cannot be loaded */
async function preload(src: string): Promise<boolean> {
    const image = new Image();
    image.src = src;
    try {
        await image.decode();
        return true;
    } catch {
        return false;
    }
}

function language(): string {
    return I18n.getLanguage() || 'en';
}

function clockTime(ts: number): string {
    try {
        return new Date(ts).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
        return new Date(ts).toLocaleTimeString();
    }
}

type TimeUnit = 'second' | 'minute' | 'hour' | 'day';

/** `Intl.RelativeTimeFormat`, which the library of the TypeScript target does not know yet */
type RelativeTimeFormat = new (
    locale: string,
    options: { numeric: 'auto'; style: 'short' },
) => { format: (value: number, unit: TimeUnit) => string };

/** "5 min ago" in the language of the GUI */
function timeAgo(ts: number, now: number): string {
    const seconds = Math.min(0, Math.round((ts - now) / 1000));
    let value = seconds;
    let unit: TimeUnit = 'second';
    if (seconds <= -86400) {
        value = Math.round(seconds / 86400);
        unit = 'day';
    } else if (seconds <= -3600) {
        value = Math.round(seconds / 3600);
        unit = 'hour';
    } else if (seconds <= -60) {
        value = Math.round(seconds / 60);
        unit = 'minute';
    }
    const Format = (Intl as unknown as { RelativeTimeFormat?: RelativeTimeFormat }).RelativeTimeFormat;
    if (Format) {
        for (const locale of [language(), 'en']) {
            try {
                return new Format(locale, { numeric: 'auto', style: 'short' }).format(value, unit);
            } catch {
                // an unknown language: the next one
            }
        }
    }
    return `${-value} ${unit.substring(0, 3)}`;
}

/** The time now, renewed every `interval` ms */
function useNow(interval: number): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), interval);
        return () => clearInterval(timer);
    }, [interval]);
    return now;
}

/** False while the browser tab is hidden */
function usePageVisible(): boolean {
    const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
    useEffect(() => {
        const onChange = (): void => setVisible(!document.hidden);
        document.addEventListener('visibilitychange', onChange);
        return () => document.removeEventListener('visibilitychange', onChange);
    }, []);
    return visible;
}

/** True while the element is (nearly) on the screen */
function useOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
    const [onScreen, setOnScreen] = useState(() => typeof IntersectionObserver === 'undefined');
    useEffect(() => {
        const element = ref.current;
        if (!element || typeof IntersectionObserver === 'undefined') {
            return undefined;
        }
        const observer = new IntersectionObserver(entries => setOnScreen(entries.some(e => e.isIntersecting)), {
            rootMargin: '100px',
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref]);
    return onScreen;
}

interface Picture {
    src: string;
    /** When the backend took it */
    ts: number;
}

/**
 * The picture of the camera from the control `link.camera`.
 *
 * - `live`: one picture after the other
 * - `interval`: a picture now and then every `interval` ms; with 0 only by `request()`
 * - `off`: none, e.g. off screen; the last one stays
 */
function usePicture(
    deviceId: DeviceId,
    control: DeviceControl | undefined,
    controlStateHandler: ControlStateHandler,
    mode: 'live' | 'interval' | 'off',
    interval: number,
): { picture: Picture | null; failed: boolean; request: () => void } {
    const [picture, setPicture] = useState<Picture | null>(null);
    const [failed, setFailed] = useState(false);
    const running = useRef<Promise<boolean> | null>(null);
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const load = useCallback((): Promise<boolean> => {
        if (!control) {
            return Promise.resolve(false);
        }
        // a request is running: wait for it instead of asking twice
        running.current ||= (async (): Promise<boolean> => {
            try {
                const state = await controlStateHandler(deviceId, control)();
                const value = typeof state?.val === 'string' ? state.val.trim() : '';
                const src = value ? withTimestamp(value) : '';
                const ok = !!src && (await preload(src));
                if (mounted.current) {
                    if (ok) {
                        setPicture({ src, ts: state?.ts || Date.now() });
                    }
                    setFailed(!ok);
                }
                return ok;
            } catch (e) {
                console.error(`Cannot get the picture of ${JSON.stringify(deviceId)}: ${e as Error}`);
                if (mounted.current) {
                    setFailed(true);
                }
                return false;
            } finally {
                running.current = null;
            }
        })();
        return running.current;
    }, [deviceId, control, controlStateHandler]);

    useEffect(() => {
        if (mode === 'off' || (mode === 'interval' && !interval)) {
            return undefined;
        }
        let stopped = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const next = async (): Promise<void> => {
            const ok = await load();
            if (!stopped) {
                timer = setTimeout(() => void next(), mode === 'live' ? (ok ? LIVE_PAUSE : RETRY_PAUSE) : interval);
            }
        };
        void next();
        return () => {
            stopped = true;
            if (timer) {
                clearTimeout(timer);
            }
        };
    }, [mode, interval, load]);

    const request = useCallback((): void => void load(), [load]);

    return { picture, failed, request };
}

interface Hold {
    /** Starts to move: `true` now and every 400 ms */
    start: (control: DeviceControl) => void;
    /** Lets go: `false`, if `true` was sent more than once; a short click stays one step */
    stop: () => void;
    /** The control that is held */
    activeId: string | null;
}

/** A PTZ button that is held: the backend gets `true` every 400 ms and `false` when it is let go */
function useHold(send: (control: DeviceControl, value: boolean) => Promise<void>): Hold {
    const [activeId, setActiveId] = useState<string | null>(null);
    const current = useRef<{ control: DeviceControl; repeated: boolean; timer?: ReturnType<typeof setInterval> }>(null);

    const stop = useCallback((): void => {
        const hold = current.current;
        if (!hold) {
            return;
        }
        current.current = null;
        clearInterval(hold.timer);
        setActiveId(null);
        if (hold.repeated) {
            void send(hold.control, false);
        }
    }, [send]);

    const start = useCallback(
        (control: DeviceControl): void => {
            stop();
            const hold: { control: DeviceControl; repeated: boolean; timer?: ReturnType<typeof setInterval> } = {
                control,
                repeated: false,
            };
            hold.timer = setInterval(() => {
                hold.repeated = true;
                void send(control, true);
            }, HOLD_REPEAT);
            current.current = hold;
            setActiveId(control.id);
            void send(control, true);
        },
        [send, stop],
    );

    useEffect(() => {
        // a key that is held while the window loses the focus never gets its keyup
        window.addEventListener('blur', stop);
        return () => {
            window.removeEventListener('blur', stop);
            stop();
        };
    }, [stop]);

    return { start, stop, activeId };
}

/** Text of a control: its label, else the default text */
function controlText(control: DeviceControl | undefined, defaultKey: string): string {
    if (control?.label) {
        return getTranslation(control.label, control.noTranslation);
    }
    return getTranslation(defaultKey);
}

/** The events that are active now, as pills on the picture */
function ActiveEvents(props: {
    controls: DeviceControl[];
    values: Record<string, ControlState | undefined>;
    className: string;
}): JSX.Element | null {
    const active = EVENTS.map(event => ({
        event,
        control: props.controls.find(control => control.role === event.role),
    })).filter(item => item.control && isTrue(props.values[item.control.id]));
    if (!active.length) {
        return null;
    }
    return (
        <div
            className={props.className}
            aria-live="polite"
        >
            {active.map(({ event, control }) => (
                <span
                    key={event.role}
                    className="dm-cam-alert"
                >
                    <event.Icon />
                    {controlText(control, event.text)}
                </span>
            ))}
        </div>
    );
}

interface CameraProps {
    deviceId: DeviceId;
    /** The controls with a camera role */
    controls: DeviceControl[];
    socket: Connection;
    controlStateHandler: ControlStateHandler;
    name: string;
    /** The connection of the device is lost */
    offline: boolean;
}

/**
 * The picture of a camera on its card, with the events that are active now. A click opens the big view.
 */
export function CameraTile(
    props: CameraProps & {
        /** The instance does not run */
        disabled: boolean;
        /** The big view is open and asks for the pictures itself */
        paused: boolean;
        onOpen: () => void;
    },
): JSX.Element {
    useDmStyles();
    const roles = useMemo(() => byRole(props.controls), [props.controls]);
    const pictureControl = roles['link.camera'];
    const eventControls = useMemo(() => props.controls.filter(isEventControl), [props.controls]);
    const [values] = useControlValues(props.deviceId, eventControls, props.socket, props.controlStateHandler);

    const ref = useRef<HTMLDivElement>(null);
    const onScreen = useOnScreen(ref);
    const pageVisible = usePageVisible();
    const unavailable = props.disabled || (props.offline && !!pictureControl?.needsConnection);
    const interval = refreshInterval(pictureControl);
    const { picture, failed, request } = usePicture(
        props.deviceId,
        pictureControl,
        props.controlStateHandler,
        !unavailable && onScreen && pageVisible && !props.paused ? 'interval' : 'off',
        interval,
    );

    const open = (): void => {
        if (!unavailable) {
            props.onOpen();
        }
    };

    let content: JSX.Element;
    if (unavailable) {
        content = (
            <div className="dm-cam-empty">
                <VideocamOff />
                <span>{getTranslation(props.disabled ? 'cameraNoPicture' : 'disconnectedIconTooltip')}</span>
            </div>
        );
    } else if (picture) {
        content = (
            <img
                className="dm-cam-tile-img"
                src={picture.src}
                alt={props.name}
                draggable={false}
            />
        );
    } else if (!interval) {
        // each picture costs much: only on request
        content = (
            <div className="dm-cam-empty">
                <Videocam />
                <button
                    type="button"
                    className="dm-cam-show"
                    onClick={event => {
                        event.stopPropagation();
                        request();
                    }}
                >
                    {getTranslation('cameraShowPicture')}
                </button>
            </div>
        );
    } else if (failed) {
        content = (
            <div className="dm-cam-empty">
                <VideocamOff />
                <span>{getTranslation('cameraNoPicture')}</span>
            </div>
        );
    } else {
        content = (
            <div className="dm-cam-empty">
                <CircularProgress
                    size={26}
                    color="inherit"
                />
            </div>
        );
    }

    return (
        <div
            ref={ref}
            className={`dm-cam-tile${unavailable ? ' dm-cam-tile-off' : ''}`}
            role={unavailable ? undefined : 'button'}
            tabIndex={unavailable ? undefined : 0}
            aria-label={unavailable ? undefined : getTranslation('cameraOpen')}
            onClick={open}
            onKeyDown={event => {
                if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    open();
                }
            }}
        >
            {content}
            {unavailable ? null : (
                <ActiveEvents
                    controls={eventControls}
                    values={values}
                    className="dm-cam-alerts"
                />
            )}
            {picture && !unavailable ? <span className="dm-cam-time">{clockTime(picture.ts)}</span> : null}
            {unavailable ? null : (
                <span className="dm-cam-expand">
                    <OpenInFull />
                </span>
            )}
        </div>
    );
}

/** A round button of the pad: moves while it is held */
function PtzButton(props: {
    control: DeviceControl | undefined;
    title: string;
    className: string;
    hold: Hold;
    children: React.ReactNode;
}): JSX.Element {
    const control = props.control;
    if (!isClickable(control)) {
        // keeps its place in the pad
        return <span className={`${props.className} dm-cam-ptz-none`} />;
    }
    const { hold } = props;
    return (
        <Tooltip
            title={props.title}
            enterDelay={700}
            slotProps={tooltipSlotProps}
        >
            <IconButton
                className={`dm-cam-ptz-btn ${props.className}${hold.activeId === control.id ? ' dm-cam-ptz-active' : ''}`}
                aria-label={props.title}
                onPointerDown={event => {
                    if (event.button !== 0) {
                        return;
                    }
                    event.preventDefault();
                    try {
                        // the button gets the pointerup, also when it is let go outside
                        event.currentTarget.setPointerCapture(event.pointerId);
                    } catch {
                        // no active pointer, e.g. an event made by a script
                    }
                    hold.start(control);
                }}
                onPointerUp={hold.stop}
                onPointerCancel={hold.stop}
                onLostPointerCapture={hold.stop}
                onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        event.stopPropagation();
                        if (!event.repeat) {
                            hold.start(control);
                        }
                    }
                }}
                onKeyUp={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        event.stopPropagation();
                        hold.stop();
                    }
                }}
                onContextMenu={event => event.preventDefault()}
            >
                {props.children}
            </IconButton>
        </Tooltip>
    );
}

/**
 * The camera big: the pictures one after the other, the PTZ buttons on the picture, below the presets and the events
 * with the time each one was last. Moves with the arrow keys, + and -, Home; F or a double click for the full screen.
 */
export function CameraDialog(
    props: CameraProps & {
        controlHandler: ControlHandler;
        /** The color of the theme */
        accent: string;
        onClose: () => void;
    },
): JSX.Element {
    useDmStyles();
    const roles = useMemo(() => byRole(props.controls), [props.controls]);
    const usable = (role: ControlRole): DeviceControl | undefined => {
        const control = roles[role];
        return control && !(props.offline && control.needsConnection) ? control : undefined;
    };
    const pictureControl = roles['link.camera'];
    const eventControls = useMemo(() => props.controls.filter(isEventControl), [props.controls]);
    const [values, apply, changes] = useControlValues(
        props.deviceId,
        eventControls,
        props.socket,
        props.controlStateHandler,
    );
    const send = useSend(props.deviceId, props.controlHandler, apply);
    const hold = useHold(send);
    const now = useNow(15000);

    const pageVisible = usePageVisible();
    const unavailable = props.offline && !!pictureControl?.needsConnection;
    const { picture, failed } = usePicture(
        props.deviceId,
        pictureControl,
        props.controlStateHandler,
        !unavailable && pageVisible ? 'live' : 'off',
        0,
    );

    const rootRef = useRef<HTMLDivElement>(null);
    const [fullscreen, setFullscreen] = useState(false);
    useEffect(() => {
        const root = rootRef.current;
        const onChange = (): void => setFullscreen(!!root && document.fullscreenElement === root);
        document.addEventListener('fullscreenchange', onChange);
        return () => {
            document.removeEventListener('fullscreenchange', onChange);
            // closed in the full screen: leave it
            if (root && document.fullscreenElement === root) {
                void document.exitFullscreen().catch(() => {});
            }
        };
    }, []);
    const toggleFullscreen = useCallback((): void => {
        if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
        } else {
            void rootRef.current?.requestFullscreen?.().catch(() => {});
        }
    }, []);

    const up = usable('button.camera.up');
    const down = usable('button.camera.down');
    const left = usable('button.camera.left');
    const right = usable('button.camera.right');
    const zoomIn = usable('button.camera.zoomin');
    const zoomOut = usable('button.camera.zoomout');
    const home = usable('button.camera.home');
    const presetControl = usable('level.camera.ptz');
    const presets = isClickable(presetControl) ? presetControl.options || [] : [];
    const hasPad = [up, down, left, right, home].some(isClickable);
    const hasZoom = isClickable(zoomIn) || isClickable(zoomOut);
    const live = !!picture && !failed && !unavailable;

    const onKeyDown = (event: React.KeyboardEvent): void => {
        if (event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        const role = KEY_ROLES[event.key];
        const control = role ? usable(role) : undefined;
        if (isClickable(control)) {
            event.preventDefault();
            if (!event.repeat) {
                hold.start(control);
            }
        } else if (event.key === 'Home' && isClickable(home)) {
            event.preventDefault();
            void send(home, true);
        } else if (event.key === 'f' || event.key === 'F') {
            event.preventDefault();
            toggleFullscreen();
        }
    };
    const onKeyUp = (event: React.KeyboardEvent): void => {
        if (KEY_ROLES[event.key]) {
            hold.stop();
        }
    };

    let stage: JSX.Element;
    if (unavailable) {
        stage = (
            <div className="dm-cam-empty">
                <VideocamOff />
                <span>{getTranslation('disconnectedIconTooltip')}</span>
            </div>
        );
    } else if (picture) {
        stage = (
            <img
                className="dm-cam-picture"
                src={picture.src}
                alt={props.name}
                draggable={false}
            />
        );
    } else if (failed) {
        stage = (
            <div className="dm-cam-empty">
                <VideocamOff />
                <span>{getTranslation('cameraNoPicture')}</span>
            </div>
        );
    } else {
        stage = (
            <div className="dm-cam-empty">
                <CircularProgress color="inherit" />
            </div>
        );
    }

    const presetLabel = controlText(presetControl, 'cameraPresets');

    return (
        <div
            ref={rootRef}
            className={`dm-cam${fullscreen ? ' dm-cam-fs' : ''}`}
            style={{ '--dm-cam-accent': props.accent } as React.CSSProperties}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
        >
            <div className="dm-cam-head">
                {unavailable ? (
                    <span className="dm-mp-offline-pill">{getTranslation('disconnectedIconTooltip')}</span>
                ) : (
                    <span className={`dm-cam-live${live ? ' dm-cam-live-on' : ''}`}>
                        <i />
                        {getTranslation('cameraLive')}
                    </span>
                )}
                <span className="dm-cam-name">{props.name}</span>
                {picture && !unavailable ? <span className="dm-cam-clock">{clockTime(picture.ts)}</span> : null}
                <Tooltip
                    title={getTranslation(fullscreen ? 'cameraExitFullscreen' : 'cameraFullscreen')}
                    slotProps={tooltipSlotProps}
                >
                    <IconButton
                        className="dm-cam-head-btn"
                        aria-label={getTranslation(fullscreen ? 'cameraExitFullscreen' : 'cameraFullscreen')}
                        onClick={toggleFullscreen}
                    >
                        {fullscreen ? <FullscreenExit /> : <Fullscreen />}
                    </IconButton>
                </Tooltip>
                <IconButton
                    className="dm-cam-head-btn"
                    aria-label={getTranslation('closeButtonText')}
                    onClick={props.onClose}
                >
                    <CloseIcon />
                </IconButton>
            </div>
            <div
                className="dm-cam-stage"
                onDoubleClick={event => {
                    if (!(event.target as HTMLElement).closest('.dm-cam-ptz')) {
                        toggleFullscreen();
                    }
                }}
            >
                {stage}
                {unavailable ? null : (
                    <ActiveEvents
                        controls={eventControls}
                        values={values}
                        className="dm-cam-alerts dm-cam-alerts-big"
                    />
                )}
                {hasPad || hasZoom ? (
                    <div className="dm-cam-ptz">
                        {hasPad ? (
                            <div className="dm-cam-pad">
                                <PtzButton
                                    control={up}
                                    title={controlText(up, 'cameraUp')}
                                    className="dm-cam-up"
                                    hold={hold}
                                >
                                    <KeyboardArrowUp />
                                </PtzButton>
                                <PtzButton
                                    control={left}
                                    title={controlText(left, 'cameraLeft')}
                                    className="dm-cam-left"
                                    hold={hold}
                                >
                                    <KeyboardArrowLeft />
                                </PtzButton>
                                {isClickable(home) ? (
                                    <Tooltip
                                        title={controlText(home, 'cameraHome')}
                                        enterDelay={700}
                                        slotProps={tooltipSlotProps}
                                    >
                                        <IconButton
                                            className="dm-cam-ptz-btn dm-cam-home"
                                            aria-label={controlText(home, 'cameraHome')}
                                            onClick={() => void send(home, true)}
                                        >
                                            <Home />
                                        </IconButton>
                                    </Tooltip>
                                ) : (
                                    <span className="dm-cam-home dm-cam-ptz-dot" />
                                )}
                                <PtzButton
                                    control={right}
                                    title={controlText(right, 'cameraRight')}
                                    className="dm-cam-right"
                                    hold={hold}
                                >
                                    <KeyboardArrowRight />
                                </PtzButton>
                                <PtzButton
                                    control={down}
                                    title={controlText(down, 'cameraDown')}
                                    className="dm-cam-down"
                                    hold={hold}
                                >
                                    <KeyboardArrowDown />
                                </PtzButton>
                            </div>
                        ) : null}
                        {hasZoom ? (
                            <div className="dm-cam-zoom">
                                <PtzButton
                                    control={zoomIn}
                                    title={controlText(zoomIn, 'cameraZoomIn')}
                                    className="dm-cam-zoom-in"
                                    hold={hold}
                                >
                                    <Add />
                                </PtzButton>
                                <PtzButton
                                    control={zoomOut}
                                    title={controlText(zoomOut, 'cameraZoomOut')}
                                    className="dm-cam-zoom-out"
                                    hold={hold}
                                >
                                    <Remove />
                                </PtzButton>
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </div>
            {presets.length || eventControls.length ? (
                <div className="dm-cam-bar">
                    {presets.length && presetControl ? (
                        <div
                            className="dm-cam-row"
                            role="group"
                            aria-label={presetLabel}
                        >
                            <span className="dm-cam-row-label">{presetLabel}</span>
                            {presets.map(preset => (
                                <button
                                    type="button"
                                    key={String(preset.value)}
                                    className="dm-cam-preset"
                                    onClick={() => void send(presetControl, preset.value)}
                                >
                                    {getTranslation(preset.label, true)}
                                </button>
                            ))}
                        </div>
                    ) : null}
                    {eventControls.length ? (
                        <div
                            className="dm-cam-row"
                            role="group"
                            aria-label={getTranslation('cameraEvents')}
                        >
                            <span className="dm-cam-row-label">{getTranslation('cameraEvents')}</span>
                            {EVENTS.map(event => {
                                const control = eventControls.find(c => c.role === event.role);
                                if (!control) {
                                    return null;
                                }
                                const active = isTrue(values[control.id]);
                                const changed = changes[control.id];
                                return (
                                    <span
                                        key={event.role}
                                        className={`dm-cam-event${active ? ' dm-cam-event-on' : ''}`}
                                    >
                                        <event.Icon />
                                        {controlText(control, event.text)}
                                        <span className="dm-cam-event-time">
                                            {active
                                                ? getTranslation('cameraNow')
                                                : changed
                                                  ? timeAgo(changed, now)
                                                  : '–'}
                                        </span>
                                    </span>
                                );
                            })}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
