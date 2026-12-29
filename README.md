# ATM DAS Reader

Отдельное приложение MGU ID7 для безопасного чтения сохранённого DAS Provisioning из BMW ATM2.

## Целевая версия анализа: ATM2 018.003.020

По указанию пользователя дальнейшая реализация и проверка ведутся по MainApp ATM2 **018.003.020** из ранее загруженного архива. Результаты ниже относятся именно к этой версии. Они не должны автоматически переноситься на другие SWFL/MainApp builds.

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

## DLT и внутренние диагностические injections

В ATM MainApp найдена JNI-интеграция DLT и регистрация `CONF/PROV`. Однако DLT callback зарегистрирован с ID `4097 (0x1001)`, а внутренние тестовые ID Java dispatcher — 5017/7000 и другие. Java callback передаёт полученный DLT service ID в dispatcher без видимого преобразования; native `libdltjni.so` отсутствует в архиве. Поэтому внешний вызов 5017/7000 через стандартный DLT-путь НЕ подтверждён. Инъекции не отправлялись.

Внутренний dispatcher содержит ID `5017` для чтения поля текущего default data profile. Он логирует запрошенное значение в DLT. Запрос `apn` потенциально read-only, но `username` и `password` тоже поддерживаются и логируются открытым текстом — их нельзя запрашивать. ID `5022` вызывает чтение списка профилей, но отбрасывает результат и не предоставляет его вызывающей стороне.

**Ни один injection не отправлялся.** Регистрация native callback с числом `4097` не объясняет, как внешний DLT wire ID преобразуется в Java injection ID `5017` или `7000`. Не синтезируем пакет до подтверждения точной схемы.

Подробности:
- [DLT route, callback-ID mismatch and injection 7000](docs/DLT-INJECTION-ROUTE.md)
- [Read-only profile APN injection path](docs/DLT-READONLY-PROFILE-PATH.md)

## Read-only SIM/APN и modem diagnostics

В MainApp 018.003.020 дополнительно подтверждены:
- чтение SIM APN из EF_NCP_IP (file ID `6FE2`) через APDU;
- OEM RIL-запросы `DATA_PROFILE_LIST` и `DATA_PROFILE_GET`;
- RIL-интерфейсы `getDataCallList()` и `getLastDataCallFailCause()`.

Это внутренние ATM MainApp/RIL API, а не методы, опубликованные текущим MGU SOME/IP каталогом. Поэтому прямой вызов из JS-приложения пока невозможен и не имитируется. Инъекция 5017 читает только APN из профиля модема, не из SIM EF напрямую. При DAS8 `usefromsim=true` профиль может быть заполнен значением SIM, но это не доказывает, что текущее значение не устарело.

Технический разбор и схема будущего отчёта: [docs/READONLY-SIM-APN-MODEM-DIAGNOSTICS.md](docs/READONLY-SIM-APN-MODEM-DIAGNOSTICS.md).

## MGU API cross-check

- `ProvisioningTelematicECU` (service ID 45212): только `updateProvisioning(cause)`, без output.
- Отдельный MGU `Provisioning` service: `getValueJSON`, `getValue`, `setFilterForProvisioningData` и `setProvisioning`. Это чтение фильтрованных MGU-параметров и операция записи, а не документ raw DAS.
- `DiagSysInfraLogTrace` предоставляет статусы trace/core dump, но не вызов Injection.
- `DiagSysInfraTestAutomation.SteuernSomeipTelegram` принимает ByteBuffer, но его назначение/маршрутизация не подтверждены; не используем как произвольный транспорт к ATM.

## Версионная граница и безопасность

Дальнейшая работа по этому этапу ориентирована на ATM2 **018.003.020**. Внутренние ID, DLT callback и APDU implementation подтверждены статическим анализом именно этой MainApp. Если фактическая версия блока отличается, перед использованием на автомобиле нужна отдельная проверка соответствующей прошивки.

Приложение не вызывает:
- `updateProvisioning` или `setProvisioning`;
- `STEUERN_PROVISIONING_DATA`;
- UDS RoutineControl `A020`;
- `PROVISIONING_RESET`;
- injections, меняющие/создающие/удаляющие профили, переключающие SIM или меняющие DAS/provisioning.

Кнопка «Прочитать DAS» остаётся отключённой до подтверждения реального транспорта и механизма ожидания завершения SSM.

Файлы `index.html`/`app.js` — веб-прототип. Для установки через MGU Store требуется полноценная сборка OAP/TGZ в формате runtime MGU.
