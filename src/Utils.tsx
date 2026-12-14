import React from 'react';

import type { ActionBase, ControlBase, IndicatorColor } from './protocol/api';
import {
    Add,
    Article,
    BatteryAlert,
    BatteryChargingFull,
    BatteryFull,
    Bluetooth,
    BluetoothDisabled,
    Edit,
    FastForward,
    FastRewind,
    Fluorescent,
    Group,
    Info,
    Lightbulb,
    Link as LinkIcon,
    LinkOff,
    NotListedLocation,
    Pause,
    Person,
    PlayArrow,
    Power,
    QrCode,
    QuestionMark,
    Refresh,
    Search,
    Settings,
    SkipNext,
    SkipPrevious,
    Stop,
    Visibility,
    Upgrade,
    WbIncandescent,
    Wifi,
    WifiOff,
    Launch,
} from '@mui/icons-material';

import { I18n, Icon, IconPlayPause, IconTrash, type IobTheme } from '@iobroker/gui-components';

/**
 * Class of an action symbol that shows what its button does while the mouse is over the button
 * (see `styles.ts`): the gear turns, the pen writes, the lamp glows...
 */
const HOVER = {
    spin: 'dm-ani dm-ani-spin',
    gear: 'dm-ani dm-ani-gear',
    turn: 'dm-ani dm-ani-turn',
    pen: 'dm-ani dm-ani-pen',
    hop: 'dm-ani dm-ani-hop',
    search: 'dm-ani dm-ani-search',
    nudge: 'dm-ani dm-ani-nudge',
    launch: 'dm-ani dm-ani-launch',
    glow: 'dm-ani dm-ani-glow',
    tick: 'dm-ani dm-ani-tick',
};

type MuiIcon = typeof Edit;

/** An MUI icon with the given hover animation */
function animated(IconComponent: MuiIcon, hover: string | undefined, color?: string): React.JSX.Element {
    return (
        <IconComponent
            className={hover}
            style={{ color }}
        />
    );
}

/**
 * Get Icon by font-awesome name. Do not use these names, use names from getIconByName
 *
 * @param icon font-awesome icon name
 * Only following font-awesome icons are supported:
 * - fa-trash-can, fa-trash
 * - fa-pen
 * - fa-redo-alt
 * - fa-plus
 * - fa-qrcode, qrcode
 * - fa-wifi
 * - fa-wifi-slash
 * - fa-bluetooth
 * - fa-bluetooth-slash
 * - fa-eye
 * - fa-search
 * - fa-unlink
 * - fa-link
 * - fa-search-location
 * - fa-play
 * - fa-stop
 * - fa-pause
 * @param color color of the icon
 */
function getFaIcon(icon: string, color?: string): React.JSX.Element | null {
    const iconStyle = icon
        .split(' ')
        .map(s => s.trim())
        .filter(s => s !== 'fa-solid');

    if (iconStyle.includes('fa-trash-can') || iconStyle.includes('fa-trash')) {
        // The lid opens while the mouse is over the button
        return <IconTrash style={{ color }} />;
    }
    if (iconStyle.includes('fa-pen')) {
        return animated(Edit, HOVER.pen, color);
    }
    if (iconStyle.includes('fa-redo-alt')) {
        return animated(Refresh, HOVER.spin, color);
    }
    if (iconStyle.includes('fa-plus')) {
        return animated(Add, HOVER.turn, color);
    }
    if (iconStyle.includes('fa-qrcode') || iconStyle.includes('qrcode')) {
        return animated(QrCode, HOVER.tick, color);
    }
    if (iconStyle.includes('fa-wifi')) {
        return <Wifi style={{ color }} />;
    }
    if (iconStyle.includes('fa-wifi-slash')) {
        return <WifiOff style={{ color }} />;
    }
    if (iconStyle.includes('fa-bluetooth')) {
        return <Bluetooth style={{ color }} />;
    }
    if (iconStyle.includes('fa-bluetooth-slash')) {
        return <BluetoothDisabled style={{ color }} />;
    }
    if (iconStyle.includes('fa-eye')) {
        return animated(Visibility, HOVER.tick, color);
    }
    if (iconStyle.includes('fa-search')) {
        return animated(Search, HOVER.search, color);
    }
    if (iconStyle.includes('fa-unlink')) {
        return <LinkOff style={{ color }} />;
    }
    if (iconStyle.includes('fa-link')) {
        return <LinkIcon style={{ color }} />;
    }
    if (iconStyle.includes('fa-search-location')) {
        return animated(NotListedLocation, HOVER.hop, color);
    }
    if (iconStyle.includes('fa-play')) {
        return animated(PlayArrow, HOVER.nudge, color);
    }
    if (iconStyle.includes('fa-stop')) {
        return <Stop style={{ color }} />;
    }
    if (iconStyle.includes('fa-pause')) {
        return <Pause style={{ color }} />;
    }
    return <QuestionMark style={{ color }} />;
}

