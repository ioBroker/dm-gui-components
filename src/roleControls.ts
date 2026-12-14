/**
 * What the media player and the camera share: controls found by their `role`, their values live from the backend,
 * and sending a value.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Connection } from '@iobroker/gui-components';

import type { ControlBase, ControlRole, ControlState, DeviceControl, DeviceId } from './protocol/api';

export type ControlHandler = (
    deviceId: DeviceId,
    control: ControlBase,
    state: ControlState,
) => () => Promise<ioBroker.State | null>;
export type ControlStateHandler = (deviceId: DeviceId, control: ControlBase) => () => Promise<ioBroker.State | null>;

/** The control of each role; the first one wins if a role is given twice */
export function byRole(controls: DeviceControl[]): Partial<Record<ControlRole, DeviceControl>> {
    const result: Partial<Record<ControlRole, DeviceControl>> = {};
    for (const control of controls) {
        if (control.role && !result[control.role]) {
            result[control.role] = control;
        }
    }
    return result;
}

/** A control of type `info` only shows its value */
export function isClickable(control: DeviceControl | undefined): control is DeviceControl {
    return !!control && control.type !== 'info';
}

export function isTrue(value: ControlState | undefined): boolean {
    if (typeof value === 'string') {
        return ['true', '1', 'on', 'play', 'playing'].includes(value.trim().toLowerCase());
    }
    return value === true || (typeof value === 'number' && value > 0);
}

export function toNumber(value: ControlState | undefined): number | undefined {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value === 'string' && value.trim() !== '') {
        const number = Number(value);
        return Number.isFinite(number) ? number : undefined;
    }
    return undefined;
}

export function toText(value: ControlState | undefined): string {
    return value === null || value === undefined || value === false ? '' : String(value).trim();
}

/** Sets a value; with `ts` only if it is not older than the one shown, with `lc` also when it changed last */
export type ApplyValue = (id: string, value: ControlState, ts?: number, lc?: number) => void;

/**
 * The values of the controls, live, and when each one changed last (`lc` of the state, if the backend sends it).
 *
 * Like `DeviceControl`: the states are subscribed, and on every change the value is asked from the backend, which
 * may map it. A value is only taken over if it is not older than the one already shown.
 */
export function useControlValues(
    deviceId: DeviceId,
    controls: DeviceControl[],
    socket: Connection,
    controlStateHandler: ControlStateHandler,
): [Record<string, ControlState | undefined>, ApplyValue, Record<string, number | undefined>] {
    const [values, setValues] = useState<Record<string, ControlState | undefined>>(() => {
        const result: Record<string, ControlState | undefined> = {};
        for (const control of controls) {
            result[control.id] = control.state?.val;
        }
        return result;
    });
    const [changes, setChanges] = useState<Record<string, number | undefined>>(() => {
        const result: Record<string, number | undefined> = {};
        for (const control of controls) {
            result[control.id] = control.state?.lc || undefined;
        }
        return result;
    });
    const timestamps = useRef<Record<string, number>>({});

    const apply = useCallback<ApplyValue>((id, value, ts, lc): void => {
        if (ts !== undefined) {
            if (ts < (timestamps.current[id] || 0)) {
                return;
            }
            timestamps.current[id] = ts;
        }
        setValues(prev => (prev[id] === value ? prev : { ...prev, [id]: value }));
        if (lc) {
            setChanges(prev => (prev[id] === lc ? prev : { ...prev, [id]: lc }));
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        const subscriptions: { id: string; handler: (id: string, state: ioBroker.State | null | undefined) => void }[] =
            [];
        for (const control of controls) {
            const stateId = control.stateId;
            if (!stateId) {
                continue;
            }
            if (control.state?.ts) {
                timestamps.current[control.id] = Math.max(timestamps.current[control.id] || 0, control.state.ts);
            }
            const handler = (id: string, state: ioBroker.State | null | undefined): void => {
                if (id !== stateId || !state) {
                    return;
                }
                controlStateHandler(deviceId, control)()
                    .then(newState => {
                        if (!cancelled && newState?.ts) {
                            apply(control.id, newState.val, newState.ts, newState.lc);
                        }
                    })
                    .catch(e => console.error(`Cannot read the state of ${control.id}: ${e}`));
            };
            subscriptions.push({ id: stateId, handler });
            const result = socket.subscribeState(stateId, handler) as unknown;
            if (result instanceof Promise) {
                result.catch(e => console.error(`Cannot subscribe ${stateId}: ${e}`));
            }
        }
        return () => {
            cancelled = true;
            for (const { id, handler } of subscriptions) {
                socket.unsubscribeState(id, handler);
            }
        };
    }, [deviceId, controls, socket, controlStateHandler, apply]);

    return [values, apply, changes];
}

/** Sends a value to the backend and takes over the answer */
export function useSend(
    deviceId: DeviceId,
    controlHandler: ControlHandler,
    apply: ApplyValue,
): (control: DeviceControl, value: ControlState) => Promise<void> {
    return useCallback(
        async (control: DeviceControl, value: ControlState): Promise<void> => {
            try {
                const result = await controlHandler(deviceId, control, value)();
                if (result?.ts) {
                    apply(control.id, result.val, result.ts, result.lc);
                }
            } catch (e) {
                console.error(`Cannot control ${control.id}: ${e as Error}`);
            }
        },
        [deviceId, controlHandler, apply],
    );
}
