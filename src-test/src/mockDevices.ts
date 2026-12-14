import type { Connection } from '@iobroker/gui-components';

/** The device types of the mock, as icons of `DeviceTypeIcon`. `undefined`: no icon, the card shows the initial. */
const ICONS = ['light', 'socket', 'thermostat', undefined, 'dimmer', 'blind', 'temperature', 'motion', 'door', 'lock'];
const CONNECTION_TYPES = ['wifi', 'zigbee', 'lan', 'bluetooth', 'thread', undefined, 'z-wave'];
const BATTERIES: (number | string | boolean | undefined)[] = [100, 64, 42, 22, 8, 'charging', '3000', true, false, 90];
const LONG_NAMES = ['Living room ceiling light above the dining table', 'Garage door opener (left side)'];

interface MockDevice {
    id: string;
    name: string;
    [key: string]: unknown;
}

/** A cover for the mock player: drawn, so the test needs no image from the internet */
const MOCK_COVER = `data:image/svg+xml;base64,${btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">' +
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#ff5f6d"/><stop offset="0.55" stop-color="#7b2ff7"/><stop offset="1" stop-color="#0b1e5b"/>' +
        '</linearGradient></defs><rect width="300" height="300" fill="url(#g)"/>' +
        '<circle cx="210" cy="95" r="58" fill="#ffc371" opacity="0.9"/>' +
        '<path d="M0 230 Q75 170 150 215 T300 200 V300 H0Z" fill="#0b1e5b" opacity="0.75"/>' +
        '<text x="22" y="276" font-family="Arial" font-weight="700" font-size="30" fill="#fff">NIGHT DRIVE</text></svg>',
)}`;

/**
 * Controls of a media player (with `role`), as e.g. ioBroker.alexa2 sends them.
 *
 * @param playing whether it plays at the start
 * @param withCover whether a title with cover is loaded
 */
function mediaControls(playing: boolean, withCover: boolean): unknown[] {
    const info = (role: string, val: ioBroker.StateValue): unknown => ({
        id: role,
        type: 'info',
        role,
        needsConnection: true,
        state: { val, ts: 1 },
    });
    return [
        { id: 'playPause', type: 'icon', role: 'media.state', needsConnection: true, state: { val: playing, ts: 1 } },
        { id: 'previous', type: 'button', role: 'button.prev', needsConnection: true },
        { id: 'next', type: 'button', role: 'button.next', needsConnection: true },
        {
            id: 'volume',
            type: 'slider',
            role: 'level.volume',
            min: 0,
            max: 100,
            needsConnection: true,
            state: { val: 35, ts: 1 },
        },
        { id: 'shuffle', type: 'icon', role: 'media.mode.shuffle', needsConnection: true, state: { val: true, ts: 1 } },
        { id: 'repeat', type: 'icon', role: 'media.mode.repeat', needsConnection: true, state: { val: false, ts: 1 } },
        info('media.cover', withCover ? MOCK_COVER : ''),
        info('media.title', withCover ? 'Midnight City (Extended Version)' : ''),
        info('media.artist', withCover ? 'M83' : ''),
        info('media.album', withCover ? "Hurry Up, We're Dreaming" : ''),
        info('media.input', withCover ? 'Amazon Music' : ''),
        info('media.elapsed', withCover ? 83 : 0),
        info('media.duration', withCover ? 243 : 0),
    ];
}

/** Pan, tilt and zoom of a mock camera */
interface CameraView {
    pan: number;
    tilt: number;
    zoom: number;
}

/** The presets of the mock cameras */
const CAMERA_PRESETS: Record<string, CameraView> = {
    gate: { pan: -120, tilt: 0, zoom: 1.6 },
    door: { pan: 90, tilt: 10, zoom: 1.4 },
    street: { pan: 0, tilt: -20, zoom: 1 },
};

/**
 * A picture of a mock camera: a drawn garden with a house, seen with pan, tilt and zoom, and the time like the
 * text of a real camera, so every new picture can be seen
 *
 * @param name the name of the camera, in the picture
 * @param view where the camera looks
 */
