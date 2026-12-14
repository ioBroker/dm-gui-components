import React, { PureComponent, useState } from 'react';
import { Close as CloseIcon, VideogameAsset as ControlIcon, MoreVert as MoreVertIcon, QueueMusic as PlayerIcon, Videocam as CameraIcon, } from '@mui/icons-material';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Tooltip, Typography, Accordion, AccordionSummary, AccordionDetails, } from '@mui/material';
import { DeviceTypeIcon, Utils, Icon, IconCopyToClipboard, IconFolder, } from '@iobroker/gui-components';
import DeviceActionButton from './DeviceActionButton';
import DeviceControlComponent from './DeviceControl';
import { MediaPlayButton, MediaPlayer, isMediaControl } from './MediaPlayer';
import { CameraDialog, CameraTile, isCameraControl, isCameraDevice } from './CameraView';
import DeviceImageUpload from './DeviceImageUpload';
import DeviceStatusComponent, { DeviceLed } from './DeviceStatus';
import JsonConfig from './JsonConfig';
import { StatusIndicators } from './StatusIndicator';
import Switch from './Switch';
import { getText, getTranslation } from './Utils';
import { ensureDmStyles, getThemeVars } from './styles';
/** Reserved action names (this is copied from https://github.com/ioBroker/dm-utils/blob/main/src/types/base.ts as we can only have type references to dm-utils) */
const ACTIONS = {
    /** This action will be called when the user clicks on the connection icon */
    STATUS: 'status',
    /** This action will be called when the user clicks on the enabled / disabled icon. The enabled/disabled icon will be shown only if the node status has the "enabled" flag set to false or true */
    ENABLE_DISABLE: 'enable/disable',
    /** This action will be called when the user clicks on the update indicator. The update indicator is shown only if `DeviceInfo.update.available` is true */
    UPDATE: 'update',
    /** This action will be called when the user clicks on the battery indicator. The battery indicator is shown only if the node status has the "battery" property */
    BATTERY: 'battery',
};
/**
 * Footprint of a card. The list needs it to give a not yet rendered card a placeholder of exactly
 * the same size, so that neither the layout nor the length of the scrollbar changes.
 */
export const CARD_WIDTH = 300;
export const CARD_MIN_HEIGHT = 250;
export const CARD_MARGIN = 8;
export const SMALL_CARD_WIDTH = 210;
export const SMALL_CARD_MIN_HEIGHT = 190;
export const SMALL_CARD_MARGIN = 5;
const cardSize = { width: CARD_WIDTH, minHeight: CARD_MIN_HEIGHT, margin: CARD_MARGIN };
const smallCardSize = {
    width: SMALL_CARD_WIDTH,
    minHeight: SMALL_CARD_MIN_HEIGHT,
    margin: SMALL_CARD_MARGIN,
};
/** A card that sits in a container which already has the footprint of a card */
const filledCardSize = { width: '100%', margin: 0 };
const tooltipSlotProps = { popper: { sx: { pointerEvents: 'none' } } };
/**
 * Icons read from the file storage of the adapter, keyed by `<instance>/<file>`.
 *
 * A card is unmounted and mounted again while scrolling, and without this cache every one of those
 * would repeat the `readFile` round trip for an icon that is very often not there at all.
 */
const fileIconCache = new Map();
/**
 * True if the icon is a picture (a photo of the device, an uploaded image). A picture keeps its own
 * colors and sits on a neutral tile; a device type or a symbol takes the color of the device.
 */
