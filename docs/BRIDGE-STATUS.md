# Bridge feasibility — 2026-12-28

## Confirmed on the MGU side

The ATM-Link OAP application uses the MGU SOME/IP signal runtime. Its app manifest declares:

- `de.bmw.infotainment.telematic.ecall.ProvisioningTelematicECU`, instance `1`, service ID `45212`.
- In the reviewed app catalog this interface has no declared attributes, broadcasts, or methods.
- The generic `signals.watch(iface, instance, callbacks, log, options)` mechanism can observe service availability, but availability alone does not invoke an operation in ATM MainApp.

The following MGU interfaces are not equivalent to a DAS read command:

- `Provisioning` exposes filtered MGU provisioning data and known section queries.
- `InternalTasu.sendTasuRequest` is used for supported diagnostic requests; it does not expose arbitrary Java method invocation in ATM.
- `DiagSysInfraLogTrace.StatusInternalTrace` reads trace status, not Diagnostic Injection 7000.

## Confirmed on ATM2 firmware analysis

The ATM2 MainApp contains an internal path:

`ProvisioningManager.getDasFromSSM(delay)` → `SSMProxy.receive(container 42)` → IPC return → `DasDatabase.setRefDasDataBase(data)`.

A test injection with ID 7000 invokes this path in the reviewed 018.003.020 firmware. This is an internal MainApp injection, not a UDS DID or a documented SOME/IP method.

The user's installed firmware has previously been identified as 016.002.020. Availability and behavior of injection 7000 on that build are not yet established.

## Why the MGU-to-ATM bridge is not enabled yet

No published MGU method was found that invokes the internal MainApp injection. The presence of service ID 45212 does not establish a method name or wire signature. Calling a guessed method would be unsafe and would likely fail.

The current `index.html` UI is a browser/WebView prototype, not yet a signed/packaged ID7 OAP application. Its HTTP API routes are a proposed bridge contract only; no server is running on MGU.

## Next implementation gate

Before enabling the Read button, one of these must be confirmed from the installed MGU SOME/IP catalog or ATM firmware:

1. A method on `ProvisioningTelematicECU` that requests the DAS container from ATM, including exact input/output types; or
2. A supported diagnostic injection entry point exposed to MGU, including exact method signature and access/session requirements.

Then implement a read-only adapter that:
- invokes only the confirmed read operation;
- waits for the asynchronous response;
- validates container status and XML length;
- writes the returned bytes to an app-owned file;
- never calls `STEUERN_PROVISIONING_DATA`, `PROVISIONING_RESET`, or any write routine.

Until that gate is met, the UI must display “transport unavailable” rather than reporting a fabricated read result.