function cameraPicture(name: string, view: CameraView): string {
    const now = new Date();
    const time = `${now.toLocaleDateString('en-CA')} ${now.toLocaleTimeString('de-DE')}`;
    const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">' +
        '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b8fd6"/><stop offset="1" stop-color="#cfe3f5"/></linearGradient></defs>' +
        `<g transform="translate(320 180) scale(${view.zoom}) translate(${-320 - view.pan} ${-180 + view.tilt})">` +
        '<rect x="-400" y="-300" width="1440" height="560" fill="url(#s)"/>' +
        '<circle cx="520" cy="70" r="34" fill="#ffe28a"/>' +
        '<rect x="-400" y="250" width="1440" height="400" fill="#4f8a3c"/>' +
        '<path d="M-400 250 Q-100 200 200 245 T900 235 T1040 250 V260 H-400Z" fill="#3f7a30"/>' +
        '<rect x="230" y="150" width="190" height="110" fill="#e8dcc6"/><path d="M215 155 L325 85 L435 155Z" fill="#a8452f"/>' +
        '<rect x="300" y="195" width="40" height="65" fill="#6b4226"/><rect x="250" y="175" width="34" height="30" fill="#9cc7e8"/>' +
        '<rect x="365" y="175" width="34" height="30" fill="#9cc7e8"/>' +
        '<rect x="-150" y="170" width="12" height="90" fill="#6b4a2b"/><circle cx="-144" cy="150" r="48" fill="#2f6b2a"/>' +
        '<rect x="610" y="190" width="10" height="70" fill="#6b4a2b"/><circle cx="615" cy="172" r="38" fill="#357a2f"/>' +
        '<rect x="-60" y="205" width="110" height="40" rx="10" fill="#c0392b"/><circle cx="-35" cy="248" r="11" fill="#222"/><circle cx="28" cy="248" r="11" fill="#222"/>' +
        '<circle cx="150" cy="200" r="9" fill="#f2c9a0"/><rect x="143" y="210" width="14" height="30" rx="5" fill="#2c3e50"/>' +
        '</g>' +
        `<rect x="0" y="0" width="640" height="30" fill="rgba(0,0,0,0.35)"/><text x="10" y="21" font-family="monospace" font-size="16" fill="#fff">${name}</text>` +
        `<text x="630" y="21" text-anchor="end" font-family="monospace" font-size="16" fill="#fff">${time}</text></svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/**
 * Controls of a camera (with `role`), as e.g. ioBroker.onvif sends them.
 *
 * @param ptz with pan, tilt, zoom and presets
 * @param refreshInterval milliseconds between the pictures on the card, 0: only on request
 */
function cameraControls(ptz: boolean, refreshInterval: number): unknown[] {
    const now = Date.now();
    const event = (role: string, val: boolean, ago: number): unknown => ({
        id: role,
        type: 'info',
        role,
        state: { val, ts: now, lc: now - ago },
    });
    const controls: unknown[] = [
        { id: 'picture', type: 'info', role: 'link.camera', needsConnection: true, refreshInterval },
        event('sensor.motion', ptz, 6000),
        event('sensor.motion.person', ptz, 4000),
        event('sensor.motion.vehicle', false, 3 * 60000),
        event('sensor.motion.animal', false, 2 * 3600000),
        event('sensor.doorbell', false, 26 * 3600000),
    ];
    if (ptz) {
        for (const direction of ['up', 'down', 'left', 'right', 'zoomin', 'zoomout', 'home']) {
            controls.push({
                id: direction,
                type: 'button',
                role: `button.camera.${direction}`,
                needsConnection: true,
            });
        }
        controls.push({
            id: 'preset',
            type: 'select',
            role: 'level.camera.ptz',
            needsConnection: true,
            options: [
                { value: 'gate', label: 'Gate' },
                { value: 'door', label: 'Front door' },
                { value: 'street', label: 'Street' },
            ],
        });
    }
    return controls;
}

/**
 * Test tool: answers the device manager protocol with synthetic devices.
 *
 * Activated with `?mock=<count>` in the URL, e.g. http://localhost:3000/?mock=120 - then any
 * instance picked in the list reports that many devices instead of its real ones. No adapter on a
 * development machine has the few hundred devices needed to see how the list behaves at that size
 * (see ioBroker/ioBroker.matter#864), so this is the only way to test it locally.
 *
 * The devices are delivered in batches of ten through `dm:deviceLoadProgress`, exactly like a real
 * v3 backend, so the incremental loading path is covered as well.
 *
 * The devices differ in icon, connection, battery, signal, warnings, controls and actions, so that all
 * parts of a card can be seen. The actions answer like a backend: "refresh" sends new status values
 * (the LED pulses, battery and signal slide to the new values), "info" shows a message, "qrcode" fails
 * with an error, the switch enables and disables the device and the others simply succeed.
 *
 * @param socket the connection whose `sendTo` is intercepted
 * @param count how many devices to report
 */
export function installMockDeviceManager(socket: Connection, count: number): void {
    const original = socket.sendTo.bind(socket);
    const BATCH = 10;
    const controlStates = new Map<string, ioBroker.StateValue>();
    const cameraViews = new Map<string, CameraView>();
    const CAMERAS: Record<number, string> = { 3: 'Driveway', 5: 'Garden', 8: 'Front door' };

    const devices: MockDevice[] = Array.from({ length: count }, (_, i) => {
        const allActions = [
            { id: 'rename', icon: 'rename', description: 'Rename this device' },
            { id: 'settings', icon: 'settings', description: 'Configure this device' },
            { id: 'delete', icon: 'delete', description: 'Delete this device' },
            { id: 'refresh', icon: 'refresh', description: 'Read the status of this device again' },
            { id: 'info', icon: 'info', description: 'Info about this device' },
            { id: 'qrcode', icon: 'qrcode', description: 'Pairing code' },
            { id: 'identify', icon: 'identify', description: 'Let the device blink' },
        ];
        // Not every device has every action
        const actions = allActions.filter((_a, n) => (i + n) % 3 !== 0 || n < 3);
        const hasSwitch = i % 3 === 1;
        if (hasSwitch) {
            actions.push({ id: 'enable/disable', icon: 'settings', description: '' });
        }

        let controls: unknown[] | undefined;
        // Three players: playing with a cover, paused without a title, and one that is disconnected
        const player = i === 1 || i === 2 || i === 4;
        // Three cameras: one with PTZ, one that shows a picture only on request, one that is disconnected
        const camera = CAMERAS[i];
        if (camera) {
            controls = cameraControls(i === 3, i === 5 ? 0 : 10000);
        } else if (player) {
            controls = mediaControls(i === 1, i !== 2);
            actions.push({
                id: 'speak',
                icon: 'play',
                description: 'Say something (hidden while the device is disconnected)',
                needsConnection: true,
            } as (typeof actions)[number]);
        } else if (i % 4 === 1) {
            controls = [{ id: 'play', type: 'icon', icon: 'play', state: { val: false, ts: 1 } }];
        } else if (i % 7 === 2) {
            controls = [
                { id: 'power', type: 'switch', label: 'Power', state: { val: true, ts: 1 } },
                {
                    id: 'level',
                    type: 'slider',
                    label: 'Level',
                    min: 0,
                    max: 100,
                    state: { val: 40, ts: 1 },
                },
                { id: 'extra', type: 'group', label: 'Extended' },
                {
                    id: 'mode',
                    type: 'select',
                    label: 'Mode',
                    group: 'extra',
                    options: [
                        { label: 'Eco', value: 'eco' },
                        { label: 'Comfort', value: 'comfort' },
                    ],
                    state: { val: 'eco', ts: 1 },
                },
            ];
        }

        return {
            id: `mock-${i}`,
            name: camera
                ? `Camera ${camera}`
                : player
                  ? `Echo ${['', 'Kitchen', 'Bath', '', 'Office'][i]}`
                  : i % 8 === 5
                    ? LONG_NAMES[i % 2]
                    : `Mock device ${i}`,
            identifier: `ID-${1000 + i}`,
            manufacturer: `Vendor ${i % 5}`,
            model: `Model ${i % 7}`,
            icon: ICONS[i % ICONS.length],
            connectionType: CONNECTION_TYPES[i % CONNECTION_TYPES.length],
            // two devices bring their own color
            backgroundColor: i % 10 === 7 ? '#6d4c9f' : i % 10 === 9 ? '#c75b12' : undefined,
            enabled: hasSwitch ? i % 6 !== 4 : undefined,
            hasDetails: i % 5 === 0,
            status: {
                connection: i % 4 ? 'connected' : 'disconnected',
                battery: BATTERIES[i % BATTERIES.length],
                rssi: -40 - ((i * 7) % 52),
                warning: i % 11 === 3 ? 'The sensor is not calibrated' : undefined,
            },
            indicators:
                i % 6 === 2
                    ? [
                          {
                              id: 'temperature',
                              icon: 'fa-eye',
                              value: 21.5,
                              showValue: true,
                              unit: '°C',
                              color: 'info',
                              tooltip: 'Temperature',
                              configurable: true,
                          },
                      ]
                    : undefined,
            // every sixth device has an update, for the "only updatable" filter
            update: i % 6 === 0 ? { available: true, version: '1.0.0', newVersion: '1.1.0' } : undefined,
            actions,
            controls,
            group: { key: `group-${i % 3}`, name: `Group ${i % 3}` },
        };
    });

    const findDevice = (id: unknown): MockDevice | undefined => devices.find(device => device.id === id);
    const result = (value: unknown): unknown => ({ origin: 0, type: 'result', result: value });

    (socket as unknown as { sendTo: Connection['sendTo'] }).sendTo = (async (
        instance: string,
        command: string,
        data: unknown,
    ): Promise<unknown> => {
        if (command === 'dm:instanceInfo') {
            // `&small` in the URL shows the small cards
            const smallCards = new URLSearchParams(window.location.search).has('small');
            return { apiVersion: 'v3', actions: [], identifierLabel: 'ID', smallCards };
        }
        if (command === 'dm:loadDevices') {
            return { total: count, add: devices.slice(0, BATCH), next: BATCH < count ? BATCH : undefined };
        }
        if (command === 'dm:deviceLoadProgress') {
            const from = data as number;
            return {
                total: count,
                add: devices.slice(from, from + BATCH),
                next: from + BATCH < count ? from + BATCH : undefined,
            };
        }
        if (command === 'dm:deviceAction') {
            const { deviceId, actionId } = data as { deviceId: string; actionId: string };
            const device = findDevice(deviceId);
            // a short delay, so the spinner and then the check mark can be seen
            await new Promise(resolve => setTimeout(resolve, 400));
            if (!device) {
                return result({ error: { code: 404, message: `Unknown device ${deviceId}` } });
            }
            if (actionId === 'refresh') {
                const status = device.status as Record<string, unknown>;
                const battery = typeof status.battery === 'number' ? Math.max(0, status.battery - 7) : status.battery;
                const updated = {
                    ...device,
                    status: { ...status, battery, rssi: -40 - Math.round(Math.random() * 50) },
                };
                devices[devices.indexOf(device)] = updated;
                return result({ update: updated });
            }
            if (actionId === 'enable/disable') {
                const updated = { ...device, enabled: !device.enabled };
                devices[devices.indexOf(device)] = updated;
                return result({ update: updated });
            }
            if (actionId === 'info') {
                return { origin: 0, type: 'message', message: `${device.name} is a mock device` };
            }
            if (actionId === 'qrcode') {
                return result({ error: { code: 500, message: 'The mock device has no pairing code' } });
            }
            return result({ refresh: false });
        }
        if (command === 'dm:actionProgress') {
            return result({ refresh: false });
        }
        if (command === 'dm:deviceControl' || command === 'dm:deviceControlState') {
            const { deviceId, controlId, state } = data as {
                deviceId: string;
                controlId: string;
                state?: ioBroker.StateValue;
            };
            const key = `${deviceId}/${controlId}`;
            const device = findDevice(deviceId);
            if (device && CAMERAS[Number(deviceId.replace('mock-', ''))]) {
                // the camera: its picture, and the PTZ buttons move what it shows
                const view = cameraViews.get(deviceId) || { pan: 0, tilt: 0, zoom: 1 };
                if (command === 'dm:deviceControl') {
                    const step = 14 / view.zoom;
                    if (state === true) {
                        if (controlId === 'left') {
                            view.pan = Math.max(-260, view.pan - step);
                        }
                        if (controlId === 'right') {
                            view.pan = Math.min(260, view.pan + step);
                        }
                        if (controlId === 'up') {
                            view.tilt = Math.min(80, view.tilt + step);
                        }
                        if (controlId === 'down') {
                            view.tilt = Math.max(-80, view.tilt - step);
                        }
                        if (controlId === 'zoomin') {
                            view.zoom = Math.min(3, view.zoom * 1.1);
                        }
                        if (controlId === 'zoomout') {
                            view.zoom = Math.max(1, view.zoom / 1.1);
                        }
                        if (controlId === 'home') {
                            Object.assign(view, { pan: 0, tilt: 0, zoom: 1 });
                        }
                    }
                    if (controlId === 'preset' && typeof state === 'string' && CAMERA_PRESETS[state]) {
                        Object.assign(view, CAMERA_PRESETS[state]);
                    }
                    cameraViews.set(deviceId, view);
                } else if (controlId === 'picture') {
                    // a real camera needs a moment for a picture
                    await new Promise(resolve => setTimeout(resolve, 120));
                    return result({
                        deviceId,
                        controlId,
                        state: {
                            val: cameraPicture(device.name, view),
                            ack: true,
                            ts: Date.now(),
                            lc: Date.now(),
                            from: 'mock',
                        },
                    });
                }
            }
            if (command === 'dm:deviceControl') {
                controlStates.set(key, state ?? null);
            } else if (!controlStates.has(key)) {
                // not changed yet: the value from the control definition
                const control = (
                    findDevice(deviceId)?.controls as { id: string; state?: { val: ioBroker.StateValue } }[] | undefined
                )?.find(c => c.id === controlId);
                controlStates.set(key, control?.state?.val ?? null);
            }
            return result({
                deviceId,
                controlId,
                state: { val: controlStates.get(key) ?? null, ack: true, ts: Date.now(), lc: Date.now(), from: 'mock' },
            });
        }
        return original(instance, command, data as never);
    }) as Connection['sendTo'];

    console.log(`[mock] device manager mocked with ${count} devices`);
}
