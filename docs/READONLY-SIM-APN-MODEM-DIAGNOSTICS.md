# Read-only SIM APN and modem diagnostics

Firmware reviewed: ATM2 MainApp 018.003.020 and bundled `ril-5.29.jar`.
Scope: static bytecode/API analysis only. No live modem commands were sent and no vehicle settings were changed.

## 1. APN stored on the SIM

The MainApp contains:

- `de.peiker.ExternalCommunication.NetworkRegistration.SimHandler.SimAPDUsProvisioning`
- superclass `SimProvRilHandler`

The class defines an EF selector for file ID `6FE2` (`EF_NCP_IP`), then reads four records using READ RECORD (INS `0xB2`), record numbers 1 through 4, P2=`0x04`. The EF record length constant is 242 bytes.

The public getters decode fields from the in-memory `efNcpIpData` array:

| Data | Record index | Byte offset constant | Length constant |
|---|---:|---:|---:|
| Cellular APN | 0 | 20 | 102 |
| Cellular APN username | 0 | 122 | 40 |
| Cellular APN password | 0 | 162 | 40 |
| Wi-Fi APN | 1 | 20 | 102 |
| VoLTE APN | 2 | 20 | 102 |

Offsets and lengths above are constants found in bytecode; this document does not claim that a particular SIM actually contains non-empty values. Record 4 is also read, but the three APN getter families above use records 1–3.

Getter methods:
- `getApnFromSim()`
- `getApnUserFromSim()`
- `getApnPwdFromSim()`
- corresponding Wi-Fi and VoLTE getters.

The APDU implementation is internal to ATM MainApp. These getters are not an exported MGU API.

## 2. Modem data profiles

ATM MainApp class:
`de.peiker.Housekeeping.Provisioning.DataProfileHandler`

Confirmed OEM RIL request names:
- `DATA_PROFILE_LIST`
- `DATA_PROFILE_GET`
- `DATA_PROFILE_SET`

The public `getDataProfileList()` method sends `DATA_PROFILE_LIST`.
The protected `getDataProfile(String)` reads the current default data profile for supported keys `apn`, `username`, or `password`, using `DATA_PROFILE_GET`.
The protected `getDataProfile(String, String)` reads a specified profile/key.
The write methods `setDataProfile(...)` and the internal APN update path use `DATA_PROFILE_SET`; they are explicitly out of scope for this read-only diagnostic.

With DAS 8's `gprs/usefromsim=true`, the MainApp's profile update path selects SIM getters. With `usefromsim=false`, it selects provisioning values. This describes the source selection logic, not the live value on the user's SIM or modem.

## 3. Active data calls and failure cause

The bundled `com.peiker.telephony.CommandsInterface` declares:

- `getDataCallList(Message)`
- `getLastDataCallFailCause(Message)`

The returned `com.peiker.telephony.DataCallState` model has fields:
- `status`, `cid`, `active`
- `type`, `ifname`
- `addresses[]`, `dnses[]`, `gateways[]`
- `apn`, `suggestedRetryTime`

These are read-oriented RIL interfaces. Their existence in the bundled RIL library does not establish that an MGU OAP app can call them directly.

## 4. Important integration boundary

The above classes and RIL interfaces execute inside the ATM MainApp/RIL process. The current MGU ID7 app is a JavaScript OAP prototype and only has the documented MGU SOME/IP signal runtime.

The reviewed MGU catalog does not expose:
- `SimAPDUsProvisioning.getApnFromSim()`;
- `DataProfileHandler.getDataProfileList()` / `getDataProfile(...)`;
- the ATM `CommandsInterface.getDataCallList()` / `getLastDataCallFailCause()`.

Therefore the app must not pretend it can invoke these Java methods directly. A bridge must first be established through a supported diagnostic interface or a separately installed ATM-side read-only helper. The current `ProvisioningTelematicECU` service availability probe is not such a bridge.

## 5. Proposed report schema

Once a real read-only transport is available, expose a single snapshot operation and return:

```json
{
  "timestamp": "ISO-8601",
  "simApn": { "state": "read|empty|unavailable", "value": null },
  "simCredentials": { "usernamePresent": false, "passwordPresent": false },
  "profiles": [
    { "id": "profile-id", "apn": "example", "usernamePresent": false, "passwordPresent": false }
  ],
  "dataCalls": [
    {
      "cid": 0,
      "status": 0,
      "active": 2,
      "type": "IP",
      "interface": "rmnet_data0",
      "apn": "example",
      "addresses": [],
      "dns": [],
      "gateways": []
    }
  ],
  "lastDataCallFailCause": { "state": "read|none|unavailable", "code": null }
}
```

Never return or log APN passwords. Username should also be reduced to a presence flag by default. The raw APN itself is useful for diagnosis, but can be masked in exported/shareable reports.

## 6. Safety constraints

- Read-only only: no `DATA_PROFILE_SET`, profile create/delete, setup/deactivate data call, APN write, SIM profile switch, provisioning write/reset, or guessed SOME/IP method.
- If any source is unavailable, report `unavailable`; do not infer an empty APN.
- A successful LTE registration is not proof of a working PDP/data call.
- An IPv6 address elsewhere in a diagnostic snapshot is not proof that the public APN data call is active.
- Keep source provenance for each value: SIM EF, modem profile, active data call, or network registration.
