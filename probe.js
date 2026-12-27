'use strict';

/*
 * Passive-only SOME/IP probe.
 * This intentionally does not declare or invoke updateProvisioning or any
 * guessed method. The interface catalog exposes service availability only.
 */
const IFACE = 'de.bmw.infotainment.telematic.ecall.ProvisioningTelematicECU';
const INSTANCE = '1';

function closeChannel(channel) {
  try {
    if (channel && typeof channel.shutdown === 'function') {
      Promise.resolve(channel.shutdown()).catch(() => {});
    } else if (channel && typeof channel.close === 'function') {
      Promise.resolve(channel.close()).catch(() => {});
    }
  } catch (_) {}
}

function probe(signals, timeoutMs = 5000) {
  return new Promise(resolve => {
    let settled = false;
    let channel = null;
    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      closeChannel(channel);
      finish({ state: 'timeout', interface: IFACE, instance: INSTANCE });
    }, timeoutMs);

    if (!signals || typeof signals.watch !== 'function') {
      finish({ state: 'noInterface', interface: IFACE, instance: INSTANCE });
      return;
    }

    Promise.resolve()
      .then(() => signals.watch(IFACE, INSTANCE, {}, null, { active: () => !settled }))
      .then(ch => {
        channel = ch;
        if (settled) {
          closeChannel(channel);
          return;
        }
        if (!ch || ch.error) {
          finish({ state: 'unavailable', interface: IFACE, instance: INSTANCE });
          return;
        }
        finish({
          state: ch.available ? 'available' : ch.listening ? 'listening' : 'channelOpened',
          interface: IFACE,
          instance: INSTANCE,
          methodsInvoked: []
        });
        // Keep no long-lived subscription: this is a bounded passive check.
        closeChannel(channel);
      })
      .catch(() => finish({ state: 'transportError', interface: IFACE, instance: INSTANCE }));
  });
}

module.exports = { probe, IFACE, INSTANCE };
