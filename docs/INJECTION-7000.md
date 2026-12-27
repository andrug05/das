# ATM2 Injection 7000 — confirmed bytecode path

Firmware analysed: ATM2 MainApp from `ATM2_018_003_020_extracted.zip` (018.003.020).

## Registration and dispatch

`ProvisioningManager.handleTaskInit()` calls `registerLogAndTraceInjection()`. That registers a `ProvisioningManagerInjection` instance under LogAndTrace application/context names:

- application: `CONF`
- context: `PROV`

The injection dispatcher maps service ID `7000` to `testGetDasFromSSM()`.

The generic LogAndTrace control path is:

`LatControlCommandProcessor.requestCallInjection(appId, contextId, serviceId, data, length)`
→ `LatConfigurator.getInjectionObj(appId, contextId)`
→ `Injectable.inject(serviceId, String(data[0..length-2]))`.

This proves an internal LogAndTrace injection dispatch path exists in ATM firmware. It does **not** identify a public MGU SOME/IP method or prove that a third-party MGU app can submit this control request.

## What service 7000 does

`ProvisioningManagerInjection.inject(7000, ...)` dispatches to `testGetDasFromSSM()`.

The method:
1. Logs `Injection: getDasFromSSM`.
2. Calls `ProvisioningManager.getDasFromSSM(100)`.
3. Reads `ProvisioningDataAnalyzer.getDasData().getRefDasDataBase()`.
4. If the returned byte array is non-null and non-empty, converts it to a Java String and calls `OtaDatabase.write(data, "/tmp/myDas.xml")`.
5. If empty, logs `DAS file is not present`.

**The injection method initializes its result to `InjectionResultEnum.OK` and returns it either way.** Therefore a successful injection return is not proof that the SSM transfer completed or that a DAS file was saved. The method does not return DAS bytes to its caller.

## Important asynchronous detail

`getDasFromSSM(100)` schedules a task with a 100 ms initial delay and a 1000 ms period. The scheduled task waits for `RPC_MANAGER` to be ACTIVE, cancels its own timer, then creates `SSMProxy(42)` and calls `receive(PROVISIONING_MANAGER queue)`.

So the SSM read is asynchronous. The test injection then immediately checks the in-memory DAS database. The bytecode does not show a wait for the SSM transfer to complete before the test reads the database. A stale/empty result is therefore possible if the SSM response has not arrived yet.

SSM container 42 is the DAS payload in this build. The SSMProxy transfer is assembled through the internal RPC message path; the ProvisioningManager receives the completed container asynchronously.

## What this does not prove

- It does not prove Injection 7000 is present in the user's installed 016.002.020 firmware.
- It does not prove the LogAndTrace injection control request is exposed over a MGU-accessible interface.
- It does not define a supported SOME/IP method for executing the injection.
- It does not make `/tmp/myDas.xml` accessible from MGU.
- It is a test/debug injection, not a documented customer-facing read API.

## MGU service catalog cross-check

The reviewed ID7 SOME/IP catalog defines `ProvisioningTelematicECU` (service ID 45212) with `updateProvisioning(cause)` only. That method has no output and is an update trigger, not a DAS read method.

The separate MGU `Provisioning` service exposes `getValueJSON`, `getValue`, `setFilterForProvisioningData`, and `setProvisioning`. The first three expose filtered MGU provisioning values; `setProvisioning` is a write operation. None is documented as returning the raw ATM DAS database.

`DiagSysInfraLogTrace` exposes trace/core-dump status methods, not `requestCallInjection`.

## Next implementation gate

Find a supported way for an MGU app to reach the ATM LogAndTrace injection dispatcher, or another read-only bridge that returns SSM container 42. Do not synthesize a SOME/IP call or repurpose `updateProvisioning` / `setProvisioning`. Until that is established, the MGU app must not claim to read DAS.
