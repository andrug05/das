# DLT injection route — new investigation

## New finding in ATM2 018.003.020

The extracted ATM2 MainApp contains a DLT JNI integration:

- `DLTJNIInterface` declares native registration methods and a Java `injection_callback(int, byte[], int)`.
- `DLTJNIRegisterable.registerInjectableObj(...)` registers an injection callback with native DLT service ID `4097` and also registers the Java object in `LatConfigurator`.
- `ProvisioningManager.handleTaskInit()` registers `ProvisioningManagerInjection` under application `CONF`, context `PROV`.
- The same firmware image file listing contains `/bin/dlt-daemon`, `/etc/dlt.conf`, `/etc/dlt_gateway.conf`, and DLT init scripts.
- Standard GENIVI/COVESA DLT supports remote client injection callbacks. The daemon TCP default is 3490, but that is only a default, not proof of the ATM's active configuration.

This creates a plausible path to test: an external DLT client may be able to reach the ATM DLT daemon and invoke the registered Provisioning injection callback.

## Critical unresolved details

Do not send an injection yet. The available extracted archive contains file listings for DLT config and native libraries, but not the actual `/etc/dlt.conf` contents or `libdltjni.so` bytes. Therefore we have not established:

1. Whether ATM's DLT daemon listens on TCP, and on which interface/port.
2. Whether the daemon is reachable from MGU's VLAN.
3. The exact native JNI framing/payload transformation.
4. Whether DLT service ID 7000 is accepted directly by the callback path, or how the callback's 4097 registration maps to per-injection IDs.
5. Whether the same registration and injection exist in the user's ATM firmware 016.002.020.

The Java callback code parses a semicolon-delimited string into application ID, context ID, and injection string before dispatch. The native JNI layer's exact framing is not available in this archive, so a DLT packet must not be constructed by guesswork.

## Safe next test

Use a TCP connect-only probe against the known ATM IP and TCP port 3490. It sends no DLT payload. A positive result only proves that a listener is reachable; it does not prove that it is the ATM DLT daemon or that injection is enabled.

`dlt-probe.js` implements this connect-only check. No command, control message, or injection bytes are transmitted.

After confirming the endpoint, the next safe operation is a DLT GET_LOG_INFO request, if the daemon accepts it, to verify whether application `CONF` and context `PROV` are registered. Only after verifying the DLT wire format and the target firmware should an injection test be considered.

## DLT references

- COVESA DLT developer documentation describes injection callbacks and the DLT client mechanism.
- The generic daemon default TCP port is 3490; the ATM's own config must be checked before relying on it.

## Firmware caveat

The bytecode analysis is for ATM2 018.003.020. No 016.002.020 MainApp archive was found in the user's Library during this search. The 016 build must be checked independently before any actual injection.