/**
 * Get Icon by name or by action
 *
 * @param name action name
 * possible action or icon names are
 * - edit, rename
 * - delete
 * - refresh
 * - newDevice, new, add
 * - discover, search
 * - unpairDevice, unpair
 * - pairDevice, pair
 * - identify
 * - play
 * - stop
 * - pause
 * - next, previous (track)
 * - forward, rewind
 * - lamp, light
 * - backlight
 * - dimmer
 * - socket
 * - settings
 * - users, group
 * - user
 * - qrcode
 * - identify
 * - info
 * - lines
 * - battery
 * - batteryLow, batteryAlert
 * - batteryCharging
 * @param altName icon name
 * @param color color of the icon
 * @param noDefaultIcon if true, no "question mark" icon will be returned for unknown names
 */
function getIconByName(
    name: string,
    altName?: string,
    color?: string,
    noDefaultIcon?: boolean,
): React.JSX.Element | null {
    const is = (...names: string[]): boolean => names.includes(name) || (!!altName && names.includes(altName));

    if (is('edit', 'rename')) {
        return animated(Edit, HOVER.pen, color);
    }
    if (is('delete')) {
        // The lid opens while the mouse is over the button
        return <IconTrash style={{ color }} />;
    }
    if (is('refresh')) {
        return animated(Refresh, HOVER.spin, color);
    }
    if (is('newDevice', 'new', 'add')) {
        return animated(Add, HOVER.turn, color);
    }
    if (is('discover', 'search')) {
        return animated(Search, HOVER.search, color);
    }
    if (is('unpairDevice', 'unpair')) {
        return <LinkOff style={{ color }} />;
    }
    if (is('pairDevice', 'pair')) {
        return <LinkIcon style={{ color }} />;
    }
    if (is('identify')) {
        return animated(NotListedLocation, HOVER.hop, color);
    }
    if (is('play')) {
        return animated(PlayArrow, HOVER.nudge, color);
    }
    if (is('stop')) {
        return <Stop style={{ color }} />;
    }
    if (is('pause')) {
        return <Pause style={{ color }} />;
    }
    if (is('next')) {
        return animated(SkipNext, HOVER.nudge, color);
    }
    if (is('previous')) {
        return <SkipPrevious style={{ color }} />;
    }
    if (is('forward')) {
        return animated(FastForward, HOVER.nudge, color);
    }
    if (is('rewind')) {
        return <FastRewind style={{ color }} />;
    }
    if (is('lamp', 'light')) {
        return animated(Lightbulb, HOVER.glow, color);
    }
    if (is('backlight')) {
        return animated(Fluorescent, HOVER.glow, color);
    }
    if (is('dimmer')) {
        return animated(WbIncandescent, HOVER.glow, color);
    }
    if (is('socket')) {
        return <Power style={{ color }} />;
    }
    if (is('settings')) {
        return animated(Settings, HOVER.gear, color);
    }
    if (is('users', 'group')) {
        return <Group style={{ color }} />;
    }
    if (is('user')) {
        return <Person style={{ color }} />;
    }
    if (is('update')) {
        return animated(Upgrade, HOVER.hop, color);
    }
    if (is('qrcode')) {
        return animated(QrCode, HOVER.tick, color);
    }
    if (is('info')) {
        return animated(Info, HOVER.tick, color);
    }
    if (is('lines')) {
        return <Article style={{ color }} />;
    }
    if (is('web')) {
        return animated(Launch, HOVER.launch, color);
    }
    if (is('battery')) {
        return <BatteryFull style={{ color }} />;
    }
    if (is('batteryLow', 'batteryAlert')) {
        return <BatteryAlert style={{ color }} />;
    }
    if (is('batteryCharging')) {
        return <BatteryChargingFull style={{ color }} />;
    }
    if (noDefaultIcon) {
        return null;
    }
    return <QuestionMark style={{ color }} />;
}

