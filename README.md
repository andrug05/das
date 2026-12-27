# ATM DAS Reader

Отдельное MGU ID7 приложение для безопасного чтения сохранённого DAS Provisioning из BMW ATM2.

## Состояние

v0.1.0 — UI scaffold / transport adapter pending.

Готовы интерфейс, журнал, отображение результата и сохранение полученного XML. Реальный вызов ATM ещё не подключён: необходимо подтвердить транспорт до ATM и способ запуска ProvisioningManager.getDasFromSSM(100) на установленной версии прошивки.

Приложение не отправляет UDS RoutineControl A020, не запускает STEUERN_PROVISIONING_DATA, не вызывает PROVISIONING_RESET и не изменяет OTA/DAS.

## API-контракт будущего read-only bridge

- GET /api/atm/status — состояние канала и ATM.
- POST /api/atm/das/read — запрос чтения DAS из SSM container 42.
- GET /api/atm/das/result/{requestId} — результат асинхронного чтения.

Ожидаемый ответ результата: JSON с state=success, format=xml, size и content.

Эти маршруты — контракт будущего bridge, а не утверждение, что они уже существуют в ATM или MGU.

## Ограничения

- ATM firmware 018.003.020: по анализу MainApp есть путь getDasFromSSM() → SSM container 42 → DasDatabase.
- Injection 7000 найден как тестовый путь в этой версии, но его доступность на пользовательской 016.002.020 не подтверждена.
- UDS A020 нельзя использовать как команду чтения DAS: фабрика DiagJobFact связывает его с общим download/upload handler.
- До реализации bridge приложение показывает состояние «канал не подключён» и не имитирует успешное чтение.

## Запуск разработки

Открыть index.html в браузере или встроенном MGU WebView. Для реального чтения потребуется запустить bridge с API выше и настроить его адрес в app.js.