function isPicture(src) {
    if (src.startsWith('data:image/svg')) {
        return false;
    }
    return src.startsWith('data:image') || src.includes('/') || /\.(png|jpe?g|gif|webp|ico|bmp)$/i.test(src);
}
/** The status entries of a device as a list */
function getStatusList(device) {
    if (!device.status) {
        return [];
    }
    return Array.isArray(device.status) ? device.status : [device.status];
}
/** A group of controls in the control dialog: the folder opens with the group */
function ControlGroup(props) {
    const [expanded, setExpanded] = useState(false);
    const { control } = props;
    return (React.createElement(Accordion, { expanded: expanded, onChange: (_e, isExpanded) => setExpanded(isExpanded), disableGutters: true },
        React.createElement(AccordionSummary, { expandIcon: React.createElement(IconFolder, { open: expanded }), 
            // The folder shows the state itself, it must not be turned around like the arrow
            sx: { '& .MuiAccordionSummary-expandIconWrapper.Mui-expanded': { transform: 'none' } } },
            React.createElement(Typography, { component: "span", style: { display: 'flex', alignItems: 'center', gap: 8, color: control.color } },
                control.icon ? React.createElement(Icon, { src: control.icon }) : null,
                getTranslation(control.label))),
        React.createElement(AccordionDetails, { style: { display: 'flex', flexDirection: 'column' } }, props.children)));
}
/**
 * Device Card Component.
 *
 * The card is laid out like the type plate of a device: its symbol (in the color of the device, with
 * an LED for the connection) and its name at the top, the status line below, then the facts and at
 * the bottom the actions. The status values are neutral while all is well and tinted when they need
 * attention, so that in a long list the devices with a problem stand out.
 *
 * A `PureComponent`: the list re-renders on every loading step, on every filter change and on every
 * resolved device value. Without the shallow property comparison all cards would be re-rendered
 * every time, so all properties the list passes down are kept stable there.
 */
