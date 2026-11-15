# Публикация страницы проекта

В репозитории уже подготовлены:
- index.html в папке docs/;
- style.css в папке docs/;
- README.md на главной странице проекта.

Сама страница пока является исходником в Git. Публикация GitHub Pages отдельно не включена.

## Важное ограничение приватных репозиториев

Все эти репозитории сейчас private. По правилам GitHub Pages:
- GitHub Free публикует Pages из public-репозиториев;
- private-репозитории поддерживаются на GitHub Pro, Team и Enterprise;
- приватная публикация сайта доступна только для организаций на GitHub Enterprise Cloud.

Не переключайте игровые репозитории в public ради Pages без отдельного решения: это может открыть исходники и документацию игры. Для публичной витрины безопаснее завести отдельный public-репозиторий только под сайт, не копируя туда закрытые исходники.

## Как включить Pages

Если репозиторий публичный или план аккаунта позволяет Pages:
1. Открыть Settings → Pages.
2. В разделе Build and deployment выбрать Deploy from a branch.
3. Branch: main.
4. Folder: /docs.
5. Сохранить и дождаться публикации workflow.

Официальная справка:
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
