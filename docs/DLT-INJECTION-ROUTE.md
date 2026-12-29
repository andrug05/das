# DLT injection route — static analysis

Firmware reviewed: ATM2 MainApp from 018.003.020. No live DLT request or injection was sent.

## Findings in ATM2

- MainApp includes `DLTJNIInterface.injection_callback(int, byte[], int)`.
- `DLTJNIRegisterable.registerInjectableObj(...)` registers a native DLT injection callback with service ID `4097 (0x1001)).
- The same method separately registers the Java object in `LatConfigurator`.
- `ProvisioningManager.handleTaskInit()` registers `ProvisioningManagerInjection` under application/context `CONF/PROV`.
- The Java `ProvisioningManagerInjection.inject(int, String)` switch contains internal diagnostic IDs `5000–9000`, including 5017 and 7000.
- The image file inventory lists `/bin/dlt-daemon`, `/etc/dlt.conf`, `/etc/dlt_gateway.conf`, DLT init scripts and `libdltjni.so`, but their actual file contents/bytes are not included in the extracted archive.

## Important: DLT callback ID does not match the Java test IDs

The Java callback parses the payload into three semicolon-separated strings (application, context, argument), then calls:

`injectable.inject(callbackServiceId, argumentString)`

The callback service ID is the integer argument passed to `injection_callback`.

COVESA's DLT API documentation says an injection callback is registered for a specific DLT service ID, and the callback receives that service ID. The ATM Java registration uses `4097 (0x1001)`. The Java provisioning dispatcher, however, has no case for 4097; its test commands are 5015, 5017, 5022, 7000, etc.

Therefore the static evidence does **not** show that a standard DLT injection with service ID 5017 or 7000 reaches the Java test dispatcher. It may be a separate internal LAT control path, but no caller of `LatControlCommandProcessor.requestCallInjection(...)` was found in the MainApp class files. The native `libdltjni.so` bytes are absent, so no rewrite/mapping can be established.

**Conclusion:** do not send DLT injection packets. The previously suspected external path to injection 5017/7000 is not proven and may not work through the registered DLT callback at all.

## Internal diagnostic IDs (not an instruction to send them)

The Java switch includes:
- `5015`: profile write;
- `5016`: profile clear/write;
- `5017`: reads default profile field selected by the argument and logs the value;
- `5021`: profile create;
- `5022`: reads profile list but discards the returned array;
- `5023`: profile delete;
- `7000`: asynchronous SSM read of DAS container 42, then an immediate cache check.

For 5017, the implementation accepts substrings `apn`, `username`, or `password` and logs the returned value. It is not safe to request username/password because they may be written into diagnostic logs. The APN-only call would be read-only if invoked through a confirmed path, but that path is not confirmed.

## Safe read-only DLT work still possible

A standard DLT `GET_LOG_INFO` request is a control/read operation and can verify whether application `CONF` and context `PROV` are registered, if the daemon is reachable and the request is permitted. A passive log capture may also reveal existing APN-related log entries, but no evidence yet shows that the current MainApp logs the SIM APN.

The current `dlt-probe.js` sends zero application bytes and performs only TCP connect/close. A positive result proves only that a listener exists.

Generic DLT daemon TCP port 3490 is a default, not a confirmed ATM setting. The actual `/etc/dlt.conf` content and listen interface are not available in the archive.

## Firmware caveat

The bytecode analysis is for ATM2 018.003.020. The user's installed build was previously reported as 016.002.020. No 016.002.020 MainApp archive is present in the Library, so all internal IDs and DLT behavior must be checked against that exact build before any live diagnostic action.
