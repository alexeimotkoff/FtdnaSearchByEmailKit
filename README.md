# FamilyTreeDNA — поиск совпадений по email

[Русский](#русский) · [English](#english)

## Русский

Расширение для Google Chrome добавляет поиск по полному адресу электронной почты в обычное поле **Search** на странице **Family Finder Matches**. Если один адрес указан у нескольких ДНК-совпадений, в списке появятся все подходящие профили.

### Установка из GitHub Releases

1. Откройте [страницу релизов](https://github.com/alexeimotkoff/FtdnaSearchByEmailKit/releases) и выберите версию с пометкой **Latest**.
2. В разделе **Assets** скачайте **Source code (zip)**. Распакуйте архив в папку, в которой будете хранить расширение.
3. В настольном Google Chrome версии 111 или новее откройте `chrome://extensions` и включите **Режим разработчика**.
4. Нажмите **Загрузить распакованное расширение**. Выберите папку, в которой рядом лежат `manifest.json` и `search.js`. В списке расширений появится **FTDNA — поиск по email**.
5. Войдите в свой набор FamilyTreeDNA и откройте страницу совпадений. Если вкладка уже открыта, обновите её. [Открыть Family Finder Matches](https://www.familytreedna.com/my/familyfinder/matches/detail-view).

Сохраняйте выбранную папку на месте. Chrome загружает расширение прямо из неё. [Инструкция Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

### Как искать

Введите или вставьте **полный email** в поле **Search**. Можно оставить выбранным **All**. Поиск запускается автоматически или сразу по **Enter**. Регистр букв значения не имеет.

Поиск охватывает все страницы совпадений текущего набора и учитывает выбранные фильтры. Результаты отображаются как обычные карточки в **Detail View** или строки в **Table View**. Нажмите на имя, чтобы открыть профиль. После его закрытия и при переключении вида сохраняются и введённый адрес, и список. Крестик в поле **Search** очищает запрос.

### Откуда берутся адреса

При первом поиске расширение запрашивает у FamilyTreeDNA отчёт **Advanced Matches**. Отчёт может готовиться несколько минут. Для поиска используются адреса, доступные владельцу открытого набора. В **Share Mode** поиск по email отключён.

Расширение сравнивает адреса в памяти вкладки. Все его сетевые запросы идут на FamilyTreeDNA. В течение пяти минут для повторного поиска используется тот же список адресов, а текущий набор проверяется заново. При закрытии или перезагрузке вкладки кэш очищается.

### Обновление

Скачайте **Source code (zip)** нового релиза. Распакуйте его и замените файлы в той же папке, которую выбирали при установке. Откройте `chrome://extensions`, нажмите **↻** на карточке **FTDNA — поиск по email**, затем обновите вкладку Family Finder.

### Лицензия

Проект распространяется по GNU General Public License версии 3 (`GPL-3.0-only`). [Полный текст лицензии](LICENSE).

## English

[Читать по-русски](#русский)

This Chrome extension lets you find DNA matches by entering a full email address in the **Search** field on the **Family Finder Matches** page. If several matches share an email address, all their profiles appear in the results.

### Install from GitHub Releases

1. Choose the release marked **Latest** on the [releases page](https://github.com/alexeimotkoff/FtdnaSearchByEmailKit/releases).
2. Under **Assets**, download **Source code (zip)**. Extract it to the folder where you want to keep the extension.
3. In Chrome 111 or later on your computer, open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and select the folder containing both `manifest.json` and `search.js`. Chrome lists the extension under its Russian name, **FTDNA — поиск по email**.
5. Sign in to your FamilyTreeDNA kit and open the matches page. If it's already open, reload the tab. [Open Family Finder Matches](https://www.familytreedna.com/my/familyfinder/matches/detail-view).

Keep the extracted folder in place. Chrome loads the extension directly from it. [Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

### Search by email

Type or paste a **full email address** into **Search**. You can leave the search category set to **All**. The search runs automatically, or you can press **Enter** to run it immediately. Email matching is case-insensitive.

The search covers every page of matches in the current kit and uses your selected filters. Results appear as cards in **Detail View** or as rows in **Table View**. Click a name to open a profile. Closing the profile or switching views keeps your email query and results in place. Click the **×** in the search field to clear it.

### Where the email addresses come from

On your first email search, the extension requests an **Advanced Matches** report from FamilyTreeDNA. The report can take a few minutes to load. The search uses addresses visible to the kit owner and is disabled in **Share Mode**.

The extension compares addresses in the tab's memory and sends requests only to FamilyTreeDNA. It checks which kit is active before each search and can reuse that kit's address list for up to five minutes. Closing or reloading the tab clears the cache.

### Update the extension

Download **Source code (zip)** from the new release. Extract it and replace the files in the folder you selected during installation. Open `chrome://extensions`, click **Reload** (↻) on the **FTDNA — поиск по email** card, then reload the Family Finder tab.

### License

This project is licensed under the GNU General Public License, version 3 only (`GPL-3.0-only`). [Full license text](LICENSE).
