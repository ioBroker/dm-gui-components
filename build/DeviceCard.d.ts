import { PureComponent, type JSX } from 'react';
import { type Connection, type IobTheme, type ThemeName, type ThemeType } from '@iobroker/gui-components';
import type { ActionBase, ControlBase, ControlState, DeviceDetails, DeviceControl, DeviceInfo, DeviceId } from './protocol/api';
import type { StateOrObjectHandler } from './StateOrObjectHandler';
import type { ResolvedDeviceFields } from './DeviceFields';
export type { DeviceFilterField } from './DeviceFields';
/**
 * Footprint of a card. The list needs it to give a not yet rendered card a placeholder of exactly
 * the same size, so that neither the layout nor the length of the scrollbar changes.
 */
export declare const CARD_WIDTH = 300;
export declare const CARD_MIN_HEIGHT = 250;
export declare const CARD_MARGIN = 8;
export declare const SMALL_CARD_WIDTH = 210;
export declare const SMALL_CARD_MIN_HEIGHT = 190;
export declare const SMALL_CARD_MARGIN = 5;
interface DeviceCardProps {
    id: DeviceId;
    identifierLabel: ioBroker.StringOrTranslated;
    device: DeviceInfo;
    /**
     * The device fields resolved by the list. They may be bound to a state or an object, and the
     * list resolves them centrally: a card that is not rendered cannot resolve its own name, and
     * the filter of the list needs the values of all devices, not only of the rendered ones.
     */
    fields: ResolvedDeviceFields;
    /** Handler of the whole list, so that identical states/objects are only subscribed once */
    stateOrObjectHandler: StateOrObjectHandler;
    instanceId: string;
    socket: Connection;
    uploadImagesToInstance?: string;
    deviceHandler: (deviceId: DeviceId, action: ActionBase) => () => void;
    controlHandler: (deviceId: DeviceId, control: ControlBase, state: ControlState) => () => Promise<ioBroker.State | null>;
    controlStateHandler: (deviceId: DeviceId, control: ControlBase) => () => Promise<ioBroker.State | null>;
    smallCards?: boolean;
    /** The card is rendered inside a container that already has the footprint of a card */
    fillContainer?: boolean;
    alive: boolean;
    themeName: ThemeName;
    themeType: ThemeType;
    theme: IobTheme;
    isFloatComma: boolean;
    dateFormat: string;
    /** IDs of configurable indicators the user has switched off */
    hiddenIndicators?: string[];
}
interface DeviceCardState {
    open: boolean;
    details: DeviceDetails | null;
    data: Record<string, any>;
    showControlDialog: boolean;
    /** The big view of the camera is open */
    showCamera: boolean;
    /** Icon read from the file storage or picked by the user. Overrides `fields.icon` */
    localIcon?: string;
    /**
     * The connection of the device, live. Only watched if an action or a control needs the connection
     * (`needsConnection`): those are hidden or disabled while it is `disconnected`.
     */
    connection?: string;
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
export default class DeviceCard extends PureComponent<DeviceCardProps, DeviceCardState> {
    /** True as long as the component is mounted; guards the asynchronous icon loading */
    private mounted;
    /** Subscription of the connection, see `DeviceCardState.connection` */
    private connectionSubscription;
    /** Identifies the current subscription of the connection: values of an older one are dropped */
    private connectionToken;
    /**
     * The controls of the camera and of the player, filtered once per list of controls: the same array as long as
     * the controls stay, so the camera and the player do not subscribe their states anew on each rendering
     */
    private roleControls;
    constructor(props: DeviceCardProps);
    /**
     * Key of the icon in the file storage, or `null` if the device brings its own icon.
     *
     * The file is named after manufacturer and model, both of which may be bound to a state or an
     * object and therefore arrive only after the first render.
     */
    private static iconCacheKey;
    fetchIcon(): Promise<void>;
    componentDidMount(): void;
    /** True if an action or a control of the device works only while it is connected */
    private needsConnection;
    /** Watches the connection of the device, if anything depends on it */
    private watchConnection;
    private unwatchConnection;
    /** True if the device is disconnected: actions and controls with `needsConnection` do not work now */
    private isOffline;
    /** The actions of the device without the ones that do not work while it is disconnected */
    private getActions;
    componentDidUpdate(prevProps: DeviceCardProps): void;
    componentWillUnmount(): void;
    /**
     * Load the device details
     */
    loadDetails(): Promise<void>;
    /**
     * Copy the device ID to the clipboard. The copy symbol shows a check mark as confirmation.
     */
    copyToClipboard: () => void;
    renderDialog(): JSX.Element | null;
    renderControlItems(controls: DeviceControl[], allControls: DeviceControl[], colors: {
        primary: string;
        secondary: string;
    }, parentGroupId?: string): JSX.Element[];
    /** The controls of the camera and of the player, see `roleControls` */
    private getRoleControls;
    /** The controls that are not part of the camera: the camera has its picture and its big view */
    private getOtherControls;
    /** The controls of the device that work now: without the ones that need the connection while it is lost */
    private getUsableControls;
    /** The controls with a media role: shown together as one player */
    private getMediaControls;
    /** The controls with a camera role, if the device has a camera (`link.camera`) */
    private getCameraControls;
    /** The camera can show pictures now: not while the connection it needs is lost */
    private isCameraUsable;
    closeCamera: () => void;
    openCamera: () => void;
    renderCameraDialog(): JSX.Element | null;
    /** The button that opens the big view of the camera, next to the controls */
    renderCameraButton(): JSX.Element | null;
    closeControlDialog: () => void;
    renderControlDialog(): JSX.Element | null;
    renderControls(): JSX.Element | null;
    /** The controls besides the camera: play/pause and the player, one control directly, or the control dialog */
    renderOtherControls(): JSX.Element | null;
    /**
     * IDs of all actions that are not rendered as a normal button in the footer, because they
     * already have their place in the status line: the reserved actions, the actions with
     * `placement: 'status'` and the actions referenced by a custom indicator.
     */
    private getStatusActionIds;
    /** True if at least one action is left for the button row at the bottom of the card */
    private hasFooterActions;
    /** Resolve how a custom indicator behaves on click by looking up the referenced action */
    private resolveIndicatorAction;
    /** Custom indicators and the actions that requested to be shown in the status line */
    renderIndicators(): JSX.Element | null;
    renderActions(): JSX.Element[] | null;
    /** Color of the device symbol and of the glyph on it */
    getAccent(theme: IobTheme): {
        background: string;
        color: string;
    };
    /** The device symbol with the LED and, if allowed, the image upload */
    renderAvatar(name: string, small: boolean): JSX.Element;
    /** The switch that enables or disables the device */
    renderEnabled(small: boolean): JSX.Element | null;
    /** Identifier, manufacturer and model as a table of labels and values */
    renderFacts(): JSX.Element | null;
    render(): JSX.Element;
}
type DeviceCardSkeletonProps = Pick<DeviceCardProps, 'smallCards' | 'theme'>;
/** Placeholder of a device that is not loaded yet, with the layout of the card */
export declare class DeviceCardSkeleton extends PureComponent<DeviceCardSkeletonProps> {
    constructor(props: DeviceCardSkeletonProps);
    render(): JSX.Element;
}
