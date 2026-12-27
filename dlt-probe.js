'use strict';

/*
 * Safe DLT reachability probe for ATM DAS Reader.
 *
 * Opens a TCP connection to the configured DLT daemon endpoint (default port
 * 3490), sends NO application data and closes immediately. It does not send
 * DLT control messages or injection payloads.
 *
 * A successful TCP handshake proves only that a listener is reachable. It
 * does not prove that DLT injection is enabled or that the target is ATM.
 */
const net = require('net');

function probeDlt(host, port, timeoutMs) {
    port = Number.isInteger(port) && port > 0 && port <= 65535 ? port : 3490;
    timeoutMs = Number.isInteger(timeoutMs) && timeoutMs > 0 ? Math.min(timeoutMs, 10000) : 2500;

    return new Promise(resolve => {
        if (typeof host !== 'string' || !host.trim()) {
            resolve({ state: 'missingHost', port });
            return;
        }

        let settled = false;
        const socket = new net.Socket();

        const finish = result => {
            if (settled) return;
            settled = true;
            socket.removeAllListeners();
            socket.destroy();
            resolve(Object.assign({ host: host.trim(), port }, result));
        };

        socket.setTimeout(timeoutMs);
        socket.once('connect', () => finish({ state: 'tcpOpen', sentBytes: 0 }));
        socket.once('timeout', () => finish({ state: 'timeout', sentBytes: 0 }));
        socket.once('error', err => finish({
            state: err && err.code === 'ECONNREFUSED' ? 'closed' : 'error',
            code: err && err.code ? String(err.code) : 'UNKNOWN',
            sentBytes: 0
        }));

        try {
            socket.connect(port, host.trim());
        } catch (err) {
            finish({ state: 'error', code: err && err.code ? String(err.code) : 'INVALID_ENDPOINT', sentBytes: 0 });
        }
    });
}

module.exports = { probeDlt };
