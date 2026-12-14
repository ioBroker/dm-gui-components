import { type JSX } from 'react';
import { type Connection } from '@iobroker/gui-components';
import type { ControlBase, DeviceControl, DeviceId } from './protocol/api';
import { type ControlHandler, type ControlStateHandler } from './roleControls';
/** True if the control belongs to the media player of the device */
export declare function isMediaControl(control: ControlBase): boolean;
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
export declare function MediaPlayer(props: MediaPlayerProps): JSX.Element;
/**
 * Play/pause on the card itself, next to the button that opens the player. `null` if the controls cannot start
 * or pause anything.
 */
export declare function MediaPlayButton(props: {
    deviceId: DeviceId;
    controls: DeviceControl[];
    socket: Connection;
    controlHandler: ControlHandler;
    controlStateHandler: ControlStateHandler;
    disabled?: boolean;
    offline?: boolean;
}): JSX.Element | null;
