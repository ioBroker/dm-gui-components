import { type JSX } from 'react';
import { type Connection } from '@iobroker/gui-components';
import type { ControlBase, DeviceControl, DeviceId } from './protocol/api';
import { type ControlHandler, type ControlStateHandler } from './roleControls';
/** True if the device has a camera: a control with the role `link.camera` */
export declare function isCameraDevice(controls: DeviceControl[] | undefined): boolean;
/** True if the control belongs to the camera of the device (only if it has one, see {@link isCameraDevice}) */
export declare function isCameraControl(control: ControlBase): boolean;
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
export declare function CameraTile(props: CameraProps & {
    /** The instance does not run */
    disabled: boolean;
    /** The big view is open and asks for the pictures itself */
    paused: boolean;
    onOpen: () => void;
}): JSX.Element;
/**
 * The camera big: the pictures one after the other, the PTZ buttons on the picture, below the presets and the events
 * with the time each one was last. Moves with the arrow keys, + and -, Home; F or a double click for the full screen.
 */
export declare function CameraDialog(props: CameraProps & {
    controlHandler: ControlHandler;
    /** The color of the theme */
    accent: string;
    onClose: () => void;
}): JSX.Element;
export {};
