# ATM DAS Reader

Отдельное приложение MGU ID7 для безопасного чтения сохранённого DAS Provisioning из BMW ATM2.

## Состояние v0.2.0

Добавлен пассивный SOME/IP probe сервиса `ProvisioningTelematicECU` (instance 1). Он проверяет только доступность интерфейса и не вызывает методов.

**Чтение полного DAS пока не подключено.** В доступном каталоге ID7 для `ProvisioningTelematicECU` опубликован только метод `updateProvisioning(cause)` без выходных данных. Это триггер обновления, а не чтение DAS.

## Что подтверждено в ATM2 018.003.020

В MainApp из ранее загруженного архива найден внутренний диагностический Injection 7000:

- `ProvisioningManagerInjection.inject(7000, ...)` вызывает `testGetDasFromSSM()`.
- Он запускает `ProvisioningManager.getDasFromSSM(100)`.
- Чтение идёт через `SSMProxy(42).receive(...)`.
- После этого тестовый код читает `DasDatabase.getRefDasDataBase()` и при наличии байтов сохраняет их в `/tmp/myDas.xml`.

Обнаружен и общий внутренний диспетчер: `LatControlCommandProcessor.requestCallInjection(...)` → `LatConfigurator.getInjectionObj(...)` → `Injectable.inject(...)`. Но пока не найдено, как стороннее MGU-приложение может вызвать этот LogAndTrace control path.

**Важная особенность:** SSM-запрос асинхронный. Injection 7000 вызывает чтение и почти сразу проверяет кэш DAS; байткод не показывает ожидания завершения передачи. Поэтому тест может увидеть старое/пустое значение, если SSM ещё не вернул контейнер.

Наличие Injection 7000 подтверждено только для исследованного MainApp 018.003.020. Установленная ранее версия пользователя — 016.002.020; её наличие пока не проверено.

Подробный разбор: [docs/INJECTION-7000.md](docs/INJECTION-7000.md).

## MGU API cross-check

- `ProvisioningTelematicECU` (service ID 45212): только `updateProvisioning(cause)`, без output.
- Отдельный MGU `Provisioning` service: `getValueJSON`, `getValue`, `setFilterForProvisioningData` и `setProvisioning`. Это чтение фильтрованных MGU-параметров и операция записи, а не документ raw DAS.
- `DiagSysInfraLogTrace` предоставляет статусы trace/core dump, но не вызов Injection.

## Безопасность

Приложение не вызывает:
- `updateProvisioning`;
- `setProvisioning`;
- `STEUERN_PROVISIONING_DATA`;
- UDS RoutineControl `A020`;
- `PROVISIONING_RESET`;
- команды записи или переключения SIM.

Кнопка «Прочитать DAS» остаётся отключённой до подтверждения точного MGU-доступного read-only транспорта и механизма ожидания ответа SSM.

Файлы `index.html`/`app.js` — веб-прототип. Для установки через MGU Store требуется полноценная сборка OAP/TGZ в формате runtime MGU.