export function renderControlIcon(
    action: ControlBase,
    colors?: { primary: string; secondary: string },
    value?: string | number | boolean | null,
    noDefaultIcon?: boolean,
): React.JSX.Element | null {
    if (!action) {
        return null;
    }

    let color = (value && action.colorOn) || action.color || (action.state ? 'primary' : 'inherit');

    if (colors) {
        if (color === 'primary') {
            color = colors.primary;
        } else if (color === 'secondary') {
            color = colors.secondary;
        }
    }

    // A play or pause toggle shows what a click does: play while it is stopped, pause while it runs.
    // The symbol morphs from one into the other.
    const isPlayPause =
        'type' in action &&
        action.type === 'icon' &&
        !action.iconOn &&
        (action.id === 'play' ||
            action.id === 'pause' ||
            action.icon === 'play' ||
            action.icon === 'pause' ||
            action.icon === 'fa-play' ||
            action.icon === 'fa-pause');
    if (isPlayPause) {
        return (
            <IconPlayPause
                running={!!value}
                style={{ color }}
            />
        );
    }

    if (action.icon?.startsWith('fa-') || action.icon?.startsWith('fas')) {
        return getFaIcon(action.icon, color);
    }
    if (value && action.iconOn?.startsWith('data:image')) {
        return (
            <Icon
                src={action.iconOn}
                style={{ color }}
            />
        );
    }
    if (action.icon?.startsWith('data:image')) {
        return (
            <Icon
                src={action.icon}
                style={{ color }}
            />
        );
    }
    if (!noDefaultIcon) {
        return getIconByName(action.id, action.icon, color);
    }
    // Without the fallback symbol, an icon given by name (e.g. "previous") is still shown
    return action.icon ? getIconByName(action.icon, undefined, color, true) : null;
}

/**
 * Render an icon that is given as a plain name (and not as a part of an action or control)
 *
 * @param icon `fa-*` name, `data:image/...` string, URL or one of the names supported by `getIconByName`
 * @param color color of the icon
 * @param noDefaultIcon if true, no "question mark" icon will be returned for unknown or missing names
 */
export function renderIcon(icon?: string, color?: string, noDefaultIcon?: boolean): React.JSX.Element | null {
    if (!icon) {
        return noDefaultIcon ? null : <QuestionMark style={{ color }} />;
    }
    if (icon.startsWith('fa-') || icon.startsWith('fas')) {
        return getFaIcon(icon, color);
    }
    if (
        icon.startsWith('data:image') ||
        icon.startsWith('http://') ||
        icon.startsWith('https://') ||
        icon.includes('/') ||
        /\.(png|jpe?g|svg|gif|webp|ico)$/i.test(icon)
    ) {
        return (
            <Icon
                src={icon}
                style={{ color }}
            />
        );
    }
    return getIconByName(icon, undefined, color, noDefaultIcon);
}

/**
 * Resolve the color of a status indicator.
 *
 * The semantic tokens use the same colors as the built-in status icons, but adapted to the theme,
 * so custom indicators do not look foreign next to connection, battery, warning and update.
 *
 * @param color semantic token, `primary`, `secondary` or an explicit CSS color
 * @param theme current theme
 */
export function getIndicatorColor(color: IndicatorColor | undefined, theme: IobTheme): string | undefined {
    if (!color) {
        return undefined;
    }
    const dark = theme.palette.mode === 'dark';

    switch (color) {
        case 'ok':
            return dark ? '#5cff5c' : '#00ac00';
        case 'warning':
            return dark ? '#ffa733' : '#da8200';
        case 'error':
            return dark ? '#ff5c5c' : '#ff0000';
        case 'info':
            return dark ? '#64b5f6' : '#2196f3';
        case 'inactive':
            return '#8a8a8a';
        case 'primary':
            return theme.palette.primary.main;
        case 'secondary':
            return theme.palette.secondary.main;
        default:
            return color;
    }
}

export function renderActionIcon(action: ActionBase, noDefaultIcon?: boolean): React.JSX.Element | null {
    if (!action) {
        return null;
    }

    if (action.icon?.startsWith('fa-') || action.icon?.startsWith('fas')) {
        return getFaIcon(action.icon, action.color);
    }
    if (action.icon?.startsWith('data:image')) {
        return (
            <Icon
                src={action.icon}
                style={{ color: action.color }}
            />
        );
    }
    return getIconByName(action.id, action.icon, action.color, noDefaultIcon);
}

let language: ioBroker.Languages;

/**
 * Get Translation
 */
export function getTranslation(
    /** Text to translate */
    text: ioBroker.StringOrTranslated,
    noTranslation?: boolean,
): string {
    language ||= I18n.getLanguage();

    if (typeof text === 'object') {
        return text[language] || text.en;
    }

    return noTranslation ? text : I18n.t(text);
}

/**
 * Resolve a possibly translated text into the current language.
 *
 * Unlike `getTranslation`, a plain string is returned untouched: device names, models and
 * manufacturers are data, not keys of the i18n dictionary.
 */
export function getText(text: ioBroker.StringOrTranslated | undefined): string | undefined {
    if (typeof text === 'object') {
        language ||= I18n.getLanguage();
        return text[language] || text.en;
    }

    return text;
}
