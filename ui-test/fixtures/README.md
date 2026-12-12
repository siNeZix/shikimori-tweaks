Санитизированные HTML-фикстуры UI-стенда. Живые CSRF сюда не класть.

Правила:

- фикстуры пишутся вручную по каркасу `header.l-top_menu-v2`, `section.l-page`, `.l-content`, `footer.l-footer`;
- `body.id`: `dashboards_show`, `animes_collection_index`, `animes_show`, для other — `forums_show`;
- `body[data-user]` только фейковый JSON: гость `{"id":null}`, пользователь `{"id":1,"nickname":"uitest"}`;
- в HTML нет `csrf-token`, нет живых cookie, нет чужих ников;
- CSS только `ui-test/fixtures/site.css`;
- живой HTML класть в `refs/` и в git не добавлять; если `refs/` есть локально — можно подсмотреть структуру, копировать CSRF нельзя.
