# ATM DAS Reader

Отдельное MGU ID7 приложение для безопасного чтения сохранённого DAS Provisioning из BMW ATM2.

## Состояние

v0.1.0 — UI prototype / transport adapter pending.

Готовы интерфейс, журнал, отображение результата и сохранение полученного XML. Реальный вызов ATM ещё не подключён: необходимо подтвердить транспорт до ATM и способ запуска внутреннего чтения DAS на установленной версии прошивки.

**Важно:** текущий HTML — прототип интерфейса, не готовый OAP-пакет для MGU Store.

Приложение не отправляет UDS RoutineControl A020, не запускает STEUERN_PROVISIONING_DATA, не вызывает PROVISIONING_RESET и не изменяет OTA/DAS.

## API-контракт будущего read-only bridge

- GET /api/atm/status — состояние канала и ATM.
- POST /api/atm/das/read — запрос чтения DAS из SSM container 42.
- GET /api/atm/das/result/{requestId} — результат асинхронного чтения.

Это проектный контракт, а не уже существующий API автомобиля.

## Что подтверждено

- В MainApp ATM2 018.003.020 найден путь getDasFromSSM() → SSM container 42 → DasDatabase.
- Injection 7000 вызывает тестовое чтение в этой версии; совместимость с установленной у пользователя 016.002.020 не подтверждена.
- MGU SOME/IP каталог ATM-Link показывает сервис ProvisioningTelematicECU (ID 45212), но не раскрывает метод чтения DAS.
- A020 не следует использовать как команду чтения DAS.

Подробности и следующий технический шаг: [docs/BRIDGE-STATUS.md](docs/BRIDGE-STATUS.md).

## Запуск прототипа

Открыть index.html в браузере/WebView. Кнопки чтения и проверки связи остаются заблокированы, пока не настроен подтверждённый bridge.
