# ATM DAS Reader

Отдельное приложение MGU ID7 для безопасного чтения сохранённого DAS Provisioning из BMW ATM2.

## Состояние v0.2.0 — исследовательский прототип

Добавлен пассивный SOME/IP probe сервиса `ProvisioningTelematicECU` (instance 1). Он проверяет только доступность интерфейса и не вызывает методов.

**Чтение полного DAS пока не подключено.** В доступном каталоге ID7 для `ProvisioningTelematicECU` опубликован только метод `updateProvisioning(cause)` без выходных данных. Это триггер обновления, а не чтение DAS.

## Что подтверждено в ATM2 018.003.020

В MainApp из ранее загруженного архива найден внутренний диагностический Injection 7000:

- `ProvisioningManagerInjection.inject(7000, ...)` вызывает `testGetDasFromSSM()`.
- Он запускает `ProvisioningManager.getDasFromSSM(100)`.
- Чтение идёт через `SSMProxy(42).receive(...)`.
- После этого тестовый код читает `DasDatabase.getRefDasDataBase()` и при наличии байтов сохраняет их в `/tmp/myDas.xml`.

SSM-запрос асинхронный; Injection 7000 проверяет кэш почти сразу. Возвращаемый `OK` сам по себе не доказывает, что файл получен.

## Новая зацепка: DLT

В ATM MainApp найдена JNI-интеграция DLT, регистрация приложения/контекста `CONF/PROV` и DLT injection callback. В образе присутствуют `dlt-daemon`, `dlt.conf` и DLT init scripts. Это потенциально даёт внешний диагностический путь к Injection 7000.

Но реальный порт/адрес ATM, доступность TCP с MGU и точное преобразование DLT payload в Java callback ещё не проверены. Поэтому добавлен только безопасный TCP connect-only probe: [dlt-probe.js](dlt-probe.js). Он ничего не отправляет после TCP handshake.

Подробности: [docs/DLT-INJECTION-ROUTE.md](docs/DLT-INJECTION-ROUTE.md).

## Read-only SIM/APN и modem diagnostics

В MainApp 018.003.020 дополнительно подтверждены:
- чтение SIM APN из EF_NCP_IP (file ID `6FE2`) через APDU;
- OEM RIL-запросы `DATA_PROFILE_LIST` и `DATA_PROFILE_GET`;
- RIL-интерфейсы `getDataCallList()` и `getLastDataCallFailCause()`.

Это внутренние ATM MainApp/RIL API, а не методы, опубликованные текущим MGU SOME/IP каталогом. Поэтому прямой вызов из JS-приложения пока невозможен и не имитируется. Пароли в диагностический отчёт включать нельзя.

Технический разбор, включая поля отчёта и ограничения интеграции: [docs/READONLY-SIM-APN-MODEM-DIAGNOSTICS.md](docs/READONLY-SIM-APN-MODEM-DIAGNOSTICS.md).

## MGU API cross-check

- `ProvisioningTelematicECU` (service ID 45212): только `updateProvisioning(cause)`, без output.
- Отдельный MGU `Provisioning` service: `getValueJSON`, `getValue`, `setFilterForProvisioningData` и `setProvisioning`. Это чтение фильтрованных MGU-параметров и операция записи, а не документ raw DAS.
- `DiagSysInfraLogTrace` предоставляет статусы trace/core dump, но не вызов Injection.
- `DiagSysInfraTestAutomation.SteuernSomeipTelegram` принимает ByteBuffer, но его назначение/маршрутизация не подтверждены; не используем как произвольный транспорт к ATM.

## Версии и безопасность

Байткодный анализ выполнен для ATM2 018.003.020. Установленная ранее версия пользователя — 016.002.020; её MainApp в Library не найден, поэтому Injection 7000 и DLT регистрацию на ней ещё надо проверить.

Приложение не вызывает:
- `updateProvisioning` или `setProvisioning`;
- `STEUERN_PROVISIONING_DATA`;
- UDS RoutineControl `A020`;
- `PROVISIONING_RESET`;
- команды записи профилей, настройки APN или переключения SIM.

Кнопка «Прочитать DAS» остаётся отключённой до подтверждения реального транспорта и механизма ожидания завершения SSM.

Файлы `index.html`/`app.js` — веб-прототип. Для установки через MGU Store требуется полноценная сборка OAP/TGZ в формате runtime MGU.
