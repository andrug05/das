# DLT injection route — new investigation

## New finding in ATM2 018.003.020

The extracted ATM2 MainApp contains a DLT JNI integration:

- `DLTJNIInterface` declares native registration methods and a Java `injection_callback(int, byte[], int)`.
- `DLTJNIRegisterable.registerInjectableObj(...)` registers a native DLT injection callback using service ID `4097 (0x1001)`, and separately registers the Java object in `LatConfigurator`.
- `ProvisioningManager.handleTaskInit()` registers `ProvisioningManagerInjection` under application `CONF`, context `PROV`.
- `ProvisioningManagerInjection.inject(int, String)` has a dispatch case for service ID `7000`, which calls `testGetDasFromSSM()`.
- The same firmware image file listing contains `/bin/dlt-daemon`, `/etc/dlt.conf`, `/etc/dlt_gateway.conf`, and DLT init scripts.

This creates a plausible path to test: an external DLT client may be able to reach the ATM DLT daemon and invoke the registered Provisioning injection callback.

## Critical service-ID ambiguity

There are two distinct values in the Java/native registration path:

- Native DLT callback registration: `4097 (0x1001)`.
- ProvisioningManager's internal dispatch case: `7000`.

The JNI callback also parses a semicolon-delimited string into application ID, context ID, and an injection string. The extracted archive does not include `libdltjni.so`, so the native transformation between DLT wire message and Java callback arguments is unknown. We cannot yet assert that sending DLT injection service ID 7000 directly will reach the Java switch case 7000. It may require a wrapper/dispatcher mapping.

## Critical unresolved details

Do not send an injection yet. The available extracted archive contains file listings for DLT config and native libraries, but not the actual `/etc/dlt.conf` contents or `libdltjni.so` bytes. Therefore we have not established:

1. Whether ATM's DLT daemon listens on TCP, and on which interface/port.
2. Whether the daemon is reachable from MGU's VLAN.
3. The exact native JNI framing and service-ID mapping.
4. Whether the callback is enabled for remote DLT clients.
5. Whether the same registration and injection exist in the user's ATM firmware 016.002.020.

## Safe next test

Use a TCP connect-only probe against the known ATM IP and TCP port 3490. It sends no DLT payload. A positive result only proves that a listener is reachable; it does not prove that it is the DLT daemon or that injection is enabled.

`dlt-probe.js` implements this connect-only check. No command, control message, or injection bytes are transmitted.

After confirming the endpoint, the next safe operation is a DLT GET_LOG_INFO request, if the daemon accepts it, to verify whether application `CONF` and context `PROV` are registered. Only after verifying the native framing and service-ID mapping should an injection test be considered.

## DLT references

- COVESA DLT developer documentation describes injection callbacks and the DLT client mechanism.
- The generic daemon TCP default is 3490; the ATM's own config must be checked before relying on it.

## Firmware caveat

The bytecode analysis is for ATM2 018.003.020. No 016.002.020 MainApp archive was found in the user's Library during this search. The 016 build must be checked independently before any actual injection.