export default class DeviceCard extends PureComponent {
    /** True as long as the component is mounted; guards the asynchronous icon loading */
    mounted = false;
    /** Subscription of the connection, see `DeviceCardState.connection` */
    connectionSubscription = null;
    /** Identifies the current subscription of the connection: values of an older one are dropped */
    connectionToken = null;
    /**
     * The controls of the camera and of the player, filtered once per list of controls: the same array as long as
     * the controls stay, so the camera and the player do not subscribe their states anew on each rendering
     */
    roleControls = {
        camera: [],
        media: [],
    };
    constructor(props) {
        super(props);
        ensureDmStyles();
        const cacheKey = DeviceCard.iconCacheKey(props);
        this.state = {
            open: false,
            details: null,
            data: {},
            showControlDialog: false,
            showCamera: false,
            // Take a known icon over directly, so a card that is scrolled back into view does not flicker
            localIcon: cacheKey ? fileIconCache.get(cacheKey) : undefined,
        };
    }
    /**
     * Key of the icon in the file storage, or `null` if the device brings its own icon.
     *
     * The file is named after manufacturer and model, both of which may be bound to a state or an
     * object and therefore arrive only after the first render.
     */
    static iconCacheKey(props) {
        if (props.device.icon) {
            return null;
        }
        const manufacturer = props.fields.manufacturer;
        const model = props.fields.model;
        const fileName = `${manufacturer ? `${manufacturer}_` : ''}${model || JSON.stringify(props.device.id)}`;
        return `${props.instanceId.replace('system.adapter.', '')}/${fileName}.webp`;
    }
    async fetchIcon() {
        const cacheKey = DeviceCard.iconCacheKey(this.props);
        if (cacheKey) {
            const cached = fileIconCache.get(cacheKey);
            if (cached !== undefined) {
                if (this.state.localIcon !== cached) {
                    this.setState({ localIcon: cached });
                }
                return;
            }
            const [adapter, ...rest] = cacheKey.split('/');
            try {
                const file = await this.props.socket.readFile(adapter, rest.join('/'), true);
                const localIcon = file ? `data:${file.mimeType};base64,${file.file}` : '';
                fileIconCache.set(cacheKey, localIcon);
                if (!this.mounted) {
                    return;
                }
                this.setState({ localIcon });
            }
            catch {
                fileIconCache.set(cacheKey, '');
                if (this.mounted && this.state.localIcon) {
                    this.setState({ localIcon: '' });
                }
            }
        }
    }
    componentDidMount() {
        this.mounted = true;
        void this.fetchIcon().catch(e => console.error(e));
        this.watchConnection();
    }
    /** True if an action or a control of the device works only while it is connected */
    needsConnection() {
        return (!!this.props.device.actions?.some(action => action.needsConnection) ||
            !!this.props.device.controls?.some(control => control.needsConnection));
    }
    /** Watches the connection of the device, if anything depends on it */
    watchConnection() {
        this.unwatchConnection();
        if (!this.needsConnection()) {
            if (this.state.connection !== undefined) {
                this.setState({ connection: undefined });
            }
            return;
        }
        const status = getStatusList(this.props.device)[0];
        const item = typeof status === 'string' ? status : status?.connection;
        const token = {};
        this.connectionToken = token;
        // The handler shares the subscription with the LED of the card, so this costs no extra round trip.
        // For a plain value the callback comes at once, still inside `addListener`.
        this.connectionSubscription = this.props.stateOrObjectHandler.addListener(item, connection => {
            if (this.mounted && this.connectionToken === token && connection !== this.state.connection) {
                this.setState({ connection });
            }
        });
    }
    unwatchConnection() {
        this.connectionToken = null;
        if (this.connectionSubscription) {
            const subscription = this.connectionSubscription;
            this.connectionSubscription = null;
            void subscription.then(sub => sub.unsubscribe());
        }
    }
    /** True if the device is disconnected: actions and controls with `needsConnection` do not work now */
    isOffline() {
        return this.state.connection === 'disconnected';
    }
    /** The actions of the device without the ones that do not work while it is disconnected */
    getActions() {
        const actions = this.props.device.actions;
        return this.isOffline() ? actions?.filter(action => !action.needsConnection) : actions;
    }
    componentDidUpdate(prevProps) {
        if (prevProps.device.status !== this.props.device.status ||
            prevProps.device.actions !== this.props.device.actions ||
            prevProps.device.controls !== this.props.device.controls) {
            this.watchConnection();
        }
        // The icon is looked up in the file storage under `<manufacturer>_<model>`. Both may be bound
        // to a state or an object and therefore arrive only after the first render.
        if (prevProps.fields.manufacturer !== this.props.fields.manufacturer ||
            prevProps.fields.model !== this.props.fields.model ||
            prevProps.device.icon !== this.props.device.icon) {
            void this.fetchIcon().catch(e => console.error(e));
        }
    }
    componentWillUnmount() {
        this.mounted = false;
        this.unwatchConnection();
    }
    /**
     * Load the device details
     */
    async loadDetails() {
        console.log(`Loading device details for`, this.props.device.id, `... from ${this.props.instanceId}`);
        const details = await this.props.socket.sendTo(this.props.instanceId, 'dm:deviceDetails', this.props.device.id);
        console.log(`Got device details for`, this.props.device.id, details);
        this.setState({ details, data: details?.data || {} });
    }
    /**
     * Copy the device ID to the clipboard. The copy symbol shows a check mark as confirmation.
     */
    copyToClipboard = () => {
        const textToCopy = this.props.fields.identifier;
        if (textToCopy) {
            Utils.copyToClipboard(textToCopy);
        }
    };
    renderDialog() {
        if (!this.state.open || !this.state.details) {
            return null;
        }
        return (React.createElement(Dialog, { open: !0, maxWidth: "md", onClose: () => this.setState({ open: false }) },
            React.createElement(DialogContent, null,
                React.createElement(JsonConfig, { instanceId: this.props.instanceId, socket: this.props.socket, schema: this.state.details.schema, data: this.state.data, onChange: (data) => data && this.setState({ data }), themeName: this.props.themeName, themeType: this.props.themeType, theme: this.props.theme, isFloatComma: this.props.isFloatComma, dateFormat: this.props.dateFormat })),
            React.createElement(DialogActions, null,
                React.createElement(Button, { disabled: !this.props.alive, variant: "contained", color: "primary", onClick: () => this.setState({ open: false }), autoFocus: true }, getTranslation('closeButtonText')))));
    }
    renderControlItems(controls, allControls, colors, parentGroupId) {
        return controls
            .filter(control => (parentGroupId ? control.group === parentGroupId : !control.group))
            .map(control => {
            if (control.type === 'group') {
                const children = allControls.filter(ctrl => ctrl.group === control.id);
                return (React.createElement(ControlGroup, { key: control.id, control: control }, this.renderControlItems(children, allControls, colors, control.id)));
            }
            return (React.createElement(DeviceControlComponent, { disabled: this.isOffline() && !!control.needsConnection, key: control.id, control: control, socket: this.props.socket, colors: colors, deviceId: this.props.device.id, controlHandler: this.props.controlHandler, controlStateHandler: this.props.controlStateHandler }));
        });
    }
    /** The controls of the camera and of the player, see `roleControls` */
    getRoleControls() {
        const controls = this.props.device.controls;
        if (this.roleControls.controls !== controls) {
            const list = controls || [];
            this.roleControls = {
                controls,
                camera: isCameraDevice(list) ? list.filter(isCameraControl) : [],
                media: list.filter(isMediaControl),
            };
        }
        return this.roleControls;
    }
    /** The controls that are not part of the camera: the camera has its picture and its big view */
    getOtherControls() {
        const controls = this.props.device.controls || [];
        const camera = this.getRoleControls().camera;
        return camera.length ? controls.filter(control => !camera.includes(control)) : controls;
    }
    /** The controls of the device that work now: without the ones that need the connection while it is lost */
    getUsableControls() {
        const controls = this.getOtherControls();
        return this.isOffline() ? controls.filter(control => !control.needsConnection) : controls;
    }
    /** The controls with a media role: shown together as one player */
    getMediaControls() {
        return this.getRoleControls().media;
    }
    /** The controls with a camera role, if the device has a camera (`link.camera`) */
    getCameraControls() {
        return this.getRoleControls().camera;
    }
    /** The camera can show pictures now: not while the connection it needs is lost */
    isCameraUsable() {
        const picture = this.getCameraControls().find(control => control.role === 'link.camera');
        return !!picture && !(this.isOffline() && picture.needsConnection);
    }
    closeCamera = () => this.setState({ showCamera: false });
    openCamera = () => this.setState({ showCamera: true });
    renderCameraDialog() {
        if (!this.state.showCamera || !this.props.alive) {
            return null;
        }
        return (React.createElement(Dialog, { open: !0, maxWidth: false, onClose: this.closeCamera, slotProps: { paper: { className: 'dm-cam-paper' } } },
            React.createElement(CameraDialog, { deviceId: this.props.device.id, controls: this.getCameraControls(), socket: this.props.socket, controlHandler: this.props.controlHandler, controlStateHandler: this.props.controlStateHandler, name: this.props.fields.name || '', offline: this.isOffline(), accent: this.props.theme.palette.primary.main, onClose: this.closeCamera })));
    }
    /** The button that opens the big view of the camera, next to the controls */
    renderCameraButton() {
        if (!this.getCameraControls().length || !this.isCameraUsable()) {
            return null;
        }
        return (React.createElement(Tooltip, { title: getTranslation('cameraOpen'), slotProps: tooltipSlotProps },
            React.createElement("span", null,
                React.createElement(IconButton, { size: "small", color: "primary", disabled: !this.props.alive, "aria-label": getTranslation('cameraOpen'), onClick: this.openCamera },
                    React.createElement(CameraIcon, { className: "dm-ani dm-ani-tick" })))));
    }
    closeControlDialog = () => this.setState({ showControlDialog: false });
    renderControlDialog() {
        if (!this.state.showControlDialog || !this.props.alive) {
            return null;
        }
        const colors = { primary: '#111', secondary: '#888' };
        const allControls = this.getOtherControls();
        const mediaControls = this.getMediaControls();
        if (mediaControls.length) {
            // A player: the controls with a media role together, the others below it as usual
            const otherControls = allControls.filter(control => !isMediaControl(control));
            return (React.createElement(Dialog, { open: !0, maxWidth: false, onClose: this.closeControlDialog, slotProps: { paper: { className: 'dm-mp-paper' } } },
                React.createElement(MediaPlayer, { deviceId: this.props.device.id, controls: mediaControls, socket: this.props.socket, controlHandler: this.props.controlHandler, controlStateHandler: this.props.controlStateHandler, name: this.props.fields.name || '', offline: this.isOffline(), accent: this.props.theme.palette.primary.main, onClose: this.closeControlDialog }),
                otherControls.length ? (React.createElement("div", { className: "dm-mp-extra", style: {
                        backgroundColor: this.props.theme.palette.background.paper,
                        color: this.props.theme.palette.text.primary,
                    } }, this.renderControlItems(otherControls, otherControls, colors))) : null));
        }
        return (React.createElement(Dialog, { open: !0, onClose: this.closeControlDialog },
            React.createElement(DialogTitle, { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                this.props.fields.name,
                React.createElement(IconButton, { onClick: this.closeControlDialog },
                    React.createElement(CloseIcon, null))),
            React.createElement(DialogContent, { style: { display: 'flex', flexDirection: 'column' } }, this.renderControlItems(allControls, allControls, colors))));
    }
    renderControls() {
        const camera = this.renderCameraButton();
        const others = this.renderOtherControls();
        if (camera && others) {
            return (React.createElement(React.Fragment, null,
                camera,
                others));
        }
        return camera || others;
    }
    /** The controls besides the camera: play/pause and the player, one control directly, or the control dialog */
    renderOtherControls() {
        const colors = { primary: '#111', secondary: '#888' };
        const controls = this.getUsableControls();
        if (!controls.length) {
            return null;
        }
        const mediaControls = this.getMediaControls();
        if (mediaControls.length) {
            // A player: play/pause right on the card, the whole player in the dialog
            return (React.createElement(React.Fragment, null,
                React.createElement(MediaPlayButton, { deviceId: this.props.device.id, controls: mediaControls, socket: this.props.socket, controlHandler: this.props.controlHandler, controlStateHandler: this.props.controlStateHandler, disabled: !this.props.alive, offline: this.isOffline() }),
                React.createElement(Tooltip, { title: getTranslation('mediaOpenPlayer'), slotProps: tooltipSlotProps },
                    React.createElement("span", null,
                        React.createElement(IconButton, { size: "small", color: "primary", disabled: !this.props.alive, "aria-label": getTranslation('mediaOpenPlayer'), onClick: () => this.setState({ showControlDialog: true }) },
                            React.createElement(PlayerIcon, { className: "dm-ani dm-ani-tick" }))))));
        }
        const firstControl = controls[0];
        if (controls.length === 1 &&
            (firstControl.type === 'icon' || firstControl.type === 'switch') &&
            !firstControl.label) {
            // control can be placed in the button icon
            return (React.createElement(DeviceControlComponent, { disabled: !this.props.alive, control: firstControl, colors: colors, socket: this.props.socket, deviceId: this.props.device.id, controlHandler: this.props.controlHandler, controlStateHandler: this.props.controlStateHandler }));
        }
        // place a button and show a control dialog
        return (React.createElement(IconButton, { size: "small", color: "primary", disabled: !this.props.alive, onClick: () => this.setState({ showControlDialog: true }) },
            React.createElement(ControlIcon, { className: "dm-ani dm-ani-tick" })));
    }
    /**
     * IDs of all actions that are not rendered as a normal button in the footer, because they
     * already have their place in the status line: the reserved actions, the actions with
     * `placement: 'status'` and the actions referenced by a custom indicator.
     */
    getStatusActionIds() {
        const ids = new Set([ACTIONS.STATUS, ACTIONS.ENABLE_DISABLE, ACTIONS.UPDATE, ACTIONS.BATTERY]);
        for (const indicator of this.props.device.indicators || []) {
            if (indicator.actionId) {
                ids.add(indicator.actionId);
            }
        }
        for (const action of this.props.device.actions || []) {
            if (action.placement === 'status') {
                ids.add(action.id);
            }
        }
        return ids;
    }
    /** True if at least one action is left for the button row at the bottom of the card */
    hasFooterActions() {
        const statusActionIds = this.getStatusActionIds();
        return !!this.getActions()?.some(action => !statusActionIds.has(action.id));
    }
    /** Resolve how a custom indicator behaves on click by looking up the referenced action */
    resolveIndicatorAction = (actionId) => {
        const action = this.props.device.actions?.find(a => a.id === actionId);
        // The indicator stays, but a click on it does nothing while the action cannot work
        const unavailable = !!action?.needsConnection && this.isOffline();
        if (!action) {
            console.warn(`Indicator of device ${JSON.stringify(this.props.device.id)} references the unknown action "${actionId}"`);
            return undefined;
        }
        if ('url' in action && action.url) {
            return { url: getTranslation(action.url), disabled: action.disabled || unavailable };
        }
        return {
            onClick: this.props.deviceHandler(this.props.device.id, action),
            disabled: action.disabled || unavailable,
        };
    };
    /** Custom indicators and the actions that requested to be shown in the status line */
    renderIndicators() {
        const reserved = [ACTIONS.STATUS, ACTIONS.ENABLE_DISABLE, ACTIONS.UPDATE, ACTIONS.BATTERY];
        const statusActions = this.getActions()?.filter(a => a.placement === 'status' && !reserved.includes(a.id)) || [];
        // An indicator switched off by the user is not shown at all. An action referenced by it stays
        // out of the footer too, as hiding the indicator was an explicit decision of the user.
        const indicators = this.props.hiddenIndicators?.length
            ? this.props.device.indicators?.filter(indicator => !this.props.hiddenIndicators.includes(indicator.id))
            : this.props.device.indicators;
        if (!indicators?.length && !statusActions.length) {
            return null;
        }
        return (React.createElement(StatusIndicators, { indicators: indicators, theme: this.props.theme, stateOrObjectHandler: this.props.stateOrObjectHandler, disabled: !this.props.alive, resolveAction: this.resolveIndicatorAction, 
            // The indicators flow in the status line together with the built-in values
            style: { display: 'contents' } }, statusActions.map(action => (React.createElement(DeviceActionButton, { disabled: !this.props.alive, key: action.id, deviceId: this.props.device.id, action: action, deviceHandler: this.props.deviceHandler })))));
    }
    renderActions() {
        const statusActionIds = this.getStatusActionIds();
        const actions = this.getActions()?.filter(a => !statusActionIds.has(a.id));
        return actions?.length
            ? actions.map(a => (React.createElement(DeviceActionButton, { disabled: !this.props.alive, key: a.id, deviceId: this.props.device.id, action: a, deviceHandler: this.props.deviceHandler })))
            : null;
    }
    /** Color of the device symbol and of the glyph on it */
    getAccent(theme) {
        const backgroundColor = this.props.fields.backgroundColor === 'primary'
            ? theme.palette.primary.main
            : this.props.fields.backgroundColor === 'secondary'
                ? theme.palette.secondary.main
                : this.props.fields.backgroundColor || theme.palette.secondary.main;
        let color;
        if (this.props.fields.color &&
            this.props.fields.color !== 'primary' &&
            this.props.fields.color !== 'secondary') {
            // Color was directly defined
            color = this.props.fields.color;
        }
        else if (this.props.fields.color === 'primary') {
            color = theme.palette.primary.main;
        }
        else if (this.props.fields.color === 'secondary') {
            color = theme.palette.secondary.main;
        }
        else {
            // Color was not defined
            if (this.props.fields.backgroundColor === 'primary') {
                color = theme.palette.primary.contrastText;
            }
            else if (this.props.fields.backgroundColor === 'secondary' || !this.props.fields.backgroundColor) {
                color = theme.palette.secondary.contrastText;
            }
            else {
                color = Utils.invertColor(backgroundColor, true);
            }
        }
        return { background: backgroundColor, color };
    }
    /** The device symbol with the LED and, if allowed, the image upload */
    renderAvatar(name, small) {
        const iconSrc = this.state.localIcon || this.props.fields.icon;
        const picture = !!iconSrc && isPicture(iconSrc);
        const accent = this.getAccent(this.props.theme);
        const firstStatus = getStatusList(this.props.device)[0];
        let glyph;
        if (iconSrc) {
            // The size is given inline, because `DeviceTypeIcon` sets an inline size of its own
            const glyphSize = small ? 20 : 26;
            glyph = (React.createElement(DeviceTypeIcon, { src: iconSrc, className: "dm-avatar-glyph", style: picture
                    ? { width: '100%', height: '100%', objectFit: 'contain' }
                    : { width: glyphSize, height: glyphSize, color: accent.color } }));
        }
        else {
            // Without an icon, the initial of the name gives each device its own symbol
            glyph = React.createElement("span", { className: "dm-avatar-letter" }, Array.from(name.trim())[0] || '?');
        }
        return (React.createElement("div", { className: picture ? 'dm-avatar dm-avatar-img' : 'dm-avatar', style: picture
                ? undefined
                : {
                    '--dm-accent': accent.background,
                    '--dm-accent-text': accent.color,
                } },
            glyph,
            this.props.uploadImagesToInstance ? (React.createElement(DeviceImageUpload, { uploadImagesToInstance: this.props.uploadImagesToInstance, deviceId: this.props.device.id, manufacturer: this.props.fields.manufacturer, model: this.props.fields.model, onImageSelect: (imageData) => {
                    if (imageData) {
                        this.setState({ localIcon: imageData });
                    }
                }, socket: this.props.socket })) : null,
            firstStatus ? (React.createElement(DeviceLed, { status: firstStatus, stateOrObjectHandler: this.props.stateOrObjectHandler, alive: this.props.alive, enabled: this.props.fields.enabled })) : null));
    }
    /** The switch that enables or disables the device */
    renderEnabled(small) {
        if (typeof this.props.fields.enabled !== 'boolean') {
            return null;
        }
        const action = this.props.device.actions?.find(a => a.id === ACTIONS.ENABLE_DISABLE);
        const tooltip = this.props.fields.enabled
            ? getTranslation('disableIconTooltip')
            : getTranslation('enableIconTooltip');
        return (React.createElement("div", { className: "dm-status-end" },
            React.createElement(Tooltip, { title: tooltip, slotProps: tooltipSlotProps },
                React.createElement("div", null,
                    React.createElement(Switch, { size: small ? 'small' : undefined, checked: this.props.fields.enabled, disabled: !action || !this.props.alive, ariaLabel: tooltip, onChange: () => action && this.props.deviceHandler(this.props.device.id, action)(), theme: this.props.theme })))));
    }
    /** Identifier, manufacturer and model as a table of labels and values */
    renderFacts() {
        const { identifier, manufacturer, model } = this.props.fields;
        if (!identifier && !manufacturer && !model) {
            return null;
        }
        return (React.createElement("div", { className: "dm-facts" },
            identifier ? (React.createElement(React.Fragment, null,
                React.createElement("span", { className: "dm-fact-label" }, getText(this.props.identifierLabel)),
                React.createElement("span", { className: "dm-fact-copy" },
                    React.createElement("span", { title: identifier }, identifier),
                    React.createElement(Tooltip, { title: getTranslation('ctcButtonText'), slotProps: tooltipSlotProps },
                        React.createElement(IconButton, { size: "small", className: "dm-copy-btn", "aria-label": getTranslation('ctcButtonText'), onClick: this.copyToClipboard },
                            React.createElement(IconCopyToClipboard, null)))))) : null,
            manufacturer ? (React.createElement(React.Fragment, null,
                React.createElement("span", { className: "dm-fact-label" }, getTranslation('manufacturer')),
                React.createElement("span", { className: "dm-fact-value", title: manufacturer }, manufacturer))) : null,
            model ? (React.createElement(React.Fragment, null,
                React.createElement("span", { className: "dm-fact-label" }, getTranslation('model')),
                React.createElement("span", { className: "dm-fact-value", title: model }, model))) : null));
    }
    render() {
        const small = !!this.props.smallCards;
        const status = getStatusList(this.props.device);
        const name = this.state.details?.data?.name || this.props.fields.name || '';
        const off = this.props.fields.enabled === false;
        let className = small ? 'dm-card dm-small' : 'dm-card';
        if (off) {
            className += ' dm-off';
        }
        const size = this.props.fillContainer ? filledCardSize : small ? smallCardSize : cardSize;
        return (React.createElement("div", { className: className, style: { ...getThemeVars(this.props.theme), ...size } },
            React.createElement("div", { className: "dm-head" },
                this.renderAvatar(name, small),
                React.createElement("div", { className: "dm-name", title: name.length > (small ? 15 : 20) ? name : undefined }, name),
                this.props.fields.hasDetails ? (React.createElement("div", { className: "dm-head-end" },
                    React.createElement(IconButton, { size: "small", disabled: !this.props.alive, "aria-label": getTranslation('moreInformation'), onClick: () => {
                            if (!this.state.open) {
                                this.loadDetails().catch(console.error);
                                this.setState({ open: true });
                            }
                        } },
                        React.createElement(MoreVertIcon, { className: "dm-ani dm-ani-turn" })))) : null),
            React.createElement("div", { className: "dm-status" },
                status.map((s, i) => (React.createElement(DeviceStatusComponent, { key: i, socket: this.props.socket, deviceId: this.props.device.id, connectionType: this.props.fields.connectionType, status: s, statusAction: this.props.device.actions?.find(a => a.id === ACTIONS.STATUS), update: i === 0 ? this.props.device.update : undefined, updateAction: i === 0 ? this.props.device.actions?.find(a => a.id === ACTIONS.UPDATE) : undefined, batteryAction: this.props.device.actions?.find(a => a.id === ACTIONS.BATTERY), deviceHandler: this.props.deviceHandler, theme: this.props.theme, stateOrObjectHandler: this.props.stateOrObjectHandler }))),
                this.renderIndicators(),
                this.renderEnabled(small)),
            this.renderFacts(),
            this.getCameraControls().length ? (React.createElement("div", { className: "dm-custom" },
                React.createElement(CameraTile, { deviceId: this.props.device.id, controls: this.getCameraControls(), socket: this.props.socket, controlStateHandler: this.props.controlStateHandler, name: name, offline: this.isOffline(), disabled: !this.props.alive, paused: this.state.showCamera, onOpen: this.openCamera }))) : this.props.device.customInfo ? (React.createElement("div", { className: "dm-custom" },
                React.createElement(JsonConfig, { instanceId: this.props.instanceId, socket: this.props.socket, schema: this.props.device.customInfo.schema, data: this.props.device.customInfo.data || {}, onChange: (_data) => {
                        /* ignore */
                    }, themeName: this.props.themeName, themeType: this.props.themeType, theme: this.props.theme, isFloatComma: this.props.isFloatComma, dateFormat: this.props.dateFormat }))) : null,
            this.hasFooterActions() || this.getUsableControls().length || this.isCameraUsable() ? (React.createElement("div", { className: "dm-foot" },
                this.renderActions(),
                React.createElement("div", { className: "dm-foot-end" }, this.renderControls()))) : null,
            this.renderDialog(),
            this.renderControlDialog(),
            this.renderCameraDialog()));
    }
}
/** Placeholder of a device that is not loaded yet, with the layout of the card */
export class DeviceCardSkeleton extends PureComponent {
    constructor(props) {
        super(props);
        ensureDmStyles();
    }
    render() {
        const small = !!this.props.smallCards;
        return (React.createElement("div", { className: small ? 'dm-card dm-small dm-skeleton' : 'dm-card dm-skeleton', style: { ...getThemeVars(this.props.theme), ...(small ? smallCardSize : cardSize) } },
            React.createElement("div", { className: "dm-head" },
                React.createElement("div", { className: "dm-avatar" }),
                React.createElement("div", { className: "dm-name" },
                    React.createElement(Skeleton, { width: "70%" }))),
            React.createElement("div", { className: "dm-status" },
                React.createElement(Skeleton, { variant: "rounded", width: small ? 120 : 150, height: 20 })),
            React.createElement("div", { className: "dm-facts" }, [0, 1, 2].map(i => (React.createElement(React.Fragment, { key: i },
                React.createElement(Skeleton, { width: small ? 42 : 56 }),
                React.createElement(Skeleton, { width: `${70 - i * 12}%` }))))),
            React.createElement("div", { className: "dm-foot" },
                React.createElement(Skeleton, { variant: "rounded", width: small ? 110 : 150, height: 20 }))));
    }
}
//# sourceMappingURL=DeviceCard.js.map