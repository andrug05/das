# DLT diagnostic profile-read path — static analysis

Firmware reviewed: ATM2 MainApp from 018.003.020. No live DLT request was sent.

## Confirmed internal dispatch

`ProvisioningManager.handleTaskInit()` registers `ProvisioningManagerInjection` under DLT application/context `CONF/PROV`.

The injection dispatcher contains these cases:

| Injection ID | Internal method | Observed behavior |
|---:|---|---|
| 5015 | `dataProfileSetInjection(String)` | Writes profile data. DO NOT USE. |
| 5016 | `dataProfileSetEmptyInjection(String)` | Writes/clears profile data. DO NOT USE. |
| 5017 | `dataProfileGetInjection(String)` | Reads a default profile field and logs the value. |
| 5022 | `dataProfileListInjection(String)` | Calls `getDataProfileList()`, but discards the returned array; logs only a generic message. |
| 5023 | `dataProfileDeleteInjection(String)` | Deletes a profile. DO NOT USE. |
| 5021 | `dataProfileCreateInjection(String)` | Creates a profile. DO NOT USE. |

### Injection 5017 details

The argument is inspected for one of three substrings:
- `apn`
- `username`
- `password`

The method then calls `DataProfileHandler.getDataProfile(field)` and logs the returned string in DLT as:

`Injection: gprsName:<field> : <value>`

This is a read operation for the selected default data profile. It does not return the value as the injection result; the result enum is only OK/ERROR.

**Only `apn` is suitable for a diagnostic experiment. Never request `username` or `password`: the implementation logs the raw value and could expose credentials in DLT traces.** The app must redact APN values in shared exports unless the user explicitly chooses to include them.

### Injection 5022 details

This calls `DataProfileHandler.getDataProfileList()`, but the returned array is popped and not logged or returned. It therefore does not currently provide a useful list of profiles to an external reader.

## DLT callback framing remains unresolved

The Java callback `DLTJNIInterface.injection_callback(int, byte[], int)` parses the payload as semicolon-separated fields:

1. application name;
2. context name;
3. argument string.

It then calls the registered `Injectable.inject(int, String)` using the integer callback parameter as the injection ID.

The Java registration path calls native `registerInjectionCallback(app, context, 4097)`. The extracted archive does not include the actual `libdltjni.so` bytes or DLT config contents, so it is not established how the native DLT wire service ID 4097 maps to the Java callback integer. Do not assume the external DLT injection service ID is 5017.

The callback's native registration and the Java dispatch IDs must not be conflated.

## What this provides — and what it does not

- It is a confirmed internal read path for the modem's current default-profile APN in MainApp 018.003.020.
- It does not read the APN directly from SIM EF_NCP_IP.
- With DAS 8 `usefromsim=true`, the default profile may have been populated from SIM APN by the normal provisioning path. That is a source-selection rule, not proof that the current profile value equals the current SIM EF value; stale or independently modified profile values remain possible.
- It does not read active data calls or last fail cause.
- It does not return data to the MGU caller; it writes the value to DLT logs.
- It does not establish that the user's ATM 016.002.020 contains the same injection IDs or behavior.

## Safe next gate

Before any live request:
1. Obtain/inspect the exact MainApp and DLT config for the installed ATM software version 016.002.020.
2. Confirm the ATM DLT daemon's actual listen configuration and interface from the firmware or a passive diagnostic capture.
3. Establish the DLT wire-to-Java callback mapping from the exact `libdltjni.so` or a vendor DLT client trace.
4. Confirm a read-only DLT log retrieval path and that the `CONF/PROV` context is visible.
5. If and only if all of the above are confirmed, consider a single `apn`-only request. Never send profile set, create, delete, clear, reset, DAS-index, provisioning-write, or SIM-switch injection IDs.

The current MGU app remains passive. It must not synthesize or transmit an unverified injection packet.
