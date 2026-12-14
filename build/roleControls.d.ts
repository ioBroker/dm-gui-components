import type { Connection } from '@iobroker/gui-components';
import type { ControlBase, ControlRole, ControlState, DeviceControl, DeviceId } from './protocol/api';
export type ControlHandler = (deviceId: DeviceId, control: ControlBase, state: ControlState) => () => Promise<ioBroker.State | null>;
export type ControlStateHandler = (deviceId: DeviceId, control: ControlBase) => () => Promise<ioBroker.State | null>;
/** The control of each role; the first one wins if a role is given twice */
export declare function byRole(controls: DeviceControl[]): Partial<Record<ControlRole, DeviceControl>>;
/** A control of type `info` only shows its value */
export declare function isClickable(control: DeviceControl | undefined): control is DeviceControl;
export declare function isTrue(value: ControlState | undefined): boolean;
export declare function toNumber(value: ControlState | undefined): number | undefined;
export declare function toText(value: ControlState | undefined): string;
/** Sets a value; with `ts` only if it is not older than the one shown, with `lc` also when it changed last */
export type ApplyValue = (id: string, value: ControlState, ts?: number, lc?: number) => void;
/**
 * The values of the controls, live, and when each one changed last (`lc` of the state, if the backend sends it).
 *
 * Like `DeviceControl`: the states are subscribed, and on every change the value is asked from the backend, which
 * may map it. A value is only taken over if it is not older than the one already shown.
 */
export declare function useControlValues(deviceId: DeviceId, controls: DeviceControl[], socket: Connection, controlStateHandler: ControlStateHandler): [Record<string, ControlState | undefined>, ApplyValue, Record<string, number | undefined>];
/** Sends a value to the backend and takes over the answer */
export declare function useSend(deviceId: DeviceId, controlHandler: ControlHandler, apply: ApplyValue): (control: DeviceControl, value: ControlState) => Promise<void>;
